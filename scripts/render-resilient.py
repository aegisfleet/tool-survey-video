#!/usr/bin/env python3
"""
One-shot resilient production renderer for tool-survey-video.

Runs pre-flight validation, automatic multi-tier Colab rendering
(L4 GPU -> CPU High-RAM fallback with transient retry and resume-skip of
already-completed valid outputs), guaranteed Colab runtime cleanup, and
post-render audio QA in a single invocation so manual re-approvals are minimized.

Usage:
  python3 scripts/render-resilient.py \
    --slug remotion \
    --props ../props-remotion.json \
    --out-dir ../../output

  # Or explicit custom jobs:
  python3 scripts/render-resilient.py \
    --props ../props-remotion.json \
    --job ToolOverviewVideo:out/remotion.mp4 \
    --job ToolShortsVideo:out/remotion_shorts.mp4
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

NON_TRANSIENT_MARKERS = (
    "Remote Remotion render failed",
    "Props validation failed",
    "[props-error]",
    "unrecognized arguments",
)


def is_valid_existing_output(comp: str, path: Path) -> bool:
    if not path.exists() or path.stat().st_size < 10_000:
        return False
    if path.suffix.lower() in (".jpg", ".jpeg", ".png"):
        return path.stat().st_size >= 15_000
    if path.suffix.lower() == ".mp4":
        res = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
            capture_output=True,
            text=True,
        )
        try:
            return res.returncode == 0 and float(res.stdout.strip()) > 1.0
        except ValueError:
            return False
    return True


def run_step(cmd: list[str], *, cwd: Path = ROOT, stream: bool = True) -> tuple[int, str]:
    proc = subprocess.Popen(
        cmd,
        cwd=str(cwd),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )
    buf: list[str] = []
    assert proc.stdout is not None
    for line in proc.stdout:
        buf.append(line)
        if stream:
            sys.stdout.write(line)
            sys.stdout.flush()
    proc.wait()
    return proc.returncode, "".join(buf)


def build_jobs(args: argparse.Namespace) -> list[tuple[str, Path]]:
    jobs: list[tuple[str, Path]] = []
    if args.job:
        for spec in args.job:
            if ":" not in spec:
                raise SystemExit(f"Invalid --job '{spec}'. Expected 'CompName:OutputPath'.")
            comp, out = spec.split(":", 1)
            jobs.append((comp.strip(), Path(out.strip()).resolve()))
        return jobs
    if not args.slug or not args.out_dir:
        raise SystemExit("Provide either --job specs OR both --slug and --out-dir.")
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    if not args.videos_only:
        if args.include_16x9_thumb and not args.shorts_only:
            jobs.append(("ToolThumbnail", out_dir / f"{args.slug}_thumbnail.jpg"))
        if not args.landscape_only:
            jobs.append(("ToolShortsThumbnail", out_dir / f"{args.slug}_shorts_thumbnail.jpg"))
    if not args.shorts_only:
        jobs.append(("ToolOverviewVideo", out_dir / f"{args.slug}.mp4"))
    if not args.landscape_only:
        jobs.append(("ToolShortsVideo", out_dir / f"{args.slug}_shorts.mp4"))
    return jobs


def main() -> int:
    parser = argparse.ArgumentParser(description="Resilient one-shot Colab production renderer.")
    parser.add_argument("--props", required=True, help="Path to props JSON")
    parser.add_argument("--slug", help="Output filename slug (e.g. remotion)")
    parser.add_argument("--out-dir", help="Output directory when using --slug")
    parser.add_argument("--job", action="append", help="Explicit 'CompName:OutputPath' (repeatable)")
    parser.add_argument("--videos-only", action="store_true", help="Skip thumbnail stills")
    parser.add_argument("--include-16x9-thumb", action="store_true", help="Also render legacy 16:9 ToolThumbnail still (skipped by default; 16:9 thumbnails are AI-generated)")
    parser.add_argument("--shorts-only", action="store_true", help="Render Shorts only")
    parser.add_argument("--landscape-only", action="store_true", help="Render 16:9 only")
    parser.add_argument("--no-resume", action="store_true", help="Do not skip valid existing outputs")
    parser.add_argument("--cpu-only", action="store_true", help="Skip GPU tier and use CPU High-RAM directly")
    parser.add_argument("--max-attempts", type=int, default=2, help="Max attempts per compute tier (default: 2)")
    parser.add_argument("--skip-voice-review", action="store_true", help="Skip pre-render cross-clip voice consistency check")
    args = parser.parse_args()

    props_path = Path(args.props).resolve()
    if not props_path.exists():
        print(f"[resilient] Props file not found: {props_path}", file=sys.stderr)
        return 1

    all_jobs = build_jobs(args)

    # 1. Pre-flight props & voice consistency validation (before Colab GPU allocation)
    print(f"[resilient 1/4] Validating {props_path.name} & voice consistency...", flush=True)
    rc, _ = run_step(["node", "scripts/validate-props.mjs", str(props_path)])
    if rc != 0:
        print("[resilient] Aborting before Colab allocation due to props validation error.", file=sys.stderr)
        return rc
    if not args.skip_voice_review:
        rc, _ = run_step(["node", "scripts/review-audio.mjs", "--props", str(props_path)])
        if rc != 0:
            print(
                "[resilient] Aborting before Colab allocation due to pre-render voice consistency failure. "
                "Run `npm run audio:normalize -- --props <props.json> --update-props` or regenerate flagged clips.",
                file=sys.stderr,
            )
            return rc

    tiers: list[tuple[str, list[str]]] = []
    if not args.cpu_only:
        tiers.append(("L4 GPU", ["--variant", "gpu", "--accelerator", "L4", "--concurrency", "8"]))
    tiers.append(("CPU High-RAM", ["--variant", "cpu", "--shape", "highmem"]))

    # 2. Render with automatic tier fallback and resume-skip
    print(f"[resilient 2/4] Starting resilient Colab batch ({len(all_jobs)} target(s))...", flush=True)
    success = False
    for tier_name, tier_flags in tiers:
        for attempt in range(1, args.max_attempts + 1):
            pending = [
                (c, p)
                for (c, p) in all_jobs
                if args.no_resume or not is_valid_existing_output(c, p)
            ]
            if not pending:
                print("[resilient] All target outputs already exist and passed integrity checks.", flush=True)
                success = True
                break

            cmd = [
                sys.executable,
                "-u",
                "scripts/render-colab.py",
                "--props",
                str(props_path),
                *tier_flags,
            ]
            for comp, out_path in pending:
                cmd.extend(["--job", f"{comp}:{out_path}"])

            print(
                f"\n[resilient] Tier={tier_name} Attempt={attempt}/{args.max_attempts} "
                f"Pending={[c for c, _ in pending]}",
                flush=True,
            )
            rc, output = run_step(cmd)
            if rc == 0:
                success = True
                break

            if any(marker in output for marker in NON_TRANSIENT_MARKERS):
                print(
                    "[resilient] Non-transient render/code error detected — stopping retries immediately.",
                    file=sys.stderr,
                    flush=True,
                )
                return rc

            if attempt < args.max_attempts:
                print(f"[resilient] Transient error on {tier_name}; retrying in 12s...", flush=True)
                time.sleep(12)
        if success:
            break
        print(f"[resilient] Tier {tier_name} exhausted; falling back to next tier...", flush=True)

    if not success:
        print("[resilient] All compute tiers failed.", file=sys.stderr)
        return 1

    # 3. Post-render audio QA across all rendered MP4s
    print("\n[resilient 3/4] Running post-render audio QA...", flush=True)
    for comp, out_path in all_jobs:
        if out_path.suffix.lower() == ".mp4":
            rc, _ = run_step(["node", "scripts/review-audio.mjs", "--video", str(out_path)])
            if rc != 0:
                print(f"[resilient] Audio QA failed for {out_path.name}", file=sys.stderr)
                return rc

    # 4. Summary
    print("\n[resilient 4/4] Production render complete! Verified outputs:", flush=True)
    for comp, out_path in all_jobs:
        size_mb = out_path.stat().st_size / (1024 * 1024)
        print(f"  - {comp}: {out_path.name} ({size_mb:.2f} MB)", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
