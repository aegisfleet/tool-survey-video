#!/usr/bin/env python3
"""
Smooth high-frequency diagonal cheek-blush hash lines on staged Live2D atlas0.png
textures for Shiraishi and Takahashi.

When downscaled into video overlays and compressed with H.264 4:2:0, 1px diagonal
cheek hatch lines alias into visible pink noise. Applying a skin-masked Gaussian
smooth strictly inside the left/right cheek ellipses preserves crisp hair, outline,
nose, and mouth pixels while turning the blush into a clean soft gradient.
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


def find_face_bbox(img: Image.Image) -> tuple[int, int, int, int] | None:
    """Locate the largest warm-skin connected component (the face island) using pure Pillow."""
    w, h = img.size
    # Downsample 4x for fast BFS connected-component search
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
                best_box = (min_x * 4, min_y * 4, min(w, (max_x + 1) * 4), min(h, (max_y + 1) * 4))

    return best_box if best_area > 120 else None


def smooth_cheeks(atlas_path: Path) -> bool:
    img = Image.open(atlas_path).convert("RGBA")
    bbox = find_face_bbox(img)
    if not bbox:
        print(f"Skipping {atlas_path}: face skin island not found")
        return False

    x0, y0, x1, y1 = bbox
    fw, fh = x1 - x0, y1 - y0
    face_crop = img.crop(bbox)
    blurred = face_crop.filter(ImageFilter.GaussianBlur(radius=3.5))

    src_px = face_crop.load()
    blur_px = blurred.load()
    out_img = face_crop.copy()
    out_px = out_img.load()

    # Left & right cheek ellipses in normalized face-bbox coordinates
    cheeks = [
        (0.20, 0.54, 0.14, 0.11),
        (0.80, 0.54, 0.14, 0.11),
    ]

    for y in range(fh):
        ny = y / max(1, fh)
        for x in range(fw):
            nx = x / max(1, fw)
            # Compute max smooth elliptical blend factor across both cheeks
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
            # Only smooth warm skin/blush pixels; preserve dark hair/outlines/earrings untouched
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
    img.save(atlas_path)
    print(f"Polished cheeks in {atlas_path} (face bbox={bbox})")
    return True


def main() -> None:
    for name in MODELS:
        atlas = ROOT / name / "atlas0.png"
        if not atlas.exists():
            print(f"Skipping {name}: {atlas} not staged yet")
            continue
        smooth_cheeks(atlas)


if __name__ == "__main__":
    main()
