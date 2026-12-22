#!/usr/bin/env python3
"""
Sanitize native Live2D motion files (.motion3.json) for commercial-grade smoothness.

Eliminates 1-frame parameter velocity spikes and abrupt hand-mesh swaps found in
exported Cubism motion curves (emphasize, wave, excited) for both Shiraishi and Takahashi:
- emphasize.motion3.json: removes the 1-frame ParamSignL (0->4->0) discrete ArtMesh swap
  and replaces the 1-frame finger curl/fan snaps with smooth cosine-eased open-hand
  presenter curls, plus smooths ParamDepthL.
- wave.motion3.json: smooths the 1-frame ParamHandTurnL (0.74->0.26) and ParamDepthL spikes.
- excited.motion3.json: smooths 1-frame finger curl/fan, ParamDepthL, and ParamElbowL spikes.

All endpoints (t=0 and t=Duration) are preserved verbatim to maintain exact Home-to-Home
continuity.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = ["shiraishi", "takahashi"]


def parse_linear_samples(segments: list[float]) -> list[tuple[float, float]]:
    """Extract (t, v) keyframe samples from Linear/Stepped/Bezier segments."""
    if len(segments) < 2:
        return []
    pts: list[tuple[float, float]] = [(float(segments[0]), float(segments[1]))]
    i = 2
    while i < len(segments):
        stype = segments[i]
        if stype in (0, 2, 3):
            pts.append((float(segments[i + 1]), float(segments[i + 2])))
            i += 3
        elif stype == 1:
            pts.append((float(segments[i + 5]), float(segments[i + 6])))
            i += 7
        else:
            break
    return pts


def encode_linear_segments(pts: list[tuple[float, float]]) -> list[float]:
    """Encode (t, v) samples as standard Cubism Linear segments [t0, v0, 0, t1, v1, ...]."""
    if not pts:
        return []
    segs: list[float] = [round(pts[0][0], 6), round(pts[0][1], 4)]
    for t, v in pts[1:]:
        segs.extend([0, round(t, 6), round(v, 4)])
    return segs


def encode_stepped_segments(pts: list[tuple[float, float]]) -> list[float]:
    if not pts:
        return []
    segs: list[float] = [round(pts[0][0], 6), round(pts[0][1], 4)]
    for t, v in pts[1:]:
        segs.extend([2, round(t, 6), round(v, 4)])
    return segs


def gaussian_smooth_preserve_ends(
    pts: list[tuple[float, float]], sigma: float = 1.6, radius: int = 4
) -> list[tuple[float, float]]:
    """Zero-phase Gaussian smoothing preserving exact first and last Home samples."""
    n = len(pts)
    if n <= 2:
        return pts
    vals = [v for _, v in pts]
    out: list[tuple[float, float]] = [pts[0]]
    for i in range(1, n - 1):
        # Taper smoothing radius near endpoints so transition into Home is seamless
        eff_r = min(radius, i, n - 1 - i)
        if eff_r <= 0:
            out.append(pts[i])
            continue
        num = 0.0
        den = 0.0
        for k in range(-eff_r, eff_r + 1):
            w = math.exp(-0.5 * (k / sigma) ** 2)
            num += vals[i + k] * w
            den += w
        out.append((pts[i][0], num / den))
    out.append(pts[-1])
    return out


def smoothstep(u: float) -> float:
    u = max(0.0, min(1.0, u))
    return u * u * (3.0 - 2.0 * u)


def sanitize_emphasize(data: dict) -> dict:
    """Make emphasize.motion3.json 100% free of discrete hand swaps and 1-frame finger pops."""
    dur = float(data.get("Meta", {}).get("Duration", 1.966667))
    # Smooth presenter open-hand envelope: rises smoothly 0.15s..0.52s, holds, relaxes 1.38s..1.78s
    def open_env(t: float) -> float:
        ramp_in = smoothstep((t - 0.15) / 0.37)
        ramp_out = 1.0 - smoothstep((t - 1.38) / 0.40)
        return ramp_in * ramp_out

    # Gentle natural presenter open-hand finger targets (articulated hand, ParamSignL = 0)
    curl_targets = {
        "ParamCurlThumbL": 0.12,
        "ParamCurlIndexL": 0.08,
        "ParamCurlMiddleL": 0.14,
        "ParamCurlRingL": 0.22,
        "ParamCurlLittleL": 0.28,
    }
    fan_targets = {
        "ParamFanThumbL": 0.18,
        "ParamFanIndexL": 0.12,
        "ParamFanMiddleL": 0.06,
        "ParamFanRingL": 0.02,
        "ParamFanLittleL": -0.02,
    }

    for curve in data.get("Curves", []):
        cid = curve.get("Id", "")
        pts = parse_linear_samples(curve.get("Segments", []))
        if not pts:
            continue
        if cid == "ParamSignL":
            # Keep articulated hand (0) throughout — eliminates 1-frame ArtMesh pop completely
            zero_pts = [(t, 0.0) for t, _ in pts]
            curve["Segments"] = encode_stepped_segments(zero_pts)
        elif cid in curl_targets:
            base = pts[0][1]
            target = curl_targets[cid]
            new_pts = [(t, base + (target - base) * open_env(t)) for t, _ in pts]
            new_pts[0] = (pts[0][0], base)
            new_pts[-1] = (pts[-1][0], pts[-1][1])
            curve["Segments"] = encode_linear_segments(new_pts)
        elif cid in fan_targets:
            base = pts[0][1]
            target = fan_targets[cid]
            new_pts = [(t, base + (target - base) * open_env(t)) for t, _ in pts]
            new_pts[0] = (pts[0][0], base)
            new_pts[-1] = (pts[-1][0], pts[-1][1])
            curve["Segments"] = encode_linear_segments(new_pts)
        elif cid in ("ParamDepthL", "ParamElbowL", "ParamArmL", "ParamWristL", "ParamHandTurnL"):
            smoothed = gaussian_smooth_preserve_ends(pts, sigma=1.5, radius=3)
            curve["Segments"] = encode_linear_segments(smoothed)

    # Recompute Meta segment/point counts cleanly
    recount_meta(data, dur)
    return data


def sanitize_wave(data: dict) -> dict:
    """Eliminate 1-frame ParamHandTurnL and ParamDepthL spikes in wave.motion3.json."""
    dur = float(data.get("Meta", {}).get("Duration", 2.533333))
    for curve in data.get("Curves", []):
        cid = curve.get("Id", "")
        if cid in ("ParamHandTurnL", "ParamDepthL"):
            pts = parse_linear_samples(curve.get("Segments", []))
            if pts:
                smoothed = gaussian_smooth_preserve_ends(pts, sigma=1.8, radius=4)
                curve["Segments"] = encode_linear_segments(smoothed)
    recount_meta(data, dur)
    return data


def sanitize_excited(data: dict) -> dict:
    """Smooth 1-frame finger curl/fan, ParamDepthL, and ParamElbowL spikes in excited.motion3.json."""
    dur = float(data.get("Meta", {}).get("Duration", 2.8))
    smooth_ids = {
        "ParamDepthL",
        "ParamElbowL",
        "ParamCurlThumbL",
        "ParamFanThumbL",
        "ParamCurlIndexL",
        "ParamFanIndexL",
        "ParamCurlMiddleL",
        "ParamFanMiddleL",
        "ParamCurlRingL",
        "ParamFanRingL",
        "ParamCurlLittleL",
        "ParamFanLittleL",
    }
    for curve in data.get("Curves", []):
        cid = curve.get("Id", "")
        if cid in smooth_ids:
            pts = parse_linear_samples(curve.get("Segments", []))
            if pts:
                smoothed = gaussian_smooth_preserve_ends(pts, sigma=1.8, radius=4)
                curve["Segments"] = encode_linear_segments(smoothed)
    recount_meta(data, dur)
    return data


def recount_meta(data: dict, dur: float) -> None:
    curves = data.get("Curves", [])
    total_segs = 0
    total_pts = 0
    for c in curves:
        segs = c.get("Segments", [])
        if len(segs) < 2:
            continue
        total_pts += 1
        i = 2
        while i < len(segs):
            st = segs[i]
            if st in (0, 2, 3):
                total_segs += 1
                total_pts += 1
                i += 3
            elif st == 1:
                total_segs += 1
                total_pts += 3
                i += 7
            else:
                break
    meta = data.setdefault("Meta", {})
    meta["Duration"] = dur
    meta["CurveCount"] = len(curves)
    meta["TotalSegmentCount"] = total_segs
    meta["TotalPointCount"] = total_pts


def main() -> None:
    handlers = {
        "emphasize.motion3.json": sanitize_emphasize,
        "wave.motion3.json": sanitize_wave,
        "excited.motion3.json": sanitize_excited,
    }
    for model in MODELS:
        motions_dir = ROOT / "public" / "live2d" / "models" / model / "motions"
        for filename, fn in handlers.items():
            fp = motions_dir / filename
            if not fp.exists():
                continue
            with fp.open("r", encoding="utf-8") as f:
                data = json.load(f)
            cleaned = fn(data)
            with fp.open("w", encoding="utf-8") as f:
                json.dump(cleaned, f, indent=2)
                f.write("\n")
            print(f"Sanitized {model}/{filename}")


if __name__ == "__main__":
    main()
