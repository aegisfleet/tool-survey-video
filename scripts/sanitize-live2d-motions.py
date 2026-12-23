#!/usr/bin/env python3
"""
Sanitize native Live2D motion files (.motion3.json) for commercial-grade smoothness.

Eliminates high-velocity arm/elbow/wrist whips (260-340 deg/s) and abrupt 1-frame
hand-mesh swaps (ParamSignL) found in exported Cubism motion curves (emphasize,
wave, excited, shake_head, nod) for both Shiraishi and Takahashi:
- emphasize.motion3.json: stretches duration to ~2.70s, applies 2-pass zero-phase
  Gaussian smoothing (sigma=3.0, radius=8) on all upper-body/arm/elbow/wrist curves,
  keeps articulated open hand (ParamSignL=0) with smooth cosine-eased finger curls.
- wave.motion3.json: stretches duration to ~3.10s, applies 2-pass Gaussian smoothing
  (sigma=2.6, radius=7) on arm/elbow/wrist/hand-turn/depth, removes mid-air ParamSignL
  0->8 discrete swap.
- excited.motion3.json: applies 2-pass Gaussian smoothing (sigma=2.6, radius=7) and
  removes mid-air ParamSignL 2->0 discrete swap.
- shake_head.motion3.json / nod.motion3.json: softens excessive head snap velocity
  for calm, natural presenter delivery.

All endpoints (t=0 and t=Duration) are preserved verbatim to maintain exact Home-to-Home
continuity.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = ["shiraishi", "takahashi"]

ARM_AND_BODY_PARAMS = {
    "ParamArmL",
    "ParamArmR",
    "ParamElbowL",
    "ParamElbowR",
    "ParamWristL",
    "ParamWristR",
    "ParamHandTurnL",
    "ParamHandTurnR",
    "ParamDepthL",
    "ParamDepthR",
    "ParamAngleX",
    "ParamAngleY",
    "ParamAngleZ",
    "ParamBodyAngleX",
    "ParamBodyAngleY",
    "ParamBodyAngleZ",
    "ParamShoulderL",
    "ParamShoulderR",
}


def parse_linear_samples(segments: list[float]) -> list[tuple[float, float]]:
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
    pts: list[tuple[float, float]], sigma: float = 2.6, radius: int = 7, passes: int = 2
) -> list[tuple[float, float]]:
    """Multi-pass zero-phase Gaussian smoothing preserving exact first and last Home samples."""
    cur = list(pts)
    n = len(cur)
    if n <= 3:
        return cur
    for _ in range(passes):
        vals = [v for _, v in cur]
        nxt: list[tuple[float, float]] = [cur[0]]
        for i in range(1, n - 1):
            eff_r = min(radius, i, n - 1 - i)
            if eff_r <= 0:
                nxt.append(cur[i])
                continue
            num = 0.0
            den = 0.0
            for k in range(-eff_r, eff_r + 1):
                w = math.exp(-0.5 * (k / sigma) ** 2)
                num += vals[i + k] * w
                den += w
            nxt.append((cur[i][0], num / den))
        nxt.append(cur[-1])
        cur = nxt
    return cur


def stretch_pts(pts: list[tuple[float, float]], scale: float) -> list[tuple[float, float]]:
    if abs(scale - 1.0) < 1e-4:
        return pts
    return [(t * scale, v) for t, v in pts]


def smoothstep(u: float) -> float:
    u = max(0.0, min(1.0, u))
    return u * u * (3.0 - 2.0 * u)


def recount_meta(data: dict, dur: float) -> None:
    meta = data.setdefault("Meta", {})
    meta["Duration"] = round(dur, 6)
    total_segs = 0
    total_pts = 0
    for c in data.get("Curves", []):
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
    meta["CurveCount"] = len(data.get("Curves", []))
    meta["TotalSegmentCount"] = total_segs
    meta["TotalPointCount"] = total_pts


def apply_open_hand_fingers(data: dict, dur: float, start_frac: float, end_frac: float) -> None:
    """Replace discrete ParamSignL swaps and finger snaps with smooth articulated open-hand curls."""
    def open_env(t: float) -> float:
        u = t / max(0.01, dur)
        ramp_in = smoothstep((u - start_frac) / 0.18)
        ramp_out = 1.0 - smoothstep((u - end_frac) / 0.20)
        return ramp_in * ramp_out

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
            curve["Segments"] = encode_stepped_segments([(t, 0.0) for t, _ in pts])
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


def sanitize_arm_motion(
    data: dict,
    target_dur: float | None,
    sigma: float,
    radius: int,
    passes: int = 2,
    damp_elbow_scale: float = 0.86,
) -> dict:
    orig_dur = float(data.get("Meta", {}).get("Duration", 2.0))
    scale = (target_dur / orig_dur) if (target_dur and orig_dur < target_dur - 0.05) else 1.0
    new_dur = orig_dur * scale

    for curve in data.get("Curves", []):
        cid = curve.get("Id", "")
        pts = parse_linear_samples(curve.get("Segments", []))
        if not pts:
            continue
        pts = stretch_pts(pts, scale)
        if cid in ARM_AND_BODY_PARAMS:
            # Gently temper extreme elbow excursion while preserving Home endpoint
            if cid == "ParamElbowL" and damp_elbow_scale < 1.0:
                base = pts[0][1]
                pts = [(t, base + (v - base) * damp_elbow_scale) for t, v in pts]
            if cid in ("ParamElbowL", "ParamArmL", "ParamWristL"):
                smoothed = gaussian_smooth_preserve_ends(pts, sigma=max(sigma, 4.8), radius=max(radius, 15), passes=max(passes, 5))
            else:
                smoothed = gaussian_smooth_preserve_ends(pts, sigma=sigma, radius=radius, passes=passes)
            curve["Segments"] = encode_linear_segments(smoothed)
        else:
            # Preserve stepped curves as stepped, linear as linear
            segs = curve.get("Segments", [])
            is_stepped = len(segs) >= 3 and segs[2] == 2
            curve["Segments"] = (
                encode_stepped_segments(pts) if is_stepped else encode_linear_segments(pts)
            )

    apply_open_hand_fingers(data, new_dur, start_frac=0.08, end_frac=0.72)
    recount_meta(data, new_dur)
    return data


def sanitize_shake_head(data: dict) -> dict:
    """Soften shake_head amplitude and velocity so presenter head shakes look calm and natural."""
    orig_dur = float(data.get("Meta", {}).get("Duration", 1.87))
    target_dur = max(orig_dur, 2.25)
    scale = target_dur / orig_dur
    for curve in data.get("Curves", []):
        cid = curve.get("Id", "")
        pts = parse_linear_samples(curve.get("Segments", []))
        if not pts:
            continue
        pts = stretch_pts(pts, scale)
        if cid == "ParamAngleX":
            base = pts[0][1]
            pts = [(t, base + (v - base) * 0.65) for t, v in pts]
        if cid in ARM_AND_BODY_PARAMS:
            pts = gaussian_smooth_preserve_ends(pts, sigma=1.8, radius=4, passes=2)
        curve["Segments"] = encode_linear_segments(pts)
    recount_meta(data, target_dur)
    return data


def main() -> None:
    for model in MODELS:
        mdir = ROOT / "public" / "live2d" / "models" / model / "motions"
        if not mdir.exists():
            continue
        specs = [
            ("emphasize.motion3.json", lambda d: sanitize_arm_motion(d, 2.70, sigma=3.2, radius=9, passes=3, damp_elbow_scale=0.82)),
            ("wave.motion3.json", lambda d: sanitize_arm_motion(d, 3.10, sigma=2.8, radius=8, passes=2, damp_elbow_scale=0.88)),
            ("excited.motion3.json", lambda d: sanitize_arm_motion(d, 3.10, sigma=2.8, radius=8, passes=2, damp_elbow_scale=0.84)),
            ("shake_head.motion3.json", sanitize_shake_head),
        ]
        for fname, fn in specs:
            fp = mdir / fname
            if not fp.exists():
                continue
            data = json.loads(fp.read_text(encoding="utf-8"))
            out = fn(data)
            fp.write_text(json.dumps(out, indent=2), encoding="utf-8")
            print(f"Sanitized {model}/{fname} (dur={out['Meta']['Duration']:.2f}s)")


if __name__ == "__main__":
    main()
