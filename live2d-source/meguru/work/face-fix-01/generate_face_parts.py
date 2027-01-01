#!/usr/bin/env python3
"""Extract 100% authentic anime-style Meguru face/hair/headset parts (v6)
using pixel-aligned 2K image-generation diffs (base, blank_face, open_mouth, smile_eyes)
with exact 1px-measured eye/brow/mouth coordinates and clean hole/mic/hair separation.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

WORK = Path("/tmp/meguru_rebuild/work")
OUT = WORK / "ready/art/facefix"
OUT.mkdir(parents=True, exist_ok=True)
GEN = Path("/working_dir/c_0fd7cdd74f5a89eb/user_uploaded_files/ttl=63d/tool_generated")

W, H = 1344, 1536
PAD_X = 160
SS = 4


def load_padded(path):
    im = Image.open(path).convert("RGB").resize((1024, 1536), Image.LANCZOS)
    canvas = Image.new("RGB", (W, H), (255, 255, 255))
    canvas.paste(im, (PAD_X, 0))
    return np.asarray(canvas, dtype=np.float32)


def save(im, name):
    im.save(OUT / f"{name}.png")
    print(name, im.getbbox())


def poly_mask(points, feather=0.0):
    m = Image.new("L", (W * SS, H * SS), 0)
    d = ImageDraw.Draw(m)
    d.polygon([(x * SS, y * SS) for x, y in points], fill=255)
    m = m.resize((W, H), Image.LANCZOS)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m, dtype=np.float32) / 255.0


def ellipse_mask(cx, cy, rx, ry, feather=0.8):
    m = Image.new("L", (W * SS, H * SS), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=255)
    m = m.resize((W, H), Image.LANCZOS)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m, dtype=np.float32) / 255.0


def rgba(rgb, alpha):
    if np.ndim(rgb) == 1:
        rgb = np.broadcast_to(np.asarray(rgb, dtype=np.float32), (H, W, 3))
    out = np.zeros((H, W, 4), dtype=np.uint8)
    out[..., :3] = np.clip(rgb, 0, 255)
    out[..., 3] = np.clip(alpha * 255, 0, 255)
    return Image.fromarray(out, "RGBA")


def inpaint(rgb_src, target_mask, known_mask, iters=100):
    img = rgb_src.copy()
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


def soft_diff_alpha(img_a, img_b, low=12.0, high=38.0):
    diff = np.sqrt(np.sum((img_a - img_b) ** 2, axis=2))
    return np.clip((diff - low) / max(1e-3, high - low), 0.0, 1.0)


def filter_components(mask_bool, min_size=12):
    labeled, n = ndimage.label(mask_bool)
    if n == 0:
        return mask_bool
    sizes = ndimage.sum(mask_bool, labeled, range(1, n + 1))
    keep = [i + 1 for i, sz in enumerate(sizes) if sz >= min_size]
    return np.isin(labeled, keep)


def keep_largest_component(mask_bool):
    labeled, n = ndimage.label(mask_bool)
    if n == 0:
        return mask_bool
    sizes = ndimage.sum(mask_bool, labeled, range(1, n + 1))
    best = int(np.argmax(sizes)) + 1
    return labeled == best


def fill_small_holes(mask_bool, max_hole_size=30):
    inv = ~mask_bool
    labeled, n = ndimage.label(inv)
    if n == 0:
        return mask_bool
    sizes = ndimage.sum(inv, labeled, range(1, n + 1))
    small = [i + 1 for i, sz in enumerate(sizes) if sz <= max_hole_size]
    if not small:
        return mask_bool
    return mask_bool | np.isin(labeled, small)


# Load 4 pixel-aligned 2K images
base = load_padded(GEN / "watermarked_img_13549818420755448916.jpg")
blank = load_padded(GEN / "watermarked_img_13316378392668185633.jpg")
open_m = load_padded(GEN / "watermarked_img_8947056338624766.jpg")
smile_e = load_padded(GEN / "watermarked_img_11031096664131140283.jpg")

old_pad = np.asarray(Image.open(WORK / "ready/source-padded.png").convert("RGBA"), dtype=np.float32)
src_A = old_pad[..., 3]

yy, xx = np.mgrid[0:H, 0:W]
bR, bG, bB = base[..., 0], base[..., 1], base[..., 2]
kR, kG, kB = blank[..., 0], blank[..., 1], blank[..., 2]

diff_base_blank = np.sqrt(np.sum((base - blank) ** 2, axis=2))

# Hair color definitions (used for both hair extraction and brow/lash decontamination)
bright_coral_hair = (bR > 185) & ((bR - bG) > 52) & ((bR - bB) > 80) & (bG > 65)
hair_raw = (bR > 142) & ((bR - bG) > 40) & ((bR - bB) > 65) & (bB < 148)
hair_hi = (bR > 230) & (bG > 130) & (bG < 195) & ((bR - bG) > 38) & ((bR - bB) > 76)
# Morphological opening removes thin 2-4px eyebrows & eyelid creases while keeping thick bangs!
struct7 = np.ones((7, 7), dtype=bool)
thick_bangs = ndimage.binary_opening(hair_raw | hair_hi, structure=struct7)
thick_bangs = ndimage.binary_dilation(thick_bangs, iterations=2) & (hair_raw | hair_hi)
face_feature_win = (xx >= 604) & (xx <= 768) & (yy >= 176) & (yy <= 268)
hair_core = np.where(face_feature_win, thick_bangs, hair_raw)
hair_outline = (bR > 50) & (bR < 185) & ((bR - bB) > 20) & (bG < 120)
hs_dark = (np.maximum(np.maximum(bR, bG), bB) < 120) & ((bR - bB) < 38)
hair_dil2 = ndimage.binary_dilation(hair_core | hair_hi, iterations=1)

# ---------------------------------------------------------------- 1. Face (authentic anime skin from blank_face)
head_roi = poly_mask([
    (584, 152), (636, 134), (684, 134), (732, 140), (772, 166),
    (778, 224), (766, 286), (736, 329), (702, 349), (674, 358),
    (645, 349), (616, 326), (593, 285), (584, 226),
], feather=0.0) > 0.5

blank_hair = (kR > 145) & ((kR - kG) > 42) & ((kR - kB) > 68) & (kB < 155)
blank_skin = (kR > 195) & (kG > 148) & (kB > 115) & ((kR - kG) < 55) & (~blank_hair)
blank_outline = (np.maximum(np.maximum(kR, kG), kB) < 165) & (yy > 240)

face_core = filter_components(blank_skin & head_roi, min_size=500)
dil_face = ndimage.binary_dilation(face_core, iterations=3)
face_mask_b = ndimage.binary_fill_holes(face_core | (dil_face & blank_outline & head_roi))

# Smoothly extend forehead and left-cheek under hair so head turns never reveal gaps
forehead_ext = poly_mask([
    (594, 178), (630, 148), (680, 144), (730, 150), (760, 180), (755, 200), (598, 200)
], feather=0.0) > 0.5
cheek_ext = poly_mask([
    (602, 262), (618, 262), (622, 320), (604, 302)
], feather=0.0) > 0.5
face_full_b = face_mask_b | forehead_ext | cheek_ext

# Clean any bright white nose highlight speck on blank_face
any_white_speck = (kR > 245) & (kG > 242) & (kB > 238)
face_known = face_mask_b & (~any_white_speck)
face_rgb = inpaint(blank, face_full_b, face_known, iters=60)
face_alpha = np.asarray(
    Image.fromarray((face_full_b.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.8))
).astype(np.float32) / 255.0
save(rgba(face_rgb, face_alpha), "Face")

# ---------------------------------------------------------------- 2. Eyes (exact 1px-measured coordinates on 2K base)
EYES = {
    "R": dict(
        roi=(598, 212, 668, 270),
        brow_roi=(604, 185, 668, 218),
        white=[(607, 243), (618, 229), (635, 225), (651, 230), (661, 244),
               (652, 258), (634, 265), (616, 258)],
        iris=(635, 245, 16.5, 19.5),
        pupil=(635, 244, 5.2, 7.2),
        glints=[(628, 236, 3.8), (645, 237, 2.7), (645, 256, 2.0)],
    ),
    "L": dict(
        roi=(705, 226, 770, 284),
        brow_roi=(710, 200, 772, 232),
        white=[(709, 258), (719, 244), (735, 240), (751, 245), (761, 259),
               (751, 272), (734, 278), (717, 272)],
        iris=(733, 260, 16.5, 19.5),
        pupil=(733, 259, 5.2, 7.2),
        glints=[(726, 251, 3.8), (742, 252, 2.7), (742, 270, 2.0)],
    ),
}

for side, e in EYES.items():
    x0, y0, x1, y1 = e["roi"]
    cx, cy, rx, ry = e["iris"]
    eye_box = (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)

    # White (sclera + clipping mask): opaque almond matching exact base eye opening
    wm = poly_mask(e["white"], feather=0.7)
    t_w = np.clip((yy - (cy - ry)) / (2.0 * ry), 0, 1)[..., None]
    sclera_rgb = np.array([242, 234, 230], np.float32) * (1 - t_w) + np.array([255, 253, 250], np.float32) * t_w
    save(rgba(sclera_rgb, wm), f"White{side}")

    # Iris: 100% REAL 2K anime iris pixels (with top rim & glint holes inpainted smoothly)
    iris_ell = ellipse_mask(cx, cy, rx, ry, feather=0.8)
    iris_b = iris_ell > 0.25
    is_real_iris = (
        iris_b
        & (bR > 42)
        & ((bR - bB) > 25)
        & (yy > cy - ry * 0.65)
        & (~((bR > 220) & (bG > 220) & (bB > 220)))
    )
    iris_rgb = inpaint(base, iris_b, is_real_iris, iters=60)
    top_sh = np.clip((cy - ry * 0.32 - yy) / (ry * 0.68), 0, 1)[..., None]
    iris_rgb = iris_rgb * (1.0 - 0.35 * top_sh)
    save(rgba(iris_rgb, iris_ell), f"Iris{side}")

    # Pupil
    px, py, prx, pry = e["pupil"]
    save(rgba((44, 18, 12), ellipse_mask(px, py, prx, pry, feather=1.0) * 0.82), f"Pupil{side}")

    # Glints
    gm = np.zeros((H, W), np.float32)
    for gx, gy, gr in e["glints"]:
        gm = np.maximum(gm, ellipse_mask(gx, gy, gr, gr * 1.12, feather=0.8))
    save(rgba((255, 255, 253), gm * 0.96), f"Glint{side}")

    # Lash (upper eyelash): 100% REAL winged lash + double-eyelid fold from 2K base!
    # Keep only the main lash component + double-eyelid crease immediately above it (zero hair slivers!)
    inner_iris = (((xx - cx) / (rx - 1.5)) ** 2 + ((yy - (cy + 3.5)) / (ry - 2.5)) ** 2) <= 1.0
    upper_zone = eye_box & (yy <= cy + 7) & (~inner_iris) & (~bright_coral_hair)
    lum = 0.299 * bR + 0.587 * bG + 0.114 * bB
    lash_a_raw = soft_diff_alpha(base, blank, low=18.0, high=52.0) * upper_zone
    lash_cand = (lash_a_raw > 0.24) & (lum < 140)
    # Keep largest component (the main winged lash) plus any eyelid crease directly above the iris center
    main_lash = keep_largest_component(lash_cand)
    crease_box = (xx >= cx - 22) & (xx <= cx + 22) & (yy >= cy - 28) & (yy <= cy - 10)
    crease = filter_components(lash_cand & crease_box & (~hair_dil2), min_size=10)
    lash_b = main_lash | crease
    lash_dil = ndimage.binary_dilation(lash_b, iterations=1)
    save(rgba(base, lash_a_raw * lash_dil), f"Lash{side}")

    # Lower (lower eyelid line): crisp subtle anime lower contour
    lower_zone = (
        (xx >= cx - 22) & (xx <= cx + 22)
        & (yy >= cy + 13) & (yy <= cy + 25)
        & (~inner_iris) & (~bright_coral_hair)
    )
    lower_a_raw = soft_diff_alpha(base, blank, low=14.0, high=42.0) * lower_zone
    lower_b = filter_components((lower_a_raw > 0.22) & (lum < 185), min_size=6)
    lower_dil = ndimage.binary_dilation(lower_b, iterations=1)
    save(rgba(base, lower_a_raw * lower_dil), f"Lower{side}")

    # Smile (happy closed eye ∩): 100% REAL anime closed-eye arch from smile_e vs blank!
    s_lum = 0.299 * smile_e[..., 0] + 0.587 * smile_e[..., 1] + 0.114 * smile_e[..., 2]
    s_zone = eye_box & (yy >= cy - 14) & (yy <= cy + 16) & (~bright_coral_hair)
    s_alpha = soft_diff_alpha(smile_e, blank, low=16.0, high=48.0) * s_zone
    s_cand = (s_alpha > 0.24) & (s_lum < 155)
    # Keep only the main smiling arch + close eyelid crease (drops outer hair slivers completely!)
    main_smile = keep_largest_component(s_cand)
    s_crease = filter_components(s_cand & (xx >= cx - 20) & (xx <= cx + 20) & (yy < cy - 3) & (~hair_dil2), min_size=8)
    s_mask = main_smile | s_crease
    s_dil = ndimage.binary_dilation(s_mask, iterations=1)
    save(rgba(smile_e, s_alpha * s_dil), f"Smile{side}")

    # Brow: 100% REAL anime eyebrow from base vs blank, strictly excluding bang outlines!
    bx0, by0, bx1, by1 = e["brow_roi"]
    brow_box = (xx >= bx0) & (xx <= bx1) & (yy >= by0) & (yy <= by1)
    bangs_dil1 = ndimage.binary_dilation(thick_bangs, iterations=1)
    b_alpha = soft_diff_alpha(base, blank, low=12.0, high=38.0) * brow_box * (~bangs_dil1)
    b_mask = filter_components((b_alpha > 0.18) & (lum < 210), min_size=6)
    b_dil = ndimage.binary_dilation(b_mask, iterations=1)
    save(rgba(base, b_alpha * b_dil), f"Brow{side}")

# ---------------------------------------------------------------- 3. Mouth (100% REAL anime mouth, ZERO mic bleed!)
# Mic capsule is at x>=698, y>=328; exclude it explicitly from all mouth masks
mic_excl = (xx >= 696) & (yy >= 326)

# MouthClosed (from base vs blank, tight smile-line ROI with gentle diff threshold so center stays crisp)
mc_box = (xx >= 654) & (xx <= 700) & (yy >= 306) & (yy <= 325) & (~mic_excl)
mc_alpha = soft_diff_alpha(base, blank, low=3.5, high=16.0) * mc_box
mc_mask = filter_components((mc_alpha > 0.14) & (np.maximum(np.maximum(bR, bG), bB) < 245), min_size=4)
mc_dil = ndimage.binary_dilation(mc_mask, iterations=1)
save(rgba(base, mc_alpha * mc_dil), "MouthClosed")

# MouthOpen (from open_m vs blank, strictly largest component excluding mic capsule!)
mo_box = (xx >= 648) & (xx <= 712) & (yy >= 298) & (yy <= 345) & (~mic_excl)
mo_alpha = soft_diff_alpha(open_m, blank, low=16.0, high=44.0) * mo_box
mo_mask = ndimage.binary_fill_holes(keep_largest_component(mo_alpha > 0.25))
mo_dil = ndimage.binary_dilation(mo_mask, iterations=1)
mo_a = np.maximum(mo_alpha * mo_dil, mo_mask.astype(np.float32))
mo_a = np.asarray(
    Image.fromarray((np.clip(mo_a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5))
).astype(np.float32) / 255.0
save(rgba(open_m, mo_a), "MouthOpen")

moR, moG, moB = open_m[..., 0], open_m[..., 1], open_m[..., 2]
rim_b = filter_components(mo_dil & (np.maximum(np.maximum(moR, moG), moB) < 175) & (mo_alpha > 0.2), min_size=10)
save(rgba(open_m, mo_alpha * rim_b), "MouthRim")

tongue_b = mo_mask & (yy >= 316) & (moR > 180) & ((moR - moB) > 35)
tongue_a = np.asarray(
    Image.fromarray((tongue_b.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.9))
).astype(np.float32) / 255.0 * mo_a
save(rgba(open_m, tongue_a), "Tongue")

# ---------------------------------------------------------------- 4. HairFront / HairSideR / HairSideL
# Never fill large forehead skin holes between bangs (max_hole_size=24)!
eye_excl = (
    (((xx - 635) / 34.0) ** 2 + ((yy - 245) / 23.0) ** 2 <= 1)
    | (((xx - 733) / 34.0) ** 2 + ((yy - 260) / 23.0) ** 2 <= 1)
)


def extract_hair(name, region_poly):
    reg = poly_mask(region_poly, feather=0.0) > 0.5
    core = (hair_core | hair_hi) & reg & (~eye_excl) & (~hs_dark)
    dil = ndimage.binary_dilation(core, iterations=1)
    mask = core | (dil & hair_outline & reg & (~eye_excl) & (~hs_dark))
    mask = ndimage.binary_closing(mask, iterations=1) & reg
    mask = fill_small_holes(mask, max_hole_size=24) & reg
    mask = filter_components(mask, min_size=50)
    alpha = np.asarray(
        Image.fromarray((mask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.6))
    ).astype(np.float32) / 255.0
    rgb = inpaint(base, mask, core, iters=10)
    save(rgba(rgb, alpha), name)


extract_hair("HairFront", [
    (568, 220), (576, 128), (618, 84), (674, 76), (730, 84),
    (774, 128), (788, 220), (776, 266), (582, 266),
])
extract_hair("HairSideR", [
    (564, 175), (608, 175), (616, 255), (622, 345), (612, 378),
    (584, 375), (564, 305), (558, 235),
])
extract_hair("HairSideL", [
    (740, 175), (792, 175), (798, 245), (794, 325), (776, 384),
    (738, 382), (736, 330), (746, 255),
])

# ---------------------------------------------------------------- 5. HeadsetR / HeadsetL
hs_play = (bR > 195) & (bG > 195) & (bB > 195) & (xx >= 530) & (xx <= 558) & (yy >= 242) & (yy <= 284)
hs_red_r = (bR > 160) & ((bR - bG) > 55) & (xx >= 534) & (xx <= 576) & (yy >= 196) & (yy <= 300)
tie_excl = (
    (((xx - 563) / 22.0) ** 2 + ((yy - 95) / 20.0) ** 2 <= 1)
    | (((xx - 793) / 22.0) ** 2 + ((yy - 98) / 20.0) ** 2 <= 1)
)


def extract_headset(name, region_poly, like_mask):
    reg = poly_mask(region_poly, feather=0.0) > 0.5
    m = like_mask & reg & (~tie_excl)
    m = ndimage.binary_closing(m, iterations=1) & reg
    m = ndimage.binary_fill_holes(m) & reg
    m = filter_components(m, min_size=25)
    alpha = np.asarray(
        Image.fromarray((m.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.6))
    ).astype(np.float32) / 255.0
    save(rgba(base, alpha), name)


extract_headset("HeadsetR", [
    (526, 210), (546, 120), (596, 68), (676, 58), (676, 90),
    (606, 98), (574, 142), (572, 210), (582, 298), (558, 310), (528, 292),
], hs_dark | hs_play | hs_red_r)

mic_diff = (diff_base_blank > 24) & (xx >= 690) & (xx <= 785) & (yy >= 305) & (yy <= 355) & (np.maximum(np.maximum(bR, bG), bB) < 130)
extract_headset("HeadsetL", [
    (670, 58), (754, 68), (798, 124), (808, 220), (804, 305),
    (772, 344), (692, 354), (688, 326), (748, 310), (766, 255),
    (768, 185), (750, 126), (718, 96), (670, 90),
], hs_dark | mic_diff)

# ---------------------------------------------------------------- 6. HairBackR / HairBackL
for name, (tcx, tcy), inner_patch in [
    ("HairBackR", (563, 95), [(548, 125), (594, 125), (594, 290), (552, 290)]),
    ("HairBackL", (793, 98), [(752, 125), (804, 125), (802, 300), (754, 300)]),
]:
    old_hb = np.asarray(Image.open(WORK / f"run-17/build/parts/{name}.png").convert("RGBA"), dtype=np.float32)
    if name == "HairBackR":
        side_box = (xx < 595) & (yy >= 50) & (yy <= 555)
    else:
        side_box = (xx > 750) & (yy >= 65) & (yy <= 555)
    clean_sil = (src_A > 25) & side_box & (old_hb[..., 3] > 20)
    patch = poly_mask(inner_patch, feather=0.0) > 0.5
    combined = clean_sil | patch
    known_hair = clean_sil & (hair_core | hair_hi)
    rgb = inpaint(base, combined, known_hair, iters=90)
    not_white_bg = ~((bR > 228) & (bG > 228) & (bB > 228))
    rgb[clean_sil & not_white_bg] = base[clean_sil & not_white_bg]
    alpha = np.asarray(
        Image.fromarray((combined.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.8))
    ).astype(np.float32) / 255.0
    out_im = rgba(rgb, alpha)
    tie = (((xx - tcx) / 22.0) ** 2 + ((yy - tcy) / 19.0) ** 2 <= 1) & (src_A > 150)
    tie_a = np.asarray(Image.fromarray((tie.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32) / 255.0
    out_im.alpha_composite(rgba(base, tie_a))
    save(out_im, name)

# ---------------------------------------------------------------- 7. Blush
bm = np.maximum(ellipse_mask(618, 284, 24, 9, feather=7), ellipse_mask(738, 294, 24, 9, feather=7))
save(rgba((250, 145, 138), bm * 0.42), "Blush")

# Update source-padded.png with 2K base RGB + clean silhouette alpha
base_rgba = np.zeros((H, W, 4), dtype=np.uint8)
base_rgba[..., :3] = np.clip(base, 0, 255)
base_rgba[..., 3] = np.clip(src_A, 0, 255)
Image.fromarray(base_rgba, "RGBA").save(WORK / "ready/source-padded.png")
print("done v6")
