#!/usr/bin/env python3
"""
Generate biomechanically natural Home-to-Home (.motion3.json) Live2D motions
for Shiraishi and Takahashi.

Focuses on natural presenter upper-body, head, shoulder, and gaze choreography
(deep_nod, curious_lean, look_slide, slight_shrug, confident_turn, listen_react)
without unnatural 2D-plane elbow bends, complementing the native image-to-live2d
depth-foreshortened arm gestures (emphasize, excited, wave).

Every generated motion strictly starts at t=0.0 with all non-eye parameters at 0.0
and returns cleanly to 0.0 at t=Duration so motions chain seamlessly via the shared
Home base frame without crossfade overlap.
"""
import json
from pathlib import Path

MODELS = [
    ("shiraishi", "Shiraishi.model3.json"),
    ("takahashi", "Takahashi.model3.json"),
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
            "TotalPointCount": sum(len(c["Segments"]) // 2 for c in all_curves),
            "UserDataCount": 0,
            "TotalUserDataSize": 0,
            "FadeInTime": 0.0,
            "FadeOutTime": 0.0,
        },
        "Curves": all_curves,
    }


def make_motions() -> dict[str, dict]:
    motions: dict[str, dict] = {}

    # 1. deep_nod (1.8s): Warm, authoritative single deep nod + subtle forward lean
    d = 1.8
    motions["deep_nod"] = build_motion(
        d,
        [
            bezier_curve("ParamAngleY", [(0.0, 0), (0.45, -6.8), (1.05, 1.2), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.50, -2.2), (1.15, 0.8), (d, 0)]),
            bezier_curve("ParamLean", [(0.0, 0), (0.48, 0.12), (1.15, 0.06), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.45, -0.06), (1.05, 0.05), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.45, -0.22), (1.10, 0.05), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.50, 0.45), (1.20, -0.25), (d, 0)]),
        ],
    )

    # 2. curious_lean (2.2s): Engaged forward lean + slight head tilt & lifted gaze
    d = 2.2
    motions["curious_lean"] = build_motion(
        d,
        [
            bezier_curve("ParamLean", [(0.0, 0), (0.55, 0.15), (1.45, 0.12), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.55, 0.08), (1.45, 0.06), (d, 0)]),
            bezier_curve("ParamBodyAngleX", [(0.0, 0), (0.55, 1.8), (1.45, 1.4), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.55, 4.2), (1.45, 3.6), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.55, 2.4), (1.45, 1.8), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.55, 5.2), (1.45, 4.4), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.50, 0.14), (1.45, 0.10), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.65, 0.55), (1.45, -0.20), (d, 0)]),
        ],
    )

    # 3. look_slide (2.1s): Natural presenter glance toward slide content and back to camera
    d = 2.1
    motions["look_slide"] = build_motion(
        d,
        [
            bezier_curve("ParamAngleX", [(0.0, 0), (0.48, 7.2), (1.32, 6.4), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.48, 1.6), (1.32, 1.2), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.48, -2.4), (1.32, -2.0), (d, 0)]),
            bezier_curve("ParamEyeBallX", [(0.0, 0), (0.38, 0.42), (1.36, 0.36), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.38, 0.10), (1.36, 0.08), (d, 0)]),
            bezier_curve("ParamBodyAngleX", [(0.0, 0), (0.52, 2.0), (1.32, 1.6), (d, 0)]),
            bezier_curve("ParamTurn", [(0.0, 0), (0.52, 0.13), (1.32, 0.10), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.60, 0.45), (1.35, -0.22), (d, 0)]),
        ],
    )

    # 4. slight_shrug (1.9s): Natural shoulder & head shrug (zero awkward 2D elbow bends)
    d = 1.9
    motions["slight_shrug"] = build_motion(
        d,
        [
            bezier_curve("ParamShrug", [(0.0, 0), (0.45, 0.16), (1.18, 0.12), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.45, 0.07), (1.18, 0.05), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.48, 6.2), (1.20, 5.0), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.48, -3.5), (1.20, -2.8), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.48, -2.2), (1.20, -1.6), (d, 0)]),
            bezier_curve("ParamArmL", [(0.0, 0), (0.45, -2.5), (1.18, -2.0), (d, 0)]),
            bezier_curve("ParamArmR", [(0.0, 0), (0.45, 2.5), (1.18, 2.0), (d, 0)]),
            bezier_curve("ParamEyeBallX", [(0.0, 0), (0.45, -0.20), (1.18, -0.15), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.48, 0.50), (1.20, -0.22), (d, 0)]),
        ],
    )

    # 5. confident_turn (2.2s): Composed presenter posture shift between explanation beats
    d = 2.2
    motions["confident_turn"] = build_motion(
        d,
        [
            bezier_curve("ParamTurn", [(0.0, 0), (0.55, -0.14), (1.45, -0.11), (d, 0)]),
            bezier_curve("ParamBodyAngleX", [(0.0, 0), (0.55, -2.1), (1.45, -1.7), (d, 0)]),
            bezier_curve("ParamAngleX", [(0.0, 0), (0.55, -4.8), (1.45, -4.0), (d, 0)]),
            bezier_curve("ParamAngleY", [(0.0, 0), (0.48, 1.8), (1.05, -1.4), (1.50, 0.8), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.55, -3.2), (1.45, -2.4), (d, 0)]),
            bezier_curve("ParamLean", [(0.0, 0), (0.55, 0.10), (1.45, 0.08), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.55, 0.08), (1.45, 0.06), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.60, 0.52), (1.45, -0.24), (d, 0)]),
        ],
    )

    # 6. listen_react (1.7s): Crisp double agreement nod + attentive forward lean
    d = 1.7
    motions["listen_react"] = build_motion(
        d,
        [
            bezier_curve("ParamAngleY", [(0.0, 0), (0.32, -5.2), (0.68, 0.8), (1.05, -4.0), (d, 0)]),
            bezier_curve("ParamAngleZ", [(0.0, 0), (0.45, 2.2), (1.05, -1.6), (d, 0)]),
            bezier_curve("ParamLean", [(0.0, 0), (0.35, 0.09), (1.05, 0.07), (d, 0)]),
            bezier_curve("ParamBodyLift", [(0.0, 0), (0.32, -0.05), (0.68, 0.05), (1.05, -0.04), (d, 0)]),
            bezier_curve("ParamEyeBallY", [(0.0, 0), (0.32, -0.18), (1.05, -0.12), (d, 0)]),
            bezier_curve("ParamBreath", [(0.0, 0), (0.50, 0.42), (1.15, -0.22), (d, 0)]),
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

        model3_path.write_text(json.dumps(model3, indent=2) + "\n", encoding="utf-8")
        print(f"Updated {folder}: wrote {len(motions)} natural Home-to-Home motions (total Motion entries: {len(motion_list)})")


if __name__ == "__main__":
    main()
