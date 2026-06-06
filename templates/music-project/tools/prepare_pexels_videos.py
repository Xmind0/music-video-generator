#!/usr/bin/env python3
"""
Build a lyric-driven Pexels video plan and optionally download scene videos.

This script intentionally uses the locally installed `pexels` CLI for API
authentication, then downloads MP4 files with curl because some pexels CLI
builds do not expose a `videos download` subcommand.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import html as html_lib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any
import webbrowser

from providers import LocalVideoProvider, PexelsVideoProvider, VideoProvider


STOPWORDS = {
    "a",
    "already",
    "am",
    "an",
    "and",
    "are",
    "as",
    "at",
    "behind",
    "but",
    "by",
    "for",
    "from",
    "gets",
    "had",
    "has",
    "have",
    "haven",
    "i",
    "in",
    "inside",
    "is",
    "it",
    "its",
    "just",
    "me",
    "my",
    "never",
    "no",
    "not",
    "of",
    "on",
    "or",
    "safe",
    "same",
    "that",
    "the",
    "to",
    "too",
    "version",
    "was",
    "where",
    "with",
}

VISUAL_KEYWORDS = [
    ({"thermostat", "temperature", "twenty", "degrees"}, "minimal apartment thermostat"),
    ({"coffee", "mug", "morning"}, "quiet morning coffee kitchen"),
    ({"window", "sky", "rain"}, "apartment window cloudy sky"),
    ({"automated", "digital", "clockwork"}, "modern smart home interior"),
    ({"blinds", "drawn"}, "window blinds apartment"),
    ({"door", "locked"}, "closed apartment door hallway"),
    ({"sterile", "blank", "pale"}, "minimal white room"),
    ({"cage", "spinning", "place"}, "lonely person in room"),
    ({"television", "glow", "blue", "news"}, "television glow dark room"),
    ({"heart", "bloodless", "rhyme"}, "solitary person night interior"),
    ({"peace", "stagnation", "changes"}, "still empty room"),
    ({"city", "neon", "night"}, "neon city night"),
    ({"conversation", "talk", "people"}, "people talking cafe"),
]


@dataclass
class LyricLine:
    start: float | None
    text: str


def run(cmd: list[str], cwd: Path | None = None) -> str:
    proc = subprocess.run(
        cmd,
        cwd=cwd,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"{' '.join(cmd)} failed:\n{proc.stderr.strip()}")
    return proc.stdout


def parse_time(value: str) -> float:
    minutes, seconds = value.split(":", 1)
    return int(minutes) * 60 + float(seconds)


def format_time(seconds: float) -> str:
    seconds = max(0, seconds)
    minutes = int(seconds // 60)
    rest = seconds - minutes * 60
    return f"{minutes}:{rest:05.2f}"


def get_audio_duration(audio: Path) -> float | None:
    if not audio.exists():
        return None
    try:
        out = run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(audio),
            ]
        )
        return float(out.strip())
    except Exception:
        return None


def read_lyric_blocks(lyrics: Path) -> list[list[str]]:
    raw = lyrics.read_text(encoding="utf-8").strip()
    blocks: list[list[str]] = []
    for block in re.split(r"\n\s*\n", raw):
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        if lines:
            blocks.append(lines)
    return blocks


def read_lrc(lrc: Path) -> list[LyricLine]:
    if not lrc.exists():
        return []
    lines: list[LyricLine] = []
    pattern = re.compile(r"^\[(\d+:\d+(?:\.\d+)?)\]\s*(.+?)\s*$")
    for raw in lrc.read_text(encoding="utf-8").splitlines():
        match = pattern.match(raw.strip())
        if match:
            lines.append(LyricLine(parse_time(match.group(1)), match.group(2)))
    return lines


def words_for(text: str) -> list[str]:
    words = re.findall(r"[a-zA-Z][a-zA-Z']+", text.lower())
    return [word.strip("'") for word in words if word.strip("'") not in STOPWORDS and len(word) > 2]


def make_keywords(text: str) -> list[str]:
    word_set = set(words_for(text))
    keywords: list[str] = []
    for required, phrase in VISUAL_KEYWORDS:
        if word_set & required:
            keywords.append(phrase)
    counts: dict[str, int] = {}
    for word in words_for(text):
        counts[word] = counts.get(word, 0) + 1
    top = [word for word, _ in sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:4]]
    if top:
        keywords.append(" ".join(top[:3]) + " cinematic")
    keywords.extend(["lonely apartment interior", "minimal cinematic room"])
    deduped: list[str] = []
    for keyword in keywords:
        if keyword not in deduped:
            deduped.append(keyword)
    return deduped[:3]


def scene_times(blocks: list[list[str]], lrc_lines: list[LyricLine], duration: float | None) -> list[tuple[float, float]]:
    if not blocks:
        return []
    flat_count = 0
    starts: list[float] = []
    for block in blocks:
        if flat_count < len(lrc_lines) and lrc_lines[flat_count].start is not None:
            starts.append(float(lrc_lines[flat_count].start))
        elif duration:
            starts.append(duration * len(starts) / len(blocks))
        else:
            starts.append(len(starts) * 20.0)
        flat_count += len(block)

    times: list[tuple[float, float]] = []
    for index, start in enumerate(starts):
        if index == 0:
            start = 0.0
        if index + 1 < len(starts):
            end = starts[index + 1]
        elif duration:
            end = duration
        elif lrc_lines:
            end = (lrc_lines[-1].start or start) + 8
        else:
            end = start + 20
        times.append((start, max(start + 1, end)))
    return times


def build_scenes(project: Path) -> list[dict[str, Any]]:
    lyrics_path = project / "lyrics.txt"
    lrc_path = project / "lyrics.lrc"
    audio_path = project / "song.mp3"
    blocks = read_lyric_blocks(lyrics_path)
    lrc_lines = read_lrc(lrc_path)
    duration = get_audio_duration(audio_path)
    times = scene_times(blocks, lrc_lines, duration)
    scenes = []
    for index, block in enumerate(blocks, start=1):
        start, end = times[index - 1]
        text = " / ".join(block)
        scenes.append(
            {
                "id": index,
                "scene_name": f"scene-{index:02d}",
                "start": round(start, 2),
                "end": round(end, 2),
                "lyrics": text,
                "mood": [item.strip() for item in infer_mood(text).split(",")],
                "search_queries": make_keywords(text),
                "candidates": [],
            }
        )
    return scenes


def infer_mood(text: str) -> str:
    words = set(words_for(text))
    if words & {"cage", "locked", "sterile", "stagnation", "bloodless"}:
        return "restrained, isolated, emotionally muted"
    if words & {"coffee", "morning", "quiet", "familiar"}:
        return "quiet, routine, domestic"
    if words & {"television", "blue", "clockwork", "predictable"}:
        return "cool, controlled, repetitive"
    return "minimal, introspective"


def save_json(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def timestamp_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def load_project_data(project: Path) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any]]:
    project_path = project / "project.json"
    scenes_path = project / "scenes.json"
    selection_path = project / "selections" / "video.json"
    project_data = json.loads(project_path.read_text(encoding="utf-8"))
    scenes_data = json.loads(scenes_path.read_text(encoding="utf-8"))
    selection_data = json.loads(selection_path.read_text(encoding="utf-8"))
    return project_data, scenes_data, selection_data


def selection_key(selection: dict[str, Any] | None) -> str:
    if not selection or not selection.get("provider") or not selection.get("candidate_id"):
        return ""
    return f"{selection['provider']}:{selection['candidate_id']}"


def selected_key(scene_name: str, selection_data: dict[str, Any]) -> str:
    for item in selection_data.get("scenes", []):
        if item.get("scene_name") == scene_name:
            return selection_key(item)
    return ""


def best_file(video: dict[str, Any]) -> dict[str, Any] | None:
    files = [item for item in video.get("video_files", []) if item.get("file_type") == "video/mp4"]
    if not files:
        return None

    def score(item: dict[str, Any]) -> tuple[int, int, int]:
        width = int(item.get("width") or 0)
        height = int(item.get("height") or 0)
        quality = 1 if item.get("quality") == "hd" else 0
        landscape = 1 if width >= height else 0
        size = int(item.get("size") or 0)
        reasonable_size = 1 if 0 < size <= 35_000_000 else 0
        near_1080 = 1 if 1080 <= height <= 1440 or 1080 <= width <= 1920 else 0
        return (landscape, quality, reasonable_size, near_1080, width * height)

    return sorted(files, key=score, reverse=True)[0]


def preview_file(video: dict[str, Any]) -> dict[str, Any] | None:
    files = [item for item in video.get("video_files", []) if item.get("file_type") == "video/mp4"]
    if not files:
        return None

    def score(item: dict[str, Any]) -> tuple[int, int, int]:
        width = int(item.get("width") or 0)
        height = int(item.get("height") or 0)
        longest = max(width, height)
        shortest = min(width, height)
        size = int(item.get("size") or 0)
        is_landscape = 1 if width >= height else 0
        is_small = 1 if longest <= 1280 else 0
        size_score = -size if size else 0
        # Prefer tiny landscape previews; final downloads still use best_file().
        return (is_small, is_landscape, size_score, -longest, -shortest)

    return sorted(files, key=score, reverse=True)[0]


def configured_providers(project: Path, project_data: dict[str, Any]) -> list[VideoProvider]:
    providers: list[VideoProvider] = []
    provider_types = {
        "pexels": PexelsVideoProvider,
        "local": LocalVideoProvider,
    }
    configs = sorted(
        project_data.get("video_providers", []),
        key=lambda item: int(item.get("priority") or 0),
    )
    for config in configs:
        if not config.get("enabled"):
            continue
        provider_type = provider_types.get(str(config.get("id")))
        if provider_type:
            providers.append(provider_type(project, config.get("options") or {}))
    return providers


def add_candidates(
    scenes_data: dict[str, Any],
    providers: list[VideoProvider],
    limit: int,
) -> None:
    global_seen_ids: set[str] = set()
    for scene in scenes_data.get("scenes", []):
        seen_ids: set[str] = set()
        candidates: list[dict[str, Any]] = []
        keywords = scene.get("search_queries", [])
        per_keyword_cap = max(2, (limit + max(1, len(keywords)) - 1) // max(1, len(keywords)))
        for keyword in keywords:
            if len(candidates) >= limit:
                break
            added_for_keyword = 0
            per_provider_cap = max(
                1,
                (per_keyword_cap + len(providers) - 1) // len(providers),
            )
            for provider in providers:
                added_for_provider = 0
                for candidate in provider.search(keyword, max(limit, 15)):
                    candidate_key = f"{candidate['provider']}:{candidate['id']}"
                    if candidate_key in seen_ids or candidate_key in global_seen_ids:
                        continue
                    validation_errors = provider.validate(candidate)
                    if validation_errors:
                        continue
                    seen_ids.add(candidate_key)
                    global_seen_ids.add(candidate_key)
                    candidates.append(candidate)
                    added_for_keyword += 1
                    added_for_provider += 1
                    if (
                        len(candidates) >= limit
                        or added_for_keyword >= per_keyword_cap
                        or added_for_provider >= per_provider_cap
                    ):
                        break
                if len(candidates) >= limit or added_for_keyword >= per_keyword_cap:
                    break
        scene["candidates"] = candidates


def apply_selection(
    scenes_data: dict[str, Any],
    selection_data: dict[str, Any],
    selection_path: Path,
) -> int:
    selection = json.loads(selection_path.read_text(encoding="utf-8"))
    selected_by_scene = {
        item.get("scene_name"): item
        for item in selection.get("scenes", [])
    }
    updated = 0
    output = []
    for scene in scenes_data.get("scenes", []):
        scene_name = scene.get("scene_name")
        if scene_name not in selected_by_scene:
            existing = next(
                (item for item in selection_data.get("scenes", []) if item.get("scene_name") == scene_name),
                None,
            )
            if existing:
                output.append(existing)
            continue
        candidates = scene.get("candidates") or []
        requested = selected_by_scene[scene_name]
        provider = requested.get("provider")
        candidate_id = requested.get("candidate_id")
        if not provider or not candidate_id:
            output.append(
                {
                    "scene_name": scene_name,
                    "provider": None,
                    "candidate_id": None,
                    "file_path": None,
                }
            )
            updated += 1
            continue
        candidate = next(
            (
                item
                for item in candidates
                if item.get("provider") == provider and str(item.get("id")) == str(candidate_id)
            ),
            None,
        )
        if not candidate:
            raise ValueError(f"{scene_name} cannot find candidate {provider}:{candidate_id}")
        output.append(
            {
                "scene_name": scene_name,
                "provider": provider,
                "candidate_id": str(candidate_id),
                "file_path": f"videos/{scene_name}-{provider}-{candidate_id}.mp4",
            }
        )
        updated += 1
    selection_data["schema_version"] = "1.0"
    selection_data["generated_at"] = timestamp_now()
    selection_data["scenes"] = output
    return updated


def reconcile_selections(
    scenes_data: dict[str, Any],
    selection_data: dict[str, Any],
) -> None:
    scenes_by_name = {
        scene.get("scene_name"): scene
        for scene in scenes_data.get("scenes", [])
    }
    reconciled = []
    for selection in selection_data.get("scenes", []):
        scene = scenes_by_name.get(selection.get("scene_name"))
        candidate_exists = scene and any(
            item.get("provider") == selection.get("provider")
            and str(item.get("id")) == str(selection.get("candidate_id"))
            for item in scene.get("candidates", [])
        )
        if candidate_exists or not selection.get("candidate_id"):
            reconciled.append(selection)
        else:
            reconciled.append(
                {
                    "scene_name": selection.get("scene_name"),
                    "provider": None,
                    "candidate_id": None,
                    "file_path": None,
                }
            )
    selection_data["scenes"] = reconciled


def candidate_card(scene: dict[str, Any], candidate: dict[str, Any], checked_key: str) -> str:
    scene_name = html_lib.escape(str(scene.get("scene_name") or "scene"))
    candidate_id = html_lib.escape(str(candidate.get("id") or ""))
    provider = html_lib.escape(str(candidate.get("provider") or ""))
    candidate_key = f"{provider}:{candidate_id}"
    radio_id = f"{scene_name}-{provider}-{candidate_id}"
    checked = " checked" if checked_key == candidate_key else ""
    image = html_lib.escape(str(candidate.get("thumbnail_url") or ""))
    video_src = html_lib.escape(str(candidate.get("preview_url") or candidate.get("download_url") or ""))
    source_url = html_lib.escape(str(candidate.get("source_url") or "#"))
    description = html_lib.escape(str(candidate.get("title") or "Untitled video"))
    duration = html_lib.escape(str(candidate.get("duration") or "?"))
    quality = html_lib.escape(str(candidate.get("quality") or "unknown"))
    preview_quality = html_lib.escape(str(candidate.get("preview_quality") or "preview"))
    dimensions = html_lib.escape(f"{candidate.get('width') or '?'}x{candidate.get('height') or '?'}")
    author = html_lib.escape(str(candidate.get("author") or "unknown"))
    license_name = html_lib.escape(str(candidate.get("license") or "unknown"))
    return f"""
          <label class="candidate" for="{radio_id}">
            <input id="{radio_id}" type="radio" name="{scene_name}" value="{candidate_key}" data-provider="{provider}" data-candidate-id="{candidate_id}"{checked} />
            <div class="select-mark">
              <span></span>
              <strong>Selected</strong>
            </div>
            <div class="media">
              <img src="{image}" alt="{description}" loading="lazy" />
              <video muted playsinline loop preload="metadata" poster="{image}" data-src="{video_src}"></video>
              <div class="preview-state">Queued</div>
            </div>
            <div class="candidate-body">
              <div class="candidate-title">{description}</div>
              <div class="meta">{provider} · #{candidate_id} · {duration}s · {preview_quality} · {quality} · {dimensions}</div>
              <div class="meta">{author} · {license_name}</div>
              <a href="{source_url}" target="_blank" rel="noreferrer">Open source</a>
            </div>
          </label>
    """


def write_selection_html(
    project: Path,
    project_data: dict[str, Any],
    scenes_data: dict[str, Any],
    selection_data: dict[str, Any],
    output_path: Path,
) -> Path:
    saved_selection = {
        str(item.get("scene_name")): selection_key(item)
        for item in selection_data.get("scenes", [])
    }
    saved_selection_payload = selection_data

    scenes_html = []
    for scene in scenes_data.get("scenes", []):
        scene_name = html_lib.escape(str(scene.get("scene_name") or "scene"))
        timestamp = html_lib.escape(f"{format_time(float(scene.get('start') or 0))}-{format_time(float(scene.get('end') or 0))}")
        mood = html_lib.escape(", ".join(scene.get("mood") or []))
        lyrics = html_lib.escape(str(scene.get("lyrics") or ""))
        keywords = html_lib.escape(", ".join(scene.get("search_queries") or []))
        checked_key = saved_selection.get(str(scene.get("scene_name") or "scene"), "")
        available_keys = {
            f"{candidate.get('provider')}:{candidate.get('id')}"
            for candidate in scene.get("candidates") or []
        }
        if checked_key not in available_keys:
            checked_key = ""
        skip_checked = " checked" if not checked_key else ""
        cards = "\n".join(
            candidate_card(scene, candidate, checked_key)
            for candidate in scene.get("candidates") or []
        )
        scenes_html.append(
            f"""
      <section class="scene" data-scene="{scene_name}">
        <header>
          <div>
            <p class="eyebrow">{scene_name} · {timestamp}</p>
            <h2>{mood}</h2>
          </div>
        </header>
        <p class="lyrics">{lyrics}</p>
        <p class="keywords">{keywords}</p>
        <label class="skip">
          <input type="radio" name="{scene_name}" value="" data-provider="" data-candidate-id=""{skip_checked} />
          Skip this scene
        </label>
        <div class="grid">
          {cards}
        </div>
      </section>
        """
        )

    title = html_lib.escape(str(project_data.get("title") or project.name))
    project_selection_json = json.dumps(saved_selection_payload or None, ensure_ascii=False)
    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Video selection - {title}</title>
  <style>
    :root {{
      color-scheme: dark;
      background: #0b0c0e;
      color: #f1f3ee;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }}
    body {{
      margin: 0;
      background: #0b0c0e;
    }}
    .topbar {{
      position: sticky;
      top: 0;
      z-index: 5;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      padding: 18px 28px;
      background: rgba(11, 12, 14, 0.92);
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(16px);
    }}
    h1 {{
      margin: 0;
      font-size: 21px;
      font-weight: 650;
    }}
    .topbar p {{
      margin: 5px 0 0;
      color: #aab0aa;
      font-size: 13px;
    }}
    .actions {{
      display: flex;
      gap: 10px;
      align-items: center;
    }}
    button {{
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: #e9eee7;
      color: #101214;
      border-radius: 6px;
      padding: 10px 14px;
      font-size: 13px;
      font-weight: 650;
      cursor: pointer;
    }}
    button.secondary {{
      background: transparent;
      color: #f1f3ee;
    }}
    main {{
      max-width: 1500px;
      margin: 0 auto;
      padding: 28px;
    }}
    .scene {{
      padding: 28px 0 34px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.11);
    }}
    .scene header {{
      margin-bottom: 12px;
    }}
    .eyebrow {{
      margin: 0 0 8px;
      color: #9fa79d;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }}
    h2 {{
      margin: 0;
      font-size: 24px;
      font-weight: 620;
    }}
    .skip {{
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 16px;
      color: #c7ccc4;
      font-size: 14px;
      white-space: nowrap;
    }}
    .lyrics {{
      max-width: 980px;
      margin: 0 0 10px;
      color: #d7dbd2;
      line-height: 1.55;
    }}
    .keywords {{
      margin: 0 0 18px;
      color: #98aaa2;
      font-size: 13px;
    }}
    .grid {{
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 16px;
    }}
    .candidate {{
      position: relative;
      display: block;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px;
      background: #151719;
      cursor: pointer;
      transition: border-color 160ms ease, background 160ms ease;
    }}
    .candidate:has(input:checked),
    .candidate.is-selected {{
      border-color: rgba(183, 238, 203, 0.9);
      background: #18201d;
      box-shadow: 0 0 0 1px rgba(183, 238, 203, 0.18) inset;
    }}
    .candidate input {{
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }}
    .select-mark {{
      position: absolute;
      left: 12px;
      top: 12px;
      z-index: 3;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 32px;
      padding: 6px 10px;
      border: 1px solid rgba(255, 255, 255, 0.34);
      border-radius: 999px;
      background: rgba(9, 10, 12, 0.7);
      color: #f4f6f1;
      font-size: 12px;
      font-weight: 700;
      backdrop-filter: blur(12px);
    }}
    .select-mark span {{
      display: block;
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.72);
      border-radius: 999px;
      background: transparent;
      box-sizing: border-box;
    }}
    .select-mark strong {{
      display: none;
    }}
    .candidate:has(input:checked) .select-mark,
    .candidate.is-selected .select-mark {{
      border-color: rgba(183, 238, 203, 0.95);
      background: rgba(22, 38, 29, 0.88);
      color: #c8f6d7;
    }}
    .candidate:has(input:checked) .select-mark span,
    .candidate.is-selected .select-mark span {{
      border-color: #c8f6d7;
      background: radial-gradient(circle, #c8f6d7 0 38%, transparent 42%);
    }}
    .candidate:has(input:checked) .select-mark strong,
    .candidate.is-selected .select-mark strong {{
      display: inline;
    }}
    .media {{
      position: relative;
      aspect-ratio: 16 / 9;
      background: #08090a;
    }}
    .media img,
    .media video {{
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }}
    .media video {{
      display: none;
      background: black;
    }}
    .media.is-loaded img {{
      display: none;
    }}
    .media.is-loaded video {{
      display: block;
    }}
    .preview-state {{
      position: absolute;
      right: 10px;
      bottom: 10px;
      padding: 7px 10px;
      background: rgba(14, 16, 18, 0.78);
      color: #f5f7f2;
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 6px;
      font-size: 12px;
      font-weight: 650;
      border-color: rgba(255, 255, 255, 0.22);
      backdrop-filter: blur(10px);
    }}
    .candidate-body {{
      padding: 13px 14px 15px;
    }}
    .candidate-title {{
      font-size: 14px;
      line-height: 1.35;
      min-height: 38px;
      color: #f2f4ef;
    }}
    .meta {{
      margin: 8px 0 10px;
      color: #a7ada5;
      font-size: 12px;
    }}
    a {{
      color: #b7eecb;
      font-size: 13px;
      text-decoration: none;
    }}
    .status {{
      min-width: 180px;
      color: #aab0aa;
      font-size: 13px;
      text-align: right;
    }}
    @media (max-width: 760px) {{
      .topbar {{
        position: static;
        display: block;
        padding: 18px;
      }}
      .actions {{
        margin-top: 14px;
        flex-wrap: wrap;
      }}
      main {{
        padding: 18px;
      }}
    }}
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <h1>Video selection - {title}</h1>
      <p>Choose one candidate per scene. Low-res previews load and play one by one.</p>
    </div>
    <div class="actions">
      <button type="button" id="save">Save selection</button>
      <button type="button" id="download">Download selection JSON</button>
      <button type="button" id="copy" class="secondary">Copy JSON</button>
      <span class="status" id="status"></span>
    </div>
  </div>
  <main>
    {''.join(scenes_html)}
  </main>
  <script>
    const status = document.getElementById('status');
    const storageKey = `music-video-selection:${{location.pathname}}`;
    const projectSelection = {project_selection_json};

    function collectSelection() {{
      const scenes = [...document.querySelectorAll('.scene')].map((scene) => {{
        const sceneName = scene.dataset.scene;
        const checked = scene.querySelector(`input[name="${{sceneName}}"]:checked`);
        return {{
          scene_name: sceneName,
          provider: checked?.dataset.provider || null,
          candidate_id: checked?.dataset.candidateId || null,
          file_path: null
        }};
      }});
      return {{
        schema_version: '1.0',
        generated_at: new Date().toISOString(),
        scenes
      }};
    }}

    function selectionText() {{
      return JSON.stringify(collectSelection(), null, 2);
    }}

    function saveSelectionToBrowser() {{
      const text = selectionText();
      try {{
        localStorage.setItem(storageKey, text);
      }} catch (error) {{
        // Some file:// browser contexts restrict localStorage.
      }}
      const encoded = encodeURIComponent(text);
      if (location.hash !== `#selection=${{encoded}}`) {{
        history.replaceState(null, '', `#selection=${{encoded}}`);
      }}
      return text;
    }}

    function downloadSelectionText(text) {{
      const blob = new Blob([text], {{type: 'application/json'}});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'video-selection.json';
      link.click();
      URL.revokeObjectURL(url);
    }}

    function syncSelectedCards() {{
      document.querySelectorAll('.candidate').forEach((card) => {{
        const input = card.querySelector('input[type="radio"]');
        card.classList.toggle('is-selected', Boolean(input && input.checked));
      }});
    }}

    function applySelection(selection) {{
      if (!selection || !Array.isArray(selection.scenes)) {{
        return 0;
      }}
      let restored = 0;
      selection.scenes.forEach((item) => {{
        const sceneName = item.scene_name;
        const candidateKey = item.provider && item.candidate_id
          ? `${{item.provider}}:${{item.candidate_id}}`
          : '';
        const input = [...document.querySelectorAll(`input[name="${{sceneName}}"]`)]
          .find((entry) => entry.value === candidateKey);
        if (input) {{
          input.checked = true;
          restored += 1;
        }}
      }});
      syncSelectedCards();
      return restored;
    }}

    async function restoreSavedSelection() {{
      try {{
        const hash = location.hash.startsWith('#selection=')
          ? decodeURIComponent(location.hash.slice('#selection='.length))
          : '';
        if (hash) {{
          const restored = applySelection(JSON.parse(hash));
          if (restored > 0) {{
            status.textContent = `Restored URL selection (${{restored}} scenes).`;
            return;
          }}
        }}
      }} catch (error) {{
        // Ignore broken URL selection values.
      }}

      try {{
        if (projectSelection) {{
          const restored = applySelection(projectSelection);
          if (restored > 0) {{
            status.textContent = `Restored project selection (${{restored}} scenes).`;
            return;
          }}
        }}
      }} catch (error) {{
        // Ignore embedded project selection issues.
      }}

      try {{
        const localText = localStorage.getItem(storageKey);
        if (localText) {{
          const restored = applySelection(JSON.parse(localText));
          if (restored > 0) {{
            status.textContent = `Restored browser selection (${{restored}} scenes).`;
            return;
          }}
        }}
      }} catch (error) {{
        // Ignore unavailable or broken local storage values.
      }}

      try {{
        const response = await fetch('/video-selection.json?cache=' + Date.now());
        if (!response.ok) {{
          return;
        }}
        const selection = await response.json();
        const restored = applySelection(selection);
        if (restored > 0) {{
          status.textContent = `Restored saved selection (${{restored}} scenes).`;
        }}
        return;
      }} catch (error) {{
        // Static file mode or no saved project selection yet.
      }}
    }}

    function ensureVideoLoaded(video) {{
      if (!video.src) {{
        video.src = video.dataset.src;
        video.load();
      }}
    }}

    const preloadQueue = [...document.querySelectorAll('video[data-src]')];
    let warmed = 0;

    function warmNextPreview() {{
      const video = preloadQueue.shift();
      if (!video) {{
        status.textContent = `Preview playback ready (${{warmed}} videos).`;
        return;
      }}
      const media = video.closest('.media');
      const state = media.querySelector('.preview-state');
      state.textContent = 'Loading';
      ensureVideoLoaded(video);
      const onReady = () => {{
        media.classList.add('is-loaded');
        state.textContent = 'Playing';
        video.play().catch(() => {{
          state.textContent = 'Ready';
        }});
        warmed += 1;
        status.textContent = `Playing previews ${{warmed}}/${{warmed + preloadQueue.length}}`;
        window.setTimeout(warmNextPreview, 420);
      }};
      if (video.readyState >= 2) {{
        onReady();
      }} else {{
        video.addEventListener('loadeddata', onReady, {{once: true}});
        video.addEventListener('error', () => {{
          state.textContent = 'Preview failed';
          warmed += 1;
          status.textContent = `Playing previews ${{warmed}}/${{warmed + preloadQueue.length}}`;
          window.setTimeout(warmNextPreview, 420);
        }}, {{once: true}});
      }}
    }}

    restoreSavedSelection();
    syncSelectedCards();
    document.querySelectorAll('input[type="radio"]').forEach((input) => {{
      input.addEventListener('change', () => {{
        syncSelectedCards();
        saveSelectionToBrowser();
        status.textContent = 'Selection saved in this browser.';
      }});
    }});
    window.setTimeout(warmNextPreview, 500);

    document.addEventListener('visibilitychange', () => {{
      if (document.hidden) {{
        document.querySelectorAll('video').forEach((video) => video.pause());
      }}
    }});

    document.getElementById('download').addEventListener('click', () => {{
      downloadSelectionText(saveSelectionToBrowser());
      status.textContent = 'Selection JSON downloaded.';
    }});

    document.getElementById('save').addEventListener('click', async () => {{
      const text = saveSelectionToBrowser();
      try {{
        const response = await fetch('/save-selection', {{
          method: 'POST',
          headers: {{'content-type': 'application/json'}},
          body: text
        }});
        if (!response.ok) {{
          throw new Error(await response.text());
        }}
        status.textContent = 'Saved video-selection.json to the project.';
      }} catch (error) {{
        status.textContent = 'Saved in this browser and URL. Use Download JSON before applying.';
      }}
    }});

    document.getElementById('copy').addEventListener('click', async () => {{
      await navigator.clipboard.writeText(selectionText());
      status.textContent = 'Selection JSON copied.';
    }});
  </script>
</body>
</html>
"""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(html, encoding="utf-8")
    return output_path


def serve_selection(project: Path, html_path: Path, port: int, open_browser: bool) -> None:
    selection_path = project / "selections" / "video.json"

    class SelectionHandler(SimpleHTTPRequestHandler):
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            super().__init__(*args, directory=str(project), **kwargs)

        def do_POST(self) -> None:
            if self.path != "/save-selection":
                self.send_error(404)
                return
            try:
                length = int(self.headers.get("content-length") or 0)
                body = self.rfile.read(length)
                data = json.loads(body.decode("utf-8"))
                if data.get("schema_version") != "1.0" or not isinstance(data.get("scenes"), list):
                    raise ValueError("Missing scenes array")
                selection_path.parent.mkdir(parents=True, exist_ok=True)
                selection_path.write_text(
                    json.dumps(data, indent=2, ensure_ascii=False) + "\n",
                    encoding="utf-8",
                )
                payload = json.dumps({"selection": str(selection_path)}).encode("utf-8")
                self.send_response(200)
                self.send_header("content-type", "application/json")
                self.send_header("content-length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            except Exception as exc:
                payload = str(exc).encode("utf-8")
                self.send_response(400)
                self.send_header("content-type", "text/plain; charset=utf-8")
                self.send_header("content-length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

    server = ThreadingHTTPServer(("127.0.0.1", port), SelectionHandler)
    url = f"http://127.0.0.1:{port}/{html_path.name}"
    print(json.dumps({"selection_server": url, "selection_output": str(selection_path)}, ensure_ascii=False))
    if open_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


def download_selected(
    project: Path,
    scenes_data: dict[str, Any],
    selection_data: dict[str, Any],
) -> int:
    videos_dir = project / "videos"
    videos_dir.mkdir(parents=True, exist_ok=True)
    downloaded = 0
    scenes_by_name = {
        scene.get("scene_name"): scene
        for scene in scenes_data.get("scenes", [])
    }
    for selected in selection_data.get("scenes", []):
        if not selected.get("candidate_id") or not selected.get("file_path"):
            continue
        scene = scenes_by_name.get(selected.get("scene_name"))
        if not scene:
            continue
        candidate = next(
            (
                item
                for item in scene.get("candidates", [])
                if item.get("provider") == selected.get("provider")
                and str(item.get("id")) == str(selected.get("candidate_id"))
            ),
            None,
        )
        if not candidate:
            continue
        output = project / selected["file_path"]
        output.parent.mkdir(parents=True, exist_ok=True)
        if output.exists() and output.stat().st_size > 1024:
            downloaded += 1
            continue
        if candidate.get("provider") == "local":
            shutil.copy2(Path(candidate["download_url"]), output)
        else:
            run([
                "curl",
                "-L",
                "--fail",
                "--retry",
                "6",
                "--retry-delay",
                "2",
                "--retry-all-errors",
                "--connect-timeout",
                "20",
                "-o",
                str(output),
                candidate["download_url"],
            ])
        downloaded += 1
    return downloaded


def copy_to_remotion_public(project: Path) -> int:
    source_videos = project / "videos"
    remotion_public = project / "remotion-studio" / "public" / "videos"
    if not (project / "remotion-studio").exists():
        return 0
    source_videos.mkdir(parents=True, exist_ok=True)
    remotion_public.parent.mkdir(parents=True, exist_ok=True)
    expected_target = "../../videos"
    if remotion_public.is_symlink():
        if remotion_public.readlink().as_posix() == expected_target:
            return 1
        remotion_public.unlink()
    elif remotion_public.exists():
        run(["rm", "-rf", str(remotion_public)])
    remotion_public.symlink_to(expected_target)
    return 1


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", default=".", help="Project folder containing song.mp3 and lyrics.txt")
    parser.add_argument("--candidates", type=int, default=8)
    parser.add_argument("--download", choices=["none", "selected"], default="selected")
    parser.add_argument("--sync-remotion", action="store_true")
    parser.add_argument(
        "--refresh-candidates",
        action="store_true",
        help="Search enabled providers again even when scenes.json already has candidates",
    )
    parser.add_argument(
        "--selection-html",
        help="Write a local HTML page for choosing video candidates",
    )
    parser.add_argument(
        "--apply-selection",
        help="Apply a video selection JSON exported from the HTML chooser",
    )
    parser.add_argument(
        "--serve-selection",
        nargs="?",
        const="8765",
        help="Serve the selection HTML locally and save choices back to selections/video.json",
    )
    parser.add_argument("--no-open", action="store_true", help="Do not open the local selection page in a browser")
    args = parser.parse_args()

    project = Path(args.project).expanduser().resolve()
    if not (project / "lyrics.txt").exists():
        raise SystemExit(f"Missing {project / 'lyrics.txt'}")
    project_data, scenes_data, selection_data = load_project_data(project)
    if not scenes_data.get("scenes"):
        scenes_data["scenes"] = build_scenes(project)
        duration = get_audio_duration(project / project_data["audio"]["file"])
        project_data["audio"]["duration"] = round(duration, 2) if duration else None

    providers = configured_providers(project, project_data)
    if not providers:
        raise SystemExit("No enabled video providers in project.json")

    needs_candidates = any(not scene.get("candidates") for scene in scenes_data.get("scenes", []))
    if args.refresh_candidates or needs_candidates:
        add_candidates(scenes_data, providers, args.candidates)
        reconcile_selections(scenes_data, selection_data)
    selection_updates = 0
    if args.apply_selection:
        requested_selection = (
            project / "video-selection.json"
            if args.apply_selection == "auto" and (project / "video-selection.json").exists()
            else project / "selections" / "video.json"
            if args.apply_selection == "auto"
            else project / args.apply_selection
        )
        selection_updates = apply_selection(
            scenes_data,
            selection_data,
            requested_selection,
        )
    save_json(project / "project.json", project_data)
    save_json(project / "scenes.json", scenes_data)
    save_json(project / "selections" / "video.json", selection_data)
    selection_html = None
    selection_html_name = args.selection_html
    if args.serve_selection and not selection_html_name:
        selection_html_name = "video-selection.html"
    if selection_html_name:
        selection_html = write_selection_html(
            project,
            project_data,
            scenes_data,
            selection_data,
            project / selection_html_name,
        )
    if args.serve_selection:
        serve_selection(project, selection_html or (project / "video-selection.html"), int(args.serve_selection), not args.no_open)
        return
    downloaded = (
        download_selected(project, scenes_data, selection_data)
        if args.download == "selected"
        else 0
    )
    copied = copy_to_remotion_public(project) if args.sync_remotion else 0
    print(
        json.dumps(
            {
                "project": str(project / "project.json"),
                "scenes_file": str(project / "scenes.json"),
                "scenes": len(scenes_data.get("scenes", [])),
                "selection_updates": selection_updates,
                "selection_html": str(selection_html) if selection_html else None,
                "downloaded_or_present": downloaded,
                "synced_to_remotion": copied,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
