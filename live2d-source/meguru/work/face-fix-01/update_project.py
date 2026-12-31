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

path.write_text(json.dumps(p, ensure_ascii=False, indent=1) + "\n")
print("cuts left:", [c["name"] for c in p["cuts"]])
print("inlays left:", [(i["layer"]) for i in p["inlays"]])
print("files:", len(p["files"]))
