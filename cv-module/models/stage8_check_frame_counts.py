import json
from collections import defaultdict

with open("../data/dataset_index.json", "r", encoding="utf-8") as f:
    index = json.load(f)

counts = []
for sent in index["sentence_level_data"]:
    takes = defaultdict(int)
    for path in sent["frame_paths"]:
        parts = path.replace("\\", "/").split("/")
        takes[parts[-2]] += 1
    counts.extend(takes.values())

counts.sort()
n = len(counts)
over = sum(1 for c in counts if c > 20)
extra = sum(c - 20 for c in counts if c > 20)

print(f"Total takes: {n}")
print(f"Shortest take: {counts[0]} frames")
print(f"Median take: {counts[n // 2]} frames")
print(f"Longest take: {counts[-1]} frames")
print(f"Takes longer than 20 frames (we cut these): {over} / {n} ({over / n * 100:.0f}%)")
print(f"Average frames thrown away per long take: {extra / max(over, 1):.0f}")
