import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { AdminPageFrame, useAdminList } from "./AdminComponents";
import type { Student } from "./admin-api";
import { Button, Toast } from "../components/ui";
import "./FaceCapturePrototype.css";

const sdkVersion = "1.4.0";
const wasmPath = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${sdkVersion}/wasm`;
const modelPath =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const consentVersion = "phase4-consent-v1";
const demoAcknowledgementKey = "attendly.face-enrollment-demo-acknowledgements.v1";

type Step = "consent" | "capture" | "review";
type QualityState = "waiting" | "pass" | "fail";
type CaptureQuality = { face: QualityState; centered: QualityState; pose: QualityState; lighting: QualityState; blur: QualityState; landmarks: QualityState };
const emptyQuality: CaptureQuality = { face: "waiting", centered: "waiting", pose: "waiting", lighting: "waiting", blur: "waiting", landmarks: "waiting" };
const captureAngles = ["Face forward", "Turn slightly left", "Turn slightly right"];

function estimateQuality(video: HTMLVideoElement, landmarks: Array<{ x: number; y: number; z: number; visibility?: number }>): CaptureQuality {
  if (!landmarks.length) return { ...emptyQuality, face: "fail" };
  const xs = landmarks.map((point) => point.x);
  const ys = landmarks.map((point) => point.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const width = maxX - minX, height = maxY - minY;
  const centerX = (minX + maxX) / 2, centerY = (minY + maxY) / 2;
  const leftEye = landmarks[33], rightEye = landmarks[263], nose = landmarks[1];
  const eyeSpan = Math.abs(rightEye.x - leftEye.x);
  const eyeLevel = Math.abs(rightEye.y - leftEye.y);
  const noseOffset = eyeSpan > 0 ? Math.abs(nose.x - (leftEye.x + rightEye.x) / 2) / eyeSpan : 1;
  const keyLandmarkIndices = [1, 33, 61, 13, 14, 291, 263];
  const keyLandmarksInFrame = keyLandmarkIndices.filter((index) => {
    const point = landmarks[index];
    return point && Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
  }).length / keyLandmarkIndices.length;
  const sample = document.createElement("canvas");
  sample.width = 64;
  sample.height = 36;
  const context = sample.getContext("2d", { willReadFrequently: true });
  let mean = 0, variance = 0, laplacian = 0;
  if (context && video.videoWidth) {
    context.drawImage(video, 0, 0, sample.width, sample.height);
    const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
    const gray = new Float32Array(sample.width * sample.height);
    for (let i = 0; i < gray.length; i++) {
      gray[i] = (pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114);
      mean += gray[i];
    }
    mean /= gray.length;
    for (const value of gray) variance += (value - mean) ** 2;
    variance /= gray.length;
    for (let y = 1; y < sample.height - 1; y++) for (let x = 1; x < sample.width - 1; x++) {
      const i = y * sample.width + x;
      const response = gray[i - sample.width] + gray[i + sample.width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      laplacian += response * response;
    }
    laplacian /= (sample.width - 2) * (sample.height - 2);
  }
  return {
    face: width >= 0.22 && height >= 0.28 ? "pass" : "fail",
    centered: width >= 0.22 && Math.abs(centerX - 0.5) <= 0.16 && Math.abs(centerY - 0.5) <= 0.2 ? "pass" : "fail",
    pose: eyeLevel / Math.max(eyeSpan, 0.001) <= 0.18 && noseOffset <= 0.28 ? "pass" : "fail",
    lighting: mean >= 45 && mean <= 220 && variance >= 120 ? "pass" : "fail",
    blur: laplacian >= 75 ? "pass" : "fail",
    landmarks: keyLandmarksInFrame >= 0.9 ? "pass" : "fail",
  };
}

export function FaceCapturePrototype() {
  const [searchParams] = useSearchParams();
  const requestedStudentId = searchParams.get("studentId") ?? "";
  const students = useAdminList<Student>("students", { page: 1, pageSize: 100, active: true });
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const frameRef = useRef<number | null>(null);
  const [step, setStep] = useState<Step>("consent");
  const [studentId, setStudentId] = useState("");
  const [consented, setConsented] = useState(false);
  const [acknowledgementRecorded, setAcknowledgementRecorded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [singleFace, setSingleFace] = useState(false);
  const [quality, setQuality] = useState<CaptureQuality>(emptyQuality);
  const [angleIndex, setAngleIndex] = useState(0);
  const [completedAngles, setCompletedAngles] = useState<string[]>([]);
  const [angleStartedAt, setAngleStartedAt] = useState<number | null>(null);
  const [livenessPrompt, setLivenessPrompt] = useState("");
  const [livenessPassed, setLivenessPassed] = useState(false);
  const [angleHeld, setAngleHeld] = useState(false);
  const livenessRef = useRef("");
  const promptDeadlineRef = useRef(0);
  const promptPassedRef = useRef(false);
  const [message, setMessage] = useState("Camera is off.");
  const [error, setError] = useState("");

  const selectedStudent = students.data?.data.find((student) => student.id === studentId);

  useEffect(() => {
    if (requestedStudentId && students.data?.data.some((student) => student.id === requestedStudentId)) {
      setStudentId(requestedStudentId);
    }
  }, [requestedStudentId, students.data]);

  function stopCamera() {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    setRunning(false);
    setSingleFace(false);
    setQuality(emptyQuality);
    setMessage("Camera is off.");
  }

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    landmarkerRef.current?.close();
  }, []);

  async function startCamera() {
    setError("");
    setBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("CAMERA_UNAVAILABLE");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("CAMERA_UNAVAILABLE");
      video.srcObject = stream;
      await video.play();
      setMessage("Loading local face guidance…");

      const vision = await FilesetResolver.forVisionTasks(wasmPath);
      const landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelPath },
        runningMode: "VIDEO",
        numFaces: 2,
        outputFaceBlendshapes: true,
      });
      landmarkerRef.current = landmarker;
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      let previousTime = -1;
      const render = () => {
        if (!video || !canvas || !context || !landmarkerRef.current) return;
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== previousTime) {
          previousTime = video.currentTime;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const result = landmarkerRef.current.detectForVideo(video, performance.now());
          const faces = result.faceLandmarks;
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.fillStyle = "#a9f2c5";
          for (const face of faces) {
            for (const point of face) {
              context.beginPath();
              context.arc(point.x * canvas.width, point.y * canvas.height, 1.7, 0, Math.PI * 2);
              context.fill();
            }
          }
          const oneFace = faces.length === 1;
          setSingleFace(oneFace);
          const checks = oneFace ? estimateQuality(video, faces[0]) : { ...emptyQuality, face: "fail" as const };
          setQuality(checks);
          const failed = Object.entries(checks).filter(([key, value]) => key !== "face" && value === "fail").map(([key]) => key);
          const blendshapes = result.faceBlendshapes[0]?.categories ?? [];
          const getScore = (name: string) => blendshapes.find((item) => item.categoryName === name)?.score ?? 0;
          if (oneFace && livenessRef.current && performance.now() < promptDeadlineRef.current) {
            const score = livenessRef.current === "blink" ? Math.max(getScore("eyeBlinkLeft"), getScore("eyeBlinkRight")) : getScore("jawOpen");
            if (score >= (livenessRef.current === "blink" ? 0.55 : 0.5) && !promptPassedRef.current) {
              promptPassedRef.current = true;
              setLivenessPassed(true);
            }
          }
          setMessage(faces.length === 0
            ? "No face detected. Move into the frame and improve the lighting."
            : faces.length > 1
              ? "More than one face detected. Ask others to leave the camera view."
              : failed.length ? `Adjust ${failed.join(", ")}. Use the guidance below and try again.` : "Guidance checks look good. Hold still for the requested movement.");
        }
        frameRef.current = requestAnimationFrame(render);
      };
      setRunning(true);
      render();
    } catch (cause) {
      stopCamera();
      const name = cause instanceof Error ? cause.name : "";
      const code = cause instanceof Error ? cause.message : "";
      setError(name === "NotAllowedError"
        ? "Camera access was denied. Allow camera access in your browser’s site settings, then retry. If access stays blocked, use the school’s approved non-camera attendance process."
        : name === "NotFoundError"
          ? "No camera was found. Connect or enable a camera, then retry."
          : code === "CAMERA_UNAVAILABLE"
            ? "Camera capture needs a supported browser on HTTPS or localhost. Open this page on the school’s secure device."
            : "The camera or local face guidance could not start. Check the connection needed to load the model, then retry.");
    } finally {
      setBusy(false);
    }
  }

  function proceedToCapture() {
    if (!studentId || !consented) return;
    const acknowledgement = {
      studentId,
      acknowledgedAt: new Date().toISOString(),
      version: consentVersion,
      kind: "DEMO_ONLY",
    };
    try {
      const existing = JSON.parse(window.localStorage.getItem(demoAcknowledgementKey) ?? "[]") as unknown;
      const records = Array.isArray(existing) ? existing.filter((entry) => entry && typeof entry === "object" && "studentId" in entry && entry.studentId !== studentId) : [];
      window.localStorage.setItem(demoAcknowledgementKey, JSON.stringify([...records, acknowledgement]));
      setAcknowledgementRecorded(true);
    } catch {
      setError("The demo acknowledgement could not be recorded in this browser. Check browser storage settings and retry.");
      return;
    }
    setStep("capture");
    setAngleIndex(0);
    setCompletedAngles([]);
    setLivenessPrompt("");
    setLivenessPassed(false);
  }

  function beginRandomPrompt() {
    const prompt = Math.random() < 0.5 ? "blink" : "smile";
    livenessRef.current = prompt;
    promptPassedRef.current = false;
    setLivenessPassed(false);
    promptDeadlineRef.current = performance.now() + 10000;
    setLivenessPrompt(prompt === "blink" ? "Blink once when ready" : "Smile briefly when ready");
    window.setTimeout(() => {
      if (!promptPassedRef.current) setLivenessPrompt("Movement was not detected in time. You can retry the randomized prompt.");
    }, 10000);
  }

  function acceptAngle() {
    setCompletedAngles((current) => [...current, captureAngles[angleIndex]]);
    setAngleStartedAt(null);
    setAngleHeld(false);
    if (angleIndex < captureAngles.length - 1) setAngleIndex((current) => current + 1);
    else setStep("review");
  }

  function setConsentForRetry() {
    stopCamera();
    setConsented(false);
    setStudentId("");
    setAngleIndex(0);
    setCompletedAngles([]);
    setLivenessPrompt("");
    setStep("consent");
  }

  return (
    <AdminPageFrame
      title="Guided face enrollment"
      description="Admin-assisted, on-campus capture preparation. Enrollment remains disabled until model, quality, liveness, and privacy reviews are approved."
    >
      <div className="face-prototype-notice" role="note">
        <strong>Enrollment is in evaluation</strong>
        <p>Camera video and landmarks stay in this browser session. This flow does not save images, create or submit an identity template, or compare faces. A randomized movement prompt is experimental and does not establish liveness. Use the approved alternative attendance process if consent is absent or capture cannot proceed.</p>
      </div>
      <ol className="face-enrollment-steps" aria-label="Enrollment steps">
        <li aria-current={step === "consent" ? "step" : undefined}>Consent</li>
        <li aria-current={step === "capture" ? "step" : undefined}>Camera guidance</li>
        <li aria-current={step === "review" ? "step" : undefined}>Review</li>
      </ol>

      {step === "consent" && (
        <section className="face-prototype-card" aria-labelledby="face-consent-heading">
          <h2 id="face-consent-heading">Demo acknowledgement before camera guidance</h2>
          {selectedStudent && <p className="face-enrollment-copy"><strong>Selected student:</strong> {selectedStudent.firstName} {selectedStudent.lastName} · {selectedStudent.studentId}</p>}
          <p className="face-enrollment-copy">This demonstration only checks camera framing and movement. It does not enroll the student, identify them, or create an attendance record. Camera frames and landmarks stay in this browser session. Continuing records a demo acknowledgement in this browser only; it is not legal consent or an institutional consent record.</p>
          <p className="face-enrollment-copy">A face template may be used to help verify attendance. During guided capture, the camera checks face position; the image is processed for this purpose and is not kept. A completed enrollment would store an encrypted template for attendance verification only. Consent can be withdrawn through the school office; withdrawal disables verification and starts deletion. An approved alternative attendance process is available.</p>
          <p className="face-enrollment-copy">For students who require guardian consent, a verified authorized guardian must give permission before capture. Do not continue if age or guardian authority has not been verified.</p>
          <p className="face-enrollment-draft">Acknowledgement version {consentVersion}. This demo record is stored locally in this browser and is not sent to the server.</p>
          <label className="face-enrollment-field" htmlFor="face-student">Student</label>
          <select id="face-student" className="ui-input" value={studentId} onChange={(event) => setStudentId(event.target.value)} disabled={students.isPending || students.isError}>
            <option value="">Select a student</option>
            {(students.data?.data ?? []).map((student) => <option key={student.id} value={student.id}>{student.firstName} {student.lastName} · {student.studentId}</option>)}
          </select>
          {students.isError && <Toast variant="error">Student list could not be loaded. Refresh and try again.</Toast>}
          {!students.isPending && !students.isError && students.data?.data.length === 0 && <p className="admin-form-note">No active students are available for this enrollment flow.</p>}
          <label className="admin-checkbox face-prototype-consent">
            <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} />
            <span>I confirm the student or verified authorized guardian has heard this explanation and acknowledges this temporary camera guidance demonstration may proceed. This checkbox does not record legal consent.</span>
          </label>
          {error && <Toast variant="error">{error}</Toast>}
          <div className="admin-form-actions"><Button disabled={!studentId || !consented} onClick={proceedToCapture}>Record acknowledgement and continue</Button></div>
        </section>
      )}

      {step === "capture" && (
        <>
          <section className="face-prototype-card" aria-label="Camera preview">
            <p className="face-enrollment-copy"><strong>Student:</strong> {selectedStudent?.firstName} {selectedStudent?.lastName} · {selectedStudent?.studentId}</p>
            <p className="face-enrollment-copy"><strong>Capture {angleIndex + 1} of {captureAngles.length}:</strong> {captureAngles[angleIndex]}. {completedAngles.length > 0 && `Completed: ${completedAngles.join(", ")}.`}</p>
            <ul className="face-guidance-list"><li>Face the camera and stay within the center guide.</li><li>Use even lighting from the front; avoid darkness and strong backlight.</li><li>Keep facial landmarks visible; remove items that cover them only if comfortable.</li><li>Hold still. If glasses, head coverings, disability, or another condition prevents a check, use the manual alternative without penalty.</li></ul>
            <h2>Camera setup</h2>
            <div className="face-prototype-preview">
              <video ref={videoRef} muted playsInline aria-label="Live camera preview" />
              <canvas ref={canvasRef} aria-hidden="true" />
              <span className="face-guide-frame" aria-hidden="true" />
              {!running && <span className="face-prototype-placeholder">Camera preview appears here</span>}
            </div>
            <p role="status" aria-live="polite">{message}</p>
            <ul className="face-quality-list" aria-label="Provisional capture guidance">
              {([ ["face", "Face size"], ["centered", "Centering"], ["pose", "Pose"], ["lighting", "Lighting"], ["blur", "Image clarity"], ["landmarks", "Key landmarks in frame"] ] as const).map(([key, label]) => <li key={key}><span>{label}</span><strong className={`quality-${quality[key]}`}>{quality[key] === "pass" ? "Looks good" : quality[key] === "fail" ? "Adjust" : "Waiting"}</strong></li>)}
            </ul>
            <p className="face-enrollment-draft">The landmark check only confirms estimated eye, nose, and mouth points are inside the camera frame. It does not detect physical occlusion or identify the student.</p>
            <p className="face-enrollment-draft">These are provisional device-side guidance heuristics, not approved enrollment quality thresholds. Values are not recorded or transmitted.</p>
            <div className="face-liveness-prompt" aria-live="polite">
              <strong>Random movement check</strong>
              <span>{livenessPrompt || "A random blink or smile prompt will appear during this capture."}</span>
              {!livenessPrompt ? <Button variant="secondary" disabled={!running || !singleFace || Object.values(quality).some((state) => state !== "pass")} onClick={beginRandomPrompt}>Start random prompt</Button> : <Button variant="secondary" disabled={!running} onClick={beginRandomPrompt}>Retry prompt</Button>}
              {livenessPassed && <span role="status">Movement detected. This is only a prototype signal and does not prove liveness.</span>}
            </div>
            {error && <Toast variant="error">{error}</Toast>}
            <div className="admin-form-actions">
              {!running ? <Button disabled={busy} onClick={() => void startCamera()}>{busy ? "Starting camera…" : error ? "Retry camera" : "Start camera"}</Button> : <Button variant="secondary" onClick={stopCamera}>Stop camera</Button>}
              {angleStartedAt === null ? <Button variant="secondary" disabled={!running || !singleFace || Object.values(quality).some((state) => state !== "pass") || !livenessPassed} onClick={() => { setAngleStartedAt(performance.now()); setAngleHeld(false); window.setTimeout(() => setAngleHeld(true), 1200); }}>Hold this angle</Button> : <Button variant="secondary" disabled={!angleHeld} onClick={acceptAngle}>Confirm angle</Button>}
              <Button variant="secondary" onClick={() => { stopCamera(); setError(""); setStep("consent"); }}>Back</Button>
            </div>
          </section>
          <div className="admin-form-note" role="note"><strong>Camera not available?</strong> Allow camera access in the browser address bar or site settings, confirm the device camera is connected and not in use by another app, then select <em>Retry camera</em>. On a secure HTTPS or localhost page, the browser may ask again. If access remains unavailable or the student prefers not to use the camera, stop here and use the school's manual attendance review process.</div>
        </>
      )}

      {step === "review" && (
        <section className="face-prototype-card" aria-labelledby="face-review-heading">
          <h2 id="face-review-heading">Review capture guidance</h2>
          <p className="face-enrollment-copy">Guidance completed for: {completedAngles.join(", ")}. Camera frames were used only in this session; no image or template was retained. Review the student's appearance with them and ask for another attempt if the positioning needs correction.</p>
          <Toast variant="info">Demo acknowledgement {acknowledgementRecorded ? "was recorded in this browser" : "is not a legal consent record"}. No identity template was generated or submitted. Local randomized movement prompts and image-quality heuristics are experimental only. Enrollment remains disabled pending approved model evaluation, thresholds, privacy review, and secure backend.</Toast>
          <p className="face-enrollment-copy">No duplicate-face comparison is performed. Use the approved manual attendance process when capture is unsuitable or the student prefers not to participate.</p>
          <div className="admin-form-actions"><Button variant="secondary" onClick={() => { setAngleIndex(0); setCompletedAngles([]); setLivenessPrompt(""); setStep("capture"); }}>Retry camera guidance</Button><Button variant="secondary" onClick={() => { setError(""); setConsentForRetry(); }}>Start over</Button></div>
        </section>
      )}
    </AdminPageFrame>
  );
}
