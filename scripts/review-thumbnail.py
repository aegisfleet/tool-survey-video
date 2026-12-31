#!/usr/bin/env python3
"""
Automated Thumbnail Quality Gate for tool-survey-video (16:9 & 9:16).

Checks:
  1. Resolution, aspect ratio, and YouTube 2 MB file size limit.
  2. Character presence & upper-head void ratio (catches tiny characters / excessive empty yellow void).
  3. Visual metaphor / graphic richness inside the content/card zone (catches text-only cards).

Usage:
  python3 scripts/review-thumbnail.py --image out/mercari/mercari_thumb_16x9.jpg
  python3 scripts/review-thumbnail.py --image out/mercari/mercari_thumb_9x16.jpg --shorts
  python3 scripts/review-thumbnail.py --dir /tmp/channel_thumbs --json
"""
import argparse
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

MAX_BYTES = 2 * 1024 * 1024  # YouTube 2 MB hard limit


def yellow_bg_mask(rgb: np.ndarray) -> np.ndarray:
    """Detect Pattern 2 yellow sunburst rays (including pale-yellow speedlines)."""
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    is_yellow = (r >= 200) & (g >= 170) & (b <= 145) & ((r - b) >= 85) & ((g - b) >= 60)
    is_cream_ray = (r >= 235) & (g >= 225) & (b >= 150) & (b <= 230) & ((r - b) >= 25)
    return is_yellow | is_cream_ray


def analyze_thumbnail(img_path: str, is_shorts: bool | None = None) -> dict:
    p = Path(img_path)
    errors: list[str] = []
    warnings: list[str] = []

    if not p.exists():
        return {"path": str(p), "status": "FAIL", "errors": [f"File not found: {p}"], "warnings": []}

    size_bytes = p.stat().st_size
    if size_bytes > MAX_BYTES:
        errors.append(f"File size {size_bytes / (1024*1024):.2f} MB exceeds YouTube 2.0 MB limit.")
    if size_bytes < 5000:
        errors.append(f"File size {size_bytes} bytes is suspiciously small.")

    im = Image.open(p).convert("RGB")
    w, h = im.size
    if is_shorts is None:
        is_shorts = h > w

    if is_shorts:
        if w != 1080 or h != 1920:
            warnings.append(f"Expected 1080x1920 for 9:16 Shorts thumbnail, got {w}x{h}.")
    else:
        ratio = w / max(1, h)
        if abs(ratio - 16 / 9) > 0.03:
            errors.append(f"Expected 16:9 aspect ratio, got {w}x{h} ({ratio:.2f}).")
        elif w < 1280 or h < 720:
            errors.append(f"Resolution {w}x{h} is below YouTube HD minimum (1280x720).")

    aw, ah = (270, 480) if is_shorts else (480, 270)
    arr = np.asarray(im.resize((aw, ah), Image.Resampling.BILINEAR), dtype=np.uint8)
    bg = yellow_bg_mask(arr)
    overall_bg_ratio = float(bg.mean())
    is_yellow_theme = overall_bg_ratio >= 0.14

    layout_mode = "shorts_bottom"
    if is_shorts:
        # 9:16: characters occupy bottom 42% (y = 58%..100%); upper-head band is y = 58%..74%
        char_zone = bg[int(ah * 0.58) :, :]
        head_zone = bg[int(ah * 0.58) : int(ah * 0.74), :]
        char_bg_ratio = float(char_zone.mean())
        head_bg_ratio = float(head_zone.mean())
    else:
        # 16:9: compare right-side character layout (x>=58%, y>=28%) vs flank layout (left<26% + right>=74%, y>=28%)
        right_zone = bg[int(ah * 0.25) :, int(aw * 0.58) :]
        flank_zone = np.concatenate(
            [bg[int(ah * 0.25) :, : int(aw * 0.24)], bg[int(ah * 0.25) :, int(aw * 0.76) :]], axis=1
        )
        if float(right_zone.mean()) <= float(flank_zone.mean()):
            layout_mode = "right_chars"
            char_bg_ratio = float(right_zone.mean())
            head_bg_ratio = float(bg[int(ah * 0.18) : int(ah * 0.45), int(aw * 0.62) :].mean())
        else:
            layout_mode = "flank_chars"
            char_bg_ratio = float(flank_zone.mean())
            head_bg_ratio = float(
                np.concatenate(
                    [
                        bg[int(ah * 0.20) : int(ah * 0.50), : int(aw * 0.24)],
                        bg[int(ah * 0.20) : int(ah * 0.50), int(aw * 0.76) :],
                    ],
                    axis=1,
                ).mean()
            )

    # Visual metaphor / colorful graphic richness in the card/content zone
    if is_shorts:
        card_rgb = arr[int(ah * 0.23) : int(ah * 0.57), int(aw * 0.04) : int(aw * 0.96)]
    elif layout_mode == "flank_chars":
        card_rgb = arr[int(ah * 0.42) : int(ah * 0.95), int(aw * 0.24) : int(aw * 0.76)]
    else:
        card_rgb = arr[int(ah * 0.40) : int(ah * 0.95), int(aw * 0.03) : int(aw * 0.54)]

    c_r = card_rgb[:, :, 0].astype(np.int16)
    c_g = card_rgb[:, :, 1].astype(np.int16)
    c_b = card_rgb[:, :, 2].astype(np.int16)
    c_max = np.maximum(np.maximum(c_r, c_g), c_b)
    c_min = np.minimum(np.minimum(c_r, c_g), c_b)
    chroma = c_max - c_min
    is_card_yellow = yellow_bg_mask(card_rgb)
    is_graphic_accent = (chroma >= 55) & (~is_card_yellow) & (c_max >= 70)
    graphic_accent_ratio = float(is_graphic_accent.mean())

    # 4. Mobile-first legibility check: detect cramped multi-column (>=3) side-by-side cards in 9:16 Shorts
    # Separate cards leave >=2 interior vertical yellow-background gutters through the middle band (x=15%..85%).
    if is_shorts and is_yellow_theme:
        mid_bg = bg[int(ah * 0.34) : int(ah * 0.54), int(aw * 0.15) : int(aw * 0.85)]
        gutter_cols = mid_bg.mean(axis=0) > 0.55
        gutters, prev = 0, False
        for flag in gutter_cols:
            if flag and not prev:
                gutters += 1
            prev = bool(flag)
        if gutters >= 2:
            errors.append(
                f"Cramped {gutters + 1}-column horizontal cards detected in 9:16 Shorts (unreadable at smartphone shelf width ~120px). Use 1 single wide visual metaphor diagram card instead."
            )
    elif not is_shorts and is_yellow_theme:
        # Check interior of left content zone (x=8%..46%, y=46%..90%) for >=2 yellow gutters splitting into >=3 cramped cards
        l_bg = bg[int(ah * 0.46) : int(ah * 0.90), int(aw * 0.08) : int(aw * 0.46)]
        def count_gutters(mask_1d, min_run=3):
            g, run = 0, 0
            for flag in mask_1d:
                if flag:
                    run += 1
                    if run == min_run:
                        g += 1
                else:
                    run = 0
            return g
        v_gutters = count_gutters(l_bg.mean(axis=0) > 0.55)
        h_gutters = count_gutters(l_bg.mean(axis=1) > 0.55)
        if v_gutters >= 2:
            errors.append(
                f"Cramped {v_gutters + 1}-column vertical cards detected in 16:9 left zone (unreadable at smartphone width). Use 1 single hero visual metaphor diagram card instead."
            )
        elif h_gutters >= 2:
            errors.append(
                f"Cramped {h_gutters + 1}-row stacked cards detected in 16:9 left zone (too text-dense for smartphone width). Use 1 single hero visual metaphor diagram card instead."
            )

    # 5. Dual-character face separation guardrail (catches one character's head/effects occluding the other's face)
    if is_yellow_theme:
        if is_shorts:
            fz_rgb = arr[int(ah * 0.60) : int(ah * 0.90), :]
            fz_bg = bg[int(ah * 0.60) : int(ah * 0.90), :]
            min_sep_ratio = 0.28
        else:
            fz_rgb = arr[int(ah * 0.30) : int(ah * 0.85), int(aw * 0.45) :]
            fz_bg = bg[int(ah * 0.30) : int(ah * 0.85), int(aw * 0.45) :]
            min_sep_ratio = 0.19
        fr = fz_rgb[:, :, 0].astype(np.int16)
        fg = fz_rgb[:, :, 1].astype(np.int16)
        fb = fz_rgb[:, :, 2].astype(np.int16)
        skin = (~fz_bg) & (fr >= 195) & (fg >= 145) & (fb >= 115) & (fr > fg) & (fg > fb) & ((fr - fb) >= 18) & ((fr - fg) <= 75)
        col_skin = skin.sum(axis=0).astype(np.float32)
        if col_skin.sum() >= 60:
            # Smooth 1D skin profile to find distinct face peaks separated by a non-skin valley
            k = 9
            smooth = np.convolve(col_skin, np.ones(k) / k, mode="same")
            thresh = max(2.0, float(smooth.max()) * 0.25)
            above = smooth >= thresh
            clusters = []
            start = None
            for idx, val in enumerate(above):
                if val and start is None:
                    start = idx
                elif not val and start is not None:
                    if idx - start >= 6:
                        seg = smooth[start:idx]
                        center = start + float(np.argmax(seg))
                        mass = float(col_skin[start:idx].sum())
                        clusters.append((mass, center))
                    start = None
            if start is not None and len(above) - start >= 6:
                seg = smooth[start:]
                center = start + float(np.argmax(seg))
                mass = float(col_skin[start:].sum())
                clusters.append((mass, center))
            clusters.sort(reverse=True)
            if len(clusters) < 2:
                errors.append(
                    "Dual-character face overlap/occlusion detected: fewer than 2 distinct face regions visible in character zone."
                )
            else:
                sep_ratio = abs(clusters[0][1] - clusters[1][1]) / float(aw)
                if sep_ratio < min_sep_ratio:
                    errors.append(
                        f"Dual-character face overlap detected: face centers too close ({sep_ratio*100:.1f}% < {min_sep_ratio*100:.0f}% of width)."
                    )

    if is_yellow_theme:
        if is_shorts:
            if char_bg_ratio > 0.54 or head_bg_ratio > 0.78:
                errors.append(
                    f"Characters too small / excessive yellow void in 9:16 bottom half (charBg={char_bg_ratio*100:.1f}%, headBg={head_bg_ratio*100:.1f}%)."
                )
            elif char_bg_ratio > 0.44 or head_bg_ratio > 0.65:
                warnings.append(
                    f"Slightly high yellow void above 9:16 characters (charBg={char_bg_ratio*100:.1f}%, headBg={head_bg_ratio*100:.1f}%)."
                )
        else:
            if char_bg_ratio > 0.48 or head_bg_ratio > 0.85:
                errors.append(
                    f"Characters too small / excessive yellow void in 16:9 ({layout_mode}: charBg={char_bg_ratio*100:.1f}%, headBg={head_bg_ratio*100:.1f}%)."
                )
            elif char_bg_ratio > 0.36 or head_bg_ratio > 0.68:
                warnings.append(
                    f"Slightly high yellow void above 16:9 characters ({layout_mode}: charBg={char_bg_ratio*100:.1f}%, headBg={head_bg_ratio*100:.1f}%)."
                )

        if graphic_accent_ratio < 0.045:
            warnings.append(
                f"Low visual metaphor/graphic density in content zone (accent={graphic_accent_ratio*100:.1f}% < 4.5%). Add visual icons/diagrams instead of text-only cards."
            )

    status = "FAIL" if errors else ("WARN" if warnings else "PASS")
    return {
        "path": str(p),
        "kind": "9:16" if is_shorts else "16:9",
        "layout": layout_mode,
        "size": f"{w}x{h}",
        "kb": round(size_bytes / 1024, 1),
        "yellowTheme": is_yellow_theme,
        "overallBgPct": round(overall_bg_ratio * 100, 1),
        "charZoneBgPct": round(char_bg_ratio * 100, 1),
        "headZoneBgPct": round(head_bg_ratio * 100, 1),
        "graphicAccentPct": round(graphic_accent_ratio * 100, 1),
        "status": status,
        "errors": errors,
        "warnings": warnings,
    }


def main():
    ap = argparse.ArgumentParser(description="Automated thumbnail quality gate")
    ap.add_argument("--image", help="Single thumbnail image path to check")
    ap.add_argument("--shorts", action="store_true", help="Force 9:16 Shorts mode")
    ap.add_argument("--dir", help="Batch-audit all .jpg/.png files in a directory")
    ap.add_argument("--json", action="store_true", help="Emit JSON output")
    args = ap.parse_args()

    if args.image:
        res = analyze_thumbnail(args.image, is_shorts=True if args.shorts else None)
        if args.json:
            print(json.dumps(res, ensure_ascii=False, indent=2))
        else:
            print(
                f"[thumb-qa {res['status']}] {Path(res['path']).name} "
                f"({res['kind']} {res['size']}, {res['kb']}KB, {res['layout']}, "
                f"charBg={res['charZoneBgPct']}%, headBg={res['headZoneBgPct']}%, accent={res['graphicAccentPct']}%)"
            )
            for e in res["errors"]:
                print(f"  [error] {e}")
            for w in res["warnings"]:
                print(f"  [warn]  {w}")
        sys.exit(1 if res["status"] == "FAIL" else 0)

    if args.dir:
        d = Path(args.dir)
        files = sorted([f for f in d.iterdir() if f.suffix.lower() in (".jpg", ".jpeg", ".png")])
        results = [analyze_thumbnail(str(f)) for f in files]
        if args.json:
            print(json.dumps(results, ensure_ascii=False, indent=2))
        else:
            for r in results:
                if r["status"] != "PASS":
                    print(
                        f"[{r['status']:4s}] {Path(r['path']).name:32s} "
                        f"charBg={r['charZoneBgPct']:4.1f}% headBg={r['headZoneBgPct']:4.1f}% accent={r['graphicAccentPct']:4.1f}% "
                        f"| {'; '.join(r['errors'] + r['warnings'])}"
                    )
            counts = {k: sum(1 for r in results if r["status"] == k) for k in ("PASS", "WARN", "FAIL")}
            print(f"Summary ({len(results)} files): PASS={counts['PASS']} WARN={counts['WARN']} FAIL={counts['FAIL']}")
        return

    ap.print_help()
    sys.exit(2)


if __name__ == "__main__":
    main()
