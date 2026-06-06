from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any


class VideoProvider(ABC):
    id: str

    def __init__(self, project: Path, options: dict[str, Any] | None = None) -> None:
        self.project = project
        self.options = options or {}

    @abstractmethod
    def search(self, query: str, limit: int) -> list[dict[str, Any]]:
        raise NotImplementedError

    def validate(self, candidate: dict[str, Any]) -> list[str]:
        errors = []
        for field in ("id", "provider", "title", "download_url", "license"):
            if not candidate.get(field):
                errors.append(f"{self.id} candidate is missing {field}")
        return errors
