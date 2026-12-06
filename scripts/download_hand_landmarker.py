"""Download the official MediaPipe Hand Landmarker task asset.

Run once after installing Python. The model is stored locally and is not a
Python package dependency.
"""
from __future__ import annotations

import sys
import urllib.request
from pathlib import Path

URL = (
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
    "hand_landmarker/float16/1/hand_landmarker.task"
)
PROJECT_ROOT = Path(__file__).resolve().parents[1]
DESTINATION = PROJECT_ROOT / "cv-module" / "models" / "hand_landmarker.task"
MINIMUM_BYTES = 1_000_000


def main() -> int:
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    temporary = DESTINATION.with_suffix(".task.download")
    print(f"Downloading MediaPipe Hand Landmarker model to: {DESTINATION}")
    try:
        request = urllib.request.Request(
            URL, headers={"User-Agent": "SignBridge-model-setup/1.0"}
        )
        with urllib.request.urlopen(request, timeout=60) as response, temporary.open("wb") as output:
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                output.write(chunk)
        size = temporary.stat().st_size
        if size < MINIMUM_BYTES:
            raise RuntimeError(
                f"Downloaded file is only {size} bytes; expected a model asset. "
                "Check the network connection and official model URL."
            )
        temporary.replace(DESTINATION)
        print(f"Model ready ({size:,} bytes).")
        return 0
    except Exception as exc:
        temporary.unlink(missing_ok=True)
        print(f"Model download failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
