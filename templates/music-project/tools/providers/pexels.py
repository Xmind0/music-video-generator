from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

from .base import VideoProvider


def run(cmd: list[str]) -> str:
    proc = subprocess.run(
        cmd,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"{' '.join(cmd)} failed:\n{proc.stderr.strip()}")
    return proc.stdout


def find_pexels_binary(project: Path) -> str:
    configured = os.environ.get("PEXELS_CLI_PATH")
    if configured:
        path = Path(configured).expanduser()
        if path.is_file():
            return str(path)
        raise RuntimeError(f"PEXELS_CLI_PATH does not point to a file: {path}")

    binary_name = "pexels.exe" if os.name == "nt" else "pexels"
    for parent in [project, *project.parents]:
        bundled = parent / ".tools" / "bin" / binary_name
        if bundled.is_file():
            return str(bundled)

    system_binary = shutil.which("pexels")
    if system_binary:
        return system_binary

    raise RuntimeError(
        "Pexels CLI was not found. Run `npm run setup` in the music-video-generator root "
        "or set PEXELS_CLI_PATH."
    )


def best_file(video: dict[str, Any], preview: bool = False) -> dict[str, Any] | None:
    files = [item for item in video.get("video_files", []) if item.get("file_type") == "video/mp4"]
    if not files:
        return None

    def score(item: dict[str, Any]) -> tuple[int, ...]:
        width = int(item.get("width") or 0)
        height = int(item.get("height") or 0)
        size = int(item.get("size") or 0)
        if preview:
            return (
                1 if max(width, height) <= 1280 else 0,
                1 if width >= height else 0,
                -size if size else 0,
                -max(width, height),
            )
        return (
            1 if width >= height else 0,
            1 if item.get("quality") == "hd" else 0,
            1 if 0 < size <= 35_000_000 else 0,
            1 if 1080 <= height <= 1440 or 1080 <= width <= 1920 else 0,
            width * height,
        )

    return sorted(files, key=score, reverse=True)[0]


class PexelsVideoProvider(VideoProvider):
    id = "pexels"

    def search(self, query: str, limit: int) -> list[dict[str, Any]]:
        binary = find_pexels_binary(self.project)
        common = [
            binary,
            "--json",
            "--fields",
            "@all",
            "--per-page",
            str(min(max(limit, 1), 80)),
            "videos",
            "search",
        ]
        try:
            raw = run([*common, query])
        except RuntimeError as positional_error:
            try:
                raw = run([*common, "-q", query])
            except RuntimeError:
                raise positional_error
        payload = json.loads(raw)
        videos = payload.get("data", payload.get("videos", []))
        candidates = []
        for video in videos:
            download = best_file(video)
            preview = best_file(video, preview=True)
            if not download or not download.get("link"):
                continue
            source_url = str(video.get("url") or "")
            candidates.append(
                {
                    "id": str(video.get("id")),
                    "provider": self.id,
                    "title": source_url.rstrip("/").split("/")[-1].replace("-", " ")
                    or f"Pexels video {video.get('id')}",
                    "preview_url": str((preview or download).get("link") or ""),
                    "source_url": source_url,
                    "download_url": str(download.get("link")),
                    "thumbnail_url": str(video.get("image") or ""),
                    "duration": max(0.001, float(video.get("duration") or 0.001)),
                    "width": max(1, int(video.get("width") or download.get("width") or 1)),
                    "height": max(1, int(video.get("height") or download.get("height") or 1)),
                    "author": str(video.get("user", {}).get("name") or ""),
                    "license": "Pexels License",
                    "quality": f"{download.get('quality')} {download.get('width')}x{download.get('height')}",
                    "preview_quality": (
                        f"{preview.get('quality')} {preview.get('width')}x{preview.get('height')}"
                        if preview
                        else ""
                    ),
                }
            )
        return candidates
