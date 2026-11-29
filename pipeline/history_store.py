"""Thread-safe JSON persistence for translation history."""

from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from shared.config import HISTORY_FILE_PATH


class HistoryStore:
    """Stores translated ISL -> English entries on disk."""

    def __init__(self, file_path: Path = HISTORY_FILE_PATH) -> None:
        self.file_path = file_path
        self._lock = threading.Lock()
        self.file_path.parent.mkdir(parents=True, exist_ok=True)
        if not self.file_path.exists():
            self._write_items([])

    def _read_items(self) -> list[dict[str, Any]]:
        if not self.file_path.exists():
            return []
        try:
            with open(self.file_path, "r", encoding="utf-8") as fh:
                data = json.load(fh)
            return data if isinstance(data, list) else []
        except Exception:
            return []

    def _write_items(self, items: list[dict[str, Any]]) -> None:
        with open(self.file_path, "w", encoding="utf-8") as fh:
            json.dump(items, fh, indent=2, ensure_ascii=False)

    def get_all(self) -> list[dict[str, Any]]:
        with self._lock:
            items = self._read_items()
            return list(reversed(items))

    def add_entry(
        self,
        gloss_sequence: list[str],
        text: str,
        source: str = "web",
    ) -> dict[str, Any]:
        now = datetime.now().astimezone()
        entry = {
            "id": f"tr_{now.strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:4]}",
            "timestamp": now.isoformat(timespec="seconds"),
            "gloss_sequence": list(gloss_sequence),
            "text": text,
            "source": source,
        }
        with self._lock:
            items = self._read_items()
            items.append(entry)
            self._write_items(items)
        return entry

    def clear(self) -> None:
        with self._lock:
            self._write_items([])
