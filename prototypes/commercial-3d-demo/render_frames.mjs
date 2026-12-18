import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const args = process.argv.slice(2);
function getArg(name, def = null) {
  const idx = args.indexOf(name);
  if (idx === -1) return def;
  return args[idx + 1] ?? true;
}

const mode = args.includes("--full") ? "full" : "keyframes";
const outDir = getArg("--out", "./out");
const kfList = (getArg("--keyframes", "45,135,225,285,345,420") || "")
  .split(",")
  .map((s) => parseInt(s.trim(), 10))
  .filter((n) => !Number.isNaN(n));
const totalFrames = parseInt(getArg("--frames", "450"), 10);
const fps = parseInt(getArg("--fps", "30"), 10);
const audioPath = getArg("--audio", "./soundtrack.wav");
const videoOut = getArg("--video", "./commercial_3d_demo.mp4");

const rootDir = process.cwd();
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

function startServer() {
  return new Promise((resolve) => {
    const resolvedRoot = fs.realpathSync(rootDir);
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const rel = reqPath === "/" ? "scene.html" : reqPath.replace(/^\/+/, "");
      const candidate = path.resolve(resolvedRoot, rel);
      if (!candidate.startsWith(resolvedRoot + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const realFile = fs.realpathSync(candidate);
        if (!realFile.startsWith(resolvedRoot + path.sep)) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
        const ext = path.extname(realFile).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        fs.createReadStream(realFile).pipe(res);
      } else {
        res.writeHead(404);
        res.end("Not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function launchBrowser() {
  const launchEnv = {
    ...process.env,
    LD_LIBRARY_PATH: "/usr/lib64-nvidia:" + (process.env.LD_LIBRARY_PATH || ""),
  };
  if (fs.existsSync("/usr/share/glvnd/egl_vendor.d/10_nvidia.json")) {
    launchEnv.__EGL_VENDOR_LIBRARY_FILENAMES = "/usr/share/glvnd/egl_vendor.d/10_nvidia.json";
  }

  const gpuArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--headless=new",
    "--use-gl=angle",
    "--use-angle=gl-egl",
    "--ignore-gpu-blocklist",
    "--disable-gpu-sandbox",
    "--enable-webgl",
    "--enable-unsafe-swiftshader",
    "--font-render-hinting=none",
  ];

  return await chromium.launch({
    headless: true,
    args: gpuArgs,
    env: launchEnv,
  });
}

async function main() {
  const { server, port } = await startServer();
  const browser = await launchBrowser();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") console.error("[PAGE_ERR]", msg.text());
  });
  page.on("pageerror", (err) => console.error("[PAGE_CRASH]", err.message));

  await page.goto(`http://127.0.0.1:${port}/scene.html`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForFunction(() => window.__SCENE_READY__ === true, { timeout: 30000 });

  const gpuInfo = await page.evaluate(() => window.getGpuInfo());
  console.log("[GPU_INFO]", JSON.stringify(gpuInfo));

  if (mode === "keyframes") {
    fs.mkdirSync(outDir, { recursive: true });
    const t0 = Date.now();
    for (const f of kfList) {
      await page.evaluate((idx) => window.renderFrame(idx), f);
      const outPath = path.join(outDir, `kf_${String(f).padStart(4, "0")}.png`);
      await page.screenshot({ path: outPath, type: "png" });
      console.log(`Saved ${outPath}`);
    }
    console.log(`Keyframes done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } else {
    const ffmpegArgs = [
      "-y",
      "-f", "image2pipe",
      "-vcodec", "mjpeg",
      "-r", String(fps),
      "-i", "-",
    ];
    if (audioPath && fs.existsSync(audioPath)) {
      ffmpegArgs.push("-i", audioPath);
    }
    ffmpegArgs.push(
      "-c:v", "libx264",
      "-preset", "slow",
      "-crf", "17",
      "-pix_fmt", "yuv420p",
      "-movflags", "+faststart"
    );
    if (audioPath && fs.existsSync(audioPath)) {
      ffmpegArgs.push("-c:a", "aac", "-b:a", "192k", "-shortest");
    }
    ffmpegArgs.push(videoOut);

    const ff = spawn("ffmpeg", ffmpegArgs, { stdio: ["pipe", "inherit", "pipe"] });
    let ffErr = "";
    ff.stderr.on("data", (d) => { ffErr += d.toString(); });

    const t0 = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      await page.evaluate((idx) => window.renderFrame(idx), f);
      const buf = await page.screenshot({ type: "jpeg", quality: 98 });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once("drain", r));
      }
      if (f % 45 === 0 || f === totalFrames - 1) {
        const elapsed = (Date.now() - t0) / 1000;
        const rate = (f + 1) / Math.max(elapsed, 0.01);
        console.log(`Frame ${f + 1}/${totalFrames} (${elapsed.toFixed(1)}s, ${rate.toFixed(1)} fps)`);
      }
    }
    ff.stdin.end();
    await new Promise((resolve, reject) => {
      ff.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited ${code}: ${ffErr.slice(-500)}`));
      });
    });
    console.log(`Full render complete: ${videoOut} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }

  await browser.close();
  server.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
