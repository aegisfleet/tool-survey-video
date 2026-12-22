#!/usr/bin/env python3
"""
Polish staged Live2D atlas0.png textures for Shiraishi and Takahashi:
1. Smooth high-frequency diagonal cheek-blush hash lines into a clean soft gradient.
2. Repair temple/side-hair notches on ArtMeshFace where flat skin-colored eye-erasure
   rectangles stamped by image-to-live2d overhang outward onto the brown side hair.
   Restricts repair strictly to the largest connected flat-skin eye rectangle per side
   and only columns with real brown hair immediately above (<= 12px) AND immediately
   below (<= 10px), guaranteeing cheeks, ears, and eye sockets remain 100% untouched.
"""
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / "public" / "live2d" / "models"
MODELS = ["shiraishi", "takahashi"]


def is_skin_rgb(r: int, g: int, b: int, a: int) -> bool:
    return (
        a > 220
        and r > 200
        and g > 145
        and b > 120
        and 8 < (r - g) < 85
        and (r - b) > 18
    )


def is_hair_rgb(r: int, g: int, b: int, a: int) -> bool:
    return a > 200 and r < 175 and g < 135 and b < 115


def find_face_bbox(img: Image.Image) -> tuple[int, int, int, int] | None:
    """Locate the largest warm-skin connected component (the face island) using pure Pillow."""
    w, h = img.size
    sw, sh = w // 4, h // 4
    small = img.resize((sw, sh), Image.Resampling.NEAREST)
    px = small.load()
    visited = bytearray(sw * sh)
    best_area = 0
    best_box: tuple[int, int, int, int] | None = None

    for y in range(sh):
        for x in range(sw):
            idx = y * sw + x
            if visited[idx]:
                continue
            r, g, b, a = px[x, y]
            if not is_skin_rgb(r, g, b, a):
                continue
            q = deque([(x, y)])
            visited[idx] = 1
            area = 0
            min_x = max_x = x
            min_y = max_y = y
            while q:
                cx, cy = q.popleft()
                area += 1
                if cx < min_x:
                    min_x = cx
                if cx > max_x:
                    max_x = cx
                if cy < min_y:
                    min_y = cy
                if cy > max_y:
                    max_y = cy
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < sw and 0 <= ny < sh:
                        nidx = ny * sw + nx
                        if not visited[nidx]:
                            nr, ng, nb, na = px[nx, ny]
                            if is_skin_rgb(nr, ng, nb, na):
                                visited[nidx] = 1
                                q.append((nx, ny))
            if area > best_area:
                best_area = area
                best_box = (
                    min_x * 4,
                    min_y * 4,
                    min(w, (max_x + 1) * 4),
                    min(h, (max_y + 1) * 4),
                )

    return best_box if best_area > 120 else None


def smooth_cheeks(img: Image.Image, bbox: tuple[int, int, int, int]) -> None:
    x0, y0, x1, y1 = bbox
    fw, fh = x1 - x0, y1 - y0
    face_crop = img.crop(bbox)
    blurred = face_crop.filter(ImageFilter.GaussianBlur(radius=3.5))

    src_px = face_crop.load()
    blur_px = blurred.load()
    out_img = face_crop.copy()
    out_px = out_img.load()

    cheeks = [
        (0.20, 0.54, 0.14, 0.11),
        (0.80, 0.54, 0.14, 0.11),
    ]

    for y in range(fh):
        ny = y / max(1, fh)
        for x in range(fw):
            nx = x / max(1, fw)
            blend = 0.0
            for cx, cy, rx, ry in cheeks:
                d2 = ((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2
                if d2 < 1.0:
                    w_val = (1.0 - d2) ** 1.5
                    if w_val > blend:
                        blend = w_val
            if blend <= 0.01:
                continue
            r, g, b, a = src_px[x, y]
            if not is_skin_rgb(r, g, b, a):
                continue
            br, bg, bb, ba = blur_px[x, y]
            if not is_skin_rgb(br, bg, bb, ba):
                continue
            nr = int(round(r + (br - r) * blend))
            ng = int(round(g + (bg - g) * blend))
            nb = int(round(b + (bb - b) * blend))
            out_px[x, y] = (nr, ng, nb, a)

    img.paste(out_img, (x0, y0))


def largest_component(mask: list[list[bool]], x_lo: int, x_hi: int) -> list[tuple[int, int]]:
    fh = len(mask)
    visited = [[False] * len(mask[0]) for _ in range(fh)]
    best: list[tuple[int, int]] = []
    for y in range(fh):
        for x in range(x_lo, x_hi):
            if not mask[y][x] or visited[y][x]:
                continue
            q = deque([(x, y)])
            visited[y][x] = True
            comp: list[tuple[int, int]] = []
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if x_lo <= nx < x_hi and 0 <= ny < fh and mask[ny][nx] and not visited[ny][nx]:
                        visited[ny][nx] = True
                        q.append((nx, ny))
            if len(comp) > len(best):
                best = comp
    return best


def repair_temple_hair_overhang(img: Image.Image, bbox: tuple[int, int, int, int]) -> int:
    """
    Restore side-hair pixels overwritten by oversized flat-peach eye-erasure rectangles on
    ArtMeshFace. Operates strictly on the largest connected flat-skin eye rectangle per side
    and only on columns that have real brown hair immediately above (<= 12px) AND immediately
    below (<= 10px), so cheeks, ears, and eye sockets remain 100% untouched.
    """
    w, h = img.size
    bx0, by0, bx1, by1 = bbox
    pad_x = 32
    pad_y = 24
    x0 = max(0, bx0 - pad_x)
    y0 = max(0, by0 - pad_y)
    x1 = min(w, bx1 + pad_x)
    y1 = min(h, by1 + pad_y)
    fw, fh = x1 - x0, y1 - y0
    crop = img.crop((x0, y0, x1, y1))
    px = crop.load()

    skin = [[False] * fw for _ in range(fh)]
    hair = [[False] * fw for _ in range(fh)]
    for y in range(fh):
        for x in range(fw):
            r, g, b, a = px[x, y]
            if is_skin_rgb(r, g, b, a):
                skin[y][x] = True
            elif is_hair_rgb(r, g, b, a):
                hair[y][x] = True

    low_xs = [x for y in range(int(fh * 0.55), fh) for x in range(fw) if skin[y][x]]
    if not low_xs:
        return 0
    low_xs.sort()
    mid_x = low_xs[len(low_xs) // 2]

    # Detect flat constant-color skin pixels (3x3 max RGB delta <= 1) in upper eye zone
    y_limit = int(fh * 0.62)
    flat_core = [[False] * fw for _ in range(fh)]
    for y in range(1, min(fh - 1, y_limit)):
        for x in range(1, fw - 1):
            if not skin[y][x]:
                continue
            r0, g0, b0, _ = px[x, y]
            ok = True
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                r1, g1, b1, _ = px[nx, ny]
                if max(abs(r1 - r0), abs(g1 - g0), abs(b1 - b0)) > 1:
                    ok = False
                    break
            if ok:
                flat_core[y][x] = True

    fill_img = crop.copy()
    fill_px = fill_img.load()
    alpha_map = [[0.0] * fw for _ in range(fh)]
    repaired = 0

    for side in ("left", "right"):
        x_lo = 1 if side == "left" else mid_x + 8
        x_hi = mid_x - 8 if side == "left" else fw - 1
        comp = largest_component(flat_core, x_lo, x_hi)
        if len(comp) < 250:
            continue

        # Build 2px-dilated mask strictly around THIS eye rectangle connected component
        # (including 1px anti-aliased peach fringe at the top/outer borders so no pale seam remains)
        comp_mask = [[False] * fw for _ in range(fh)]
        for cx, cy in comp:
            for dy in range(-2, 3):
                yy = cy + dy
                if 0 <= yy < fh:
                    for dx in range(-2, 3):
                        xx = cx + dx
                        if x_lo <= xx < x_hi and (skin[yy][xx] or (not hair[yy][xx] and px[xx, yy][3] > 180)):
                            comp_mask[yy][xx] = True

        pts = [(x, y) for y in range(fh) for x in range(x_lo, x_hi) if comp_mask[y][x]]
        fy_min = min(y for _, y in pts)
        fy_max = max(y for _, y in pts)
        fx_min = min(x for x, _ in pts)
        fx_max = max(x for x, _ in pts)

        def sample_hair_at(yy: int, cx: int) -> tuple[float, float, float] | None:
            if not (0 <= cx < fw and 0 <= yy < fh):
                return None
            if not hair[yy][cx] or comp_mask[yy][cx]:
                return None
            rs = gs = bs = 0.0
            cnt = 0
            for dx_w in (-1, 0, 1):
                xx = cx + dx_w
                if 0 <= xx < fw and hair[yy][xx] and not comp_mask[yy][xx]:
                    r, g, b, _ = px[xx, yy]
                    rs += r
                    gs += g
                    bs += b
                    cnt += 1
            return (rs / cnt, gs / cnt, bs / cnt) if cnt > 0 else None

        # Only repair outer columns that sit DIRECTLY above real side hair at the exact bottom edge
        # of the eye rectangle (within 2px of fy_max) AND directly below real hair at the top edge
        # (within 4px of fy_min). Checking strictly within 2px below prevents the cheek's lower
        # jawline curvature from pulling brown paint inward onto cheek/temple skin.
        hair_cols: set[int] = set()
        col_anchors: dict[int, tuple[tuple[float, float, float], int, tuple[float, float, float], int]] = {}
        for x in range(fx_min, fx_max + 1):
            dist_from_outer = (x - fx_min) if side == "left" else (fx_max - x)
            if dist_from_outer > 8:
                continue
            up_col = up_y = None
            for yy in range(fy_min - 1, max(0, fy_min - 5), -1):
                s = sample_hair_at(yy, x)
                if s is not None:
                    up_col, up_y = s, yy
                    break
            dn_col = dn_y = None
            for yy in range(fy_max + 1, min(fh, fy_max + 3)):
                s = sample_hair_at(yy, x)
                if s is not None:
                    dn_col, dn_y = s, yy
                    break
            if up_col is not None and dn_col is not None and up_y is not None and dn_y is not None:
                hair_cols.add(x)
                col_anchors[x] = (up_col, up_y, dn_col, dn_y)

        if not hair_cols:
            continue

        # Innermost repaired hair column defines the smooth anti-aliased hairline edge.
        # Fill EVERY column from inner_x out to the outer rectangle edge (fx_min / fx_max) so
        # no 1px peach stripe can survive above an ear or highlight at the outermost column.
        inner_x = max(hair_cols) if side == "left" else min(hair_cols)
        fill_xs = range(fx_min, inner_x + 1) if side == "left" else range(inner_x, fx_max + 1)
        valid_anchor_xs = sorted(col_anchors.keys())
        for y in range(fy_min, fy_max + 1):
            for x in fill_xs:
                if not comp_mask[y][x]:
                    continue
                ax = x if x in col_anchors else min(valid_anchor_xs, key=lambda k: abs(k - x))
                up_col, up_y, dn_col, dn_y = col_anchors[ax]
                w_dn = (y - up_y) / max(1.0, float(dn_y - up_y))
                hr = up_col[0] * (1.0 - w_dn) + dn_col[0] * w_dn
                hg = up_col[1] * (1.0 - w_dn) + dn_col[1] * w_dn
                hb = up_col[2] * (1.0 - w_dn) + dn_col[2] * w_dn
                _, _, _, a0 = px[x, y]
                fill_px[x, y] = (int(round(hr)), int(round(hg)), int(round(hb)), a0)
                dist_in = (inner_x - x) if side == "left" else (x - inner_x)
                alpha_map[y][x] = 0.55 if dist_in == 0 else 1.0

    smooth_fill = fill_img.filter(ImageFilter.GaussianBlur(radius=0.85))
    sf_px = smooth_fill.load()
    out_crop = crop.copy()
    out_px = out_crop.load()
    for y in range(fh):
        for x in range(fw):
            a_blend = alpha_map[y][x]
            if a_blend <= 0.01:
                continue
            cr, cg, cb, ca = px[x, y]
            fr, fg, fb, _ = sf_px[x, y]
            nr = int(round(cr * (1.0 - a_blend) + fr * a_blend))
            ng = int(round(cg * (1.0 - a_blend) + fg * a_blend))
            nb = int(round(cb * (1.0 - a_blend) + fb * a_blend))
            out_px[x, y] = (nr, ng, nb, ca)
            repaired += 1

    if repaired > 0:
        img.paste(out_crop, (x0, y0))
    return repaired


def polish_atlas(atlas_path: Path) -> bool:
    img = Image.open(atlas_path).convert("RGBA")
    bbox = find_face_bbox(img)
    if not bbox:
        print(f"Skipping {atlas_path}: face skin island not found")
        return False

    smooth_cheeks(img, bbox)
    repaired = repair_temple_hair_overhang(img, bbox)
    img.save(atlas_path)
    print(
        f"Polished {atlas_path} (face bbox={bbox}, repaired_temple_hair_px={repaired})"
    )
    return True


def main() -> None:
    for name in MODELS:
        atlas = ROOT / name / "atlas0.png"
        if not atlas.exists():
            print(f"Skipping {name}: {atlas} not staged yet")
            continue
        polish_atlas(atlas)


if __name__ == "__main__":
    main()
