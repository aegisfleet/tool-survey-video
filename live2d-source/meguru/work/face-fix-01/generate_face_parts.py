#!/usr/bin/env python3
"""Regenerate Meguru face/hair/headset parts from ready/source-padded.png (v3).

Fixes over v2:
- Removed brow cutout from HairFront so bangs flow continuously without white gaps.
- Tightened hair_hi classifier so zero skin pixels leak into HairSideR/L.
- HairBackR/L: fill only interior gaps strictly within the natural hair/headset
  silhouette using warm deep-coral hair color (no protruding square blocks or
  stretched black headset streaks).
- Refined Face contour, eye White/Iris proportions (larger, rounder anime irises
  matching source), and Headset top band continuity.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

WORK = Path(__file__).resolve().parent.parent
SRC = Image.open(WORK / "ready/source-padded.png").convert("RGBA")
W, H = SRC.size
OUT = WORK / "ready/art/facefix"
OUT.mkdir(parents=True, exist_ok=True)
SS = 4


def save(im, name):
    im.save(OUT / f"{name}.png")
    print(name, im.getbbox())


def poly_mask(points, feather=1.2):
    m = Image.new("L", (W * SS, H * SS), 0)
    d = ImageDraw.Draw(m)
    d.polygon([(x * SS, y * SS) for x, y in points], fill=255)
    m = m.resize((W, H), Image.LANCZOS)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m).astype(np.float32) / 255.0


def curve_mask(points, width, feather=0.8):
    m = Image.new("L", (W * SS, H * SS), 0)
    d = ImageDraw.Draw(m)
    pts = [(x * SS, y * SS) for x, y in points]
    d.line(pts, fill=255, width=max(1, int(width * SS)), joint="curve")
    for x, y in (pts[0], pts[-1]):
        r = width * SS / 2
        d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    m = m.resize((W, H), Image.LANCZOS)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m).astype(np.float32) / 255.0


def ellipse_mask(cx, cy, rx, ry, feather=1.0):
    m = Image.new("L", (W * SS, H * SS), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=255)
    m = m.resize((W, H), Image.LANCZOS)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m).astype(np.float32) / 255.0


def rgba(rgb, alpha):
    if np.ndim(rgb) == 1:
        rgb = np.broadcast_to(np.asarray(rgb, dtype=np.float32), (H, W, 3))
    out = np.zeros((H, W, 4), dtype=np.uint8)
    out[..., :3] = np.clip(rgb, 0, 255)
    out[..., 3] = np.clip(alpha * 255, 0, 255)
    return Image.fromarray(out, "RGBA")


def vgrad(y0, y1, c0, c1):
    t = np.clip((np.arange(H, dtype=np.float32) - y0) / max(1, y1 - y0), 0, 1)
    g = np.asarray(c0, np.float32)[None, :] * (1 - t[:, None]) + np.asarray(c1, np.float32)[None, :] * t[:, None]
    return np.broadcast_to(g[:, None, :], (H, W, 3)).copy()


def bez(p0, p1, p2, n=28):
    t = np.linspace(0, 1, n)[:, None]
    p = (1 - t) ** 2 * np.array(p0) + 2 * (1 - t) * t * np.array(p1) + t ** 2 * np.array(p2)
    return [tuple(v) for v in p]


def inpaint_region(img_rgb, target_mask, known_mask, iters=120):
    img = img_rgb.copy()
    filled = known_mask.copy()
    for _ in range(iters):
        if filled[target_mask].all():
            break
        acc = np.zeros_like(img)
        cnt = np.zeros((H, W), np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(filled, (dy, dx), axis=(0, 1))
            acc += np.roll(img, (dy, dx), axis=(0, 1)) * sh[..., None]
            cnt += sh
        new = (~filled) & target_mask & (cnt > 0)
        if not new.any():
            break
        img[new] = acc[new] / cnt[new][:, None]
        filled |= new
    return img


src = np.asarray(SRC).astype(np.float32)
R, G, B, A = src[..., 0], src[..., 1], src[..., 2], src[..., 3]
yy, xx = np.mgrid[0:H, 0:W]

# ---------------------------------------------------------------- 1. Face skin
face_poly = [
    (594, 175), (636, 158), (680, 162), (724, 162), (762, 182),
    (770, 232), (761, 286), (735, 326), (701, 346), (674, 355),
    (646, 347), (618, 324), (597, 284), (590, 232),
]
face_mask = poly_mask(face_poly, feather=1.1)
grad = vgrad(165, 355, (255, 228, 202), (251, 202, 168))
side_shade = 1.0 - 0.045 * np.clip(((xx - 676) / 96.0) ** 2, 0, 1)
face_rgb = grad * side_shade[..., None]

# Subtle warm blush integrated into skin
blush_l = np.exp(-((xx - 620) ** 2 / (2 * 22.0 ** 2) + (yy - 284) ** 2 / (2 * 11.0 ** 2)))
blush_r = np.exp(-((xx - 734) ** 2 / (2 * 22.0 ** 2) + (yy - 294) ** 2 / (2 * 11.0 ** 2)))
bw = np.clip((blush_l + blush_r) * 0.22, 0, 0.22)[..., None]
face_rgb = face_rgb * (1 - bw) + np.array([255, 168, 150], np.float32) * bw

# Crisp anime nose highlight + subtle nose shadow dot
hl = ellipse_mask(680, 281, 5.5, 8.5, feather=3.0)[..., None]
face_rgb = face_rgb * (1 - 0.42 * hl) + np.array([255, 252, 246], np.float32) * (0.42 * hl)
ndot = ellipse_mask(683, 286, 1.4, 1.8, feather=0.8)[..., None]
face_rgb = face_rgb * (1 - 0.40 * ndot) + np.array([175, 110, 88], np.float32) * (0.40 * ndot)

# Smooth bezier jaw/cheek outline along the lower contour
jaw_pts = (
    bez((595, 272), (602, 314), (632, 338), 16)
    + bez((632, 338), (654, 352), (674, 354), 12)[1:]
    + bez((674, 354), (702, 349), (735, 325), 14)[1:]
    + bez((735, 325), (756, 304), (764, 274), 12)[1:]
)
jaw_line = curve_mask(jaw_pts, 2.2, feather=0.6) * (face_mask > 0.25)
face_rgb = face_rgb * (1 - 0.78 * jaw_line[..., None]) + np.array([106, 54, 42], np.float32) * (0.78 * jaw_line[..., None])
save(rgba(face_rgb, face_mask), "Face")

# ---------------------------------------------------------------- 2. Eyes
EYES = {
    "R": dict(
        white=[(602, 242), (614, 229), (632, 225), (649, 232), (656, 242),
               (648, 257), (630, 265), (610, 256)],
        iris=(631, 246, 18.8, 21.2),
        pupil=(631, 245, 7.2, 9.8),
        glints=[(623, 237, 4.6), (641, 257, 2.6)],
        lash=[(588, 239), (600, 225), (620, 216), (644, 219), (657, 232), (660, 240),
              (649, 233), (632, 227), (614, 229), (601, 240), (594, 246)],
        brow=bez((604, 200), (631, 187), (658, 194)),
        lower=bez((605, 255), (630, 269), (651, 254)),
        smile=bez((602, 249), (630, 235), (656, 246)),
    ),
    "L": dict(
        white=[(701, 253), (714, 242), (731, 238), (749, 245), (758, 255),
               (749, 269), (729, 277), (710, 268)],
        iris=(728, 258, 19.0, 21.2),
        pupil=(728, 257, 7.2, 9.8),
        glints=[(720, 249, 4.6), (738, 269, 2.6)],
        lash=[(696, 254), (709, 240), (732, 231), (754, 237), (766, 250), (762, 257),
              (751, 246), (732, 240), (713, 244), (703, 253)],
        brow=bez((706, 212), (734, 200), (760, 208)),
        lower=bez((707, 267), (730, 281), (753, 266)),
        smile=bez((702, 260), (730, 246), (758, 257)),
    ),
}

for side, e in EYES.items():
    cx, cy, rx, ry = e["iris"]
    wm = poly_mask(e["white"], feather=0.9)
    wgrad = vgrad(cy - ry, cy + ry + 4, (246, 238, 234), (255, 252, 248))
    save(rgba(wgrad, wm), f"White{side}")

    im_ = ellipse_mask(cx, cy, rx, ry, feather=0.7)
    ty = np.clip((yy - (cy - ry)) / (2.0 * ry), 0, 1)
    top_c = np.array([66, 24, 10], np.float32)
    mid_c = np.array([212, 80, 14], np.float32)
    bot_c = np.array([255, 202, 50], np.float32)
    w1 = np.clip(1.0 - ty * 1.45, 0, 1)
    w2 = np.clip(1.0 - np.abs(ty - 0.50) * 1.8, 0, 1)
    w3 = np.clip((ty - 0.45) / 0.55, 0, 1) ** 1.15
    wsum = np.maximum(w1 + w2 + w3, 1e-4)
    iris_rgb = (top_c * w1[..., None] + mid_c * w2[..., None] + bot_c * w3[..., None]) / wsum[..., None]
    nd = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    rim = np.clip((nd - 0.78) / 0.18, 0, 1)[..., None]
    iris_rgb = iris_rgb * (1 - 0.85 * rim) + np.array([48, 18, 10], np.float32) * (0.85 * rim)
    save(rgba(iris_rgb, im_), f"Iris{side}")

    px, py, prx, pry = e["pupil"]
    save(rgba((36, 15, 10), ellipse_mask(px, py, prx, pry, feather=1.0)), f"Pupil{side}")

    gm = np.zeros((H, W), np.float32)
    for gx, gy, gr in e["glints"]:
        gm = np.maximum(gm, ellipse_mask(gx, gy, gr, gr * 1.15, feather=1.0))
    save(rgba((255, 255, 252), gm * 0.96), f"Glint{side}")

    lm = poly_mask(e["lash"], feather=0.7)
    lgrad = vgrad(cy - ry - 8, cy - 2, (42, 18, 18), (96, 42, 30))
    save(rgba(lgrad, lm), f"Lash{side}")

    save(rgba((152, 62, 46), curve_mask(e["brow"], 3.0, feather=0.8) * 0.88), f"Brow{side}")
    save(rgba((132, 68, 54), curve_mask(e["lower"], 1.8, feather=0.8) * 0.55), f"Lower{side}")
    save(rgba((54, 28, 34), curve_mask(e["smile"], 4.4, feather=0.8)), f"Smile{side}")

# ---------------------------------------------------------------- 3. Mouth
mouth_poly = [(648, 306), (664, 301), (690, 302), (704, 310), (698, 326),
              (682, 334), (664, 332), (652, 320)]
mm = poly_mask(mouth_poly, feather=0.9)
mgrad = vgrad(301, 334, (176, 84, 84), (212, 114, 110))
teeth = poly_mask([(652, 307), (676, 303), (700, 310), (695, 316), (676, 318), (658, 314)], feather=1.0)
mgrad = mgrad * (1 - 0.92 * teeth[..., None]) + np.array([255, 250, 246], np.float32) * (0.92 * teeth[..., None])
save(rgba(mgrad, mm), "MouthOpen")

tongue = ellipse_mask(676, 329, 12.5, 6.5, feather=1.5) * mm
save(rgba((230, 128, 122), tongue * 0.92), "Tongue")

rim_pts = (
    bez((648, 306), (676, 300), (704, 310))
    + bez((704, 310), (690, 336), (664, 333))[1:]
    + bez((664, 333), (652, 322), (648, 306))[1:]
)
save(rgba((144, 66, 58), curve_mask(rim_pts, 2.0, feather=0.7) * 0.88), "MouthRim")

closed_pts = bez((648, 306), (676, 321), (704, 310))
save(rgba((134, 58, 56), curve_mask(closed_pts, 2.8, feather=0.7)), "MouthClosed")

# ---------------------------------------------------------------- 4. HairFront / HairSide
# Strict coral-orange hair classifier (never picks up pale skin)
hair_core = (
    (A > 160)
    & (R > 145)
    & ((R - G) > 42)
    & ((R - B) > 68)
    & (B < 142)
)
# Coral hair specular highlight (distinctly orange-peach, never pale skin)
hair_hi = (
    (A > 160)
    & (R > 235)
    & (G > 135) & (G < 192)
    & ((R - G) > 42)
    & ((R - B) > 80)
)
# Warm dark-reddish outline strictly adjacent to hair_core
hair_outline = (
    (A > 160)
    & (R > 55) & (R < 180)
    & ((R - B) > 22)
    & (G < 118)
)

# Exclude ONLY the eyes (NOT brows, so bangs flow continuously without white holes!)
eye_excl = (
    (((xx - 631) / 36.0) ** 2 + ((yy - 246) / 24.0) ** 2 <= 1)
    | (((xx - 728) / 36.0) ** 2 + ((yy - 258) / 24.0) ** 2 <= 1)
)
headset_dark = (A > 160) & (np.maximum(np.maximum(R, G), B) < 115) & ((R - B) < 35)


def extract_true_hair(name, region_poly, extra_excl=None):
    reg = poly_mask(region_poly, feather=0) > 0.5
    core = (hair_core | hair_hi) & reg & (~eye_excl) & (~headset_dark)
    if extra_excl is not None:
        core &= ~extra_excl
    dil = ndimage.binary_dilation(core, iterations=1)
    mask = core | (dil & hair_outline & reg & (~eye_excl) & (~headset_dark))
    if extra_excl is not None:
        mask &= ~extra_excl
    mask = ndimage.binary_closing(mask, iterations=1) & reg
    mask = ndimage.binary_fill_holes(mask) & reg
    labeled, n = ndimage.label(mask)
    if n > 0:
        sizes = ndimage.sum(mask, labeled, range(1, n + 1))
        keep_ids = [i + 1 for i, sz in enumerate(sizes) if sz >= 60]
        mask = np.isin(labeled, keep_ids)
    alpha = np.asarray(
        Image.fromarray((mask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.8))
    ).astype(np.float32) / 255.0
    rgb = inpaint_region(src[..., :3], mask, core, iters=12)
    save(rgba(rgb, alpha), name)
    return mask


hair_front_region = [
    (568, 220), (576, 130), (618, 86), (674, 78), (730, 86),
    (774, 130), (788, 220), (776, 266), (582, 266),
]
extract_true_hair("HairFront", hair_front_region)

hair_side_r_region = [
    (566, 175), (608, 175), (616, 255), (622, 345), (612, 378),
    (584, 375), (566, 305), (560, 235),
]
extract_true_hair("HairSideR", hair_side_r_region)

hair_side_l_region = [
    (742, 175), (792, 175), (798, 245), (794, 325), (776, 384),
    (740, 382), (738, 330), (748, 255),
]
extract_true_hair("HairSideL", hair_side_l_region)

# ---------------------------------------------------------------- 5. HeadsetR / HeadsetL
hs_dark = (A > 160) & (np.maximum(np.maximum(R, G), B) < 125) & ((R - B) < 40)
hs_play = (A > 160) & (R > 195) & (G > 195) & (B > 195) & (xx >= 530) & (xx <= 558) & (yy >= 242) & (yy <= 284)
hs_red_r = (A > 160) & (R > 160) & (R - G > 55) & (xx >= 534) & (xx <= 576) & (yy >= 196) & (yy <= 300)
tie_excl = (
    (((xx - 563) / 22.0) ** 2 + ((yy - 95) / 20.0) ** 2 <= 1)
    | (((xx - 793) / 22.0) ** 2 + ((yy - 98) / 20.0) ** 2 <= 1)
)


def extract_headset(name, region_poly, like_mask):
    reg = poly_mask(region_poly, feather=0) > 0.5
    m = like_mask & reg & (~tie_excl)
    m = ndimage.binary_closing(m, iterations=1) & reg
    m = ndimage.binary_fill_holes(m) & reg
    labeled, n = ndimage.label(m)
    if n > 0:
        sizes = ndimage.sum(m, labeled, range(1, n + 1))
        keep_ids = [i + 1 for i, sz in enumerate(sizes) if sz >= 30]
        m = np.isin(labeled, keep_ids)
    alpha = np.asarray(
        Image.fromarray((m.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.7))
    ).astype(np.float32) / 255.0
    save(rgba(src[..., :3], alpha), name)
    return m


hs_r_region = [
    (526, 210), (546, 120), (596, 68), (676, 58), (676, 90),
    (606, 98), (574, 142), (572, 210), (582, 298), (558, 310), (528, 292),
]
extract_headset("HeadsetR", hs_r_region, hs_dark | hs_play | hs_red_r)

hs_l_region = [
    (670, 58), (754, 68), (798, 124), (808, 220), (804, 305),
    (772, 342), (700, 352), (692, 332), (748, 312), (766, 255),
    (768, 185), (750, 126), (718, 96), (670, 90),
]
extract_headset("HeadsetL", hs_l_region, hs_dark)

# ---------------------------------------------------------------- 6. HairBackR / HairBackL
# Keep exact twin-tail silhouette; only fill small interior cutout behind earcup
# with warm shaded coral hair (never protruding outside head/earcup outline!)
for name, (tcx, tcy), inner_patch in [
    (
        "HairBackR",
        (563, 95),
        [(548, 125), (582, 125), (582, 285), (552, 285)],
    ),
    (
        "HairBackL",
        (793, 98),
        [(774, 125), (804, 125), (802, 295), (776, 295)],
    ),
]:
    base = Image.open(WORK / f"run-17/build/parts/{name}.png").convert("RGBA")
    arr = np.asarray(base).astype(np.float32)
    orig_a = arr[..., 3] > 20
    patch = poly_mask(inner_patch, feather=0) > 0.5
    combined = orig_a | patch
    # Fill newly added interior backing with clean deep-coral hair shadow (not dark headset streaks)
    rgb = inpaint_region(arr[..., :3], combined, orig_a & (hair_core | hair_hi), iters=80)
    # Soften boundary between original and filled backing
    alpha = np.maximum(
        arr[..., 3] / 255.0,
        np.asarray(Image.fromarray((combined.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32) / 255.0,
    )
    out_im = rgba(rgb, alpha)
    tie = (((xx - tcx) / 22.0) ** 2 + ((yy - tcy) / 19.0) ** 2 <= 1) & (A > 180)
    tie_a = np.asarray(Image.fromarray((tie.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255.0
    out_im.alpha_composite(rgba(src[..., :3], tie_a))
    save(out_im, name)

# ---------------------------------------------------------------- 7. Blush
bm = np.maximum(ellipse_mask(618, 284, 26, 10, feather=7), ellipse_mask(738, 294, 26, 10, feather=7))
save(rgba((250, 150, 140), bm * 0.45), "Blush")
print("done v3")
