#!/usr/bin/env python3
"""Build Trebo's simple-rig Live2D model with image-to-live2d's moc3 writer.

Standard produce.py requires human parts (fingers/legs/eye anatomy/hair);
Trebo has none, so this assembles binary.Project directly from the split
parts in work/parts + work/parts/face, following work/ready/rig-spec.json.
"""
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

WORK = Path(__file__).resolve().parent
SCRIPTS = Path("/tmp/image-to-live2d/skills/image-to-live2d/scripts") if Path("/tmp/image-to-live2d/skills/image-to-live2d/scripts").exists() else Path.home() / "workspace/image-to-live2d/skills/image-to-live2d/scripts"
sys.path.insert(0, str(SCRIPTS))
from rigpack import binary  # noqa: E402
from make_motion import make_motion  # noqa: E402
from model_package import formatted  # noqa: E402

CANVAS = 1600
ATLAS = 2048
OUT = WORK / "build"
EXPORT = OUT / "export"

# layer name -> (png path, mesh step px)
LAYERS = {
    "Body": (WORK / "parts/Body.png", 40),
    "ArmR": (WORK / "parts/ArmR.png", 36),
    "ArmL": (WORK / "parts/ArmL.png", 36),
    "Head": (WORK / "parts/Head.png", 48),
    "EyeR": (WORK / "parts/EyeR.png", 24),
    "EyeL": (WORK / "parts/EyeL.png", 24),
    "EyeBlink": (WORK / "parts/face/EyeBlink.png", 24),
    "EyeHappy": (WORK / "parts/face/EyeHappy.png", 24),
    "EyeCaution": (WORK / "parts/face/EyeCaution.png", 24),
    "Mouth": (WORK / "parts/Mouth.png", 20),
    "MouthFlat": (WORK / "parts/face/MouthFlat.png", 20),
    "MouthFrown": (WORK / "parts/face/MouthFrown.png", 20),
    "MouthOpen": (WORK / "parts/face/MouthOpen.png", 20),
    "Antenna": (WORK / "parts/Antenna.png", 32),
}
EYE_CENTER = {"EyeR": (645, 769), "EyeL": (951, 769)}
MOUTH_CENTER = (798, 872)


def rot(x, y, cx, cy, deg):
    r = math.radians(deg)
    dx, dy = x - cx, y - cy
    return (cx + dx * math.cos(r) - dy * math.sin(r),
            cy + dx * math.sin(r) + dy * math.cos(r))


def pack_atlas():
    """Shelf-pack cropped layers; return layout {name: (l,t,r,b,u,v)}."""
    items = []
    for name, (path, _step) in LAYERS.items():
        im = Image.open(path).convert("RGBA")
        box = im.getchannel("A").getbbox()
        items.append((name, im, box))
    items.sort(key=lambda it: -(it[2][3] - it[2][1]))
    atlas = Image.new("RGBA", (ATLAS, ATLAS), (0, 0, 0, 0))
    layout = {}
    x = y = shelf_h = 0
    pad = 6
    for name, im, (l, t, r, b) in items:
        w, h = r - l, b - t
        if x + w + pad > ATLAS:
            x, y, shelf_h = 0, y + shelf_h + pad, 0
        if y + h > ATLAS:
            raise ValueError("atlas overflow")
        atlas.alpha_composite(im.crop((l, t, r, b)), (x, y))
        layout[name] = (l, t, r, b, x, y)
        x += w + pad
        shelf_h = max(shelf_h, h)
    EXPORT.mkdir(parents=True, exist_ok=True)
    atlas.save(EXPORT / "atlas0.png")
    return layout


def add_mesh(project, part, layout, name, parent, ids, move, opacity=lambda p: 1.0):
    l, t, r, b, u, v = layout[name]
    step = LAYERS[name][1]
    nx = max(1, math.ceil((r - l + 4) / step))
    ny = max(1, math.ceil((b - t + 4) / step))
    pts = [(l - 2 + (r - l + 4) * i / nx, t - 2 + (b - t + 4) * j / ny)
           for j in range(ny + 1) for i in range(nx + 1)]
    uv = [((u + px - l) / ATLAS, (v + py - t) / ATLAS) for px, py in pts]
    tri = []
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            tri.extend([a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2])
    project.mesh("ArtMesh" + name, parent, part, ids, pts, uv, tri, move,
                 opacity=opacity)


def eye_move(side):
    cx, cy = EYE_CENTER[side]
    open_id = "ParamEye" + side[-1] + "Open"

    def move(x, y, p):
        sy = max(p[open_id], 0.05)
        return (x + 18 * p["ParamEyeBallX"],
                cy + (y - cy) * sy - 12 * p["ParamEyeBallY"])
    return move


def face_shift(x, y, p):
    return (x + 18 * p["ParamEyeBallX"], y - 12 * p["ParamEyeBallY"])


def build():
    if OUT.exists():
        shutil.rmtree(OUT)
    EXPORT.mkdir(parents=True)
    layout = pack_atlas()
    project = binary.Project(CANVAS, CANVAS)
    part = project.part("PartModel")

    params = [
        ("ParamAngleX", [-30, 0, 30], 0), ("ParamAngleY", [-30, 0, 30], 0),
        ("ParamAngleZ", [-15, 0, 15], 0),
        ("ParamEyeLOpen", [0, 0.25, 1], 1), ("ParamEyeROpen", [0, 0.25, 1], 1),
        ("ParamEyeBallX", [-1, 0, 1], 0), ("ParamEyeBallY", [-1, 0, 1], 0),
        ("ParamEyeStyle", [0, 1, 2], 0),
        ("ParamMouthOpenY", [0, 0.25, 1], 0), ("ParamMouthForm", [-1, 0, 1], 1),
        ("ParamArmL", [0, 0.5, 1], 0), ("ParamArmR", [0, 0.5, 1], 0),
        ("ParamAntenna", [-1, 0, 1], 0),
        ("ParamBodyAngleZ", [-10, 0, 10], 0), ("ParamBreath", [0, 1], 0),
    ]
    for pid, keys, default in params:
        project.param(pid, keys, default)

    def root_move(x, y, p):
        x, y = rot(x, y, 800, 1280, p["ParamBodyAngleZ"])
        return (x, y - 10 * p["ParamBreath"])

    root = project.warp("Root", -1, part, ["ParamBreath", "ParamBodyAngleZ"],
                        (0, 0, CANVAS, CANVAS), 4, 4, root_move)

    def arm_move(side):
        cx, cy = (585, 1150) if side == "R" else (1015, 1150)
        sign = 1 if side == "R" else -1
        return lambda x, y, p: rot(x, y, cx, cy, sign * 125 * p["ParamArm" + side])


    def head_move(x, y, p):
        ax, ay, az = p["ParamAngleX"], p["ParamAngleY"], p["ParamAngleZ"]
        # foreshorten the shell slightly when turning; face parallax does the rest
        x = 800 + (x - 800) * (1 - 0.10 * abs(ax) / 30) + ax * 0.55
        y = y - ay * 0.45 + (1085 - y) * 0.0
        x, y = rot(x, y, 800, 1085, az)
        # Tilt seating: pure rotation about the neck lifted the helmet rim off
        # the shoulder on the rising side (white wedge, user feedback
        # 2026-12-31). Lean into the tilt and settle down as |Z| grows, like a
        # head tilting toward its shoulder; the neck underpaint in Body.png
        # (split_parts.py) covers the small remainder.
        return (x + 1.4 * az, y + 2.6 * abs(az))

    head = project.warp("HeadRoot", root, part,
                        ["ParamAngleX", "ParamAngleY", "ParamAngleZ"],
                        (280, 320, 1040, 860), 6, 6, head_move)

    def face_move(x, y, p):
        return (x + p["ParamAngleX"] * 0.85, y - p["ParamAngleY"] * 0.6)

    face = project.warp("FaceRoot", head, part, ["ParamAngleX", "ParamAngleY"],
                        (520, 640, 560, 340), 4, 3, face_move)

    ident = lambda x, y, p: (x, y)  # noqa: E731
    add_mesh(project, part, layout, "Body", root, [], ident)
    add_mesh(project, part, layout, "Head", head, [], ident)
    add_mesh(project, part, layout, "ArmR", root, ["ParamArmR"], arm_move("R"))
    add_mesh(project, part, layout, "ArmL", root, ["ParamArmL"], arm_move("L"))
    for side in ("EyeR", "EyeL"):
        open_id = "ParamEye" + side[-1] + "Open"
        add_mesh(project, part, layout, side, face,
                 [open_id, "ParamEyeBallX", "ParamEyeBallY", "ParamEyeStyle"],
                 eye_move(side),
                 opacity=lambda p, o=open_id: (
                     (0.0 if p[o] == 0 else 1.0) if p["ParamEyeStyle"] == 0 else 0.0))
    add_mesh(project, part, layout, "EyeBlink", face,
             ["ParamEyeLOpen", "ParamEyeROpen", "ParamEyeBallX",
              "ParamEyeBallY", "ParamEyeStyle"], face_shift,
             opacity=lambda p: (1.0 if min(p["ParamEyeLOpen"], p["ParamEyeROpen"]) == 0
                                else 0.0) if p["ParamEyeStyle"] == 0 else 0.0)
    for name, style in (("EyeHappy", 1), ("EyeCaution", 2)):
        add_mesh(project, part, layout, name, face,
                 ["ParamEyeBallX", "ParamEyeBallY", "ParamEyeStyle"], face_shift,
                 opacity=lambda p, s=style: 1.0 if p["ParamEyeStyle"] == s else 0.0)

    def mouth_open_move(x, y, p):
        cx, cy = MOUTH_CENTER
        return (x, cy + (y - cy) * (0.35 + 0.65 * p["ParamMouthOpenY"]))

    for name, form in (("Mouth", 1), ("MouthFlat", 0), ("MouthFrown", -1)):
        add_mesh(project, part, layout, name, face,
                 ["ParamMouthOpenY", "ParamMouthForm"], ident,
                 opacity=lambda p, f=form: (1.0 if p["ParamMouthOpenY"] == 0 else 0.0)
                 if p["ParamMouthForm"] == f else 0.0)
    add_mesh(project, part, layout, "MouthOpen", face,
             ["ParamMouthOpenY", "ParamMouthForm"], mouth_open_move,
             opacity=lambda p: 0.0 if p["ParamMouthOpenY"] == 0 else 1.0)
    add_mesh(project, part, layout, "Antenna", head, ["ParamAntenna"],
             lambda x, y, p: rot(x, y, 800, 385, 14 * p["ParamAntenna"]))

    (EXPORT / "Trebo.moc3").write_bytes(project.encode())
    ranges = {"parameters": [
        {"id": pid, "minimum": min(keys), "maximum": max(keys), "default": d}
        for pid, keys, d in params]}
    (OUT / "ranges.json").write_text(json.dumps(ranges, indent=2) + "\n")
    cdi = {"Version": 3,
           "Parameters": [{"Id": pid, "GroupId": "", "Name": pid}
                          for pid, _, _ in params],
           "ParameterGroups": [],
           "Parts": [{"Id": "PartModel", "Name": "Trebo"}]}
    (EXPORT / "Trebo.cdi3.json").write_bytes(formatted(cdi))
    return ranges


EXPRESSIONS = {
    "normal": {"ParamEyeStyle": 0, "ParamMouthForm": 1, "ParamMouthOpenY": 0,
               "ParamAngleY": 0, "ParamArmL": 0, "ParamArmR": 0},
    "explain": {"ParamEyeStyle": 0, "ParamMouthForm": 1, "ParamMouthOpenY": 0.35,
                "ParamArmR": 0.85, "ParamArmL": 0},
    "playful": {"ParamEyeStyle": 1, "ParamMouthForm": 1, "ParamMouthOpenY": 0.8, "ParamArmL": 0.9,
                "ParamArmR": 0.9, "ParamAngleZ": 4},
    "caution": {"ParamEyeStyle": 2, "ParamMouthForm": -1, "ParamMouthOpenY": 0,
                "ParamAngleY": -8, "ParamArmL": 0, "ParamArmR": 0},
}

# poses: t + parameter values; every track needs first & last pose values.
# ParamMouthOpenY is in the LipSync group, so motions must not drive it.
MOTIONS = {
    "idle_l": ("Idle", "L", True, [
        {"t": 0, "ParamBreath": 0, "ParamAngleZ": 0, "ParamEyeLOpen": 1,
         "ParamEyeROpen": 1, "ParamAngleX": 0},
        {"t": 1.2, "ParamBreath": 1, "ParamAngleZ": 1.5, "ParamEyeLOpen": 1,
         "ParamEyeROpen": 1, "ParamAngleX": 3},
        {"t": 1.32, "ParamBreath": 1, "ParamEyeLOpen": 0, "ParamEyeROpen": 0},
        {"t": 1.44, "ParamBreath": 0.95, "ParamEyeLOpen": 1, "ParamEyeROpen": 1},
        {"t": 2.4, "ParamBreath": 0, "ParamAngleZ": 0, "ParamEyeLOpen": 1,
         "ParamEyeROpen": 1, "ParamAngleX": 0},
    ]),
    "idle_s": ("Idle", "S", True, [
        {"t": 0, "ParamBreath": 0, "ParamAngleY": 0, "ParamEyeLOpen": 1,
         "ParamEyeROpen": 1, "ParamArmR": 0.08},
        {"t": 0.6, "ParamBreath": 0.7, "ParamAngleY": 3, "ParamArmR": 0.16},
        {"t": 1.2, "ParamBreath": 1, "ParamAngleY": 0, "ParamEyeLOpen": 0,
         "ParamEyeROpen": 0, "ParamArmR": 0.1},
        {"t": 1.32, "ParamBreath": 1, "ParamEyeLOpen": 1, "ParamEyeROpen": 1},
        {"t": 1.8, "ParamBreath": 0.5, "ParamAngleY": 2.5, "ParamArmR": 0.18},
        {"t": 2.4, "ParamBreath": 0, "ParamAngleY": 0, "ParamEyeLOpen": 1,
         "ParamEyeROpen": 1, "ParamArmR": 0.08},
    ]),
    "wave": ("Motion", "wave", False, [
        {"t": 0, "ParamArmR": 0, "ParamAngleZ": 0},
        {"t": 0.4, "ParamArmR": 0.95, "ParamAngleZ": 3},
        {"t": 0.7, "ParamArmR": 0.8},
        {"t": 1.0, "ParamArmR": 0.98},
        {"t": 1.3, "ParamArmR": 0.8},
        {"t": 1.6, "ParamArmR": 0.98, "ParamAngleZ": 3},
        {"t": 2.1, "ParamArmR": 0, "ParamAngleZ": 0},
    ]),
    "nod": ("Motion", "nod", False, [
        {"t": 0, "ParamAngleY": 0, "ParamBreath": 0.3},
        {"t": 0.35, "ParamAngleY": -14, "ParamBreath": 0.1},
        {"t": 0.7, "ParamAngleY": 2, "ParamBreath": 0.4},
        {"t": 1.05, "ParamAngleY": -14, "ParamBreath": 0.1},
        {"t": 1.5, "ParamAngleY": 0, "ParamBreath": 0.3},
    ]),
    "shake_head": ("Motion", "shake_head", False, [
        {"t": 0, "ParamAngleX": 0, "ParamEyeBallX": 0},
        {"t": 0.35, "ParamAngleX": -18, "ParamEyeBallX": -0.6},
        {"t": 0.7, "ParamAngleX": 18, "ParamEyeBallX": 0.6},
        {"t": 1.05, "ParamAngleX": -18, "ParamEyeBallX": -0.6},
        {"t": 1.4, "ParamAngleX": 0, "ParamEyeBallX": 0},
    ]),
    "head_tilt": ("Motion", "head_tilt", False, [
        {"t": 0, "ParamAngleZ": 0, "ParamAngleY": 0},
        {"t": 0.5, "ParamAngleZ": 11, "ParamAngleY": 3},
        {"t": 1.4, "ParamAngleZ": 11, "ParamAngleY": 3},
        {"t": 1.9, "ParamAngleZ": 0, "ParamAngleY": 0},
    ]),
    "excited": ("Motion", "excited", False, [
        {"t": 0, "ParamArmL": 0, "ParamArmR": 0, "ParamBreath": 0,
         "ParamBodyAngleZ": 0},
        {"t": 0.35, "ParamArmL": 0.95, "ParamArmR": 0.95, "ParamBreath": 1,
         "ParamBodyAngleZ": -3},
        {"t": 0.7, "ParamArmL": 0.8, "ParamArmR": 0.8, "ParamBreath": 0.2,
         "ParamBodyAngleZ": 3},
        {"t": 1.05, "ParamArmL": 0.98, "ParamArmR": 0.98, "ParamBreath": 1,
         "ParamBodyAngleZ": -3},
        {"t": 1.4, "ParamArmL": 0.8, "ParamArmR": 0.8, "ParamBreath": 0.2,
         "ParamBodyAngleZ": 0},
        {"t": 1.9, "ParamArmL": 0, "ParamArmR": 0, "ParamBreath": 0,
         "ParamBodyAngleZ": 0},
    ]),
}

PHYSICS = {
    "Version": 3,
    "Meta": {
        "PhysicsSettingCount": 1, "TotalInputCount": 3, "TotalOutputCount": 1,
        "VertexCount": 2, "Fps": 30,
        "PhysicsDictionary": [{"Id": "PhysicsSetting1", "Name": "Antenna"}],
        "EffectiveForces": {"Gravity": {"X": 0, "Y": -1}, "Wind": {"X": 0, "Y": 0}},
    },
    "PhysicsSettings": [{
        "Id": "PhysicsSetting1",
        "Input": [
            {"Source": {"Target": "Parameter", "Id": "ParamAngleZ"},
             "Type": "Angle", "Weight": 100, "Reflect": False},
            {"Source": {"Target": "Parameter", "Id": "ParamBodyAngleZ"},
             "Type": "Angle", "Weight": 60, "Reflect": False},
            {"Source": {"Target": "Parameter", "Id": "ParamAngleX"},
             "Type": "X", "Weight": 40, "Reflect": False},
        ],
        "Output": [{
            "Destination": {"Target": "Parameter", "Id": "ParamAntenna"},
            "VertexIndex": 1, "Type": "Angle", "Scale": 0.06, "Weight": 90,
            "Reflect": True,
        }],
        "Vertices": [
            {"Position": {"X": 0, "Y": 0}, "Mobility": 0, "Delay": 0,
             "Acceleration": 0, "Radius": 0},
            {"Position": {"X": 0, "Y": 5}, "Radius": 5, "Delay": 0.85,
             "Mobility": 0.9, "Acceleration": 0.35},
        ],
        "Normalization": {
            "Position": {"Minimum": -5, "Default": 0, "Maximum": 5},
            "Angle": {"Minimum": -15, "Default": 0, "Maximum": 15},
        },
    }],
}


def main():
    build()
    refs = {"Moc": "Trebo.moc3", "Textures": ["atlas0.png"],
            "DisplayInfo": "Trebo.cdi3.json", "Physics": "Trebo.physics3.json",
            "Expressions": [], "Motions": {"Idle": [], "Motion": []}}
    obj = {"Version": 3, "FileReferences": refs,
           "Groups": [
               {"Target": "Parameter", "Name": "LipSync",
                "Ids": ["ParamMouthOpenY"]},
               {"Target": "Parameter", "Name": "EyeBlink",
                "Ids": ["ParamEyeLOpen", "ParamEyeROpen"]},
           ]}
    manifest = EXPORT / "Trebo.model3.json"
    for label, values in EXPRESSIONS.items():
        path = f"expressions/{label}.exp3.json"
        refs["Expressions"].append({"Name": label, "File": path})
        doc = {"Type": "Live2D Expression", "FadeInTime": 0.22, "FadeOutTime": 0.24,
               "Parameters": [{"Id": k, "Value": v, "Blend": "Overwrite"}
                              for k, v in values.items()]}
        (EXPORT / path).parent.mkdir(parents=True, exist_ok=True)
        (EXPORT / path).write_bytes(formatted(doc))
    (EXPORT / "Trebo.physics3.json").write_bytes(formatted(PHYSICS))
    manifest.write_bytes(formatted(obj))
    for tag, (group, mtype, loop, poses) in MOTIONS.items():
        # fill tracks so every parameter appears in first and last pose
        keys = {k for p in poses for k in p if k != "t"}
        filled = [dict(p) for p in poses]
        for k in keys:  # every track needs a value in first and last pose
            first = next(p[k] for p in poses if k in p)
            lastv = next(p[k] for p in reversed(poses) if k in p)
            filled[0].setdefault(k, first)
            filled[-1].setdefault(k, lastv)
        spec = {"fps": 30, "loop": loop, "interpolation": "smooth", "poses": filled}
        doc = make_motion(manifest, spec, OUT / "ranges.json")
        path = f"motions/{tag}.motion3.json"
        (EXPORT / path).parent.mkdir(parents=True, exist_ok=True)
        (EXPORT / path).write_bytes(formatted(doc))
        entry = {"Type": mtype, "File": path}
        if not loop:
            entry["FadeOutTime"] = 0.25
        refs["Motions"][group].append(entry)
    manifest.write_bytes(formatted(obj))
    delivery = WORK / "delivery"
    delivery.mkdir(exist_ok=True)
    zip_path = delivery / "Trebo-model.zip"
    if zip_path.exists():
        zip_path.unlink()
    subprocess.run([sys.executable, "-B", str(SCRIPTS / "model_package.py"),
                    str(EXPORT), "--pack", str(zip_path)], check=True)
    print("packed", zip_path)


if __name__ == "__main__":
    main()
