"""Download the pinned Intel Open Model Zoo 2023.0 FP16 embedding model."""
from hashlib import sha384
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent / "models" / "face-reidentification-retail-0095"
BASE = "https://storage.openvinotoolkit.org/repositories/open_model_zoo/2023.0/models_bin/1/face-reidentification-retail-0095/FP16"
FILES = {
    "face-reidentification-retail-0095.xml": (350427, "689fb39e94bbd0d22cfeeb9292d0b91ac753424a7ee2c0555070e4038a00bfcaad473b47303012b9a393027dbad0dbce"),
    "face-reidentification-retail-0095.bin": (2213628, "6d51703e854509dafdab9dfc6b932136d301d95be6d52c9c23b5a4f5de1ffec80e8d38b87e0e9556ad36f0dded1588ed"),
}

ROOT.mkdir(parents=True, exist_ok=True)
for name, (expected_size, expected_hash) in FILES.items():
    target = ROOT / name
    if target.exists():
        payload = target.read_bytes()
    else:
        print(f"Downloading pinned model file: {name}")
        with urlopen(f"{BASE}/{name}", timeout=60) as response:
            payload = response.read()
        target.write_bytes(payload)
    actual_hash = sha384(payload).hexdigest()
    if len(payload) != expected_size or actual_hash != expected_hash:
        target.unlink(missing_ok=True)
        raise SystemExit(f"Checksum or size mismatch for {name}; removed the invalid file")
    print(f"Verified {name} ({len(payload)} bytes, SHA-384 {actual_hash})")
