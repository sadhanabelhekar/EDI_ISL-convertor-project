import os
import numpy as np

SEQUENCE_DIR = "models/sequence_data"

files = [f for f in os.listdir(SEQUENCE_DIR) if f.endswith(".npy")]
print(f"Checking {len(files)} sequence files...\n")

all_zero_seqs = 0
frame_zero_fractions = []

for fname in files:
    seq = np.load(os.path.join(SEQUENCE_DIR, fname))
    # a frame counts as "zero" if all 63 values are 0
    zero_frames = np.sum(np.all(seq == 0, axis=1))
    total_frames = seq.shape[0]
    frame_zero_fractions.append(zero_frames / total_frames)

    if zero_frames == total_frames:
        all_zero_seqs += 1

frame_zero_fractions = np.array(frame_zero_fractions)

print(f"Sequences that are ENTIRELY zero (no hand ever detected): {all_zero_seqs} / {len(files)}")
print(f"Average fraction of zero frames per sequence: {frame_zero_fractions.mean()*100:.1f}%")
print(f"Sequences with >50% zero frames: {np.sum(frame_zero_fractions > 0.5)} / {len(files)}")
print(f"Sequences with >80% zero frames: {np.sum(frame_zero_fractions > 0.8)} / {len(files)}")