#!/opt/miniconda3/bin/python
"""Generate an LRC file by aligning lyrics.txt to song audio.

Preferred backend: whisper_timestamped, because it exposes word timestamps.
Fallback backend: openai-whisper segment timestamps.
Last-resort fallback: even timing, only when --allow-estimate is passed.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
from difflib import SequenceMatcher
from pathlib import Path


TIMESTAMP_RE = re.compile(r"^\s*\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*")
WORD_RE = re.compile(r"[a-z0-9']+")


def normalize(text: str) -> str:
    return " ".join(WORD_RE.findall(text.lower()))


def read_lyrics(path: Path) -> list[str]:
    lines = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = TIMESTAMP_RE.sub("", raw).strip()
        if line:
            lines.append(line)
    if not lines:
        raise SystemExit(f"No lyric lines found in {path}")
    return lines


def ffprobe_duration(audio: Path) -> float:
    if shutil.which("ffprobe") is None:
        raise SystemExit("ffprobe not found. Install ffmpeg: brew install ffmpeg")
    result = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(audio),
        ],
        check=True,
        capture_output=True,
        text=True,
    )
    return float(result.stdout.strip())


def format_lrc_time(seconds: float) -> str:
    seconds = max(0, seconds)
    minutes = int(seconds // 60)
    remainder = seconds - minutes * 60
    return f"[{minutes:02d}:{remainder:05.2f}]"


def write_lrc(path: Path, timed_lines: list[tuple[float, str]]) -> None:
    content = "\n".join(f"{format_lrc_time(t)} {line}" for t, line in timed_lines)
    path.write_text(content + "\n", encoding="utf-8")


def parse_timestamp_range(value: str) -> tuple[float, float] | None:
    match = re.match(r"\s*(\d+):(\d{2})(?:\.\d+)?\s*-\s*(\d+):(\d{2})(?:\.\d+)?\s*", value)
    if not match:
        return None
    start = int(match.group(1)) * 60 + int(match.group(2))
    end = int(match.group(3)) * 60 + int(match.group(4))
    return float(start), float(end)


def split_scene_lyrics(text: str) -> list[str]:
    parts = re.split(r"\s*/\s*|\n+", text)
    return [part.strip() for part in parts if part.strip()]


def estimate_from_config(lines: list[str], config_path: Path, duration: float) -> list[tuple[float, str]] | None:
    if not config_path.exists():
        return None
    config = json.loads(config_path.read_text(encoding="utf-8"))
    timed = []
    consumed = 0

    for scene in config.get("scenes", []):
        timestamp = scene.get("timestamp")
        scene_range = parse_timestamp_range(timestamp or "")
        if scene_range is None:
            continue
        start, end = scene_range
        scene_lines = split_scene_lyrics(scene.get("lyrics", ""))
        if not scene_lines:
            continue

        count = min(len(scene_lines), max(0, len(lines) - consumed))
        if count == 0:
            continue
        step = max(0.1, (end - start) / count)
        for index in range(count):
            timed.append((start + index * step, lines[consumed]))
            consumed += 1

    if consumed < len(lines):
        remaining = lines[consumed:]
        previous_time = timed[-1][0] if timed else 0.0
        remaining_duration = max(1.0, duration - previous_time)
        step = remaining_duration / max(1, len(remaining))
        for index, line in enumerate(remaining):
            timed.append((previous_time + (index + 1) * step, line))

    return timed if timed else None


def transcribe_with_word_timestamps(audio: Path, model_name: str, language: str | None):
    try:
        import whisper_timestamped as whisper  # type: ignore
    except ImportError:
        return None

    model = whisper.load_model(model_name)
    options = {}
    if language:
        options["language"] = language
    result = whisper.transcribe(model, str(audio), **options)

    words = []
    segments = []
    for segment in result.get("segments", []):
        segment_text = normalize(segment.get("text", ""))
        if segment_text:
            segments.append(
                {
                    "text": segment_text,
                    "start": float(segment.get("start", 0)),
                    "end": float(segment.get("end", segment.get("start", 0))),
                }
            )
        for word in segment.get("words", []):
            text = normalize(word.get("text", ""))
            if text:
                words.append(
                    {
                        "text": text,
                        "start": float(word.get("start", segment.get("start", 0))),
                        "end": float(word.get("end", segment.get("end", 0))),
                    }
                )
    return {"words": words, "segments": segments} if words or segments else None


def transcribe_with_segments(audio: Path, model_name: str, language: str | None):
    try:
        import whisper  # type: ignore
    except ImportError:
        return None

    model = whisper.load_model(model_name)
    options = {}
    if language:
        options["language"] = language
    result = model.transcribe(str(audio), **options)

    words = []
    segments = []
    for segment in result.get("segments", []):
        text = normalize(segment.get("text", ""))
        if not text:
            continue
        segments.append(
            {
                "text": text,
                "start": float(segment.get("start", 0)),
                "end": float(segment.get("end", segment.get("start", 0))),
            }
        )
        parts = text.split()
        start = float(segment.get("start", 0))
        end = float(segment.get("end", start))
        step = (end - start) / max(1, len(parts))
        for index, part in enumerate(parts):
            words.append({"text": part, "start": start + index * step, "end": start + (index + 1) * step})
    return {"words": words, "segments": segments} if words or segments else None


def align_lines_to_words(lines: list[str], words: list[dict], audio_duration: float) -> tuple[list[tuple[float, str]], int, int]:
    word_texts = [w["text"] for w in words]
    timed = []
    cursor = 0
    estimated_count = 0
    weak_match_count = 0

    for line_index, line in enumerate(lines):
        target = normalize(line).split()
        if not target:
            continue

        if cursor >= len(words):
            remaining_lines = max(1, len(lines) - line_index)
            previous_time = timed[-1][0] if timed else 0.0
            remaining_duration = max(1.0, audio_duration - previous_time)
            timed.append((previous_time + remaining_duration / remaining_lines, line))
            estimated_count += 1
            continue

        best_score = -1.0
        best_start: int | None = None
        max_window = max(len(target) + 6, 8)
        min_window = max(1, len(target) - 4)

        search_end = min(len(word_texts), cursor + max(80, len(target) * 8))
        for start in range(cursor, search_end):
            for size in range(min_window, max_window + 1):
                end = start + size
                if end > len(word_texts):
                    break
                candidate = " ".join(word_texts[start:end])
                score = SequenceMatcher(None, " ".join(target), candidate).ratio()
                if score > best_score:
                    best_score = score
                    best_start = start

        if best_start is None:
            previous_time = timed[-1][0] if timed else float(words[cursor]["start"])
            timed.append((previous_time + 2.0, line))
            estimated_count += 1
            continue

        if best_score < 0.45:
            weak_match_count += 1

        timed.append((float(words[best_start]["start"]), line))
        cursor = min(len(words), best_start + max(1, len(target)))

    return timed, estimated_count, weak_match_count


def estimate_lines(lines: list[str], duration: float) -> list[tuple[float, str]]:
    lead_in = min(2.0, duration * 0.05)
    usable = max(1.0, duration - lead_in)
    step = usable / max(1, len(lines))
    return [(lead_in + index * step, line) for index, line in enumerate(lines)]


def align_lines_to_segments(lines: list[str], segments: list[dict]) -> tuple[list[tuple[float, str]], int]:
    timed = []
    cursor = 0
    weak_match_count = 0

    for segment in segments:
        if cursor >= len(lines):
            break

        best_end = cursor
        best_score = -1.0
        max_lines = min(6, len(lines) - cursor)
        for count in range(1, max_lines + 1):
            candidate = " ".join(normalize(line) for line in lines[cursor : cursor + count])
            score = SequenceMatcher(None, candidate, segment["text"]).ratio()
            if score > best_score:
                best_score = score
                best_end = cursor + count

        if best_score < 0.35:
            weak_match_count += max(1, best_end - cursor)

        matched_lines = lines[cursor:best_end]
        if not matched_lines:
            continue
        segment_duration = max(0.1, float(segment["end"]) - float(segment["start"]))
        step = segment_duration / len(matched_lines)
        for index, line in enumerate(matched_lines):
            timed.append((float(segment["start"]) + index * step, line))
        cursor = best_end

    return timed, weak_match_count + max(0, len(lines) - cursor)


def main() -> int:
    parser = argparse.ArgumentParser(description="Align lyrics to audio and write an LRC file.")
    parser.add_argument("--audio", default="song.mp3", type=Path)
    parser.add_argument("--lyrics", default="lyrics.txt", type=Path)
    parser.add_argument("--output", default="lyrics.lrc", type=Path)
    parser.add_argument("--model", default="small.en")
    parser.add_argument("--language", default=None)
    parser.add_argument("--config", default=None, type=Path)
    parser.add_argument("--allow-estimate", action="store_true")
    args = parser.parse_args()

    if not args.audio.exists():
        raise SystemExit(f"Audio file not found: {args.audio}")
    if not args.lyrics.exists():
        raise SystemExit(f"Lyrics file not found: {args.lyrics}")

    lines = read_lyrics(args.lyrics)
    audio_duration = ffprobe_duration(args.audio)
    backend = "none"
    estimated_count = 0
    weak_match_count = 0

    transcript = transcribe_with_word_timestamps(args.audio, args.model, args.language)
    if transcript:
        backend = "whisper_timestamped"
        timed, estimated_count, weak_match_count = align_lines_to_words(lines, transcript["words"], audio_duration)
        word_weak_ratio = weak_match_count / max(1, len(timed))
        word_estimated_ratio = estimated_count / max(1, len(timed))
        word_problem_ratio = (weak_match_count + estimated_count) / max(1, len(lines))
        if word_weak_ratio > 0.4 or word_estimated_ratio > 0.4:
            segment_timed, segment_weak_count = align_lines_to_segments(lines, transcript["segments"])
            if segment_timed and segment_weak_count / max(1, len(lines)) < word_problem_ratio:
                timed = segment_timed
                estimated_count = max(0, len(lines) - len(timed))
                weak_match_count = segment_weak_count
                backend = "whisper_timestamped_segments"
    else:
        transcript = transcribe_with_segments(args.audio, args.model, args.language)
        if transcript:
            backend = "openai_whisper_segments"
            timed, estimated_count, weak_match_count = align_lines_to_words(lines, transcript["words"], audio_duration)
            word_weak_ratio = weak_match_count / max(1, len(timed))
            word_estimated_ratio = estimated_count / max(1, len(timed))
            word_problem_ratio = (weak_match_count + estimated_count) / max(1, len(lines))
            if word_weak_ratio > 0.4 or word_estimated_ratio > 0.4:
                segment_timed, segment_weak_count = align_lines_to_segments(lines, transcript["segments"])
                if segment_timed and segment_weak_count / max(1, len(lines)) < word_problem_ratio:
                    timed = segment_timed
                    estimated_count = max(0, len(lines) - len(timed))
                    weak_match_count = segment_weak_count
                    backend = "openai_whisper_segments_aligned"
        elif args.allow_estimate:
            timed = estimate_from_config(lines, args.config, audio_duration) if args.config else None
            backend = "config_estimated" if timed else "estimated"
            timed = timed or estimate_lines(lines, audio_duration)
            estimated_count = len(timed)
        else:
            raise SystemExit(
                "No ASR backend found. Install one of:\n"
                "  python3 -m pip install whisper-timestamped\n"
                "  python3 -m pip install openai-whisper\n"
                "Then rerun this script. Use --allow-estimate only for a rough fallback."
            )

    if backend in {"whisper_timestamped", "openai_whisper_segments"}:
        weak_ratio = weak_match_count / max(1, len(timed))
        estimated_ratio = estimated_count / max(1, len(timed))
        if weak_ratio > 0.4 or estimated_ratio > 0.4:
            if not args.allow_estimate:
                raise SystemExit(
                    "ASR did not confidently match the provided lyrics. "
                    "The audio may be instrumental, vocals may be too low, or lyrics.txt may not match the song. "
                    "Rerun with --allow-estimate to generate rough timestamps."
                )
            timed = estimate_from_config(lines, args.config, audio_duration) if args.config else None
            backend = "config_estimated" if timed else "estimated"
            timed = timed or estimate_lines(lines, audio_duration)
            estimated_count = len(timed)
            weak_match_count = 0

    write_lrc(args.output, timed)
    print(
        json.dumps(
            {
                "output": str(args.output),
                "lines": len(timed),
                "backend": backend,
                "estimated_lines": estimated_count,
                "weak_match_lines": weak_match_count,
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
