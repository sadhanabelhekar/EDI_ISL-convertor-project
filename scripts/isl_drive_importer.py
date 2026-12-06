
"""Selective importer for the public ISLRTC 300 Google Drive collection."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import requests
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

# Official collection folder discovered through the Drive API.
FOLDER_ID = "1E717e-j8hy1DEByZnfPVLHSPj4vHPSBC"

OUTPUT_DIR = PROJECT_ROOT / "data" / "isl_dictionary_raw" / "ISLRTC_300"
MANIFEST_PATH = OUTPUT_DIR / "manifest.json"


def load_api_key() -> str:
    """Read the API key from the root .env without extra packages."""
    key = os.environ.get("GOOGLE_DRIVE_API_KEY")

    if not key:
        env_path = PROJECT_ROOT / ".env"

        if env_path.exists():
            for line in env_path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if line.startswith("GOOGLE_DRIVE_API_KEY="):
                    key = line.split("=", 1)[1].strip().strip('"').strip("'")
                    break

    if not key:
        raise RuntimeError(
            "GOOGLE_DRIVE_API_KEY was not found. Check your root .env file."
        )

    return key


def drive_request(url: str, params: dict) -> dict:
    """Make a Google Drive API request with retries."""
    for attempt in range(3):
        try:
            response = requests.get(
                url,
                params=params,
                timeout=(15, 90),
                headers={"User-Agent": "SignBridge-ISL-Importer/1.0"},
            )
            response.raise_for_status()
            return response.json()

        except requests.RequestException as exc:
            if attempt == 2:
                raise RuntimeError(
                    f"Google Drive request failed: {exc}"
                ) from exc

            print(f"Connection attempt {attempt + 1} failed. Retrying...")
            time.sleep(2 ** attempt)

    raise RuntimeError("Could not connect to Google Drive.")


def list_videos(api_key: str) -> list[dict]:
    """List every MP4 directly inside the ISLRTC 300 folder."""
    videos = []
    page_token = None

    while True:
        params = {
            "key": api_key,
            "q": f"'{FOLDER_ID}' in parents and trashed=false",
            "pageSize": 1000,
            "orderBy": "name",
            "fields": "nextPageToken,files(id,name,mimeType,size)",
        }

        if page_token:
            params["pageToken"] = page_token

        result = drive_request(
            "https://www.googleapis.com/drive/v3/files",
            params,
        )

        videos.extend(
            item for item in result.get("files", [])
            if item.get("mimeType") == "video/mp4"
        )

        page_token = result.get("nextPageToken")
        if not page_token:
            break

    return sorted(videos, key=lambda item: item["name"].lower())


def download_video(video: dict, api_key: str) -> Path:
    """Download one explicitly selected video."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    filename = safe_filename(video["name"])
    destination = OUTPUT_DIR / filename

    if destination.exists():
        print(f"Already downloaded, skipping: {filename}")
        return destination

    url = (
        f"https://www.googleapis.com/drive/v3/files/{video['id']}"
    )
    params = {"alt": "media", "key": api_key}
    temporary_path = destination.with_suffix(destination.suffix + ".part")

    print(f"Downloading: {filename}")

    try:
        with requests.get(
            url,
            params=params,
            stream=True,
            timeout=(15, 180),
            headers={"User-Agent": "SignBridge-ISL-Importer/1.0"},
        ) as response:
            response.raise_for_status()

            with temporary_path.open("wb") as output:
                for chunk in response.iter_content(chunk_size=1024 * 1024):
                    if chunk:
                        output.write(chunk)

        temporary_path.replace(destination)

    except Exception:
        temporary_path.unlink(missing_ok=True)
        raise

    actual_size = destination.stat().st_size
    expected_size = int(video.get("size", 0))

    if expected_size and actual_size != expected_size:
        destination.unlink(missing_ok=True)
        raise RuntimeError(
            f"Size mismatch for {filename}: "
            f"expected {expected_size}, received {actual_size}"
        )

    print(f"Saved: {destination}")
    print(f"Size: {actual_size / (1024 * 1024):.2f} MB")

    return destination


def safe_filename(name: str) -> str:
    """Prevent a Drive filename from creating folders or unsafe paths."""
    name = Path(name).name
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name)



def save_manifest(videos: list[dict]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    manifest = {
        "source": "ISLRTC 300 Google Drive collection",
        "folder_id": FOLDER_ID,
        "videos": videos,
    }

    MANIFEST_PATH.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print(f"\nManifest saved: {MANIFEST_PATH}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Browse and selectively import ISL dictionary videos."
    )

    parser.add_argument(
        "--list",
        action="store_true",
        help="List available dictionary videos.",
    )

    parser.add_argument(
        "--download",
        nargs="+",
        metavar="FILENAME",
        help="Download only the specified filenames.",
    )

    args = parser.parse_args()

    try:
        api_key = load_api_key()

        print("Connecting to the ISLRTC 300 dictionary...")
        videos = list_videos(api_key)

        print(f"\nFound {len(videos)} MP4 videos.")

        save_manifest(videos)

        if args.download:
            available = {video["name"]: video for video in videos}

            for filename in args.download:
                if filename not in available:
                    print(f"Not found in collection: {filename}")
                    continue

                download_video(available[filename], api_key)

        else:
            print("\nFirst 30 available videos:")
            for video in videos[:30]:
                size_mb = int(video.get("size", 0)) / (1024 * 1024)
                print(f"  {video['name']}  ({size_mb:.2f} MB)")

            print("\nTo download selected videos, use:")
            print(
                'python scripts/isl_drive_importer.py '
                '--download "Abandonment.mp4"'
            )

    except Exception as exc:
        print(f"\nERROR: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
