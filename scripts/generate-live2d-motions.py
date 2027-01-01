#!/usr/bin/env python3
"""
Generate biomechanically natural Home-to-Home (.motion3.json) Live2D motions
for Shiraishi, Takahashi, and Meguru (3D head-turn upgraded models).

Focuses on expressive 3D presenter upper-body, head-turn, shoulder, and gaze
choreography (deep_nod, curious_lean, look_slide, slight_shrug, confident_turn,
listen_react) showcasing the 3-angle nose crossfade, hairline dome, and yaw-layered
hair inertia, complementing native depth-foreshortened arm gestures.

Every generated motion strictly starts at t=0.0 with all non-eye parameters at 0.0
and returns cleanly to 0.0 at t=Duration so motions chain seamlessly via the shared
Home base frame without crossfade overlap.
"""
import json
from pathlib import Path

MODELS = [
    ("shiraishi", "Shiraishi.model3.json"),
    ("takahashi", "Takahashi.model3.json"),
    ("meguru", "Meguru.model3.json"),
]

ROOT = Path(__file__).resolve().parent.parent / "public" / "live2d" / "models"

LEGACY_REMOVE = {"point_up", "open_hands", "chest_hand", "chin_think", "shrug_both"}


def bezier_curve(param_id: str, keyframes: list[tuple[float, float]]) -> dict:
    """Build a smooth cubic-Bezier Live2D Curve from [(t, v), ...] with zero-slope tangents."""
    assert len(keyframes) >= 2
    segs: list[float] = [round(keyframes[0][0], 4), round(keyframes[0][1], 4)]
    for i in range(len(keyframes) - 1):
        t0, v0 = keyframes[i]
        t1, v1 = keyframes[i + 1]
        dt = t1 - t0
        c1t = t0 + dt / 3.0
        c2t = t0 + (2.0 * dt) / 3.0
        segs.extend(
            [1, round(c1t, 4), round(v0, 4), round(c2t, 4), round(v1, 4), round(t1, 4), round(v1, 4)]
        )
    return {"Target": "Parameter", "Id": param_id, "Segments": segs}


def build_motion(duration: float, curves: list[dict]) -> dict:
    eye_curves = [
        bezier_curve("ParamEyeLOpen", [(0.0, 1.0), (duration, 1.0)]),
        bezier_curve("ParamEyeROpen", [(0.0, 1.0), (duration, 1.0)]),
    ]
    all_curves = eye_curves + curves
    for c in curves:
        segs = c["Segments"]
        assert abs(segs[1]) < 1e-6, f"{c['Id']} start != 0: {segs[1]}"
        assert abs(segs[-1]) < 1e-6, f"{c['Id']} end != 0: {segs[-1]}"
    return {
        "Version": 3,
        "Meta": {
            "Duration": round(duration, 4),
            "Fps": 30,
            "Loop": False,
            "AreBeziersRestricted": True,
            "CurveCount": len(all_curves),
            "TotalSegmentCount": sum(max(1, (len(c["Segments"]) - 2) // 7) for c in all_curves),
            "TotalPointCount": sum(1 + 3 * max(1, (len(c["Segments"]) - 2) // 7) for c in all_curves),
            "UserDataCount": 0,
            "TotalUserDataSize": 0,
            "FadeInTime": 0.0,
            "FadeOutTime": 0.0,
        },
        "Curves": all_curves,
    }


def make_motions() -> dict[str, dict]:
    motions: dict[str, dict] = {}

    # 1. deep_nod (1.85s): Warm, authoritative single deep nod + 3D pitch & forward lean
    d = 1.85
    motions["deep_nod"] = build_motion(
        d,
        [
            bezier_curve("ParamAngleY", [(0.0, 0), (0.46, -10.5), (1.08, 2.4), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.48, 3.2), (1.12, -1.6), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.50, -3.4), (1.15, 1.4), (d, 0)]),
            bezier_curve("ParamLean", [(0.0, 0), (0.48, 0.16), (1.15, 0.08), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.46, -0.09), (1.08, 0.06), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.46, -0.26), (1.10, 0.08), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.50, 0.45), (1.20, -0.25), (d, 0)]),
        ],
    )

    # 2. curious_lean (2.2s): Engaged forward lean + 3D angled head tilt & lifted gaze
    d = 2.2
    motions["curious_lean"] = build_motion(
        d,
        [
            bezier_curve("ParamLean", [(0.0, 0), (0.55, 0.18), (1.45, 0.14), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.55, 0.10), (1.45, 0.07), (d, 0)]),
            bezier_curve("ParamBodyAngleX", [(0.0, 0), (0.55, 3.6), (1.45, 2.8), (d, 0)]),
            bezier_curve("ParamTurn", [(0.0, 0), (0.55, 0.18), (1.45, 0.14), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.55, 9.5), (1.45, 8.0), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.55, 4.8), (1.45, 3.6), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.55, 7.8), (1.45, 6.4), (d, 0)]),
            bezier_curve("ParamEyeBallX", [(0.0, 0), (0.50, 0.18), (1.45, 0.14), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.50, 0.18), (1.45, 0.12), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.65, 0.55), (1.45, -0.20), (d, 0)]),
        ],
    )

    # 3. look_slide (2.2s): 3D presenter turn toward slide content and back to camera
    d = 2.2
    motions["look_slide"] = build_motion(
        d,
        [
            bezier_curve("ParamAngleX", [(0.0, 0), (0.52, 14.5), (1.38, 12.8), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.52, 3.2), (1.38, 2.4), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.52, -4.2), (1.38, -3.4), (d, 0)]),
            bezier_curve("ParamEyeBallX", [(0.0, 0), (0.40, 0.48), (1.40, 0.40), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.40, 0.12), (1.40, 0.10), (d, 0)]),
            bezier_curve("ParamBodyAngleX", [(0.0, 0), (0.56, 4.8), (1.38, 4.0), (d, 0)]),
            bezier_curve("ParamTurn", [(0.0, 0), (0.56, 0.26), (1.38, 0.21), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.60, 0.45), (1.38, -0.22), (d, 0)]),
        ],
    )

    # 4. slight_shrug (1.95s): Natural shoulder & 3D tilted head shrug
    d = 1.95
    motions["slight_shrug"] = build_motion(
        d,
        [
            bezier_curve("ParamShrug", [(0.0, 0), (0.46, 0.12), (1.20, 0.09), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.46, 0.09), (1.20, 0.06), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.50, 8.6), (1.22, 6.8), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.50, -8.0), (1.22, -6.4), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.50, -3.8), (1.22, -2.8), (d, 0)]),
            bezier_curve("ParamBodyAngleX", [(0.0, 0), (0.50, -2.6), (1.22, -2.0), (d, 0)]),
            bezier_curve("ParamArmL", [(0.0, 0), (0.46, -2.8), (1.20, -2.2), (d, 0)]),
            bezier_curve("ParamArmR", [(0.0, 0), (0.46, 2.8), (1.20, 2.2), (d, 0)]),
            bezier_curve("ParamEyeBallX", [(0.0, 0), (0.46, -0.24), (1.20, -0.18), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.50, 0.50), (1.22, -0.22), (d, 0)]),
        ],
    )

    # 5. confident_turn (2.25s): Composed 3D presenter angle shift between explanation beats
    d = 2.25
    motions["confident_turn"] = build_motion(
        d,
        [
            bezier_curve("ParamTurn", [(0.0, 0), (0.56, -0.25), (1.48, -0.20), (d, 0)]),
            bezier_curve("ParamBodyAngleX", [(0.0, 0), (0.56, -4.6), (1.48, -3.6), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.56, -12.5), (1.48, -10.5), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.50, 3.6), (1.08, -2.8), (1.55, 1.6), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.56, -5.2), (1.48, -4.0), (d, 0)]),
            bezier_curve("ParamLean", [(0.0, 0), (0.56, 0.14), (1.48, 0.10), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.56, 0.09), (1.48, 0.07), (d, 0)]),
            bezier_curve("ParamEyeBallX", [(0.0, 0), (0.52, -0.22), (1.48, -0.16), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.60, 0.52), (1.48, -0.24), (d, 0)]),
        ],
    )

    # 6. listen_react (1.75s): Crisp double agreement nod + attentive 3D forward lean
    d = 1.75
    motions["listen_react"] = build_motion(
        d,
        [
            bezier_curve("ParamAngleY", [(0.0, 0), (0.34, -8.2), (0.72, 1.6), (1.10, -6.2), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.45, 3.4), (1.10, 2.2), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.46, 3.8), (1.10, -2.6), (d, 0)]),
            bezier_curve("ParamLean", [(0.0, 0), (0.36, 0.12), (1.10, 0.09), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.34, -0.07), (0.72, 0.06), (1.10, -0.05), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.34, -0.22), (1.10, -0.15), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.50, 0.42), (1.18, -0.22), (d, 0)]),
        ],
    )

    return motions


def main() -> None:
    motions = make_motions()
    for folder, model3_name in MODELS:
        model_dir = ROOT / folder
        motions_dir = model_dir / "motions"
        model3_path = model_dir / model3_name
        if not model3_path.exists():
            print(f"Skipping {folder}: {model3_path} not staged yet")
            continue
        motions_dir.mkdir(parents=True, exist_ok=True)
        model3 = json.loads(model3_path.read_text(encoding="utf-8"))

        # Remove superseded 2D-arm prototype files if present
        for old_name in LEGACY_REMOVE:
            old_file = motions_dir / f"{old_name}.motion3.json"
            if old_file.exists():
                old_file.unlink()

        motion_list = model3.setdefault("FileReferences", {}).setdefault("Motions", {}).setdefault("Motion", [])
        motion_list[:] = [m for m in motion_list if m.get("Type") not in LEGACY_REMOVE]
        existing_types = {m.get("Type") for m in motion_list}

        for name, data in motions.items():
            out_path = motions_dir / f"{name}.motion3.json"
            out_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
            if name not in existing_types:
                motion_list.append(
                    {
                        "Type": name,
                        "File": f"motions/{name}.motion3.json",
                        "FadeInTime": 0.0,
                        "FadeOutTime": 0.0,
                    }
                )

        model3_path.write_text(json.dumps(model3, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Updated {folder}: wrote {len(motions)} 3D Home-to-Home motions (total Motion entries: {len(motion_list)})")


if __name__ == "__main__":
    main()
