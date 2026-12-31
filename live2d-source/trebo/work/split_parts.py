#!/usr/bin/env python3
"""Trebo base cutout + part segmentation (simple rig prep, no SDK needed).

Input : work/input/media-generation-*.webp (generated neutral base, white bg)
Output: work/input/source.png        transparent base
        work/parts/<Part>.png        same-canvas transparent layers
        work/parts/face/<variant>.png expression variants (eyes/mouth)
        work/parts/composite.png     recomposite check
        work/parts/parts.json        bboxes / pivots measured
Canvas 1600x1600. Screen-left = character's right (Live2D L/R convention:
parts named by character side, so ArmL is on screen right).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / "work"
PARTS = WORK / "parts"
(PARTS / "face").mkdir(parents=True, exist_ok=True)
SRC = next((WORK / "input").glob("media-generation-*.webp"))

img = Image.open(SRC).convert("RGB")
W, H = img.size
a = np.asarray(img).astype(np.int16)

# --- background removal: flood fill near-white connected to border ---
near_white = a.min(axis=2) > 242
lab, _ = ndimage.label(near_white)
border = set(np.unique(np.concatenate([lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(border))
alpha = np.array(Image.fromarray(np.where(bg, 0, 255).astype(np.uint8))
                 .filter(ImageFilter.GaussianBlur(1.2)))
alpha[ndimage.binary_erosion(~bg, iterations=3)] = 255
alpha[bg & (ndimage.distance_transform_edt(bg) > 3)] = 0
rgba = np.dstack([np.asarray(img), alpha]).astype(np.uint8)
Image.fromarray(rgba, "RGBA").save(WORK / "input" / "source.png")
solid = alpha > 128


def poly_mask(points):
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return np.asarray(m) > 0


def save_part(name, mask, fill=None):
    """Save layer; fill=(mask, rgb) paints underpaint where mask is True."""
    out = rgba.copy()
    keep = mask & solid
    out[~keep] = 0
    if fill is not None:
        for fm, rgb in (fill if isinstance(fill, list) else [fill]):
            out[fm] = [*rgb, 255]
            keep = keep | fm
    Image.fromarray(out, "RGBA").save(PARTS / f"{name}.png")
    ys, xs = np.where(keep)
    return [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]


# --- measured landmarks (see analysis in git history / DESIGN.md) ---
# eyes screen L/R centroids (645,769)/(951,769); mouth (798,872); visor 499..1098 x 510..1007
r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
glow = solid & (g > 200) & (b > 200) & (r < 140)


def blob_at(cx, cy, dilate=7):
    lab, _ = ndimage.label(glow)
    m = lab == lab[cy, cx]
    return ndimage.binary_dilation(m, iterations=dilate) & solid


eye_screen_l = blob_at(645, 769)
eye_screen_r = blob_at(951, 769)
mouth = blob_at(798, 872, dilate=6)
visor_dark = tuple(int(v) for v in np.median(
    np.asarray(img)[solid & (r < 45) & (g < 60) & (b < 80)], axis=0))
print("visor color", visor_dark)

# --- region polygons ---
antenna = poly_mask([(660, 100), (940, 100), (880, 400), (720, 400)])
head_zone = poly_mask([(300, 360), (1300, 360), (1300, 1000), (1180, 1085),
                       (1050, 1120), (550, 1120), (420, 1085), (300, 1000)])
# arms: boundary line shoulder->wrist; screen-left arm first, mirror for right
arm_screen_l = poly_mask([(300, 1060), (585, 1105), (590, 1300), (565, 1470),
                          (300, 1470)])
arm_screen_r = np.fliplr(arm_screen_l)

parts = {}
parts["Antenna"] = save_part("Antenna", antenna)
# character L = screen right
parts["EyeL"] = save_part("EyeL", eye_screen_r)
parts["EyeR"] = save_part("EyeR", eye_screen_l)
parts["Mouth"] = save_part("Mouth", mouth)
face_holes = eye_screen_l | eye_screen_r | mouth
parts["Head"] = save_part(
    "Head", head_zone & ~antenna & ~face_holes,
    fill=[(ndimage.binary_dilation(face_holes, iterations=14) & solid, visor_dark), (antenna & head_zone & solid, (243, 238, 230))])  # visor + antenna-base underpaint
parts["ArmR"] = save_part("ArmR", arm_screen_l & ~head_zone)
parts["ArmL"] = save_part("ArmL", arm_screen_r & ~head_zone)

# torso: rest below head, plus horizontal-extend underpaint under shoulders
torso = solid & ~head_zone & ~arm_screen_l & ~arm_screen_r & ~antenna
under = np.zeros_like(solid)
under_rgb = np.zeros((H, W, 3), np.uint8)
for y in range(1120, 1290):  # shoulder band: extend torso edge outward 70px
    xs = np.where(torso[y])[0]
    if len(xs) == 0:
        continue
    for x0, step in ((xs.min(), -1), (xs.max(), 1)):
        for d in range(1, 46):
            x = x0 + step * d
            if 0 <= x < W and not solid[y, x]:
                under[y, x] = True
                under_rgb[y, x] = np.asarray(img)[y, x0]
out = rgba.copy()
out[~(torso)] = 0
out[under] = np.dstack([under_rgb, np.full((H, W), 255, np.uint8)])[under]

# neck underpaint: head/body/arm meet at the y=1120 cut with zero overlap, so
# tilting the head (ParamAngleZ) lifted the helmet rim and opened a white
# wedge over the shoulder. Paint into Body exactly the part of the neutral
# head silhouette that head motion can expose (tilt +-15deg with the builder's
# counter-translation dx=1.4*Z, dy=2.6*|Z|, nod-up 14px, shake +-17px),
# clipped to the neck band. It is a subset of the neutral head silhouette, so
# the neutral pose is unchanged; when exposed it reads as neck/shoulder in
# helmet shadow: torso colour at the cut grading to dark neck colour upward.
head_mask = head_zone & solid


# Clean, smooth rounded neck/collar dome strictly inside neutral head_mask and
# within torso shoulder width (x=592..1008) so head tilt/nod/shake never exposes
# jagged horn wings or white gaps.
yy_n, xx_n = np.mgrid[0:H, 0:W]
# Rounded dome centered at (800, 1135) with rx=206, ry=92 (covers y=1043..1135)
neck_dome = (((xx_n - 800.0) / 206.0) ** 2 + ((yy_n - 1135.0) / 92.0) ** 2) <= 1.0
neck = head_mask & neck_dome & (yy_n >= 1045) & (yy_n <= 1126)
# Smooth anti-aliased alpha along the dome edge
neck_alpha = np.asarray(
    Image.fromarray((neck.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(1.2))
)
# Sample clean below-cut torso colour per column and blend smoothly upward into dark collar shadow
band = np.asarray(img)[1124:1140].astype(np.float32).mean(axis=0)
ker = np.ones(25) / 25
smooth = np.stack([np.convolve(np.pad(band[:, c], 12, mode="edge"), ker,
                               mode="valid") for c in range(3)], axis=1)
nys, nxs = np.where(neck_alpha > 0)
t = np.clip((1122 - nys) / 52.0, 0, 1)[:, None]
# Smoothly darken toward deep robot-neck slate as y rises under the helmet
col = smooth[nxs] * (1 - 0.72 * t) + np.array([22.0, 30.0, 42.0]) * (0.72 * t)
# Only paint where torso is not already opaque
write_mask = (out[nys, nxs, 3] < neck_alpha[nys, nxs])
wy, wx = nys[write_mask], nxs[write_mask]
out[wy, wx, :3] = col[write_mask].astype(np.uint8)
out[wy, wx, 3] = neck_alpha[wy, wx]
print("neck underpaint px", int(neck.sum()))
Image.fromarray(out, "RGBA").save(PARTS / "Body.png")
ys, xs = np.where(torso | under | neck)
parts["Body"] = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]

# --- expression variants drawn in glow cyan (visor display) ---
GLOW = (92, 228, 248, 255)


def face_variant(name, draw_fn):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer))
    glow_layer = layer.filter(ImageFilter.GaussianBlur(6))
    glow_layer.putalpha(glow_layer.split()[3].point(lambda v: v // 2))
    Image.alpha_composite(glow_layer, layer).save(PARTS / "face" / f"{name}.png")


def arc(d, cx, cy, w, h, start, end, width=17):
    d.arc([cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2], start, end,
          fill=GLOW, width=width)


EYES = [(645, 769), (951, 769)]  # screen L, R
face_variant("EyeBlink", lambda d: [arc(d, x, y + 6, 96, 56, 15, 165) for x, y in EYES])
face_variant("EyeHappy", lambda d: [arc(d, x, y + 16, 104, 84, 180, 360) for x, y in EYES])
def _caution(d):
    for x, y in EYES:  # droopy half-lid, inner corner lower (worried)
        sgn = 1 if x < 800 else -1
        d.polygon([(x - 44, y - 30 - 14 * sgn), (x + 44, y - 30 + 14 * sgn),
                   (x + 32, y + 40), (x - 32, y + 40)], fill=GLOW)
face_variant("EyeCaution", _caution)
face_variant("MouthOpen", lambda d: d.pieslice(
    [798 - 52, 872 - 34, 798 + 52, 872 + 58], 0, 180, fill=GLOW))
face_variant("MouthFlat", lambda d: d.line(
    [(798 - 42, 876), (798 + 42, 876)], fill=GLOW, width=15))
face_variant("MouthFrown", lambda d: arc(d, 798, 912, 104, 64, 195, 345, width=15))
face_variant("MouthO", lambda d: d.ellipse(
    [798 - 26, 872 - 30, 798 + 26, 872 + 30], outline=GLOW, width=15))

# --- recomposite check (back to front) ---
comp = Image.new("RGBA", (W, H), (0, 0, 0, 0))
for name in ["Body", "ArmR", "ArmL", "Head", "EyeR", "EyeL", "Mouth", "Antenna"]:
    comp = Image.alpha_composite(comp, Image.open(PARTS / f"{name}.png"))
comp.save(PARTS / "composite.png")
diff = np.abs(np.asarray(comp).astype(np.int16) - rgba.astype(np.int16))
print("composite max/mean diff", diff.max(), round(float(diff.mean()), 3))

meta = {
    "canvas": [W, H],
    "parts": parts,
    "pivots": {
        "head": [800, 1085], "antenna_base": [800, 385],
        "shoulder_screen_l": [585, 1150], "shoulder_screen_r": [1015, 1150],
        "eye_screen_l": [645, 769], "eye_screen_r": [951, 769],
        "mouth": [798, 872], "body_center": [800, 1280],
    },
    "visor_color": list(visor_dark),
    "glow_color": list(GLOW[:3]),
    "draw_order_back_to_front": ["Body", "ArmR", "ArmL", "Head", "EyeR", "EyeL",
                                 "Mouth", "Antenna"],
}
(PARTS / "parts.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False))
print(json.dumps(parts, indent=1))
