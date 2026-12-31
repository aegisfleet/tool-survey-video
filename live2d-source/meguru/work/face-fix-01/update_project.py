#!/usr/bin/env python3
"""Apply the face fix to ready/project.json (idempotent).

- Face/hair/headset parts come from ready/art/facefix/*.png (files),
  their old cuts are removed.
- Rectangular Face/White inlays removed.
- Eye/mouth measurements match the source tilt (screen-left eye ~12px
  higher), mouth art is fully open (open_at=1, rest=0.55).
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
    corners=[[600, 242], [656, 239]], iris_center=[632, 247],
    top=[[600, 236], [630, 222], [656, 233]],
    bottom=[[604, 254], [630, 265], [652, 252]],
    seal=[[600, 246], [630, 253], [656, 242]], travel=[6, 3.5])
f["eyes"]["L"].update(
    corners=[[700, 252], [760, 254]], iris_center=[727, 259],
    top=[[700, 246], [730, 234], [760, 245]],
    bottom=[[706, 266], [730, 277], [754, 264]],
    seal=[[700, 256], [730, 265], [760, 254]], travel=[6, 3.5])
f["mouth"].update(
    corners=[[648, 306], [704, 310]], rest=0.55, open_at=1,
    bottom=[[656, 326], [676, 331], [696, 326]],
    seal=[[648, 306], [676, 318], [704, 310]])
p["body"]["portrait"]["source"]["cheeks"] = [602, 756]
p["body"]["portrait"]["volume"] = True
p["body"]["portrait"]["occlusion"] = True

path.write_text(json.dumps(p, ensure_ascii=False, indent=1) + "\n")
print("cuts left:", [c["name"] for c in p["cuts"]])
print("inlays left:", [(i["layer"]) for i in p["inlays"]])
print("files:", len(p["files"]))
