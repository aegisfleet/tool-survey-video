#!/usr/bin/env python3
"""
Zero-dependency YouTube Studio Retention CSV × props.json / SRT Cliff Analyzer.

Inspired by youtube-agent-skill (skills/yt-retention/retention.py) and extended
for aegisfleet/tool-survey-video so every retention cliff maps directly to the
exact scene ID, speaker, dialogue index, and Japanese subtitle line in props.json.

Usage:
  python3 scripts/analyze-retention.py studio_retention.csv \
    --props public/<slug>-props.json [--transcript captions.srt] [--duration 240] [--json]
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path
from typing import Any


def fmt_mmss(sec: float) -> str:
    s = max(0, int(round(sec)))
    return f"{s // 60:02d}:{s % 60:02d}"


def load_retention_csv(csv_path: Path) -> list[tuple[float, float]]:
    """Parse English or Japanese YouTube Studio retention CSV into [(pos_pct, ret_pct), ...]."""
    raw_text = csv_path.read_text(encoding="utf-8-sig")
    rows = list(csv.reader(raw_text.splitlines()))
    points: list[tuple[float, float]] = []

    num_re = re.compile(r"-?\d+(?:\.\d+)?")
    for row in rows:
        if len(row) < 2:
            continue
        m0 = num_re.search(row[0].replace(",", ""))
        m1 = num_re.search(row[1].replace(",", ""))
        if not m0 or not m1:
            continue
        pos = float(m0.group(0))
        ret = float(m1.group(0))
        if 0.0 <= pos <= 100.0 and 0.0 <= ret <= 200.0:
            points.append((pos, ret))

    if len(points) < 3:
        raise ValueError(f"Could not parse >= 3 retention points from {csv_path}")
    points.sort(key=lambda x: x[0])
    return points


def build_props_timeline(props_path: Path) -> tuple[list[dict[str, Any]], float]:
    """Reconstruct approximate timestamp timeline from a tool-survey-video props.json."""
    props = json.loads(props_path.read_text(encoding="utf-8"))
    scenes = props.get("scenes", {})
    entries: list[dict[str, Any]] = []
    cursor = 0.0

    opener = scenes.get("opener")
    if isinstance(opener, dict):
        dur = float(opener.get("totalDurationSec") or 10.0)
        entries.append(
            {
                "scene": "opener",
                "lineIndex": 0,
                "speaker": "opener",
                "startSec": cursor,
                "endSec": cursor + dur,
                "text": f"{opener.get('ngQuestion', '')} / {opener.get('okConclusion', '')}".strip(
                    " /"
                ),
            }
        )
        cursor += dur

    scene_order = [
        "intro",
        "hook",
        "problem",
        "features",
        "quickstart",
        "evaluation",
        "closing",
    ]
    for scene_id in scene_order:
        sc = scenes.get(scene_id)
        if not isinstance(sc, dict):
            continue
        dialogue = sc.get("dialogue")
        if not isinstance(dialogue, list):
            continue
        for idx, line in enumerate(dialogue):
            dur = float(line.get("durationSec") or 6.0)
            entries.append(
                {
                    "scene": scene_id,
                    "lineIndex": idx,
                    "speaker": line.get("speaker", "unknown"),
                    "startSec": cursor,
                    "endSec": cursor + dur,
                    "text": str(line.get("text", "")),
                }
            )
            cursor += dur

    return entries, cursor


def parse_srt(srt_path: Path) -> list[dict[str, Any]]:
    """Parse UTF-8 .srt or .vtt transcript into timestamped entries."""
    text = srt_path.read_text(encoding="utf-8-sig")
    time_re = re.compile(
        r"(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})"
    )
    entries: list[dict[str, Any]] = []
    blocks = re.split(r"\r?\n\r?\n+", text.strip())
    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        for i, ln in enumerate(lines):
            m = time_re.search(ln)
            if m:
                h1, m1, s1, ms1, h2, m2, s2, ms2 = m.groups()
                start = int(h1 or 0) * 3600 + int(m1) * 60 + int(s1) + int(ms1) / 1000.0
                end = int(h2 or 0) * 3600 + int(m2) * 60 + int(s2) + int(ms2) / 1000.0
                caption = " ".join(lines[i + 1 :])
                if caption:
                    entries.append({"startSec": start, "endSec": end, "text": caption})
                break
    return entries


def find_context(entries: list[dict[str, Any]], ts_sec: float, window: float = 4.0) -> list[dict[str, Any]]:
    hits = []
    for e in entries:
        if e["endSec"] >= ts_sec - window and e["startSec"] <= ts_sec + window:
            hits.append(e)
    return hits


def analyze(
    points: list[tuple[float, float]],
    duration_sec: float,
    props_entries: list[dict[str, Any]],
    srt_entries: list[dict[str, Any]],
) -> dict[str, Any]:
    # Hook leak: drop from position 0% to 30s (or 15% if duration <= 30s)
    hook_pct = min(30.0, (30.0 / duration_sec) * 100.0) if duration_sec > 30 else 15.0
    start_ret = points[0][1]
    hook_pt = min(points, key=lambda p: abs(p[0] - hook_pct))
    hook_drop = round(start_ret - hook_pt[1], 2)
    if hook_drop < 25.0:
        hook_status = "HEALTHY"
    elif hook_drop < 40.0:
        hook_status = "LEAKING"
    else:
        hook_status = "SEVERE"

    # Cliffs: top 5 sharpest drops > 0.8% between consecutive samples
    raw_cliffs = []
    for (p0, r0), (p1, r1) in zip(points, points[1:]):
        delta = r0 - r1
        if delta > 0.8:
            ts = (p1 / 100.0) * duration_sec
            cliff: dict[str, Any] = {
                "posPct": round(p1, 1),
                "timestamp": fmt_mmss(ts),
                "timestampSec": round(ts, 1),
                "fromRet": round(r0, 1),
                "toRet": round(r1, 1),
                "dropPct": round(delta, 2),
            }
            if props_entries:
                hits = find_context(props_entries, ts, window=4.0)
                cliff["propsMatches"] = [
                    {
                        "scene": h["scene"],
                        "lineIndex": h["lineIndex"],
                        "speaker": h["speaker"],
                        "text": h["text"],
                    }
                    for h in hits[:2]
                ]
            if srt_entries:
                shits = find_context(srt_entries, ts, window=4.0)
                cliff["transcriptExcerpts"] = [h["text"] for h in shits[:2]]
            raw_cliffs.append(cliff)

    cliffs = sorted(raw_cliffs, key=lambda c: c["dropPct"], reverse=True)[:5]

    # Post-hook slide: average % drop per 10% of video after hook_pct
    post_pts = [p for p in points if p[0] >= hook_pct]
    if len(post_pts) >= 2 and post_pts[-1][0] > post_pts[0][0]:
        span_pct = post_pts[-1][0] - post_pts[0][0]
        slide_per_10pct = round(((post_pts[0][1] - post_pts[-1][1]) / span_pct) * 10.0, 2)
    else:
        slide_per_10pct = 0.0

    return {
        "durationSec": round(duration_sec, 1),
        "sampleCount": len(points),
        "hookLeak": {
            "windowPct": round(hook_pct, 1),
            "windowSec": round((hook_pct / 100.0) * duration_sec, 1),
            "startRet": round(start_ret, 1),
            "endRet": round(hook_pt[1], 1),
            "dropPct": hook_drop,
            "status": hook_status,
        },
        "cliffs": cliffs,
        "slidePer10Pct": slide_per_10pct,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Analyze YouTube Studio retention CSV and map cliffs to props.json / SRT."
    )
    parser.add_argument("csv_path", type=Path, help="Path to YouTube Studio retention CSV")
    parser.add_argument("--props", type=Path, default=None, help="Optional props.json path")
    parser.add_argument("--transcript", type=Path, default=None, help="Optional .srt/.vtt path")
    parser.add_argument("--duration", type=float, default=None, help="Video duration in seconds")
    parser.add_argument("--json", action="store_true", help="Output JSON")
    args = parser.parse_args()

    points = load_retention_csv(args.csv_path)
    props_entries: list[dict[str, Any]] = []
    props_duration = 0.0
    if args.props:
        props_entries, props_duration = build_props_timeline(args.props)

    srt_entries: list[dict[str, Any]] = []
    if args.transcript:
        srt_entries = parse_srt(args.transcript)

    duration_sec = args.duration or props_duration or (
        srt_entries[-1]["endSec"] if srt_entries else 240.0
    )

    result = analyze(points, duration_sec, props_entries, srt_entries)

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        hl = result["hookLeak"]
        print(
            f"[analyze-retention] Duration: {fmt_mmss(result['durationSec'])} ({result['sampleCount']} samples)"
        )
        print(
            f"  HOOK LEAK (0 -> {hl['windowSec']}s / {hl['windowPct']}%): "
            f"{hl['startRet']}% -> {hl['endRet']}% (-{hl['dropPct']}%) [{hl['status']}]"
        )
        print(f"  POST-HOOK SLIDE: -{result['slidePer10Pct']}% per 10% of video")
        if result["cliffs"]:
            print("  TOP CLIFFS (> 0.8% drop):")
            for i, c in enumerate(result["cliffs"], 1):
                print(
                    f"    {i}. {c['timestamp']} ({c['posPct']}%): "
                    f"{c['fromRet']}% -> {c['toRet']}% (-{c['dropPct']}%)"
                )
                for pm in c.get("propsMatches", []):
                    print(
                        f"       props [{pm['scene']}#{pm['lineIndex']} {pm['speaker']}]: {pm['text']}"
                    )
                for ex in c.get("transcriptExcerpts", []):
                    print(f"       srt: {ex}")
        else:
            print("  TOP CLIFFS: none (> 0.8% drop)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
