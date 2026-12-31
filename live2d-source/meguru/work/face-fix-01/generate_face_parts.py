#!/usr/bin/env python3
"""Regenerate Meguru face parts from ready/source-padded.png.

Fixes the 2026-12-31 face collapse: rectangular inlays on Face/White,
truncated iris/lash/brow cuts, eye fragments inside HairFront/HairSide/
Headset, and an oversized mouth rim/tongue. Outputs full-size PNGs to
ready/art/facefix/ (referenced from ready/project.json "files").
Coordinates are on the padded canvas (1344x1536). Screen-left eye is
character R and sits ~12px higher than screen-right (head tilt in source).
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WORK = Path(__file__).resolve().parent.parent
SRC = Image.open(WORK / "ready/source-padded.png").convert("RGBA")
W, H = SRC.size
OUT = WORK / "ready/art/facefix"
OUT.mkdir(parents=True, exist_ok=True)
SS = 4  # supersample for painted shapes


def blank():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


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
    d.line(pts, fill=255, width=int(width * SS), joint="curve")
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
    """rgb: (H,W,3) float or (3,) tuple; alpha: (H,W) 0..1"""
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


def bez(p0, p1, p2, n=24):
    t = np.linspace(0, 1, n)[:, None]
    p = (1 - t) ** 2 * np.array(p0) + 2 * (1 - t) * t * np.array(p1) + t ** 2 * np.array(p2)
    return [tuple(v) for v in p]


src = np.asarray(SRC).astype(np.float32)
R, G, B, A = src[..., 0], src[..., 1], src[..., 2], src[..., 3]


def close_mask(mask, size=5):
    im = Image.fromarray((mask * 255).astype(np.uint8))
    im = im.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MinFilter(size))
    return np.asarray(im).astype(np.float32) / 255.0


def fill_holes(mask):
    """Fill interior holes of a binary mask (flood from border)."""
    m = mask > 0.5
    # restrict to bbox for speed
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    sub = m[y0:y1, x0:x1]
    seen = np.zeros_like(sub)
    stack = [(0, x) for x in range(sub.shape[1])] + [(sub.shape[0] - 1, x) for x in range(sub.shape[1])] \
        + [(y, 0) for y in range(sub.shape[0])] + [(y, sub.shape[1] - 1) for y in range(sub.shape[0])]
    while stack:
        y, x = stack.pop()
        if seen[y, x] or sub[y, x]:
            continue
        seen[y, x] = True
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < sub.shape[0] and 0 <= nx < sub.shape[1] and not seen[ny, nx]:
                stack.append((ny, nx))
    filled = sub | ~seen
    out = mask.copy()
    out[y0:y1, x0:x1] = np.maximum(out[y0:y1, x0:x1], filled.astype(np.float32))
    return out


# ---------------------------------------------------------------- Face skin
# Gradient base + real source skin where it is actually skin (below the
# hairline, outside eye/brow/mouth zones). No rectangles, no hair seeds.
face_poly = [(602, 192), (638, 176), (678, 188), (718, 178), (752, 196),
             (770, 240), (764, 288), (738, 330), (700, 350), (675, 356),
             (648, 350), (620, 326), (598, 286), (590, 238)]
face_mask = poly_mask(face_poly, feather=1.5)
grad = vgrad(175, 356, (255, 222, 190), (255, 202, 162))
side_shade = 1 - 0.07 * np.clip(((np.arange(W) - 677) / 95) ** 2, 0, 1)
img = grad * side_shade[None, :, None]
skin_like = (A > 200) & (R > 205) & (G > 155) & (B > 105) & (R - B > 42) & (G - B > 20) & (R - G < 62)
yy, xx = np.mgrid[0:H, 0:W]
hairline_y = 196 - 14 * np.exp(-((xx - 640) / 45) ** 2) - 12 * np.exp(-((xx - 722) / 45) ** 2)
keep = skin_like & (face_mask > 0.5) & (yy > hairline_y)
for cx, cy, rx, ry in [(630, 244, 37, 29), (730, 256, 37, 29), (676, 313, 36, 19),
                       (629, 194, 36, 13), (734, 206, 36, 13)]:
    keep &= ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 > 1
keep_m = np.asarray(Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(8))).astype(np.float32) / 255.0
img = img * (1 - keep_m[..., None]) + src[..., :3] * keep_m[..., None]
hl = ellipse_mask(678, 281, 7, 10, feather=4)
img = img * (1 - 0.5 * hl[..., None]) + np.array([255, 250, 240], np.float32) * (0.5 * hl[..., None])
save(rgba(img, face_mask), "Face")

# ---------------------------------------------------------------- Eyes
EYES = {
    "R": dict(white=[(600, 242), (613, 232), (632, 228), (650, 235), (657, 240),
                     (648, 255), (630, 263), (610, 254)],
              iris=(632, 247, 17.5, 21), pupil=(632, 246, 7, 10.5),
              glints=[(626, 238, 4), (643, 258, 2.6)],
              lash=[(587, 245), (598, 230), (620, 219), (644, 221), (658, 234), (661, 241),
                    (650, 234), (632, 228), (612, 230), (598, 241), (592, 249)],
              brow=bez((601, 200), (628, 186), (657, 193)),
              lower=bez((604, 254), (630, 270), (653, 252)),
              smile=bez((601, 250), (630, 236), (656, 247))),
    "L": dict(white=[(700, 252), (713, 244), (732, 240), (750, 247), (760, 253),
                     (750, 267), (730, 275), (710, 266)],
              iris=(727, 259, 18, 21), pupil=(727, 258, 7, 10.5),
              glints=[(734, 250, 4), (716, 269, 2.6)],
              lash=[(695, 255), (708, 242), (732, 234), (755, 240), (766, 252), (763, 258),
                    (752, 247), (732, 241), (712, 244), (702, 254)],
              brow=bez((706, 212), (734, 200), (762, 207)),
              lower=bez((706, 266), (730, 281), (755, 264)),
              smile=bez((701, 261), (730, 247), (759, 258))),
}
for side, e in EYES.items():
    cx, cy, rx, ry = e["iris"]
    # White: almond shape, warm shadow toward bottom/corners (never a rectangle)
    wm = poly_mask(e["white"], feather=1.0)
    grad = vgrad(cy - ry, cy + ry + 6, (255, 255, 252), (255, 232, 214))
    save(rgba(grad, wm), f"White{side}")
    # Iris: painted gradient + source orange pixels blended in, dark rim
    im_ = ellipse_mask(cx, cy, rx, ry, feather=0.8)
    grad = vgrad(cy - ry, cy + ry, (84, 34, 5), (245, 150, 25))
    mid = vgrad(cy - ry * 0.2, cy + ry * 0.55, (190, 92, 12), (235, 132, 20))
    t = np.clip((np.arange(H) - (cy - ry)) / (2 * ry), 0, 1)[:, None, None]
    grad = grad * (1 - np.exp(-((t - 0.55) ** 2) / 0.08)) + mid * np.exp(-((t - 0.55) ** 2) / 0.08)
    orange = (R > 110) & (R - B > 70) & (G - B > 15) & (A > 200)
    om = orange & (im_ > 0.5)
    om = np.asarray(Image.fromarray((om * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255.0
    grad = grad * (1 - 0.6 * om[..., None]) + src[..., :3] * (0.6 * om[..., None])
    rim = np.clip(im_ - ellipse_mask(cx, cy, rx - 2.2, ry - 2.2, feather=0.8), 0, 1)
    grad = grad * (1 - 0.8 * rim[..., None]) + np.array([74, 30, 8], np.float32) * (0.8 * rim[..., None])
    # Upper-lid shadow on iris
    sh = np.clip((cy - 6 - np.arange(H)) / 14, 0, 1)[:, None]
    grad *= (1 - 0.35 * np.broadcast_to(sh, (H, W))[..., None])
    save(rgba(grad, im_), f"Iris{side}")
    # Pupil / glint / lash / brow / lower / smile
    px, py, prx, pry = e["pupil"]
    save(rgba((42, 18, 8), ellipse_mask(px, py, prx, pry, feather=1.2)), f"Pupil{side}")
    gm = np.zeros((H, W), np.float32)
    for gx, gy, gr in e["glints"]:
        gm = np.maximum(gm, ellipse_mask(gx, gy, gr, gr * 1.25, feather=1.6))
    save(rgba((255, 255, 255), gm * 0.95), f"Glint{side}")
    lm = poly_mask(e["lash"], feather=0.8)
    grad = vgrad(cy - ry - 8, cy - 4, (38, 18, 20), (92, 42, 34))
    save(rgba(grad, lm), f"Lash{side}")
    save(rgba((190, 90, 70), curve_mask(e["brow"], 3.8, feather=1.4) * 0.7), f"Brow{side}")
    save(rgba((138, 74, 58), curve_mask(e["lower"], 2.0, feather=0.9) * 0.55), f"Lower{side}")
    save(rgba((58, 31, 40), curve_mask(e["smile"], 4.6, feather=0.9)), f"Smile{side}")

# ---------------------------------------------------------------- Mouth
# Art is the fully-open mouth (open_at=1); rest=0.55 reproduces the source
# half-open smile. Cavity painted with teeth band + muted tongue inside.
mouth_poly = [(648, 306), (664, 301), (690, 302), (704, 310), (698, 326),
              (682, 334), (664, 332), (652, 320)]
mm = poly_mask(mouth_poly, feather=1.0)
grad = vgrad(301, 334, (146, 62, 58), (112, 40, 44))
teeth = poly_mask([(652, 307), (676, 303), (700, 310), (695, 316), (676, 318), (658, 314)], feather=1.2)
grad = grad * (1 - teeth[..., None]) + np.array([255, 248, 238], np.float32) * teeth[..., None]
save(rgba(grad, mm), "MouthOpen")
tongue = ellipse_mask(676, 330, 13, 7, feather=1.6) * mm
save(rgba((216, 118, 112), tongue * 0.95), "Tongue")
rim_pts = bez((648, 306), (676, 300), (704, 310)) + bez((704, 310), (690, 336), (664, 333))[1:] + bez((664, 333), (652, 322), (648, 306))[1:]
save(rgba((150, 70, 62), curve_mask(rim_pts, 2.2, feather=0.8) * 0.9), "MouthRim")
closed_pts = bez((648, 306), (676, 322), (704, 310))
save(rgba((138, 59, 59), curve_mask(closed_pts, 3.0, feather=0.8)), "MouthClosed")

# ---------------------------------------------------------------- Hair / headset
hair_like = (A > 160) & (R > 125) & (R - G > 34) & (R - B > 50)
yy_all = np.arange(H)[:, None]
hair_front_like = hair_like | ((yy_all < 198) & (A > 160) & (R > 70) & (R - G > 25) & (R - B > 35) & (G < 130))
_yy, _xx = np.mgrid[0:H, 0:W]
_eye_zone = (((_xx - 630) / 42) ** 2 + ((_yy - 245) / 34) ** 2 <= 1) | (((_xx - 730) / 42) ** 2 + ((_yy - 257) / 34) ** 2 <= 1)
hair_front_like &= ~_eye_zone
hair_side_like = hair_like & ~_eye_zone
hair_dark = (A > 160) & (R > 70) & (R - G > 25) & (R - B > 35) & (G < 130)


def extract(name, poly, like, close=5, feather=1.0, erase=(), solid=False):
    region = poly_mask(poly, feather=0) > 0.5
    if solid:
        m = region.astype(np.float32)
    else:
        m = (like & region).astype(np.float32)
        m = close_mask(m, close)
        m = fill_holes(m * region) * region
    for cx, cy, rx, ry in erase:
        yy, xx = np.mgrid[0:H, 0:W]
        m[((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1] = 0
    # Inpaint colours inside the mask from extracted pixels (holes must not
    # show the skin/eye/background that was underneath in the source).
    img = src[..., :3].copy()
    filled = m > 0.5
    known = filled & like & region
    filled = known.copy()
    for _ in range(120):
        if filled[m > 0.5].all():
            break
        acc = np.zeros_like(img); cnt = np.zeros((H, W), np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(filled, (dy, dx), axis=(0, 1))
            acc += np.roll(img, (dy, dx), axis=(0, 1)) * sh[..., None]
            cnt += sh
        new = (~filled) & (m > 0.5) & (cnt > 0)
        if not new.any():
            break
        img[new] = acc[new] / cnt[new][:, None]
        filled |= new
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(feather))).astype(np.float32) / 255.0
    save(rgba(img, m), name)
    return m


extract("HairFront",
        [(566, 212), (574, 120), (620, 88), (672, 82), (726, 88), (774, 120), (792, 212),
         (774, 264), (760, 218), (744, 254), (728, 204), (706, 244), (684, 198),
         (662, 242), (644, 196), (620, 234), (608, 192), (588, 242), (578, 202)],
        hair_front_like, solid=True)
extract("HairSideR",
        [(562, 178), (600, 188), (606, 240), (610, 322), (602, 374), (578, 308), (564, 232)],
        hair_side_like, solid=True)
extract("HairSideL",
        [(794, 175), (756, 186), (754, 250), (748, 327), (756, 372), (786, 308), (796, 230)],
        hair_side_like, solid=True)
dark = (A > 160) & (np.maximum(np.maximum(R, G), B) < 150) & (R - B < 45)
headset_red = (A > 160) & (R > 150) & (G < 105) & (R - G > 70)
extract("HeadsetR",
        [(540, 214), (548, 120), (596, 76), (672, 64), (672, 88), (600, 98), (574, 140),
         (572, 214), (584, 214), (586, 292), (566, 308), (538, 292), (534, 220)],
        dark | headset_red, close=3, solid=True)
extract("HeadsetL",
        [(672, 64), (750, 76), (796, 122), (800, 214), (788, 220), (790, 292),
         (770, 306), (758, 288), (756, 284), (774, 214), (762, 140), (724, 100), (672, 88)],
        dark | headset_red, close=3, solid=True)

# Mic arm painted as a slim curve over the jaw (solid polygon was a blotch).
_hs = Image.open(OUT / "HeadsetL.png").convert("RGBA")
_arm = rgba((52, 44, 46), curve_mask(bez((752, 322), (735, 336), (708, 340)), 5.5, feather=1.0))
_hs.alpha_composite(_arm)
_tip = rgba((40, 34, 36), ellipse_mask(698, 340, 13, 8, feather=1.2))
_hs.alpha_composite(_tip)
save(_hs, "HeadsetL")

# Hair ties: old HairBack parts have a hole where the tie/headset sat.
for name, (tcx, tcy) in [("HairBackR", (562, 92)), ("HairBackL", (793, 92))]:
    base = Image.open(WORK / f"run-17/build/parts/{name}.png").convert("RGBA")
    _a = np.asarray(base).astype(np.float32)
    _m = close_mask((_a[..., 3] > 10).astype(np.float32), 11)
    _m = fill_holes(_m)
    _img = _a[..., :3].copy(); _filled = _a[..., 3] > 10
    for _ in range(80):
        if _filled[_m > 0.5].all():
            break
        _acc = np.zeros_like(_img); _cnt = np.zeros((H, W), np.float32)
        for _dy, _dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            _sh = np.roll(_filled, (_dy, _dx), axis=(0, 1))
            _acc += np.roll(_img, (_dy, _dx), axis=(0, 1)) * _sh[..., None]; _cnt += _sh
        _new = (~_filled) & (_m > 0.5) & (_cnt > 0)
        if not _new.any():
            break
        _img[_new] = _acc[_new] / _cnt[_new][:, None]; _filled |= _new
    base = rgba(_img, np.maximum(_m, _a[..., 3] / 255))
    yy, xx = np.mgrid[0:H, 0:W]
    tie = (((xx - tcx) / 21) ** 2 + ((yy - tcy) / 18) ** 2 <= 1) & (A > 180)
    tie_im = rgba(src[..., :3], tie.astype(np.float32))
    base.alpha_composite(tie_im)
    save(base, name)

# ---------------------------------------------------------------- Blush (smaller, softer)
bm = np.maximum(ellipse_mask(618, 284, 27, 11, feather=7), ellipse_mask(738, 294, 27, 11, feather=7))
save(rgba((250, 150, 140), bm * 0.55), "Blush")
print("done")
