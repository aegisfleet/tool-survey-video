# Live2D Cubism 5 Assets

Character models are tracked in this repository, expanded (not ZIP):

| Directory | Character | Series | Manifest key |
|---|---|---|---|
| `public/live2d/models/shiraishi/` | 白石 美咲 (Shiraishi) | tool deep-dives | `lead` |
| `public/live2d/models/takahashi/` | 高橋 翔太 (Takahashi) | tool deep-dives | `junior` |
| `public/live2d/models/meguru/` | 潮見巡 (Meguru) | trending daily | `meguru` |
| `public/live2d/models/trebo/` | トレボ (Trebo) | trending daily | `trebo` |

Each model directory holds `<Name>.moc3`, `<Name>.model3.json`,
`<Name>.cdi3.json`, `<Name>.physics3.json`, `atlas0.png`, `expressions/`
and `motions/`. Meguru has 12 expressions / 30 motions; Trebo (simple rig,
visor-face robot) has 4 expressions (`normal`/`explain`/`playful`/`caution`)
/ 7 motions (`idle_s`, `idle_l`, `wave`, `nod`, `shake_head`, `head_tilt`,
`excited`).

Proprietary Live2D Cubism SDK for Web binaries
(`public/live2d/sdk/live2dcubismcore.min.js`, `framework.js`) and the
generated `public/live2d/manifest.json` are excluded via `.gitignore` and
must be staged locally per machine. The SDK itself is never committed
(licence).

Source data and handover notes for Meguru/Trebo (original art, reference
sheets, measurements, final parts/PSD, builder scripts, audition reels)
live in [`live2d-source/`](../../live2d-source/README.md).

## Local Setup (SDK Only)

After cloning the repository, obtain Live2D Cubism SDK for Web and run:

```bash
node scripts/setup-live2d-sdk.mjs \
  --sdk-dir /path/to/CubismSdkForWeb-5-r.5
```

This copies the Cubism SDK into `public/live2d/sdk/` and generates
`public/live2d/manifest.json` pointing to all four repository-tracked
models (`lead`, `junior`, `meguru`, `trebo`). `Live2DAvatar` renders all
four: `lead`/`junior` for the tool deep-dives and `meguru`/`trebo` for the
trending daily series (see `docs/trending-daily.md` for the daily setup,
including how to bundle `framework.js` from the Framework sources, which
the official SDK ZIP does not ship prebuilt).

To replace a model from a new ZIP export, pass `--shiraishi <zip>`,
`--takahashi <zip>`, `--meguru <zip>` and/or `--trebo <zip>`. Note the
post-processing scripts (`generate-live2d-motions.py`,
`polish-live2d-atlas.py`) only target Shiraishi/Takahashi; replacing
Meguru/Trebo does not run them.

When `public/live2d/manifest.json` and the SDK are absent (e.g., CI or
fresh clones without SDK), `Live2DAvatar` automatically falls back to the
2D PNG avatars in `public/characters/`.

## Model Creation Know-How

See [`docs/live2d-model-creation-guide.md`](../../docs/live2d-model-creation-guide.md) for the full production guide covering NanoBanana3 T-pose differential compositing, eye clipping-mask color preservation, shoulder/elbow/hand fixes, QA checks, and Remotion WebGL integration.
