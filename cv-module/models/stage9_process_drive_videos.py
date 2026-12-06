
"""Process selected ISLRTC videos from Google Drive into multimodal features.

Downloads one video temporarily, extracts hand + face + pose features,
saves the recording in the existing multimodal dataset format, and
removes the temporary video.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import tempfile
from pathlib import Path

import cv2
import requests

# Make project modules importable when this script is run directly.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT_ROOT))
sys.path.insert(0, str(PROJECT_ROOT / "cv-module"))

from scripts import isl_drive_importer
from cv_service.multimodal_landmarks import MultimodalLandmarkExtractor
from cv_service.multimodal_dataset_collector import MultimodalDatasetCollector
from shared.config import MULTIMODAL_WORDS_DIR


def fetch_video_to_temp(video: dict, api_key: str, temp_path: Path) -> None:
    """Fetch one Drive video into a temporary MP4 file."""
    url = (
        "https://www.googleapis.com/drive/v3/files/"
        f"{video['id']}"
    )

    print(f"Fetching temporarily: {video['name']}")

    try:
        with requests.get(
            url,
            params={"alt": "media", "key": api_key},
            stream=True,
            timeout=(15, 180),
            headers={"User-Agent": "SignBridge-ISL-Processor/1.0"},
        ) as response:
            response.raise_for_status()

            with temp_path.open("wb") as output:
                for chunk in response.iter_content(
                    chunk_size=1024 * 1024
                ):
                    if chunk:
                        output.write(chunk)

        expected_size = int(video.get("size", 0))
        actual_size = temp_path.stat().st_size

        if expected_size and actual_size != expected_size:
            raise RuntimeError(
                f"Video size mismatch: expected {expected_size} bytes, "
                f"received {actual_size} bytes."
            )

        print(f"Temporary video ready: {actual_size / (1024 * 1024):.2f} MB")

    except Exception:
        temp_path.unlink(missing_ok=True)
        raise


def read_sampled_frames(
    video_path: Path,
    max_frames: int = 60,
) -> tuple[list, dict]:
    """Read a limited number of evenly sampled BGR frames."""
    if max_frames < 1:
        raise ValueError("--max-frames must be at least 1.")

    cap = cv2.VideoCapture(str(video_path))

    if not cap.isOpened():
        raise RuntimeError("OpenCV could not open the downloaded video.")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = float(cap.get(cv2.CAP_PROP_FPS))

    if total_frames > 0:
        stride = max(1, math.ceil(total_frames / max_frames))
    else:
        # Fallback for videos without a reported frame count.
        stride = 5

    frames = []
    frame_index = 0

    try:
        while len(frames) < max_frames:
            success, frame = cap.read()

            if not success:
                break

            if frame_index % stride == 0:
                frames.append(frame)

            frame_index += 1

    finally:
        cap.release()

    if not frames:
        raise RuntimeError("No readable frames were found in the video.")

    sampling_info = {
        "video_total_frames_reported": total_frames,
        "video_fps": fps,
        "sampling_stride": stride,
        "sampled_frames": len(frames),
        "max_frames": max_frames,
    }

    print(
        f"Read {len(frames)} frames "
        f"(reported video frames: {total_frames})."
    )

    return frames, sampling_info


def process_video(
    video: dict,
    api_key: str,
    max_frames: int,
) -> dict:
    """Process one Drive video and save its multimodal word take."""
    with tempfile.TemporaryDirectory(prefix="signbridge_") as temp_dir:
        temp_video = Path(temp_dir) / "selected_video.mp4"

        try:
            fetch_video_to_temp(video, api_key, temp_video)

            frames, sampling_info = read_sampled_frames(
                temp_video,
                max_frames=max_frames,
            )

            print("Initializing multimodal landmark extractor...")
            extractor = MultimodalLandmarkExtractor()
            collector = MultimodalDatasetCollector(extractor)

            label = Path(video["name"]).stem

            print(f"Extracting multimodal features for: {label}")

            result = collector.record_word_frames(
                label=label,
                frames=frames,
                signer="ISLRTC_dictionary",
            )

            # Add source information without changing the trainer's format.
            metadata_path = (
                MULTIMODAL_WORDS_DIR
                / result["label"]
                / f"{result['take_id']}.json"
            )

            with metadata_path.open("r", encoding="utf-8") as file:
                metadata = json.load(file)

            metadata["source"] = "ISLRTC Google Drive"
            metadata["drive_file_id"] = video["id"]
            metadata["drive_filename"] = video["name"]
            metadata["drive_folder_id"] = isl_drive_importer.FOLDER_ID
            metadata["sampling"] = sampling_info

            with metadata_path.open("w", encoding="utf-8") as file:
                json.dump(metadata, file, indent=2, ensure_ascii=False)

            result["source"] = metadata["source"]
            result["drive_filename"] = video["name"]
            result["metadata_path"] = str(metadata_path)

            print("\nProcessing successful!")
            print(f"Label: {result['label']}")
            print(f"Frames saved: {result['frames_saved']}")
            print(f"Feature dimension: {result['feature_dim']}")
            print(f"Features: {MULTIMODAL_WORDS_DIR / result['label']}")
            print(f"Metadata: {metadata_path}")

            return result

        finally:
            # TemporaryDirectory removes the raw MP4 automatically.
            print("\nTemporary video cleanup completed.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Process ISLRTC Google Drive videos into multimodal data."
    )

    parser.add_argument(
        "--list",
        action="store_true",
        help="List available Drive videos.",
    )

    parser.add_argument(
        "--process",
        metavar="FILENAME",
        help="Process exactly one video by its Drive filename.",
    )

    parser.add_argument(
        "--max-frames",
        type=int,
        default=60,
        help="Maximum frames sampled from the video (default: 60).",
    )

    args = parser.parse_args()

    if not args.list and not args.process:
        parser.error("Use either --list or --process FILENAME.")

    try:
        api_key = isl_drive_importer.load_api_key()

        print("Connecting to the ISLRTC Google Drive collection...")
        videos = isl_drive_importer.list_videos(api_key)

        print(f"Found {len(videos)} MP4 videos.")

        if args.list:
            for video in videos:
                size_mb = int(video.get("size", 0)) / (1024 * 1024)
                print(f"  {video['name']} ({size_mb:.2f} MB)")
            return

        available = {
            video["name"]: video
            for video in videos
        }

        if args.process not in available:
            raise ValueError(
                f"Video not found: {args.process}\n"
                "Use --list to see the exact available filenames."
            )

        result = process_video(
            video=available[args.process],
            api_key=api_key,
            max_frames=args.max_frames,
        )

        print("\nResult:")
        print(json.dumps(result, indent=2, ensure_ascii=False))

    except Exception as exc:
        print(f"\nERROR: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
