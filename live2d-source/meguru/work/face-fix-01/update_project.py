#!/usr/bin/env python3
"""Apply the 2K authentic-artwork face rebuild to ready/project.json (idempotent).

- Face/hair/headset parts come from ready/art/facefix/*.png (files),
  their old cuts are removed.
- Rectangular Face/White inlays removed.
- Eye/mouth measurements match the 2K pixel-aligned base artwork
  (R iris [635, 245], L iris [733, 260], gentle closed smile at rest=0.0,
  full cheerful open smile at open_at=1).
"""
import json
from pathlib import Path

WORK = Path(__file__).resolve().parent.parent
path = WORK / "ready/project.json"
p = json.loads(path.read_text())

NEW_PARTS = ["Face", "WhiteR", "WhiteL", "IrisR", "IrisL", "PupilR", "PupilL",
             "GlintR", "GlintL", "LowerR", "LowerL", "LashR", "LashL",
             "BrowR", "BrowL", "MouthOpen", "Tongue", "MouthClosed", "MouthRim",
             "HairSideR", "HairSideL", "HairFront", "HeadsetR", "HeadsetL",
             "HairBackR", "HairBackL", "SmileR", "SmileL", "Blush"]
p["files"] = {n: f"art/facefix/{n}.png" for n in NEW_PARTS}
p["cuts"] = [c for c in p.get("cuts", []) if c["name"] not in NEW_PARTS]
p["inlays"] = [i for i in p.get("inlays", []) if i["layer"] not in ("Face", "WhiteR", "WhiteL")]

f = p["features"]
f["eyes"]["R"].update(
    corners=[[606, 243], [662, 244]], iris_center=[635, 245],
    top=[[606, 236], [635, 224], [662, 236]],
    bottom=[[615, 259], [634, 265], [653, 259]],
    seal=[[606, 245], [634, 252], [662, 244]], travel=[6, 3.5])
f["eyes"]["L"].update(
    corners=[[717, 258], [762, 258]], iris_center=[735, 260],
    top=[[717, 250], [738, 239], [762, 250]],
    bottom=[[718, 272], [735, 278], [754, 272]],
    seal=[[717, 259], [736, 266], [762, 258]], travel=[6, 3.5])
f["mouth"].update(
    corners=[[654, 309], [702, 312]], rest=0.0, open_at=1,
    bottom=[[658, 330], [678, 337], [698, 330]],
    seal=[[654, 309], [678, 318], [702, 312]])
p["body"]["portrait"]["source"]["cheeks"] = [602, 756]
p["body"]["portrait"]["volume"] = True
p["body"]["portrait"]["occlusion"] = True


# Enable soft elbow flexion + generous shoulder/sleeve overlap so waving never splits the elbow
for side, elbow_xy, sh_cut, sl_cut in [
    ("L", [854, 645],
     "M848 385 L788 380 L798 675 L896 682 Q905 505 848 385 Z",
     "M888 612 L804 606 L853 848 L930 832 Q922 710 888 612 Z"),
    ("R", [490, 645],
     "M498 385 L558 380 L548 675 L450 682 Q440 505 498 385 Z",
     "M458 612 L542 606 L493 848 L415 832 Q423 710 458 612 Z"),
]:
    arm = p["body"]["arms"][side]
    arm["elbow"] = elbow_xy
    arm["elbow_flex"] = True
    arm["overlap"] = {"hand": 6, "sleeve": 40, "shoulder": 40}
    arm["cuts"]["shoulder"] = sh_cut
    arm["cuts"]["sleeve"] = sl_cut

path.write_text(json.dumps(p, ensure_ascii=False, indent=1) + "\n")
print("cuts left:", [c["name"] for c in p["cuts"]])
print("inlays left:", [(i["layer"]) for i in p["inlays"]])
print("files:", len(p["files"]))
