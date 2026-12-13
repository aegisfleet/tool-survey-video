#!/usr/bin/env python3
"""Minimal HTTPS/SSE client for Google Colab MCP (https://colaboratory.googleapis.com/mcp).

Works in environments where WebSocket (wss://) is blocked by an egress proxy
(such as Gemini's VM sandbox), because all operations including `execute_code`
and file transfer run over standard HTTPS.

Authentication priority:
  1. `COLAB_ACCESS_TOKEN` environment variable
  2. `google-colab-cli` saved OAuth2 credentials (`colab_cli.auth.get_credentials`)
  3. Application Default Credentials (`google.auth.default`)

Quota project:
  Set via `COLAB_QUOTA_PROJECT` (default: `cloud-execution-environment`).
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import http.client
import json
import os
import sys
import time
import uuid
from pathlib import Path
from typing import Any
import urllib.error
import urllib.request

MCP_ENDPOINT = "https://colaboratory.googleapis.com/mcp"
DEFAULT_QUOTA_PROJECT = os.environ.get("COLAB_QUOTA_PROJECT", "cloud-execution-environment")
USER_AGENT = os.environ.get(
    "COLAB_MCP_USER_AGENT",
    "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)",
)


def get_access_token(force_refresh: bool = False) -> str:
    env_token = os.environ.get("COLAB_ACCESS_TOKEN", "").strip()
    if env_token and not force_refresh:
        return env_token

    try:
        from colab_cli.auth import get_credentials
        from google.auth.transport.requests import Request

        sess = get_credentials("oauth2")
        creds = sess.credentials
        if (force_refresh or not creds.valid) and creds.refresh_token:
            creds.refresh(Request())
        if creds.token:
            return creds.token
    except Exception:
        pass

    # Fallback: borrow OAuth2 token from google-colab-cli's isolated venv if installed
    colab_py = "/usr/local/uv/tools/google-colab-cli/bin/python"
    if os.path.exists(colab_py) and os.path.realpath(sys.executable) != os.path.realpath(colab_py):
        try:
            import subprocess
            cond = "c.refresh_token" if force_refresh else "(not c.valid and c.refresh_token)"
            out = subprocess.check_output(
                [
                    colab_py,
                    "-c",
                    "from colab_cli.auth import get_credentials; "
                    "from google.auth.transport.requests import Request; "
                    "c = get_credentials('oauth2').credentials; "
                    f"c.refresh(Request()) if {cond} else None; "
                    "print(c.token or '')",
                ],
                text=True,
                stderr=subprocess.DEVNULL,
                timeout=30,
            ).strip()
            if out:
                return out
        except Exception:
            pass

    try:
        import google.auth
        from google.auth.transport.requests import Request

        creds, _ = google.auth.default(
            scopes=[
                "openid",
                "https://www.googleapis.com/auth/userinfo.email",
                "https://www.googleapis.com/auth/cloud-platform",
                "https://www.googleapis.com/auth/colaboratory",
            ]
        )
        if force_refresh or not creds.valid:
            creds.refresh(Request())
        if creds.token:
            return creds.token
    except Exception as exc:
        raise RuntimeError(
            "No valid Colab credentials found. Set COLAB_ACCESS_TOKEN, "
            "authenticate `colab`, or run `gcloud auth application-default login`."
        ) from exc

    raise RuntimeError("Failed to obtain access token.")


class ColabMCPClient:
    def __init__(self, quota_project: str = DEFAULT_QUOTA_PROJECT, token: str | None = None):
        self.quota_project = quota_project
        self._explicit_token = token is not None
        self.token = token or get_access_token()
        self._req_id = 0

    def _next_id(self) -> int:
        self._req_id += 1
        return self._req_id

    def call_tool(self, name: str, arguments: dict[str, Any] | None = None, timeout: int = 620) -> dict[str, Any]:
        payload = json.dumps(
            {
                "jsonrpc": "2.0",
                "id": self._next_id(),
                "method": "tools/call",
                "params": {"name": name, "arguments": arguments or {}},
            }
        ).encode("utf-8")

        for attempt in range(2):
            headers = {
                "Authorization": f"Bearer {self.token}",
                "Content-Type": "application/json",
                "Accept": "application/json, text/event-stream",
                "User-Agent": USER_AGENT,
            }
            if self.quota_project:
                headers["X-Goog-User-Project"] = self.quota_project

            req = urllib.request.Request(MCP_ENDPOINT, data=payload, headers=headers, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    ctype = resp.headers.get("Content-Type", "")
                    raw = resp.read().decode("utf-8")
                break
            except urllib.error.HTTPError as err:
                body = err.read().decode("utf-8", errors="replace")
                if err.code == 401 and attempt == 0 and not self._explicit_token:
                    try:
                        self.token = get_access_token(force_refresh=True)
                        continue
                    except Exception:
                        pass
                raise RuntimeError(f"MCP HTTP {err.code} on {name}: {body}") from err

        if "text/event-stream" in ctype:
            last_obj: dict[str, Any] | None = None
            for line in raw.splitlines():
                if line.startswith("data:"):
                    chunk = line[5:].strip()
                    if chunk:
                        last_obj = json.loads(chunk)
            if last_obj is None:
                raise RuntimeError(f"Empty SSE stream from {name}: {raw[:300]}")
            data = last_obj
        else:
            data = json.loads(raw)

        result = data.get("result", {})
        if result.get("isError"):
            texts = [c.get("text", "") for c in result.get("content", []) if c.get("type") == "text"]
            raise RuntimeError(f"MCP tool {name} returned error: {' '.join(texts)}")
        return result.get("structuredContent") or _parse_text_result(result)

    def get_subscription(self) -> dict[str, Any]:
        return self.call_tool("get_subscription")

    def list_runtime_specs(self) -> dict[str, Any]:
        return self.call_tool("list_runtime_specs")

    def list_runtimes(self) -> dict[str, Any]:
        return self.call_tool("list_runtimes")

    def get_runtime(self, runtime_name: str) -> dict[str, Any]:
        return self.call_tool("get_runtime", {"name": runtime_name})

    def create_runtime(
        self,
        variant: str = "VARIANT_CPU",
        accelerator: str = "NONE",
        shape: str = "SHAPE_STANDARD",
        runtime_id: str | None = None,
    ) -> dict[str, Any]:
        args: dict[str, Any] = {
            "requestId": str(uuid.uuid4()),
            "runtime": {
                "runtimeSpec": {
                    "variant": variant,
                    "accelerator": accelerator,
                    "shape": shape,
                }
            },
        }
        if runtime_id:
            args["runtimeId"] = runtime_id
        return self.call_tool("create_runtime", args, timeout=300)

    def create_runtime_with_retry(
        self,
        variant: str = "VARIANT_GPU",
        accelerator: str = "NONE",
        shapes: list[str] | tuple[str, ...] = ("SHAPE_STANDARD",),
        retry_sec: int = 300,
        retry_interval: int = 20,
        runtime_id: str | None = None,
    ) -> dict[str, Any]:
        deadline = time.time() + max(0, retry_sec)
        attempt = 0
        last_err: Exception | None = None
        while True:
            attempt += 1
            for shape in shapes:
                print(f"[Attempt {attempt}] Creating {accelerator} ({shape}) runtime...", flush=True)
                try:
                    return self.create_runtime(
                        variant=variant,
                        accelerator=accelerator,
                        shape=shape,
                        runtime_id=runtime_id,
                    )
                except RuntimeError as exc:
                    last_err = exc
                    msg = str(exc)
                    transient = any(
                        token in msg
                        for token in ("Precondition check failed", "FAILED_PRECONDITION", "Service Unavailable")
                    )
                    if not transient:
                        raise
                    print(f"[Attempt {attempt}] {accelerator} ({shape}) unavailable: {msg}", flush=True)
            remaining = deadline - time.time()
            if remaining <= 5:
                raise RuntimeError(f"Timed out creating {accelerator} runtime after {attempt} attempt(s): {last_err}")
            wait_s = min(retry_interval, int(remaining))
            print(f"Retrying in {wait_s}s (~{int(remaining)}s remaining)...", flush=True)
            time.sleep(wait_s)

    def delete_runtime(self, runtime_name: str) -> dict[str, Any]:
        return self.call_tool("delete_runtime", {"name": runtime_name, "allowMissing": True})

    def create_session(self, runtime_name: str, session_id: str | None = None) -> dict[str, Any]:
        args: dict[str, Any] = {"parent": runtime_name}
        if session_id:
            args["sessionId"] = session_id
        return self.call_tool("create_session", args)

    def delete_session(self, session_name: str) -> dict[str, Any]:
        return self.call_tool("delete_session", {"name": session_name})

    def execute_code(
        self,
        code: str,
        *,
        session_name: str | None = None,
        runtime_name: str | None = None,
        execution_id: str | None = None,
        timeout: int = 620,
    ) -> dict[str, Any]:
        if bool(session_name) == bool(runtime_name):
            raise ValueError("Provide exactly one of session_name or runtime_name.")
        args: dict[str, Any] = {
            "code": code,
            "executionId": execution_id or str(uuid.uuid4()),
        }
        if session_name:
            args["session"] = session_name
        else:
            args["runtime"] = runtime_name
        return self.call_tool("execute_code", args, timeout=timeout)

    def ensure_remote_dir(self, runtime_info: dict[str, Any], remote_dir: str) -> None:
        conn = runtime_info["connectionInfo"]
        base_url = conn["url"].rstrip("/")
        token = conn["token"]
        parts = [p for p in remote_dir.strip("/").split("/") if p]
        cur = ""
        for part in parts:
            cur = f"{cur}/{part}" if cur else part
            req = urllib.request.Request(
                f"{base_url}/api/contents/{cur}",
                data=json.dumps({"type": "directory"}).encode("utf-8"),
                headers={
                    "X-Colab-Runtime-Proxy-Token": token,
                    "Content-Type": "application/json",
                    "User-Agent": USER_AGENT,
                },
                method="PUT",
            )
            for attempt in range(3):
                try:
                    with urllib.request.urlopen(req, timeout=60):
                        break
                except urllib.error.HTTPError as err:
                    if err.code in (200, 201, 409):
                        break
                    if attempt == 2:
                        raise
                except Exception:
                    if attempt == 2:
                        raise

    def upload_file(self, runtime_info: dict[str, Any], local_path: str | Path, remote_path: str) -> None:
        conn = runtime_info["connectionInfo"]
        base_url = conn["url"].rstrip("/")
        token = conn["token"]
        clean_remote = remote_path.lstrip("/")
        parent = clean_remote.rsplit("/", 1)[0] if "/" in clean_remote else ""
        if parent:
            self.ensure_remote_dir(runtime_info, parent)

        raw_bytes = Path(local_path).read_bytes()
        body = json.dumps(
            {
                "type": "file",
                "format": "base64",
                "content": base64.b64encode(raw_bytes).decode("ascii"),
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            f"{base_url}/api/contents/{clean_remote}",
            data=body,
            headers={
                "X-Colab-Runtime-Proxy-Token": token,
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
            },
            method="PUT",
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            if resp.status not in (200, 201):
                raise RuntimeError(f"Upload failed with HTTP {resp.status}")

    def download_file(
        self,
        runtime_info: dict[str, Any],
        remote_path: str,
        local_path: str | Path,
        *,
        retries: int = 6,
        expected_size: int | None = None,
        expected_sha256: str | None = None,
    ) -> Path:
        """Stream a file from the Colab runtime proxy with Range resume + size/SHA-256 verification.

        NOTE: Python's ``HTTPResponse.read(amt)`` returns ``b""`` silently instead of raising
        ``IncompleteRead`` when the proxy closes a connection early mid-stream. We therefore
        always verify ``bytes_written`` against ``expected_size`` / ``Content-Length`` (and
        optional SHA-256) and resume via HTTP ``Range`` or retry cleanly on any mismatch.
        """
        conn = runtime_info["connectionInfo"]
        base_url = conn["url"].rstrip("/")
        token = conn["token"]
        clean_remote = remote_path.lstrip("/")
        out = Path(local_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        tmp = out.with_suffix(out.suffix + ".part")
        if tmp.exists():
            tmp.unlink(missing_ok=True)

        last_err: Exception | None = None
        for attempt in range(1, max(1, retries) + 1):
            existing = tmp.stat().st_size if tmp.exists() else 0
            if expected_size is not None and existing > expected_size:
                tmp.unlink(missing_ok=True)
                existing = 0

            headers = {
                "X-Colab-Runtime-Proxy-Token": token,
                "User-Agent": USER_AGENT,
            }
            if existing > 0:
                headers["Range"] = f"bytes={existing}-"

            req = urllib.request.Request(
                f"{base_url}/files/{clean_remote}",
                headers=headers,
                method="GET",
            )
            try:
                with urllib.request.urlopen(req, timeout=300) as resp:
                    status = getattr(resp, "status", 200)
                    is_partial = status == 206 and existing > 0
                    mode = "ab" if is_partial else "wb"
                    start_offset = existing if is_partial else 0
                    cl_hdr = resp.headers.get("Content-Length")
                    header_len = int(cl_hdr) if cl_hdr and cl_hdr.isdigit() else None
                    target_size = expected_size
                    if target_size is None and header_len is not None:
                        target_size = start_offset + header_len

                    written_this_req = 0
                    with tmp.open(mode) as fh:
                        while True:
                            chunk = resp.read(1024 * 1024)
                            if not chunk:
                                break
                            fh.write(chunk)
                            written_this_req += len(chunk)

                total_size = tmp.stat().st_size if tmp.exists() else 0
                if target_size is not None and total_size < target_size:
                    raise OSError(
                        f"Truncated download for {clean_remote}: got {total_size}/{target_size} bytes"
                    )
                if expected_size is not None and total_size != expected_size:
                    tmp.unlink(missing_ok=True)
                    raise OSError(
                        f"Size mismatch for {clean_remote}: got {total_size}, expected {expected_size} bytes"
                    )
                if expected_sha256 is not None:
                    h = hashlib.sha256()
                    with tmp.open("rb") as fh:
                        while True:
                            buf = fh.read(1024 * 1024)
                            if not buf:
                                break
                            h.update(buf)
                    actual_sha = h.hexdigest()
                    if actual_sha != expected_sha256:
                        tmp.unlink(missing_ok=True)
                        raise OSError(
                            f"SHA-256 mismatch for {clean_remote}: got {actual_sha[:12]}, expected {expected_sha256[:12]}"
                        )

                tmp.replace(out)
                return out
            except (
                http.client.IncompleteRead,
                http.client.HTTPException,
                urllib.error.URLError,
                TimeoutError,
                OSError,
            ) as exc:
                last_err = exc
                # Keep partial file for Range resume only when we know expected_size and haven't exceeded it
                if expected_size is None and tmp.exists():
                    tmp.unlink(missing_ok=True)
                if attempt < retries:
                    wait_s = min(15, 3 * attempt)
                    print(
                        f"[colab] Download attempt {attempt}/{retries} incomplete ({exc}); retrying in {wait_s}s...",
                        file=sys.stderr,
                        flush=True,
                    )
                    time.sleep(wait_s)
        if tmp.exists():
            tmp.unlink(missing_ok=True)
        raise RuntimeError(f"Download failed after {retries} attempts: {last_err}") from last_err


def _parse_text_result(result: dict[str, Any]) -> dict[str, Any]:
    for c in result.get("content", []):
        if c.get("type") == "text":
            try:
                return json.loads(c["text"])
            except Exception:
                return {"text": c["text"]}
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description="Google Colab MCP CLI helper")
    parser.add_argument("--project", default=DEFAULT_QUOTA_PROJECT, help="GCP quota project ID")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("subscription", help="Show Colab subscription tier")
    sub.add_parser("specs", help="List available runtime specs")
    sub.add_parser("runtimes", help="List active runtimes")

    p_create = sub.add_parser("create", help="Create a runtime")
    p_create.add_argument("--variant", default="VARIANT_CPU")
    p_create.add_argument("--accelerator", default="NONE")
    p_create.add_argument("--shape", default="SHAPE_STANDARD")

    p_del = sub.add_parser("delete", help="Delete a runtime")
    p_del.add_argument("runtime_name")

    p_exec = sub.add_parser("exec", help="Execute Python code on a runtime/session")
    p_exec.add_argument("--runtime", default=None)
    p_exec.add_argument("--session", default=None)
    p_exec.add_argument("--file", "-f", default=None)
    p_exec.add_argument("--code", "-c", default=None)

    args = parser.parse_args()
    client = ColabMCPClient(quota_project=args.project)

    if args.cmd == "subscription":
        res = client.get_subscription()
    elif args.cmd == "specs":
        res = client.list_runtime_specs()
    elif args.cmd == "runtimes":
        res = client.list_runtimes()
    elif args.cmd == "create":
        res = client.create_runtime(args.variant, args.accelerator, args.shape)
    elif args.cmd == "delete":
        res = client.delete_runtime(args.runtime_name)
    elif args.cmd == "exec":
        code = Path(args.file).read_text(encoding="utf-8") if args.file else args.code
        if not code:
            raise SystemExit("Provide --file or --code")
        res = client.execute_code(code, session_name=args.session, runtime_name=args.runtime)
    else:
        raise SystemExit(f"Unknown command: {args.cmd}")

    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
