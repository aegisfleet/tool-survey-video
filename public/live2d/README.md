# Live2D Cubism 5 Local Assets (Not Committed to Git)

Proprietary Live2D Cubism SDK for Web binaries (`live2dcubismcore.min.js`, `framework.js`) and large `.moc3` model packages are excluded from this public repository via `.gitignore`.

## Local Setup

Run:

```bash
node scripts/setup-live2d-sdk.mjs \
  --sdk-dir /home/spark/.image-to-live2d/web/CubismSdkForWeb-5-r.5 \
  --shiraishi /path/to/Shiraishi_v4-model.zip \
  --takahashi /path/to/Takahashi-model.zip
```

When `public/live2d/manifest.json` and the SDK/models are present, Remotion renders both characters (`白石 美咲` and `高橋 翔太`) live via Live2D Cubism 5 WebGL with lip-sync, expressions, blinking, and physics. When absent (e.g., CI or fresh clones), `Live2DAvatar` automatically falls back to the 2D PNG avatars in `public/characters/`.

## Model Creation Know-How

See [`docs/live2d-model-creation-guide.md`](../../docs/live2d-model-creation-guide.md) for the full production guide covering NanoBanana3 T-pose differential compositing, eye clipping-mask color preservation, shoulder/elbow/hand fixes, QA checks, and Remotion WebGL integration.
