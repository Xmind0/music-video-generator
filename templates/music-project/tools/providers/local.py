from __future__ import annotations

import hashlib
import subprocess
from pathlib import Path
from typing import Any

from .base import VideoProvider


class LocalVideoProvider(VideoProvider):
    id = "local"

    def _directory(self) -> Path:
        value = str(self.options.get("directory") or "local-videos")
        path = Path(value).expanduser()
        return path if path.is_absolute() else self.project / path

    def _probe(self, file_path: Path) -> tuple[float, int, int]:
        proc = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height:format=duration",
                "-of",
                "default=noprint_wrappers=1",
                str(file_path),
            ],
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=False,
        )
        values = {}
        for line in proc.stdout.splitlines():
            if "=" in line:
                key, value = line.split("=", 1)
                values[key] = value
        return (
            max(0.001, float(values.get("duration") or 0.001)),
            max(1, int(values.get("width") or 1)),
            max(1, int(values.get("height") or 1)),
        )

    def search(self, query: str, limit: int) -> list[dict[str, Any]]:
        directory = self._directory()
        if not directory.exists():
            return []
        query_words = {word.lower() for word in query.split() if len(word) > 2}
        files = [
            path
            for path in directory.rglob("*")
            if path.is_file() and path.suffix.lower() in {".mp4", ".mov", ".m4v", ".webm"}
        ]
        files.sort(
            key=lambda path: (
                -len(query_words & set(path.stem.lower().replace("-", " ").split())),
                path.name.lower(),
            )
        )
        candidates = []
        for file_path in files[:limit]:
            duration, width, height = self._probe(file_path)
            candidate_id = hashlib.sha1(str(file_path.resolve()).encode()).hexdigest()[:16]
            file_url = file_path.resolve().as_uri()
            candidates.append(
                {
                    "id": candidate_id,
                    "provider": self.id,
                    "title": file_path.stem.replace("-", " ").replace("_", " "),
                    "preview_url": file_url,
                    "source_url": file_url,
                    "download_url": str(file_path.resolve()),
                    "thumbnail_url": "",
                    "duration": duration,
                    "width": width,
                    "height": height,
                    "author": "Local library",
                    "license": "User-provided",
                    "quality": f"local {width}x{height}",
                    "preview_quality": f"local {width}x{height}",
                }
            )
        return candidates
