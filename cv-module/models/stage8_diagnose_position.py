import json
import os
import numpy as np

SEQUENCE_DIR = "models/sequence_data"

with open(os.path.join(SEQUENCE_DIR, "labels.json"), "r", encoding="utf-8") as f:
    labels_map = json.load(f)

# group files by sentence
by_sentence = {}
for filename, sentence in labels_map.items():
    by_sentence.setdefault(sentence, []).append(filename)

# pick one sentence with several takes
sentence = "are you free today"
files = by_sentence[sentence]
print(f"Checking '{sentence}' ({len(files)} takes)\n")

wrist_x_per_take = []
wrist_y_per_take = []

for fname in files:
    seq = np.load(os.path.join(SEQUENCE_DIR, fname))
    # landmark 0 = wrist; first 2 values of each frame's 63 = x, y of wrist
    nonzero_frames = seq[np.any(seq != 0, axis=1)]
    if len(nonzero_frames) == 0:
        continue
    avg_wrist_x = nonzero_frames[:, 0].mean()
    avg_wrist_y = nonzero_frames[:, 1].mean()
    wrist_x_per_take.append(avg_wrist_x)
    wrist_y_per_take.append(avg_wrist_y)
    print(f"{fname}: avg wrist x={avg_wrist_x:.3f}, y={avg_wrist_y:.3f}")

print(f"\nWrist X range across takes: {min(wrist_x_per_take):.3f} to {max(wrist_x_per_take):.3f}")
print(f"Wrist Y range across takes: {min(wrist_y_per_take):.3f} to {max(wrist_y_per_take):.3f}")