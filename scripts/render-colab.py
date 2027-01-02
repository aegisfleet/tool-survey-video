#!/usr/bin/env python3
"""Remote Remotion video renderer on ephemeral Google Colab runtimes via Colab MCP.

Supports both single-composition rendering and single-runtime multi-composition batch rendering
(e.g., 16:9 ToolOverviewVideo + 9:16 ToolShortsVideo + ToolThumbnail in one Colab session to
amortize runtime allocation, upload, and setup overhead).

Follows the single-script lifecycle pattern from aegisfleet/colab-studio:
  1. Locally validates props, normalizes speech audio, and pre-bundles Remotion once via `scripts/render.mjs --prepare-bundle`.
  2. Packs the lean bundle + per-composition props into a single tar.gz archive.
  3. Allocates an ephemeral Google Colab runtime (default: CPU High-RAM 8 vCPU / 50 GB) with retry.
  4. Uploads the archive, sets up `@remotion/cli` + Chromium headless shell once, and renders all jobs in background with 20s progress polling (429-safe).
  5. Downloads all rendered outputs, writes `.chapters.txt` for 16:9 videos, checks audio loudness, and ALWAYS deletes the Colab runtime in `finally` / `SIGTERM`.

Usage:
  # Single composition
  python3 scripts/render-colab.py --comp ToolShortsVideo --props props.json --out out/shorts.mp4

  # Batch (16:9 + 9:16 in one Colab runtime — recommended)
  python3 scripts/render-colab.py --props props.json \
    --job ToolOverviewVideo:out/video.mp4 \
    --job ToolShortsVideo:out/video_shorts.mp4
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

from colab_mcp import ColabMCPClient, DEFAULT_QUOTA_PROJECT  # noqa: E402

VALID_COMPS = {"ToolOverviewVideo", "ToolShortsVideo", "ToolThumbnail", "ToolShortsThumbnail"}
STILL_COMPS = {"ToolThumbnail", "ToolShortsThumbnail"}


def get_remotion_version() -> str:
    pkg = json.loads((REPO_ROOT / "package.json").read_text(encoding="utf-8"))
    ver = pkg.get("dependencies", {}).get("@remotion/cli") or pkg.get("dependencies", {}).get("remotion") or "4.0.549"
    return ver.lstrip("^~")


def detect_volume(video_path: Path) -> tuple[float | None, float | None]:
    res = subprocess.run(
        ["ffmpeg", "-i", str(video_path), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=False,
    )
    text = res.stderr or ""
    mean_m = re.search(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", text)
    max_m = re.search(r"max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", text)
    return (
        float(mean_m.group(1)) if mean_m else None,
        float(max_m.group(1)) if max_m else None,
    )


def build_setup_code(remotion_version: str) -> str:
    return f"""
import os, subprocess, shutil, time

t0 = time.time()
os.makedirs("/content/job", exist_ok=True)
subprocess.run(["tar", "-xzf", "/content/job.tar.gz", "-C", "/content/job"], check=True)

cpus = os.cpu_count() or 2
mem_info = subprocess.check_output(["free", "-h"], text=True).splitlines()[1]
gpu_info = "none"
if shutil.which("nvidia-smi"):
    try:
        gpu_info = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
            text=True,
        ).strip()
    except Exception:
        gpu_info = "unavailable"

print(f"COLAB_HW cpus={{cpus}} mem={{mem_info}} gpu={{gpu_info}}")

need_node = True
if shutil.which("node"):
    ver_str = subprocess.check_output(["node", "-v"], text=True).strip()
    print(f"EXISTING_NODE={{ver_str}}")
    try:
        if int(ver_str.lstrip("v").split(".")[0]) >= 18:
            need_node = False
    except Exception:
        pass

if need_node:
    print("Installing Node.js 20...")
    subprocess.run(
        "curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt-get install -y -qq nodejs",
        shell=True,
        check=True,
    )
    print("INSTALLED_NODE=" + subprocess.check_output(["node", "-v"], text=True).strip())

has_ja = bool(shutil.which("fc-list")) and bool(subprocess.run(["fc-list", ":lang=ja"], capture_output=True, text=True).stdout.strip())
if not has_ja:
    print("Installing fonts-noto-cjk for Japanese text rendering...")
    apt_rc = 1
    for _apt_attempt in range(3):
        apt_res = subprocess.run(
            "apt-get update -qq && apt-get install -y -qq fonts-noto-cjk fontconfig && fc-cache -f",
            shell=True,
        )
        apt_rc = apt_res.returncode
        if apt_rc == 0:
            break
        time.sleep(3)
    if apt_rc != 0:
        raise RuntimeError("Failed to install fonts-noto-cjk after 3 attempts")
    ja_after = subprocess.run(["fc-list", ":lang=ja"], capture_output=True, text=True)
    print(f"INSTALLED_JA_FONTS count={{len(ja_after.stdout.strip().splitlines())}}")

runner_dir = "/content/remotion-runner"
os.makedirs(runner_dir, exist_ok=True)
remotion_bin = os.path.join(runner_dir, "node_modules", ".bin", "remotion")
if not os.path.exists(remotion_bin):
    lock_src = "/content/job/runner_package-lock.json"
    pkg_src = "/content/job/runner_package.json"
    if os.path.exists(lock_src) and os.path.exists(pkg_src):
        print("Installing pinned Remotion runner via npm ci...")
        shutil.copy(pkg_src, os.path.join(runner_dir, "package.json"))
        shutil.copy(lock_src, os.path.join(runner_dir, "package-lock.json"))
        subprocess.run(
            ["npm", "ci", "--omit=dev", "--no-audit", "--no-fund"],
            cwd=runner_dir,
            check=True,
        )
    else:
        if not os.path.exists(os.path.join(runner_dir, "package.json")):
            subprocess.run(["npm", "init", "-y"], cwd=runner_dir, check=True, stdout=subprocess.DEVNULL)
        print("Installing @remotion/cli@{remotion_version}...")
        subprocess.run(
            ["npm", "install", "--no-audit", "--no-fund", "@remotion/cli@{remotion_version}"],
            cwd=runner_dir,
            check=True,
        )

_egl_candidates = ["/usr/lib64-nvidia/libEGL_nvidia.so.0", "/usr/lib/x86_64-linux-gnu/libEGL_nvidia.so.0"]
_egl_lib = next((c for c in _egl_candidates if os.path.exists(c)), None)
if _egl_lib:
    import json as _json
    os.makedirs("/usr/share/glvnd/egl_vendor.d", exist_ok=True)
    with open("/usr/share/glvnd/egl_vendor.d/10_nvidia.json", "w", encoding="utf-8") as _ef:
        _json.dump({{"file_format_version": "1.0.0", "ICD": {{"library_path": _egl_lib}}}}, _ef)
    print(f"CONFIGURED_NVIDIA_EGL_ICD=10_nvidia.json ({{_egl_lib}})")

subprocess.run([remotion_bin, "browser", "ensure"], cwd=runner_dir, check=True)
print(f"SETUP_DONE elapsed={{time.time() - t0:.1f}}s")
"""


def build_batch_launch_code(
    jobs: list[dict[str, Any]],
    preview_mode: bool,
    concurrency: str,
    gl_mode: str,
    crf: int,
) -> str:
    template = r"""
import json, os, subprocess, time

cpus = os.cpu_count() or 2
conc_arg = __CONC_ARG__
if conc_arg == "auto":
    # Cap at 4 to prevent Chromium WebGL clipping-mask eye blackouts on Live2D models
    conc = max(2, min(4, cpus))
else:
    conc = int(conc_arg)

jobs = __JOBS_JSON__
remotion_bin = "/content/remotion-runner/node_modules/.bin/remotion"
log_path = "/content/render.log"
rc_path = "/content/render.rc"
metrics_path = "/content/render_metrics.json"

for p_rm in (log_path, rc_path, metrics_path):
    if os.path.exists(p_rm):
        os.remove(p_rm)
for j in jobs:
    if os.path.exists(j["remote_out"]):
        os.remove(j["remote_out"])

job_cmds = []
for j in jobs:
    is_still = j["comp"] in {"ToolThumbnail", "ToolShortsThumbnail"}
    subcmd = "still" if is_still else "render"
    cmd = [
        remotion_bin,
        subcmd,
        "/content/job/bundle",
        j["comp"],
        j["remote_out"],
        "--props=" + j["remote_props"],
    ]
    if not is_still:
        cmd.extend([
            "--codec=h264",
            "--color-space=bt709",
            "--crf=__CRF__",
            f"--concurrency={conc}",
            "--timeout=120000",
        ])
        if __PREVIEW__:
            cmd.append("--scale=0.5")
        gl = __GL__
        has_nvidia_egl = os.path.exists("/usr/share/glvnd/egl_vendor.d/10_nvidia.json")
        if gl != "auto":
            cmd.append(f"--gl={gl}")
        elif has_nvidia_egl:
            cmd.append("--gl=angle-egl")
    job_cmds.append({"comp": j["comp"], "remote_out": j["remote_out"], "cmd": cmd})

runner_code = (
    "import json, os, subprocess, time\n"
    f"job_cmds = {job_cmds!r}\n"
    f"log_path = {log_path!r}\n"
    f"rc_path = {rc_path!r}\n"
    f"metrics_path = {metrics_path!r}\n"
    "t_all = time.time()\n"
    "results = []\n"
    "final_rc = 0\n"
    "with open(log_path, 'w', encoding='utf-8', buffering=1) as f:\n"
    "    for idx, j in enumerate(job_cmds, 1):\n"
    "        f.write(f'=== JOB {idx}/{len(job_cmds)}: {j[\"comp\"]} ===\\n')\n"
    "        f.write('CMD: ' + ' '.join(j['cmd']) + '\\n')\n"
    "        t0 = time.time()\n"
    "        env = os.environ.copy()\n"
    "        if os.path.exists('/usr/share/glvnd/egl_vendor.d/10_nvidia.json'):\n"
    "            env['LD_LIBRARY_PATH'] = '/usr/lib64-nvidia:' + env.get('LD_LIBRARY_PATH', '')\n"
    "            env['__EGL_VENDOR_LIBRARY_FILENAMES'] = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'\n"
    "        p = subprocess.Popen(j['cmd'], cwd='/content/remotion-runner', env=env, stdout=f, stderr=subprocess.STDOUT)\n"
    "        rc = p.wait()\n"
    "        elapsed = time.time() - t0\n"
    "        results.append({'comp': j['comp'], 'rc': rc, 'elapsed': round(elapsed, 2)})\n"
    "        f.write(f'JOB_DONE {j[\"comp\"]} rc={rc} elapsed={elapsed:.2f}s\\n')\n"
    "        if rc != 0:\n"
    "            final_rc = rc\n"
    "            break\n"
    "    total_elapsed = time.time() - t_all\n"
    "    f.write(f'\\nALL_DONE rc={final_rc} elapsed={total_elapsed:.2f}s\\n')\n"
    "with open(metrics_path, 'w', encoding='utf-8') as mf:\n"
    "    json.dump({'rc': final_rc, 'total_elapsed': round(total_elapsed, 2), 'jobs': results}, mf)\n"
    "with open(rc_path, 'w', encoding='utf-8') as rf:\n"
    "    rf.write(f'{final_rc} {total_elapsed:.2f}')\n"
)
with open("/content/run_render.py", "w", encoding="utf-8") as wf:
    wf.write(runner_code)

proc = subprocess.Popen(
    ["python3", "/content/run_render.py"],
    start_new_session=True,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)
print(f"LAUNCHED pid={proc.pid} cpus={cpus} concurrency={conc} jobs={[j['comp'] for j in jobs]}")
"""
    return (
        template
        .replace("__CONC_ARG__", repr(concurrency))
        .replace("__JOBS_JSON__", repr(jobs))
        .replace("__CRF__", str(crf))
        .replace("__PREVIEW__", repr(preview_mode))
        .replace("__GL__", repr(gl_mode))
    )


POLL_CODE = """
import os
rc_path = "/content/render.rc"
log_path = "/content/render.log"
metrics_path = "/content/render_metrics.json"
done = os.path.exists(rc_path)
rc_text = open(rc_path).read().strip() if done else ""
metrics_text = open(metrics_path).read().strip() if (done and os.path.exists(metrics_path)) else ""
lines = []
if os.path.exists(log_path):
    with open(log_path, "r", encoding="utf-8", errors="replace") as f:
        lines = [ln.strip() for ln in f.read().splitlines() if ln.strip()]
tail = lines[-35:] if lines else []
print("DONE=" + ("1" if done else "0"))
if rc_text:
    print("RC=" + rc_text)
if metrics_text:
    print("METRICS=" + metrics_text)
for ln in tail:
    print("LOG: " + ln)
"""


def run_remote(client: ColabMCPClient, session_name: str, code: str, timeout: int = 300) -> str:
    res = client.execute_code(code, session_name=session_name, timeout=timeout)
    stdout = res.get("stdout", "") or ""
    stderr = res.get("stderr", "") or ""
    if res.get("executionError"):
        if stdout:
            print("REMOTE STDOUT:\n" + stdout[-2000:], flush=True)
        if stderr:
            print("REMOTE STDERR:\n" + stderr[-2000:], file=sys.stderr, flush=True)
        raise RuntimeError(f"Colab executionError: {res['executionError']}")
    return stdout


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Render Remotion video(s) remotely on Google Colab via Colab MCP.")
    p.add_argument("--props", required=True, help="Path to props JSON")
    p.add_argument("--comp", choices=sorted(VALID_COMPS), help="Single composition to render (use with --out)")
    p.add_argument("--out", help="Local output MP4/PNG path (use with --comp)")
    p.add_argument(
        "--job",
        action="append",
        default=[],
        help="Batch job spec 'CompName:OutputPath' (repeatable; e.g. --job ToolOverviewVideo:out/a.mp4 --job ToolShortsVideo:out/a_shorts.mp4)",
    )
    p.add_argument("--preview", action="store_true", help="Render video(s) at 0.5x scale")
    p.add_argument("--variant", default="cpu", choices=["cpu", "gpu"], help="Colab runtime variant (default: cpu)")
    p.add_argument("--accelerator", default="T4", help="GPU accelerator when --variant gpu (e.g. T4, L4, A100)")
    p.add_argument(
        "--shape",
        default="auto",
        choices=["auto", "standard", "highmem"],
        help="Runtime memory shape (default: auto)",
    )
    p.add_argument("--concurrency", default="auto", help="Remotion --concurrency (default: auto = vCPU count up to 12)")
    p.add_argument(
        "--gl",
        default="auto",
        choices=["auto", "angle", "swangle", "swiftshader", "egl"],
        help="Remotion --gl backend (default: auto)",
    )
    p.add_argument("--crf", type=int, default=18, help="H.264 CRF quality (default: 18)")
    p.add_argument("--retry-sec", type=int, default=300, help="Runtime allocation retry timeout seconds (default: 300)")
    p.add_argument("--poll-sec", type=int, default=20, help="Progress polling interval seconds (default: 20)")
    p.add_argument("--quota-project", default=DEFAULT_QUOTA_PROJECT, help="GCP quota project for Colab MCP")
    p.add_argument("--skip-audio-review", action="store_true", help="Skip post-download automated BGM/audio review gate")
    return p.parse_args()


def resolve_jobs(args: argparse.Namespace) -> list[dict[str, Any]]:
    jobs: list[dict[str, Any]] = []
    if args.job:
        for idx, spec in enumerate(args.job):
            if ":" not in spec:
                raise SystemExit(f"Invalid --job format (expected Comp:OutPath): {spec}")
            comp_name, out_str = spec.split(":", 1)
            comp_name = comp_name.strip()
            if comp_name not in VALID_COMPS:
                raise SystemExit(f"Unknown composition in --job: {comp_name} (valid: {sorted(VALID_COMPS)})")
            out_abs = Path(out_str.strip()).resolve()
            ext = ".png" if comp_name in STILL_COMPS else ".mp4"
            jobs.append(
                {
                    "comp": comp_name,
                    "local_out": out_abs,
                    "remote_out": f"/content/out_{idx}{ext}",
                    "remote_rel": f"content/out_{idx}{ext}",
                    "remote_props": f"/content/job/props-{comp_name}.json",
                }
            )
    elif args.comp and args.out:
        out_abs = Path(args.out).resolve()
        ext = ".png" if args.comp in STILL_COMPS else ".mp4"
        jobs.append(
            {
                "comp": args.comp,
                "local_out": out_abs,
                "remote_out": f"/content/out_0{ext}",
                "remote_rel": f"content/out_0{ext}",
                "remote_props": f"/content/job/props-{args.comp}.json",
            }
        )
    else:
        raise SystemExit("Provide either (--comp and --out) or one or more --job Comp:OutPath arguments.")

    for j in jobs:
        j["local_out"].parent.mkdir(parents=True, exist_ok=True)
    return jobs


def main() -> int:
    args = parse_args()
    jobs = resolve_jobs(args)
    unique_comps = list(dict.fromkeys(j["comp"] for j in jobs))

    t_total_start = time.time()
    timings: dict[str, float] = {}
    remotion_version = get_remotion_version()

    tmp_dir = Path(tempfile.mkdtemp(prefix="tool-survey-colab-"))
    client = ColabMCPClient(quota_project=args.quota_project)
    runtime_name: str | None = None
    cleaned_up = False

    def cleanup_runtime(reason: str = "finally") -> None:
        nonlocal cleaned_up
        if cleaned_up or not runtime_name:
            return
        cleaned_up = True
        print(f"[colab] Deleting runtime ({reason}): {runtime_name}", flush=True)
        try:
            client.delete_runtime(runtime_name)
            print("[colab] Runtime deleted cleanly.", flush=True)
        except Exception as exc:
            print(f"[colab] WARNING: failed to delete runtime {runtime_name}: {exc}", file=sys.stderr, flush=True)

    def handle_signal(signum: int, _frame: Any) -> None:
        cleanup_runtime(f"signal {signum}")
        sys.exit(128 + signum)

    signal.signal(signal.SIGTERM, handle_signal)
    signal.signal(signal.SIGINT, handle_signal)

    try:
        # 1. Local pre-validation, audio normalization, and shared Remotion bundle
        t0 = time.time()
        prep_dir = tmp_dir / "prepared"
        prep_cmd = [
            "node",
            str(SCRIPT_DIR / "render.mjs"),
            "--comps",
            ",".join(unique_comps),
            "--props",
            str(Path(args.props).resolve()),
            "--prepare-bundle",
            str(prep_dir),
        ]
        if args.preview:
            prep_cmd.append("--preview")
        print(f"[1/6] Preparing shared local bundle ({', '.join(unique_comps)})...", flush=True)
        subprocess.run(prep_cmd, cwd=REPO_ROOT, check=True)

        meta = json.loads((prep_dir / "meta.json").read_text(encoding="utf-8"))
        chapters_txt = meta.get("chaptersTxt", "")
        props_by_comp = meta.get("propsByComp", {})

        # Collect referenced audio/staged/screenshots assets from all prepared props files so
        # unrelated untracked assets in public/ (old audio/<other-slug>, .raw backups, stale staged/screenshots)
        # do not bloat job.tar.gz while preserving staged audio/BGM files rewritten by render.mjs.
        props_texts = [(prep_dir / "props.json").read_text(encoding="utf-8")]
        for fname in set(props_by_comp.values()):
            props_texts.append((prep_dir / fname).read_text(encoding="utf-8"))
        all_props_text = "\n".join(props_texts)
        used_audio_dirs = set(re.findall(r'audio/([^/"\\]+)/', all_props_text))
        used_staged_files = set(re.findall(r'staged/([^/"\\]+)', all_props_text))
        used_screenshots = set(re.findall(r'screenshots/([^/"\\]+)', all_props_text))

        def _bundle_filter(ti: tarfile.TarInfo) -> tarfile.TarInfo | None:
            parts = ti.name.split("/")
            # Paths inside bundle look like: bundle/public/...
            if len(parts) >= 3 and parts[0] == "bundle" and parts[1] == "public":
                top = parts[2]
                if top == "staged":
                    if len(parts) == 3:
                        return ti if used_staged_files else None
                    return ti if parts[3] in used_staged_files else None
                if top == "screenshots":
                    if len(parts) == 3:
                        return ti if used_screenshots else None
                    return ti if parts[3] in used_screenshots else None
                if top == "audio" and len(parts) >= 4:
                    if used_audio_dirs and parts[3] not in used_audio_dirs:
                        return None
                    if ".raw" in parts[4:]:
                        return None
            return ti

        archive_path = tmp_dir / "job.tar.gz"
        with tarfile.open(archive_path, "w:gz", compresslevel=1) as tf:
            tf.add(prep_dir / "bundle", arcname="bundle", filter=_bundle_filter)
            tf.add(prep_dir / "props.json", arcname="props.json")
            for fname in set(props_by_comp.values()):
                tf.add(prep_dir / fname, arcname=fname)
            if (REPO_ROOT / "package.json").exists() and (REPO_ROOT / "package-lock.json").exists():
                tf.add(REPO_ROOT / "package.json", arcname="runner_package.json")
                tf.add(REPO_ROOT / "package-lock.json", arcname="runner_package-lock.json")
        archive_mb = archive_path.stat().st_size / (1024 * 1024)
        timings["bundle_pack"] = time.time() - t0
        print(f"[1/6] Bundle packed: {archive_mb:.1f} MB ({timings['bundle_pack']:.1f}s)", flush=True)

        # 2. Allocate Colab runtime
        t0 = time.time()
        if args.variant == "cpu":
            variant = "VARIANT_CPU"
            accelerator = "NONE"
            shapes = (
                ("SHAPE_HIGHMEM", "SHAPE_STANDARD")
                if args.shape == "auto"
                else ("SHAPE_HIGHMEM" if args.shape == "highmem" else "SHAPE_STANDARD",)
            )
        else:
            variant = "VARIANT_GPU"
            accelerator = args.accelerator
            if args.shape == "auto":
                shapes = ("SHAPE_STANDARD",) if accelerator.upper() == "L4" else ("SHAPE_HIGHMEM", "SHAPE_STANDARD")
            else:
                shapes = ("SHAPE_HIGHMEM" if args.shape == "highmem" else "SHAPE_STANDARD",)

        print(
            f"[2/6] Allocating Colab runtime (variant={variant}, accel={accelerator}, shapes={shapes})...",
            flush=True,
        )
        runtime_info = client.create_runtime_with_retry(
            variant=variant,
            accelerator=accelerator,
            shapes=shapes,
            retry_sec=args.retry_sec,
        )
        runtime_name = runtime_info["name"]
        session_info = None
        for s_attempt in range(1, 5):
            try:
                session_info = client.create_session(runtime_name)
                break
            except RuntimeError as exc:
                if s_attempt == 4 or not any(
                    tok in str(exc) for tok in ("unavailable", "Unavailable", "429", "503", "500", "not found", "Not found", "NOT_FOUND", "timeout", "timed out")
                ):
                    raise
                print(f"[2/6] create_session transient error (attempt {s_attempt}/4), retrying in 8s...", flush=True)
                time.sleep(8)
        assert session_info is not None
        session_name = session_info["name"]
        timings["alloc"] = time.time() - t0
        print(f"[2/6] Runtime ready: {runtime_name} ({timings['alloc']:.1f}s)", flush=True)

        # 3. Upload archive
        t0 = time.time()
        print(f"[3/6] Uploading job.tar.gz ({archive_mb:.1f} MB) to Colab...", flush=True)
        client.upload_file(runtime_info, archive_path, "content/job.tar.gz")
        timings["upload"] = time.time() - t0
        print(f"[3/6] Upload complete ({timings['upload']:.1f}s)", flush=True)

        # 4. Setup Node + @remotion/cli + Chromium on Colab
        t0 = time.time()
        print(f"[4/6] Setting up @remotion/cli@{remotion_version} & Chromium on Colab...", flush=True)
        setup_out = run_remote(client, session_name, build_setup_code(remotion_version), timeout=300)
        for line in setup_out.splitlines():
            if line.startswith(("COLAB_HW", "EXISTING_NODE", "INSTALLED_NODE", "SETUP_DONE", "Installing")):
                print(f"  {line}", flush=True)
        timings["setup"] = time.time() - t0
        print(f"[4/6] Setup complete ({timings['setup']:.1f}s)", flush=True)

        # 5. Launch background Remotion batch render & poll
        t0 = time.time()
        remote_jobs = [
            {"comp": j["comp"], "remote_out": j["remote_out"], "remote_props": j["remote_props"]}
            for j in jobs
        ]
        print(f"[5/6] Launching remote Remotion render ({len(jobs)} job(s): {', '.join(j['comp'] for j in jobs)})...", flush=True)
        launch_out = run_remote(
            client,
            session_name,
            build_batch_launch_code(
                jobs=remote_jobs,
                preview_mode=args.preview,
                concurrency=args.concurrency,
                gl_mode=args.gl,
                crf=args.crf,
            ),
            timeout=60,
        )
        print(f"  {launch_out.strip()}", flush=True)

        last_progress = ""
        remote_metrics: dict[str, Any] = {}
        consecutive_poll_errors = 0
        while True:
            time.sleep(args.poll_sec)
            try:
                poll_out = run_remote(client, session_name, POLL_CODE, timeout=120)
                consecutive_poll_errors = 0
            except (TimeoutError, OSError) as exc:
                consecutive_poll_errors += 1
                if consecutive_poll_errors <= 5:
                    print(
                        f"  [{time.time() - t0:5.1f}s] Transient poll timeout ({consecutive_poll_errors}/5): {exc}; retrying...",
                        flush=True,
                    )
                    time.sleep(10)
                    continue
                raise
            except RuntimeError as exc:
                if "429" in str(exc) or "Quota exceeded" in str(exc):
                    print(f"  [{time.time() - t0:5.1f}s] Rate-limited on poll; backing off 30s...", flush=True)
                    time.sleep(30)
                    continue
                raise
            done = False
            rc_line = ""
            logs: list[str] = []
            for ln in poll_out.splitlines():
                if ln.startswith("DONE="):
                    done = ln.split("=", 1)[1].strip() == "1"
                elif ln.startswith("RC="):
                    rc_line = ln.split("=", 1)[1].strip()
                elif ln.startswith("METRICS="):
                    try:
                        remote_metrics = json.loads(ln.split("=", 1)[1].strip())
                    except Exception:
                        pass
                elif ln.startswith("LOG: "):
                    logs.append(ln[5:])
            if logs:
                latest = logs[-1]
                if latest != last_progress:
                    print(f"  [{time.time() - t0:5.1f}s] {latest}", flush=True)
                    last_progress = latest
            if done:
                render_rc = int(rc_line.split()[0]) if rc_line else 1
                if render_rc != 0:
                    print("[5/6] Remote render FAILED. Tail logs:", file=sys.stderr, flush=True)
                    for ln in logs:
                        print(f"  {ln}", file=sys.stderr, flush=True)
                    raise RuntimeError(f"Remote Remotion render failed with exit code {render_rc}")
                break
        timings["render"] = time.time() - t0
        print(f"[5/6] Remote render complete ({timings['render']:.1f}s)", flush=True)

        # 6. Verify remote file sizes + SHA-256, then download all outputs with integrity check
        t0 = time.time()
        remote_paths = [j["remote_out"] for j in jobs]
        manifest_code = (
            "import hashlib, json, os\n"
            f"paths = {remote_paths!r}\n"
            "info = {}\n"
            "for p in paths:\n"
            "    h = hashlib.sha256()\n"
            "    with open(p, 'rb') as fh:\n"
            "        for chunk in iter(lambda: fh.read(1024 * 1024), b''):\n"
            "            h.update(chunk)\n"
            "    info[p] = {'size': os.path.getsize(p), 'sha256': h.hexdigest()}\n"
            "print('MANIFEST=' + json.dumps(info))\n"
        )
        manifest_out = run_remote(client, session_name, manifest_code, timeout=120)
        remote_manifest: dict[str, dict[str, Any]] = {}
        for ln in manifest_out.splitlines():
            if ln.startswith("MANIFEST="):
                remote_manifest = json.loads(ln.split("=", 1)[1].strip())
                break
        for j in jobs:
            meta_f = remote_manifest.get(j["remote_out"], {})
            exp_size = meta_f.get("size")
            exp_sha = meta_f.get("sha256")
            size_label = f" ({exp_size / (1024 * 1024):.1f} MB)" if isinstance(exp_size, int) else ""
            print(f"[6/6] Downloading {j['remote_rel']}{size_label} -> {j['local_out']}...", flush=True)
            client.download_file(
                runtime_info,
                j["remote_rel"],
                j["local_out"],
                expected_size=exp_size,
                expected_sha256=exp_sha,
            )
            out_mb = j["local_out"].stat().st_size / (1024 * 1024)
            sha_ok = f", sha256={exp_sha[:10]} OK" if exp_sha else ""
            print(f"  Downloaded {j['comp']}: {out_mb:.1f} MB{sha_ok}", flush=True)
        timings["download"] = time.time() - t0
        print(f"[6/6] All downloads complete ({timings['download']:.1f}s)", flush=True)

        # Release the Colab GPU/CPU runtime immediately once downloads are verified,
        # before local post-processing (chapters, ffmpeg volume/audio review), so a
        # late caller timeout can never leave an idle runtime behind.
        cleanup_runtime("post-download")

        for j in jobs:
            if j["comp"] == "ToolOverviewVideo" and chapters_txt:
                chapters_path = j["local_out"].with_suffix(".chapters.txt")
                chapters_path.write_text(chapters_txt, encoding="utf-8")
                print(f"Chapters written: {chapters_path}", flush=True)
            if j["comp"] not in STILL_COMPS:
                mean_db, max_db = detect_volume(j["local_out"])
                if mean_db is not None:
                    print(
                        f"Audio [{j['comp']}]: mean={mean_db:.1f} dB, max={max_db if max_db is not None else '?'} dB",
                        flush=True,
                    )
                if not args.skip_audio_review:
                    review_cmd = ["node", str(REPO_ROOT / "scripts" / "review-audio.mjs"), "--video", str(j["local_out"])]
                    rev = subprocess.run(review_cmd, check=False)
                    if rev.returncode != 0:
                        raise RuntimeError(f"Audio/BGM review failed for {j['local_out']}")

        timings["total"] = time.time() - t_total_start
        per_job_lines = ""
        for jm in remote_metrics.get("jobs", []):
            per_job_lines += f"    - {jm['comp']}: {jm['elapsed']:.1f}s\n"
        print(
            "\n=== Colab Render Timing Summary ===\n"
            f"  Bundle/Pack:  {timings['bundle_pack']:.1f}s\n"
            f"  RuntimeAlloc: {timings['alloc']:.1f}s\n"
            f"  Upload:       {timings['upload']:.1f}s\n"
            f"  ColabSetup:   {timings['setup']:.1f}s\n"
            f"  RenderWall:   {timings['render']:.1f}s\n"
            f"{per_job_lines}"
            f"  Download:     {timings['download']:.1f}s\n"
            f"  TOTAL:        {timings['total']:.1f}s",
            flush=True,
        )
        return 0
    finally:
        cleanup_runtime("finally")
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
