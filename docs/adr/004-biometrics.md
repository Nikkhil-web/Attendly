# ADR-004: Biometric capture, templates, and retention

- Status: Provisional; local embedding candidate selected for prototype; model validation, numeric thresholds, and production key provider remain open
- Date: 2026-12-14 (updated from 2026-12-12)

## Decision

Enrollment is admin-assisted and on campus. MediaPipe Tasks Vision Face Landmarker is the provisional browser component for face presence and landmark guidance. It is not an identity embedding model and does not establish liveness.

### Capture and template boundary

- Camera video and landmarks remain in browser memory during capture. Do not take or persist source images, video, or screenshots, and do not send them to the backend.
- Production template generation must use a separately selected and validated embedding model behind a replaceable adapter. Face landmarks are not an identity template.
- For the local embedding prototype, select Intel Open Model Zoo `face-reidentification-retail-0095` with OpenVINO CPU inference as the candidate. Pin the candidate as `intel-face-reidentification-retail-0095/2023.0`; its profile is BGR NCHW input `[1,3,128,128]`, five-point aligned crop, and 256 output values, L2-normalized by the adapter. The model card describes a MobileNetV2-based network with 1.107 million parameters and 0.588 GFLOPs; FP16 weights are about 2.2 MB. It reports 99.47% on LFW. Treat that benchmark as a published reference only, not an expected school-use accuracy. The candidate is lightweight enough that the RTX 4050 is not required; the 13th-generation Intel CPU is the intended first target.
- The model zoo manifest points to the Apache-2.0 Open Model Zoo license. The model card does not state training-data provenance, so record that as an unresolved review item. Keep the exact model files and license notices pinned and checksummed before use.
- The logical template format is a versioned header plus a model-specific payload. Version 1 metadata is: `formatVersion`, `algorithmId`, `modelVersion`, `dimension`, `encoding` (`float32-le`), `normalization` (`l2`), and `qualityPolicyVersion`. The encrypted payload is exactly `dimension × 4` bytes of finite, L2-normalized Float32 values in little-endian order. Reject mismatched lengths, non-finite values, zero-norm vectors, unknown versions, and unsupported algorithms. Do not accept templates until the model and output dimension are fixed. A model change requires a new algorithm/model version and explicit re-enrollment or a controlled migration; never compare templates from incompatible versions.
- Keep non-secret lookup metadata (format/model versions, key reference, lifecycle timestamps) separate from the encrypted payload. Never return payloads from application APIs or put them in logs, traces, analytics, or error reports.
- Template acceptance and matching remain blocked until the candidate passes local-device, licensing/provenance, alignment, and demographic evaluation. Verification is intended to be 1:1 against the student identified by the attendance flow; do not use the enrollment prototype for identity matching or duplicate-face search.

### Enrollment quality policy (Phase 4)

Enrollment capture must reject frames with no face or multiple faces. A versioned quality policy must check face size/centering, pose, blur, occlusion, and lighting. The prototype currently reports face presence only; it does not measure those quality conditions. Phase 4 owns the capture prototype and must set numeric enrollment cutoffs only after supported-device evaluation. A capture fails if any required quality measure is missing or below its approved cutoff; failure feedback must be actionable and must not expose biometric measurements unnecessarily.

### Attendance matching threshold (Phase 6)

For 1:1 verification, compare only compatible, L2-normalized template versions using cosine similarity. Phase 6 owns calibration and approval of the numeric matching threshold, after Phase 4 has selected the embedding model. Use separate calibration and held-out evaluation data; report false match and false non-match rates, confidence intervals, and results across supported device and participant groups. The institution must approve the acceptable false match risk before selecting an operating point. Until a numeric threshold is approved and recorded, matching is disabled; missing or incompatible policy versions fail closed and route to the approved manual attendance process.

### Encryption and access

Use envelope encryption at rest: encrypt each template payload with a fresh data-encryption key using an authenticated encryption mode, then wrap that key with a deployment-managed KMS/HSM key. Persist ciphertext, nonce, authentication tag, algorithm/version, and opaque key reference. Keep the wrapping key outside PostgreSQL and application configuration files. Only the dedicated matching service may request decryption; enrollment, admin, and general API processes may write ciphertext and metadata but may not decrypt templates. All service-to-service transport uses TLS.

The specific KMS/HSM provider, key rotation schedule, backup treatment, and operational recovery procedure remain undecided until hosting and security review. Do not implement persistent biometric storage before those choices and permissions are in place.

### Consent and lifecycle

Consent is a prerequisite to enrollment. Record the consent text version, student, consenting person and guardian relationship when applicable, timestamp, and capturing admin. Determine whether guardian consent is needed from a verified date of birth and institution-approved age rule; if age or guardian authority cannot be verified, do not enroll. A consent withdrawal immediately blocks verification and queues template deletion. Delete templates on withdrawal, graduation, or student withdrawal. Re-enrollment revokes the previous template before a replacement becomes active. Retain no raw image or video after the live browser session.

Proposed consent copy for institutional/legal review:

> We are asking permission to use a face template to help verify attendance. During guided enrollment, the camera is used to check face position and capture quality. The camera image is processed for this purpose and is not kept. If enrollment is completed, an encrypted face template is stored and used only for attendance verification. You may withdraw consent by contacting the school office; withdrawal disables verification and starts deletion of the template. Attendance can be recorded using the school's approved alternative process while consent is absent or withdrawn. For a student who requires guardian consent, the authorized guardian must give permission before capture.

This wording is a draft, not approved legal or privacy-policy language. The institution must approve the age rule, guardian verification method, withdrawal channel, alternative attendance procedure, backup deletion schedule, and final notice before production enrollment.

## Context

Mobile browsers must support enrollment without native apps. The prototype uses MediaPipe Face Landmarker to show local landmarks, and the first user-reported trial observed tracking with glasses and minimum ambient lighting but not in complete darkness. This is a limited observation, not evidence of demographic accuracy, quality scoring, liveness, or identity matching.

Biometric data is sensitive. The design therefore separates local capture guidance from identity recognition, minimizes retained data, blocks matching until model-specific validation, and limits decryption to the matching service.

## Consequences and open items

- Complete the supported browser/device and accessibility review before accepting the capture component for production.
- Phase 4 must validate the selected local embedding candidate, confirm its licensing/provenance, implement and validate face alignment, fix vector dimensions, and set enrollment quality gates using the supported-device prototype.
- Phase 6 must calibrate and approve the numeric attendance similarity threshold using representative held-out evaluation data.
- Review the consent draft and lifecycle choices with the institution and qualified privacy/legal reviewers.
- Select a KMS/HSM provider and approve key rotation, backup deletion, recovery, and service permissions before adding template persistence.
- Do not claim liveness detection. Any liveness mechanism requires separate evaluation and an explicit threat model.
