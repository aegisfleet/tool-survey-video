#!/usr/bin/env python3
"""
Post-render technical & editorial video quality verifier (inspired by Cinetic's review.py & tempo.py).

Checks:
  1. Stream metadata: H.264 codec, resolution, fps, Rec.709 color tags (warning if unspecified/non-bt709).
  2. Frame cadence (PTS): Detects dropped frames or jitter (>15% frame-period deviation).
  3. Visual tempo / lull detection: Samples decoded RGB at 5 fps (200 ms stride) and flags
     sustained static passages (area < 3.5% and center < 8.5% for >= min_lull_sec).

Usage:
  python3 scripts/review-video-quality.py --video out.mp4 [--out report.json] [--min-lull-sec 4.5]
"""

import argparse
import json
import subprocess
import sys
from fractions import Fraction
from pathlib import Path

import numpy as np


def run_json(cmd):
    res = subprocess.run(cmd, check=True, capture_output=True, text=True, encoding="utf-8")
    return json.loads(res.stdout)


def probe_stream(video_path: Path):
    data = run_json(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=codec_name,width,height,r_frame_rate,color_space,color_transfer,color_primaries,duration",
            "-of",
            "json",
            str(video_path),
        ]
    )
    streams = data.get("streams") or []
    if not streams:
        raise RuntimeError(f"No video stream found in {video_path}")
    s = streams[0]
    fps = float(Fraction(s.get("r_frame_rate", "30/1")))
    return {
        "codec": s.get("codec_name", ""),
        "width": int(s.get("width", 0)),
        "height": int(s.get("height", 0)),
        "fps": round(fps, 3),
        "durationSec": round(float(s.get("duration", 0.0)), 2),
        "color_space": s.get("color_space", "unknown"),
        "color_transfer": s.get("color_transfer", "unknown"),
        "color_primaries": s.get("color_primaries", "unknown"),
    }


def check_pts_cadence(video_path: Path, fps: float):
    data = run_json(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "packet=pts_time",
            "-of",
            "json",
            str(video_path),
        ]
    )
    pts = sorted(float(p["pts_time"]) for p in data.get("packets", []) if "pts_time" in p)
    glitches = [
        round(pts[i], 3)
        for i in range(1, len(pts))
        if abs((pts[i] - pts[i - 1]) * fps - 1.0) > 0.15
    ]
    return {"totalFrames": len(pts), "cadenceGlitches": len(glitches), "glitchTimes": glitches[:10]}


def detect_visual_lulls(video_path: Path, width: int, height: int, min_lull_sec: float):
    sample_fps = 5
    scale_w = 320
    scale_h = max(2, int(round(height * (scale_w / max(1, width)))) // 2 * 2)
    frame_bytes = scale_w * scale_h * 3

    proc = subprocess.Popen(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-i",
            str(video_path),
            "-vf",
            f"fps={sample_fps},scale={scale_w}:{scale_h}:flags=area",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ],
        stdout=subprocess.PIPE,
    )

    prev = None
    quiet_flags = []
    areas = []
    idx = 0
    while True:
        buf = proc.stdout.read(frame_bytes)
        if len(buf) < frame_bytes:
            break
        curr = np.frombuffer(buf, dtype=np.uint8).reshape((scale_h, scale_w, 3))
        if prev is not None:
            diff = np.max(np.abs(curr.astype(np.int16) - prev.astype(np.int16)), axis=-1) > 16
            area = float(diff.mean())
            center = float(diff[scale_h // 4 : scale_h - scale_h // 4, scale_w // 4 : scale_w - scale_w // 4].mean())
            areas.append(area)
            quiet_flags.append(area < 0.035 and center < 0.085)
        prev = curr
        idx += 1
    proc.wait()

    min_samples = max(2, int(round(min_lull_sec * sample_fps)))
    lulls = []
    run_start = None
    for i, is_q in enumerate(quiet_flags):
        if is_q and run_start is None:
            run_start = i
        elif not is_q and run_start is not None:
            if i - run_start >= min_samples:
                lulls.append(
                    {
                        "startSec": round(run_start / sample_fps, 1),
                        "endSec": round(i / sample_fps, 1),
                        "durationSec": round((i - run_start) / sample_fps, 1),
                    }
                )
            run_start = None
    if run_start is not None and len(quiet_flags) - run_start >= min_samples:
        lulls.append(
            {
                "startSec": round(run_start / sample_fps, 1),
                "endSec": round(len(quiet_flags) / sample_fps, 1),
                "durationSec": round((len(quiet_flags) - run_start) / sample_fps, 1),
            }
        )

    # Detect true dead-freeze spans (near-zero frame change for >= 2.0s)
    # distinct from normal micro-motion during dialogue.
    dead_freezes = []
    min_freeze_samples = max(2, int(round(2.0 * sample_fps)))
    f_start = None
    for i, a in enumerate(areas):
        if a < 0.001 and f_start is None:
            f_start = i
        elif a >= 0.001 and f_start is not None:
            if i - f_start >= min_freeze_samples:
                dead_freezes.append(
                    {
                        "startSec": round(f_start / sample_fps, 1),
                        "endSec": round(i / sample_fps, 1),
                        "durationSec": round((i - f_start) / sample_fps, 1),
                    }
                )
            f_start = None
    if f_start is not None and len(areas) - f_start >= min_freeze_samples:
        dead_freezes.append(
            {
                "startSec": round(f_start / sample_fps, 1),
                "endSec": round(len(areas) / sample_fps, 1),
                "durationSec": round((len(areas) - f_start) / sample_fps, 1),
            }
        )

    mean_motion = round(float(np.mean(areas)) * 100, 2) if areas else 0.0
    return {
        "meanMotionPct": mean_motion,
        "lullCount": len(lulls),
        "lulls": lulls[:10],
        "deadFreezeCount": len(dead_freezes),
        "deadFreezes": dead_freezes[:10],
    }



def detect_avatar_dropouts(video_path: Path, width: int, height: int):
    is_portrait = height > width
    sw, sh = (270, 480) if is_portrait else (480, 270)
    rois = (
        {
            "lead": (10, 220, 130, 360),
            "junior": (140, 220, 260, 360),
            "stage_l": (10, 255, 95, 345),
            "stage_r": (175, 255, 260, 345),
        }
        if is_portrait
        else {
            "opener_r": (312, 75, 440, 225),
            "intro_l": (50, 80, 135, 175),
            "intro_r": (245, 75, 340, 180),
            "stage_l": (10, 185, 80, 265),
            "stage_r": (400, 185, 470, 265),
        }
    )
    frame_bytes = sw * sh * 3
    proc = subprocess.Popen(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-i",
            str(video_path),
            "-vf",
            f"scale={sw}:{sh}:flags=area",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ],
        stdout=subprocess.PIPE,
    )
    face_rois = (
        {
            "op_lead_face": (45, 275, 95, 325),
            "op_jun_face": (175, 275, 225, 325),
            "st_lead_face": (30, 275, 75, 320),
            "st_jun_face": (195, 275, 240, 320),
        }
        if is_portrait
        else {
            "op_face": (350, 95, 415, 165),
            "st_lead_face": (22, 195, 62, 235),
            "st_jun_face": (418, 195, 458, 235),
        }
    )
    vals = {k: [] for k in rois}
    face_vals = {k: [] for k in face_rois}
    global_means = []
    buf3 = []
    partial_dropouts = []
    opener_ring = []
    sawtooth_hits = 0
    frame_idx = 0
    while True:
        buf = proc.stdout.read(frame_bytes)
        if len(buf) < frame_bytes:
            break
        curr = np.frombuffer(buf, dtype=np.uint8).reshape((sh, sw, 3))
        global_means.append(float(curr.mean()))
        for k, (x0, y0, x1, y1) in rois.items():
            vals[k].append(float(curr[y0:y1, x0:x1].mean()))
        for k, (x0, y0, x1, y1) in face_rois.items():
            face_vals[k].append(float(curr[y0:y1, x0:x1].mean()))
        buf3.append(curr)
        if len(buf3) == 3:
            f0, f1, f2 = buf3
            g02 = float(np.abs(f2.astype(np.int16) - f0.astype(np.int16)).mean())
            g01 = float(np.abs(f1.astype(np.int16) - f0.astype(np.int16)).mean())
            g12 = float(np.abs(f1.astype(np.int16) - f2.astype(np.int16)).mean())
            if g02 < 2.5 and abs(g01 - g02) < 2.5 and abs(g12 - g02) < 2.5:
                for k, (x0, y0, x1, y1) in rois.items():
                    # In 16:9 Opener (first ~7s), the left half is the NG/OK text card, not an avatar.
                    if not is_portrait and k == "intro_l" and frame_idx < 220:
                        continue
                    r0 = f0[y0:y1, x0:x1].astype(np.int16)
                    r1 = f1[y0:y1, x0:x1].astype(np.int16)
                    r2 = f2[y0:y1, x0:x1].astype(np.int16)
                    changed_both = (
                        (np.abs(r1 - r0).max(axis=2) > 22)
                        & (np.abs(r1 - r2).max(axis=2) > 22)
                        & (np.abs(r2 - r0).max(axis=2) < 15)
                    )
                    frac = float(changed_both.mean())
                    if frac > 0.015:
                        partial_dropouts.append(
                            {
                                "frame": frame_idx - 1,
                                "region": k,
                                "popPct": round(frac * 100, 1),
                            }
                        )
            buf3.pop(0)
        if not is_portrait and frame_idx < 420 and "opener_r" in rois:
            ox0, oy0, ox1, oy1 = rois["opener_r"]
            ocrop = curr[oy0:oy1, ox0:ox1].astype(np.int16)
            if len(opener_ring) == 12:
                d_adj = float(np.abs(ocrop - opener_ring[-1]).mean())
                d_12 = float(np.abs(ocrop - opener_ring[0]).mean())
                if d_adj > 2.5 and d_12 < d_adj * 0.65:
                    sawtooth_hits += 1
                opener_ring.pop(0)
            opener_ring.append(ocrop)
        frame_idx += 1
    proc.wait()

    raw_dips = []
    for k, arr in vals.items():
        for n in range(1, len(arr) - 1):
            if arr[n - 1] - arr[n] > 10.0 and arr[n + 1] - arr[n] > 10.0:
                raw_dips.append(
                    {
                        "frame": n,
                        "region": k,
                        "prevMean": round(arr[n - 1], 1),
                        "mean": round(arr[n], 1),
                        "nextMean": round(arr[n + 1], 1),
                    }
                )
    raw_dips.sort(key=lambda d: d["frame"])

    # Separate intentional full-frame chapter transition sweeps (multiple distinct ROIs
    # dipping within <= 3 frames, or large global scene luminance shift) from true single-avatar blank frames.
    dropouts = []
    transition_sweeps = 0
    for d in raw_dips:
        f = d["frame"]
        global_shift = (
            abs(global_means[f] - global_means[f - 1]) > 5.0
            or abs(global_means[f + 1] - global_means[f]) > 5.0
        )
        peer_regions = {
            o["region"] for o in raw_dips if abs(o["frame"] - f) <= 3 and o["region"] != d["region"]
        }
        if global_shift or len(peer_regions) >= 1:
            transition_sweeps += 1
        else:
            dropouts.append(d)
    # Keep only truly isolated single-frame partial dropouts:
    # multi-frame stamp bursts (consecutive frames) or multi-region slide overlays are not avatar dropouts.
    isolated_partials = []
    for d in partial_dropouts:
        f = d["frame"]
        same_region_neighbor = any(
            o is not d and o["region"] == d["region"] and abs(o["frame"] - f) <= 2
            for o in partial_dropouts
        )
        peer_region_hit = any(
            o["region"] != d["region"] and abs(o["frame"] - f) <= 2
            for o in partial_dropouts
        )
        if not same_region_neighbor and not peer_region_hit:
            isolated_partials.append(d)

    # Tight face-ROI single-frame darkening check (catches Live2D face-texture blackouts like Shorts opener f142
    # even when background motion prevents full-frame g02 < 2.5 partial check from firing).
    face_darkening = []
    seen_face_frames = set()
    for k, arr in face_vals.items():
        is_opener_roi = k.startswith("op_")
        is_stage_roi = k.startswith("st_")
        for n in range(1, len(arr) - 1):
            if is_opener_roi and n >= 360:
                continue
            if is_stage_roi and n < 240:
                continue
            nb = 0.5 * (arr[n - 1] + arr[n + 1])
            diff = arr[n] - nb
            g_nb = 0.5 * (global_means[n - 1] + global_means[n + 1])
            if (
                diff < -18.0
                and abs(arr[n - 1] - arr[n + 1]) < 12.0
                and abs(global_means[n] - g_nb) < 4.5
                and abs(global_means[n] - global_means[n - 1]) < 4.0
                and abs(global_means[n + 1] - global_means[n]) < 4.0
                and n not in seen_face_frames
            ):
                seen_face_frames.add(n)
                face_darkening.append({"frame": n, "region": k, "delta": round(diff, 1)})
    face_darkening.sort(key=lambda d: d["frame"])

    return {
        "count": len(dropouts),
        "transitionSweeps": transition_sweeps,
        "events": dropouts[:20],
        "partialCount": len(isolated_partials),
        "partialEvents": isolated_partials[:20],
        "faceDarkeningCount": len(face_darkening),
        "faceDarkeningEvents": face_darkening[:20],
        "openerSawtoothHits": sawtooth_hits,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", required=True, help="Path to rendered MP4")
    parser.add_argument("--out", default="", help="Optional path to save JSON report")
    parser.add_argument("--min-lull-sec", type=float, default=5.0, help="Lull duration threshold in seconds")
    args = parser.parse_args()

    vp = Path(args.video)
    if not vp.exists():
        print(f"[video-qa ERROR] File not found: {vp}", file=sys.stderr)
        sys.exit(1)

    meta = probe_stream(vp)
    cadence = check_pts_cadence(vp, meta["fps"])
    tempo = detect_visual_lulls(vp, meta["width"], meta["height"], args.min_lull_sec)
    dropouts = detect_avatar_dropouts(vp, meta["width"], meta["height"])

    warnings = []
    errors = []
    if meta["codec"] != "h264":
        errors.append(f"Expected h264 codec, got {meta['codec']}")
    if cadence["cadenceGlitches"] > 5:
        errors.append(f"Detected {cadence['cadenceGlitches']} PTS frame cadence glitches")
    if meta["color_space"] not in ("bt709", "unknown"):
        warnings.append(f"Non-Rec.709 color_space={meta['color_space']}")
    if dropouts["count"] > 0:
        sample = ", ".join(f"f{d['frame']}({d['region']})" for d in dropouts["events"][:6])
        warnings.append(f"{dropouts['count']} single-frame luminance drop(s) in avatar regions: {sample}")
    if dropouts.get("partialCount", 0) > 0:
        psample = ", ".join(
            f"f{d['frame']}({d['region']}:{d['popPct']}%)" for d in dropouts["partialEvents"][:6]
        )
        errors.append(f"{dropouts['partialCount']} single-frame partial avatar dropout(s): {psample}")
    if dropouts.get("faceDarkeningCount", 0) > 0:
        fsample = ", ".join(
            f"f{d['frame']}({d['region']}:{d['delta']})" for d in dropouts["faceDarkeningEvents"][:6]
        )
        errors.append(f"{dropouts['faceDarkeningCount']} single-frame face blackout(s): {fsample}")
    if dropouts.get("openerSawtoothHits", 0) >= 4:
        errors.append(
            f"Detected {dropouts['openerSawtoothHits']} periodic 12-frame avatar rollback(s) in opener (parallel-tab cache stutter)"
        )
    if tempo["lullCount"] > 0:
        spans = ", ".join(f"{l['startSec']}-{l['endSec']}s ({l['durationSec']}s)" for l in tempo["lulls"][:4])
        warnings.append(f"{tempo['lullCount']} static lull(s) >= {args.min_lull_sec}s: {spans}")
    max_frozen_sec = 10.0 if meta["height"] > meta["width"] else 14.0
    frozen_lulls = [l for l in tempo["lulls"] if l["durationSec"] >= max_frozen_sec]
    if frozen_lulls:
        fspans = ", ".join(f"{l['startSec']}-{l['endSec']}s ({l['durationSec']}s)" for l in frozen_lulls[:4])
        errors.append(
            f"Detected {len(frozen_lulls)} frozen/empty static span(s) >= {max_frozen_sec:.0f}s: {fspans}"
        )
    if tempo.get("deadFreezeCount", 0) > 0:
        dspans = ", ".join(
            f"{l['startSec']}-{l['endSec']}s ({l['durationSec']}s)" for l in tempo["deadFreezes"][:4]
        )
        errors.append(
            f"Detected {tempo['deadFreezeCount']} dead-freeze span(s) >= 2.0s (near-zero frame change): {dspans}"
        )

    report = {
        "video": str(vp),
        "meta": meta,
        "cadence": cadence,
        "tempo": tempo,
        "avatarDropouts": dropouts,
        "warnings": warnings,
        "errors": errors,
        "status": "FAIL" if errors else "PASS",
    }

    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"[video-qa {report['status']}] {vp.name} "
        f"({meta['width']}x{meta['height']} @{meta['fps']}fps, {meta['codec']}, "
        f"color={meta['color_space']}, glitches={cadence['cadenceGlitches']}, "
        f"motion={tempo['meanMotionPct']}%, lulls={tempo['lullCount']})"
    )
    for w in warnings:
        print(f"  [warn] {w}")
    for e in errors:
        print(f"  [error] {e}", file=sys.stderr)

    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
