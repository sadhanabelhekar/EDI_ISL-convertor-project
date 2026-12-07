import sys, json, re
from pathlib import Path

ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / "cv-module"))

from cv_service.multimodal_landmarks import MultimodalLandmarkExtractor
from cv_service.multimodal_dataset_collector import MultimodalDatasetCollector
from shared.config import MULTIMODAL_WORDS_DIR

# Reuse the existing frame reader from the original pipeline
from importlib.util import spec_from_file_location, module_from_spec
source = ROOT / "cv-module" / "models" / "stage9_process_drive_videos.py"
spec = spec_from_file_location("stage9_local", source)
module = module_from_spec(spec)
spec.loader.exec_module(module)

video = ROOT / "data" / "isl_dictionary_raw" / "ISLRTC_300" / "Abandonment.mp4"
if not video.is_file():
    raise FileNotFoundError(video)

label = re.sub(r"[^a-zA-Z0-9_-]+", "_", video.stem).strip("_")[:80]
label_dir = MULTIMODAL_WORDS_DIR / label
label_dir.mkdir(parents=True, exist_ok=True)

for meta_file in label_dir.glob("*.json"):
    try:
        old = json.loads(meta_file.read_text(encoding="utf-8"))
        if old.get("local_filename") == video.name:
            raise RuntimeError("This local video has already been processed. Not creating a duplicate take.")
    except json.JSONDecodeError:
        continue

extractor = None
try:
    print("Reading local video:", video.name)
    frames, sampling = module.read_sampled_frames(video, max_frames=60)
    print("Initializing hand + face + pose extraction...")
    extractor = MultimodalLandmarkExtractor()
    collector = MultimodalDatasetCollector(extractor)
    result = collector.record_word_frames(label=label, frames=frames, signer="unknown")

    metadata_path = MULTIMODAL_WORDS_DIR / result["label"] / f'{result["take_id"]}.json'
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    metadata["source"] = "Local ISLRTC video"
    metadata["local_filename"] = video.name
    metadata["sampling"] = sampling
    metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\nLOCAL MULTIMODAL EXTRACTION SUCCESSFUL")
    print("Label:", result["label"])
    print("Frames saved:", result["frames_saved"])
    print("Feature dimension:", result["feature_dim"])
    print("Metadata:", metadata_path)
finally:
    if extractor is not None:
        extractor.close()
