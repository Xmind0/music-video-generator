#!/usr/bin/env python3
"""
Build a lyric-driven Pexels video plan and optionally download scene videos.

This script intentionally uses the locally installed `pexels` CLI for API
authentication, then downloads MP4 files with curl because some pexels CLI
builds do not expose a `videos download` subcommand.
"""

from __future__ import annotations

import argparse
import html as html_lib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any
import webbrowser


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


def build_config(project: Path, config_path: Path, title: str | None) -> dict[str, Any]:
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
                "timestamp": f"{format_time(start)}-{format_time(end)}",
                "start": round(start, 2),
                "end": round(end, 2),
                "lyrics": text,
                "mood": infer_mood(text),
                "search_keywords": make_keywords(text),
                "candidates": [],
                "selected_video": None,
            }
        )
    config = {
        "song_info": {
            "title": title or project.name,
            "audio_path": "song.mp3",
            "lrc_path": "lyrics.lrc" if lrc_path.exists() else None,
            "duration": round(duration, 2) if duration else None,
            "language": "en",
        },
        "scenes": scenes,
    }
    save_json(config_path, config)
    return config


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
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def selected_index(scene: dict[str, Any]) -> int:
    selected = scene.get("selected_video")
    if not selected:
        return 0
    try:
        return int(selected.get("candidate_index") or 0)
    except (TypeError, ValueError):
        return 0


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


def search_videos(keyword: str, limit: int) -> list[dict[str, Any]]:
    raw = run(["pexels", "videos", "search", keyword, "--limit", str(limit), "--raw"])
    data = json.loads(raw)
    return data.get("videos", [])


def add_candidates(config: dict[str, Any], limit: int) -> None:
    global_seen_ids: set[str] = set()
    for scene in config.get("scenes", []):
        seen_ids: set[str] = set()
        candidates: list[dict[str, Any]] = []
        keywords = scene.get("search_keywords", [])
        per_keyword_cap = max(2, (limit + max(1, len(keywords)) - 1) // max(1, len(keywords)))
        for keyword in keywords:
            if len(candidates) >= limit:
                break
            added_for_keyword = 0
            for video in search_videos(keyword, max(limit, 15)):
                video_id = str(video.get("id"))
                if video_id in seen_ids or video_id in global_seen_ids:
                    continue
                file_info = best_file(video)
                preview_info = preview_file(video)
                if not file_info or not file_info.get("link"):
                    continue
                seen_ids.add(video_id)
                global_seen_ids.add(video_id)
                candidates.append(
                    {
                        "id": video_id,
                        "url": video.get("url"),
                        "image": video.get("image"),
                        "description": video.get("url", "").rstrip("/").split("/")[-1].replace("-", " "),
                        "duration": video.get("duration"),
                        "width": video.get("width"),
                        "height": video.get("height"),
                        "quality": f"{file_info.get('quality')} {file_info.get('width')}x{file_info.get('height')}",
                        "preview_quality": (
                            f"{preview_info.get('quality')} {preview_info.get('width')}x{preview_info.get('height')}"
                            if preview_info
                            else None
                        ),
                        "preview_url": preview_info.get("link") if preview_info else file_info.get("link"),
                        "download_url": file_info.get("link"),
                    }
                )
                added_for_keyword += 1
                if len(candidates) >= limit:
                    break
                if added_for_keyword >= per_keyword_cap:
                    break
        scene["candidates"] = candidates
        current_index = selected_index(scene)
        if current_index < 1 or current_index > len(candidates):
            scene["selected_video"] = None


def apply_selection(config: dict[str, Any], selection_path: Path) -> int:
    selection = json.loads(selection_path.read_text(encoding="utf-8"))
    selected_by_scene = {
        item.get("scene_name"): item.get("candidate_index")
        for item in selection.get("scenes", [])
    }
    updated = 0
    for scene in config.get("scenes", []):
        scene_name = scene.get("scene_name")
        if scene_name not in selected_by_scene:
            continue
        candidates = scene.get("candidates") or []
        try:
            index = int(selected_by_scene[scene_name] or 0)
        except (TypeError, ValueError):
            index = 0
        if index <= 0:
            scene["selected_video"] = None
            updated += 1
            continue
        if index > len(candidates):
            raise ValueError(f"{scene_name} selected candidate {index}, but only {len(candidates)} candidates exist")
        candidate = candidates[index - 1]
        scene["selected_video"] = {
            "candidate_index": index,
            "video_id": candidate["id"],
            "file_path": f"videos/{scene_name}-candidate-{index:02d}.mp4",
            "description": candidate["description"],
            "duration": candidate["duration"],
            "quality": candidate["quality"],
        }
        updated += 1
    return updated


def candidate_card(scene: dict[str, Any], candidate: dict[str, Any], index: int, checked_index: int) -> str:
    scene_name = html_lib.escape(str(scene.get("scene_name") or "scene"))
    candidate_id = html_lib.escape(str(candidate.get("id") or ""))
    radio_id = f"{scene_name}-candidate-{index}"
    checked = " checked" if checked_index == index else ""
    image = html_lib.escape(str(candidate.get("image") or ""))
    video_src = html_lib.escape(str(candidate.get("preview_url") or candidate.get("download_url") or ""))
    pexels_url = html_lib.escape(str(candidate.get("url") or "#"))
    description = html_lib.escape(str(candidate.get("description") or "Untitled video"))
    duration = html_lib.escape(str(candidate.get("duration") or "?"))
    quality = html_lib.escape(str(candidate.get("quality") or "unknown"))
    preview_quality = html_lib.escape(str(candidate.get("preview_quality") or "preview"))
    dimensions = html_lib.escape(f"{candidate.get('width') or '?'}x{candidate.get('height') or '?'}")
    return f"""
          <label class="candidate" for="{radio_id}">
            <input id="{radio_id}" type="radio" name="{scene_name}" value="{index}"{checked} />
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
              <div class="meta">#{candidate_id} · {duration}s · preview {preview_quality} · download {quality} · source {dimensions}</div>
              <a href="{pexels_url}" target="_blank" rel="noreferrer">Open on Pexels</a>
            </div>
          </label>
    """


def write_selection_html(project: Path, config: dict[str, Any], output_path: Path) -> Path:
    saved_selection: dict[str, int] = {}
    saved_selection_payload: dict[str, Any] | None = None
    selection_path = project / "video-selection.json"
    if selection_path.exists():
        try:
            selection = json.loads(selection_path.read_text(encoding="utf-8"))
            saved_selection_payload = selection
            saved_selection = {
                str(item.get("scene_name")): int(item.get("candidate_index") or 0)
                for item in selection.get("scenes", [])
            }
        except Exception:
            saved_selection = {}

    scenes_html = []
    for scene in config.get("scenes", []):
        scene_name = html_lib.escape(str(scene.get("scene_name") or "scene"))
        timestamp = html_lib.escape(str(scene.get("timestamp") or ""))
        mood = html_lib.escape(str(scene.get("mood") or ""))
        lyrics = html_lib.escape(str(scene.get("lyrics") or ""))
        keywords = html_lib.escape(", ".join(scene.get("search_keywords") or []))
        checked_index = saved_selection.get(str(scene.get("scene_name") or "scene"), selected_index(scene))
        skip_checked = " checked" if checked_index == 0 else ""
        cards = "\n".join(
            candidate_card(scene, candidate, index, checked_index)
            for index, candidate in enumerate(scene.get("candidates") or [], start=1)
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
          <input type="radio" name="{scene_name}" value="0"{skip_checked} />
          Skip this scene
        </label>
        <div class="grid">
          {cards}
        </div>
      </section>
        """
        )

    title = html_lib.escape(str(config.get("song_info", {}).get("title") or project.name))
    project_selection_json = json.dumps(saved_selection_payload or None, ensure_ascii=False)
    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pexels video selection - {title}</title>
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
      <h1>Pexels video selection - {title}</h1>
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
          candidate_index: checked ? Number(checked.value) : 0
        }};
      }});
      return {{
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
        const candidateIndex = Number(item.candidate_index || 0);
        const input = document.querySelector(`input[name="${{sceneName}}"][value="${{candidateIndex}}"]`);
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
    selection_path = project / "video-selection.json"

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
                if not isinstance(data.get("scenes"), list):
                    raise ValueError("Missing scenes array")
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


def download_selected(project: Path, config: dict[str, Any]) -> int:
    videos_dir = project / "videos"
    videos_dir.mkdir(parents=True, exist_ok=True)
    downloaded = 0
    for scene in config.get("scenes", []):
        selected = scene.get("selected_video")
        candidates = scene.get("candidates") or []
        if not selected or not candidates:
            continue
        index = int(selected.get("candidate_index") or 1) - 1
        if index < 0 or index >= len(candidates):
            continue
        candidate = candidates[index]
        output = project / selected["file_path"]
        output.parent.mkdir(parents=True, exist_ok=True)
        if output.exists() and output.stat().st_size > 1024:
            downloaded += 1
            continue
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
    parser.add_argument("--config", default="config.json")
    parser.add_argument("--title")
    parser.add_argument("--candidates", type=int, default=8)
    parser.add_argument("--download", choices=["none", "selected"], default="selected")
    parser.add_argument("--sync-remotion", action="store_true")
    parser.add_argument(
        "--refresh-candidates",
        action="store_true",
        help="Search Pexels again even when config.json already has candidates",
    )
    parser.add_argument(
        "--selection-html",
        help="Write a local HTML page for choosing Pexels candidates",
    )
    parser.add_argument(
        "--apply-selection",
        help="Apply a video-selection.json exported from the HTML chooser",
    )
    parser.add_argument(
        "--serve-selection",
        nargs="?",
        const="8765",
        help="Serve the selection HTML locally and save choices back to video-selection.json",
    )
    parser.add_argument("--no-open", action="store_true", help="Do not open the local selection page in a browser")
    args = parser.parse_args()

    project = Path(args.project).expanduser().resolve()
    config_path = project / args.config
    if not (project / "lyrics.txt").exists():
        raise SystemExit(f"Missing {project / 'lyrics.txt'}")
    if config_path.exists():
        config = json.loads(config_path.read_text(encoding="utf-8"))
        if not config.get("scenes"):
            config = build_config(project, config_path, args.title)
    else:
        config = build_config(project, config_path, args.title)

    needs_candidates = any(not scene.get("candidates") for scene in config.get("scenes", []))
    if args.refresh_candidates or needs_candidates:
        add_candidates(config, args.candidates)
    selection_updates = 0
    if args.apply_selection:
        selection_updates = apply_selection(config, project / args.apply_selection)
    save_json(config_path, config)
    selection_html = None
    selection_html_name = args.selection_html
    if args.serve_selection and not selection_html_name:
        selection_html_name = "video-selection.html"
    if selection_html_name:
        selection_html = write_selection_html(project, config, project / selection_html_name)
    if args.serve_selection:
        serve_selection(project, selection_html or (project / "video-selection.html"), int(args.serve_selection), not args.no_open)
        return
    downloaded = download_selected(project, config) if args.download == "selected" else 0
    copied = copy_to_remotion_public(project) if args.sync_remotion else 0
    print(
        json.dumps(
            {
                "config": str(config_path),
                "scenes": len(config.get("scenes", [])),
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
