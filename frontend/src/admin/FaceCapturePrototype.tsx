import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { AdminPageFrame, useAdminList } from "./AdminComponents";
import type { Student } from "./admin-api";
import { Button, Toast } from "../components/ui";
import { apiRequest } from "../lib/api";
import { createAlignedFacePng, encodeEmbedding, faceEmbeddingModel, generateFaceEmbedding } from "./face-embedding";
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
  const students = useAdminList<Student>("students", { page: 1, pageSize: 100, accountStatus: "ACTIVE", status: "ACTIVE" });
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const frameRef = useRef<number | null>(null);
  const latestLandmarksRef = useRef<Array<{ x: number; y: number; z: number }>>([]);
  const [step, setStep] = useState<Step>("consent");
  const [studentId, setStudentId] = useState("");
  const [consented, setConsented] = useState(false);
  const [consentingName, setConsentingName] = useState("");
  const [guardianParentId, setGuardianParentId] = useState("");
  const [verifiedConsent, setVerifiedConsent] = useState(false);
  const [enrollmentSaved, setEnrollmentSaved] = useState(false);
  const [savedTemplateVersion, setSavedTemplateVersion] = useState<number | null>(null);
  const [alignedCaptureCrop, setAlignedCaptureCrop] = useState<string | null>(null);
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
  const [challengeMode, setChallengeMode] = useState(false);
  const [challengeFailed, setChallengeFailed] = useState(false);
  const [angleHeld, setAngleHeld] = useState(false);
  const livenessRef = useRef("");
  const blendshapeScoresRef = useRef<Record<string, number>>({});
  const promptSmileBaselineRef = useRef(0);
  const promptDeadlineRef = useRef(0);
  const promptPassedRef = useRef(false);
  const challengeStartPendingRef = useRef(false);
  const [message, setMessage] = useState("Camera is off.");
  const [error, setError] = useState("");

  const selectedStudent = students.data?.data.find((student) => student.id === studentId);
  const isMinor = selectedStudent?.dateOfBirth
    ? (() => {
        const birthDate = new Date(selectedStudent.dateOfBirth);
        const today = new Date();
        let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
        if (today.getUTCMonth() < birthDate.getUTCMonth() || (today.getUTCMonth() === birthDate.getUTCMonth() && today.getUTCDate() < birthDate.getUTCDate())) age--;
        return age < 18;
      })()
    : null;

  useEffect(() => {
    if (requestedStudentId && students.data?.data.some((student) => student.id === requestedStudentId)) {
      setStudentId(requestedStudentId);
    }
  }, [requestedStudentId, students.data]);

  useEffect(() => {
    if (challengeStartPendingRef.current && step === "capture" && !running && !busy) {
      challengeStartPendingRef.current = false;
      void startCamera();
    }
  }, [step, running, busy]);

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
          latestLandmarksRef.current = faces.length === 1 ? faces[0]! : [];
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
          blendshapeScoresRef.current = Object.fromEntries(blendshapes.map((item) => [item.categoryName, item.score]));
          if (oneFace && livenessRef.current && performance.now() < promptDeadlineRef.current) {
            const smileScore = (getScore("mouthSmileLeft") + getScore("mouthSmileRight")) / 2;
            const detected = livenessRef.current === "blink"
              ? Math.max(getScore("eyeBlinkLeft"), getScore("eyeBlinkRight")) >= 0.55
              : smileScore >= 0.25 && smileScore - promptSmileBaselineRef.current >= 0.1;
            if (detected && !promptPassedRef.current) {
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

  async function createAndStoreTemplate() {
    if (!selectedStudent || !alignedCaptureCrop) {
      setError("Return to camera guidance, start the camera, and pass the face checks before creating an embedding.");
      return;
    }
    if (isMinor === null) {
      setError("The student's date of birth is unavailable. Enrollment is blocked until age and consent requirements can be verified.");
      return;
    }
    if (!consentingName.trim() || !verifiedConsent || (isMinor && !guardianParentId)) {
      setError("Record the consenting person's name, verify the school's approved consent, and select the linked guardian when required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const embedding = await generateFaceEmbedding(alignedCaptureCrop);
      const result = await apiRequest<{ status: string; templateVersion: number }>(`/students/${encodeURIComponent(selectedStudent.id)}/face-enrollment`, {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          consent: {
            version: consentVersion,
            consentingName: consentingName.trim(),
            relationship: isMinor ? "GUARDIAN" : "SELF",
            ...(isMinor ? { guardianParentId } : {}),
          },
          template: { formatVersion: 1, payloadBase64: encodeEmbedding(embedding) },
        }),
      });
      setEnrollmentSaved(true);
      setSavedTemplateVersion(result.templateVersion);
      setAlignedCaptureCrop(null);
      stopCamera();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The embedding could not be stored. Check local model and enrollment setup, then retry.");
    } finally {
      setBusy(false);
    }
  }

  function beginRandomPrompt() {
    const prompt = Math.random() < 0.5 ? "blink" : "smile";
    livenessRef.current = prompt;
    promptSmileBaselineRef.current = ((blendshapeScoresRef.current.mouthSmileLeft ?? 0) + (blendshapeScoresRef.current.mouthSmileRight ?? 0)) / 2;
    promptPassedRef.current = false;
    setLivenessPassed(false);
    promptDeadlineRef.current = performance.now() + 10000;
    setLivenessPrompt(prompt === "blink" ? "Blink once when ready" : "Smile briefly when ready");
    window.setTimeout(() => {
      if (!promptPassedRef.current) {
        setLivenessPrompt("Movement was not detected in time. You can retry the randomized prompt.");
        setChallengeFailed(true);
      }
    }, 10000);
  }

  function startGuidanceChallenge() {
    setChallengeMode(true);
    setChallengeFailed(false);
    setLivenessPrompt("");
    setLivenessPassed(false);
    setAlignedCaptureCrop(null);
    livenessRef.current = "";
    setError("");
    setStep("capture");
    if (running) beginRandomPrompt();
    else challengeStartPendingRef.current = true;
  }

  function requestManualReview() {
    stopCamera();
    setChallengeFailed(false);
    setLivenessPrompt("Manual teacher review selected. Follow your school's attendance process.");
  }

  function enterReview() {
    const video = videoRef.current;
    if (!video || !running || latestLandmarksRef.current.length < 478 || !singleFace || Object.values(quality).some((state) => state !== "pass")) {
      setError("Keep the camera running with one centered face and passing guidance checks, then continue to review.");
      return;
    }
    try {
      setAlignedCaptureCrop(createAlignedFacePng(video, latestLandmarksRef.current));
      setError("");
      stopCamera();
      setStep("review");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The face crop could not be prepared. Retry camera guidance.");
    }
  }

  function acceptAngle() {
    setCompletedAngles((current) => [...current, captureAngles[angleIndex]]);
    setAngleStartedAt(null);
    setAngleHeld(false);
    if (angleIndex < captureAngles.length - 1) setAngleIndex((current) => current + 1);
    else enterReview();
  }

  function setConsentForRetry() {
    stopCamera();
    setConsented(false);
    setConsentingName("");
    setGuardianParentId("");
    setVerifiedConsent(false);
    setEnrollmentSaved(false);
    setSavedTemplateVersion(null);
    setAlignedCaptureCrop(null);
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
        <p>Camera video and landmarks stay in this browser. An aligned crop is processed by the local OpenVINO sidecar, then discarded. Only a normalized embedding can be submitted to the development enrollment API. No attendance matching occurs, and the randomized movement prompt does not establish liveness. Use manual attendance if consent is absent or capture cannot proceed.</p>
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
          <p className="face-enrollment-copy">This demo runs Intel's recognition model on this computer. An aligned face crop is sent only to the local OpenVINO sidecar at {faceEmbeddingModel.sidecarUrl} for inference; camera video is never sent to the Attendly API. If you finish enrollment, only the normalized embedding goes to the development API and is encrypted before storage. Do not proceed without the school's approved consent and verified authority.</p>
          <p className="face-enrollment-copy">A face template may be used to help verify attendance. During guided capture, the camera checks face position; the image is processed for this purpose and is not kept. A completed enrollment would store an encrypted template for attendance verification only. Consent can be withdrawn through the school office; withdrawal disables verification and starts deletion. An approved alternative attendance process is available.</p>
          <p className="face-enrollment-copy">For students who require guardian consent, a verified authorized guardian must give permission before capture. Do not continue if age or guardian authority has not been verified.</p>
          <p className="face-enrollment-draft">The camera-step acknowledgement is local demo data only. It does not replace the approved consent notice or the separate consent verification below.</p>
          {selectedStudent && <>
            {isMinor === null ? <Toast variant="error">Date of birth is unavailable; consent eligibility cannot be checked.</Toast> : <>
              <label className="face-enrollment-field" htmlFor="consenting-name">{isMinor ? "Verified guardian's full name" : "Student's full name"}</label>
              <input id="consenting-name" className="ui-input" value={consentingName} onChange={(event) => setConsentingName(event.target.value)} autoComplete="name" />
              {isMinor && <>
                <label className="face-enrollment-field" htmlFor="consenting-guardian">Linked verified guardian</label>
                <select id="consenting-guardian" className="ui-input" value={guardianParentId} onChange={(event) => setGuardianParentId(event.target.value)}>
                  <option value="">Select guardian</option>
                  {selectedStudent.parentLinks.map((link) => <option key={link.parent.id} value={link.parent.id}>{link.parent.firstName} {link.parent.lastName} · {link.relationship}</option>)}
                </select>
              </>}
              <label className="admin-checkbox face-prototype-consent">
                <input type="checkbox" checked={verifiedConsent} onChange={(event) => setVerifiedConsent(event.target.checked)} />
                <span>I verified the school's approved consent notice was presented and permission for face template storage was freely given by the student or verified linked guardian. I confirmed this person's identity and authority in person.</span>
              </label>
            </>}
          </>}
          <label className="face-enrollment-field" htmlFor="face-student">Student</label>
          <select id="face-student" className="ui-input" value={studentId} onChange={(event) => { setStudentId(event.target.value); setConsentingName(""); setGuardianParentId(""); setVerifiedConsent(false); setEnrollmentSaved(false); setSavedTemplateVersion(null); setError(""); }} disabled={students.isPending || students.isError}>
            <option value="">Select a student</option>
            {(students.data?.data ?? []).map((student) => <option key={student.id} value={student.id}>{student.firstName} {student.lastName} · {student.studentId}</option>)}
          </select>
          {students.isError && <Toast variant="error">Student list could not be loaded. Refresh and try again.</Toast>}
          {!students.isPending && !students.isError && students.data?.data.length === 0 && <p className="admin-form-note">No eligible students are available. Face enrollment requires an active student account and active student enrollment status.</p>}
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
            <h2>Local camera challenge demonstration</h2>
            <p className="face-enrollment-copy">This local challenge demonstrates face presence, centering, lighting, landmark visibility, and a randomized blink or smile prompt. It does not identify the student, prove liveness, or record attendance.</p>
            <div className="admin-form-actions">
              <Button variant="secondary" disabled={busy} onClick={startGuidanceChallenge}>{challengeMode ? "Retry randomized challenge" : "Start randomized challenge"}</Button>
              <Button disabled={!running || !singleFace || Object.values(quality).some((state) => state !== "pass") || !livenessPassed} onClick={enterReview}>Continue to review</Button>
              {(challengeFailed || Boolean(error)) && <Button variant="secondary" onClick={requestManualReview}>Use manual teacher review</Button>}
            </div>
            <p className="admin-form-note">When the face checks look good and the blink or smile prompt is detected, select <strong>Continue to review</strong> above. You can also complete the optional angle guidance below.</p>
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
          <p className="face-enrollment-draft">Landmarks are used only to align a 128 × 128 crop. Face identity comes from Intel face-reidentification-retail-0095 running in the local sidecar, not from landmarks.</p>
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
          <p className="face-enrollment-copy">Guidance completed for: {completedAngles.join(", ")}. The selected model is {faceEmbeddingModel.algorithmId} {faceEmbeddingModel.modelVersion}: five-point alignment, 128 × 128 BGR NCHW input, and L2 normalization of its 256-value output.</p>
          {enrollmentSaved ? <Toast variant="success">A development face template was generated locally and stored encrypted for {selectedStudent?.firstName} {selectedStudent?.lastName} as version {savedTemplateVersion}. This is a demo enrollment, not an attendance match.</Toast> : <>
            <Toast variant="info">Demo acknowledgement {acknowledgementRecorded ? "is recorded in this browser" : "is not recorded yet"}. No image is retained. The aligned crop is processed by the loopback-only sidecar; only the embedding goes to the existing development enrollment endpoint. Matching remains disabled.</Toast>
            {error && <Toast variant="error">{error}</Toast>}
            <div className="admin-form-actions"><Button disabled={busy || !alignedCaptureCrop || !verifiedConsent || isMinor === null} onClick={() => void createAndStoreTemplate()}>{busy ? "Generating and storing…" : "Generate and store encrypted template"}</Button></div>
          </>}
          <p className="face-enrollment-copy">No duplicate-face comparison is performed. Use the approved manual attendance process when capture is unsuitable or the student prefers not to participate.</p>
          <div className="admin-form-actions">{!enrollmentSaved && <Button variant="secondary" onClick={() => { setAngleIndex(0); setCompletedAngles([]); setLivenessPrompt(""); setAlignedCaptureCrop(null); setError(""); setStep("capture"); }}>Retry camera guidance</Button>}<Button variant="secondary" onClick={() => { setError(""); setConsentForRetry(); }}>Start over</Button></div>
        </section>
      )}
    </AdminPageFrame>
  );
}
