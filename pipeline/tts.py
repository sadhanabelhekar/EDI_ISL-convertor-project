"""Thread-safe offline Text-to-Speech service using pyttsx3."""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import threading
from typing import Any


class TTSService:
    """Manages non-blocking speech synthesis with immediate stop support."""

    def __init__(self, python_executable: str | None = None) -> None:
        self._python = python_executable or sys.executable
        self._lock = threading.Lock()
        self._proc: subprocess.Popen[str] | None = None
        self._last_text: str = ""

    def is_speaking(self) -> bool:
        with self._lock:
            return self._proc is not None and self._proc.poll() is None

    def speak(self, text: str) -> dict[str, Any]:
        """Speak the given English sentence asynchronously."""
        cleaned = (text or "").strip()
        if not cleaned:
            raise ValueError("Cannot speak an empty sentence.")

        self.stop()

        script = (
            "import sys, pyttsx3; "
            "engine = pyttsx3.init(); "
            "engine.setProperty('rate', 165); "
            "engine.say(sys.argv[1]); "
            "engine.runAndWait()"
        )

        with self._lock:
            try:
                self._proc = subprocess.Popen(
                    [self._python, "-c", script, cleaned],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                )
                self._last_text = cleaned
            except Exception as exc:
                self._proc = None
                raise RuntimeError(f"Failed to start TTS engine: {exc}") from exc

        return {
            "success": True,
            "speaking": True,
            "text": cleaned,
            "engine": "pyttsx3",
        }

    def stop(self) -> dict[str, Any]:
        """Stop any active speech synthesis immediately."""
        with self._lock:
            if self._proc is not None and self._proc.poll() is None:
                try:
                    self._proc.terminate()
                    self._proc.wait(timeout=2)
                except Exception:
                    self._proc.kill()
            self._proc = None
        return {"success": True, "speaking": False}

    def synthesize_wav(self, text: str) -> bytes:
        """Synthesize the given English sentence to WAV bytes without local playback."""
        cleaned = (text or "").strip()
        if not cleaned:
            raise ValueError("Cannot speak an empty sentence.")

        fd, tmp_path = tempfile.mkstemp(suffix=".wav")
        os.close(fd)
        script = (
            "import sys, pyttsx3; "
            "engine = pyttsx3.init(); "
            "engine.setProperty('rate', 165); "
            "engine.save_to_file(sys.argv[1], sys.argv[2]); "
            "engine.runAndWait()"
        )
        try:
            proc = subprocess.run(
                [self._python, "-c", script, cleaned, tmp_path],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if proc.returncode != 0:
                err_msg = (proc.stderr or proc.stdout or f"exit code {proc.returncode}").strip()
                raise RuntimeError(f"WAV synthesis failed: {err_msg}")
            if not os.path.exists(tmp_path):
                raise RuntimeError("WAV synthesis did not produce an output file.")
            with open(tmp_path, "rb") as fh:
                wav_bytes = fh.read()
            if not wav_bytes:
                raise RuntimeError("WAV synthesis produced empty audio.")
            return wav_bytes
        except subprocess.TimeoutExpired as exc:
            raise RuntimeError("WAV synthesis timed out.") from exc
        finally:
            try:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
            except OSError:
                pass
