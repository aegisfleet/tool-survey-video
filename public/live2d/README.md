# Live2D Cubism 5 Assets

Character models (`public/live2d/models/shiraishi/`, `public/live2d/models/takahashi/`) are tracked in this repository.
Proprietary Live2D Cubism SDK for Web binaries (`public/live2d/sdk/live2dcubismcore.min.js`, `framework.js`) and generated `public/live2d/manifest.json` are excluded via `.gitignore` and must be staged locally per machine.

## Local Setup (SDK Only)

After cloning the repository, obtain Live2D Cubism SDK for Web and run:

```bash
node scripts/setup-live2d-sdk.mjs \
  --sdk-dir /path/to/CubismSdkForWeb-5-r.5
```

This copies the Cubism SDK into `public/live2d/sdk/` and generates `public/live2d/manifest.json` pointing to the repository-tracked `shiraishi` and `takahashi` models.

To replace models from new ZIP exports, pass `--shiraishi <zip>` and/or `--takahashi <zip>`.

When `public/live2d/manifest.json` and the SDK are absent (e.g., CI or fresh clones without SDK), `Live2DAvatar` automatically falls back to the 2D PNG avatars in `public/characters/`.

## Model Creation Know-How

See [`docs/live2d-model-creation-guide.md`](../../docs/live2d-model-creation-guide.md) for the full production guide covering NanoBanana3 T-pose differential compositing, eye clipping-mask color preservation, shoulder/elbow/hand fixes, QA checks, and Remotion WebGL integration.
