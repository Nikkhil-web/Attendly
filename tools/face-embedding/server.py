"""Loopback-only OpenVINO face embedding sidecar. Never stores submitted crops."""
import os
import secrets
from pathlib import Path

import cv2
import numpy as np
import openvino as ov
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

BASE = Path(__file__).resolve().parent
MODEL = BASE / "models" / "face-reidentification-retail-0095" / "face-reidentification-retail-0095.xml"
TOKEN = os.environ.get("ATTENDLY_FACE_SIDECAR_TOKEN", "")
if len(TOKEN) < 32:
    raise RuntimeError("Set ATTENDLY_FACE_SIDECAR_TOKEN to a random value of at least 32 characters")
if not MODEL.is_file():
    raise RuntimeError("Model is missing. Run: python download_model.py")

core = ov.Core()
model = core.read_model(MODEL)
compiled = core.compile_model(model, "CPU")
input_port = compiled.input(0)
output_port = compiled.output(0)

app = FastAPI(title="Attendly local face embedding sidecar", docs_url=None, redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


class CropRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    cropPngBase64: str = Field(min_length=100, max_length=400_000)


def authorize(value: str | None) -> None:
    scheme, _, supplied = (value or "").partition(" ")
    if scheme.lower() != "bearer" or not secrets.compare_digest(supplied, TOKEN):
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.get("/health")
def health(authorization: str | None = Header(default=None)):
    authorize(authorization)
    return {"ready": True, "model": "intel-face-reidentification-retail-0095", "version": "2023.0"}


@app.post("/embed")
def embed(body: CropRequest, authorization: str | None = Header(default=None)):
    authorize(authorization)
    import base64

    encoded = body.cropPngBase64
    if not encoded.startswith("data:image/png;base64,"):
        raise HTTPException(status_code=400, detail="Expected an aligned PNG face crop")
    try:
        raw = base64.b64decode(encoded.partition(",")[2], validate=True)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Invalid crop encoding") from None
    if len(raw) > 300_000:
        raise HTTPException(status_code=413, detail="Crop is too large")
    image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None or image.shape != (128, 128, 3):
        raise HTTPException(status_code=400, detail="Crop must be exactly 128 by 128 pixels")
    # Open Model Zoo expects BGR, NCHW, float values in the 0..255 pixel range.
    tensor = np.transpose(image.astype(np.float32), (2, 0, 1))[None, ...]
    vector = np.asarray(compiled({input_port: tensor})[output_port], dtype=np.float32).reshape(-1)
    norm = float(np.linalg.norm(vector))
    if vector.size != 256 or not np.isfinite(vector).all() or not np.isfinite(norm) or norm < 1e-12:
        raise HTTPException(status_code=500, detail="Embedding inference failed")
    vector = vector / norm
    # Do not log or retain the crop or embedding in this process.
    return {"algorithmId": "intel-face-reidentification-retail-0095", "modelVersion": "2023.0", "dimension": 256, "normalization": "l2", "embedding": vector.tolist()}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("ATTENDLY_FACE_SIDECAR_PORT", "8765")), access_log=False)
