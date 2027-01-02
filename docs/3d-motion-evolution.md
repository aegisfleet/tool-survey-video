# 3D モーション部品の段階的導入・技術ガイド（Three.js / WebGL × NVIDIA L4）

このドキュメントは、`aegisfleet/tool-survey-video` において **商用レベル（Apple Keynote / Linear / NVIDIA 級）の 3D モーション表現を部品として段階的に拡充していくための運用ルール・ロードマップ・検証済み技術知見** を記録する公式リファレンスです。

---

## 1. 段階的導入と自発的運用のルール

- **1 動画 1 表現の漸進進化（自発的推進）**:
  - 既存の動画パイプラインを一度に全面刷新するのではなく、**新しい動画を 1 本制作するたびに、少なくとも 1 つの新たな 3D 表現（新規部品の追加、または既存 3D 部品の表現拡張）を、ユーザーからの都度指示を待たずに自発的に組み込む**こと。
  - 追加した表現は単発で使い捨てず、次以降の動画でも props 切替で再利用できる **部品（コンポーネント／テンプレート）** として設計する。
- **3D 表現の役割原則（演出・パーツ特化／意味のない抽象 3D の禁止）**:
  - **目的**: 単純なテキスト画面だけだと動きがなく飽きてしまうため、**各パーツの演出・カットイン・スタンプ・トランジション・追加効果として 3D 表現を組み込み、視聴者を飽きさせないメリハリを作る**こと。
  - **図解との使い分け**: 仕組み解説やアーキテクチャ説明など情報伝達が主目的の箇所は、文字・矢印・データフローが一目でわかる **2D SVG 図解（`layeredArchitecture` 等）を優先**し、説明と脈絡のない抽象 3D オブジェクトで置き換えないこと（Tripo Studio のような 3D 生成ツール自体を解説する場合の `MeshPipeline3DViewport` のみ例外）。
  - **YouTube 向けハイインパクト演出（ドパガキ感）**: 落ち着いた企業スライド風の控えめな動きではなく、カットイン・スタンプ・オープニング切替の瞬間には **カメラのズームパンチ＋数フレームのマイクロシェイク、高輝度アディティブ光線、多重衝撃波リング、手前へ飛び出す 3D 破片バースト** を組み合わせて強い視覚的フックを作る。
- **品質ゲート（中途半端な 3D の採用禁止）**:
  - 3D 表現を導入・更新する際は、以下の 4 条件をすべて満たすこと。
    1. **実 GPU WebGL のログ確認**: `WEBGL_debug_renderer_info` で `NVIDIA L4`（ハードウェア WebGL）が動作していることを確認し、CPU（`SwiftShader` / `llvmpipe`）へのサイレントフォールバックを許さない。
    2. **2 パス以上のキーフレーム目視 QA**: 本レンダリング前に代表フレームを複数枚抽出し、ライティング・ブルーム・文字コントラスト・改行・立体構図を最低 2 パス以上レビュー＆改善する。
    3. **決定論的フレーム同期**: `requestAnimationFrame` や実時間 `Date.now()` に依存させず、すべてフレーム番号（`frame / fps`）から位置・回転・シェーダ波形・トランジションを算出して音声・字幕と 1 フレーム単位で完全同期させる。
    4. **16:9 本編・9:16 Shorts 両立**: 9:16 縦画面（上部 `108px`・右端 `92px`・下部 `430px` セーフゾーン）でも主役オブジェクトとテキストが破綻しないカメラフレーミング／レスポンシブ設計にする。
- **部品一覧の更新**:
  - 新しい 3D 部品を追加したら、末尾の部品一覧（Component Registry）へコンポーネント名・役割・ステータスを反映する。

---

## 2. GPU WebGL・3D 描画の技術仕様

### 2.1 Google Colab L4 で実 NVIDIA ハードウェア WebGL を解放する必須手順

Colab の既定環境では `/usr/share/glvnd/egl_vendor.d/` に `50_mesa.json` しか存在しないため、そのままヘッドレス Chromium を起動すると CPU 描画（`ANGLE (Mesa, llvmpipe ...)`）へフォールバックする。実 GPU を使うには以下を設定する。

1. **NVIDIA EGL ベンダー ICD を配置**:
   ```json
   // /usr/share/glvnd/egl_vendor.d/10_nvidia.json
   {
     "file_format_version": "1.0.0",
     "ICD": {
       "library_path": "/usr/lib64-nvidia/libEGL_nvidia.so.0"
     }
   }
   ```
2. **環境変数と Chromium 起動フラグ**:
   - `LD_LIBRARY_PATH="/usr/lib64-nvidia:$LD_LIBRARY_PATH"`
   - `__EGL_VENDOR_LIBRARY_FILENAMES="/usr/share/glvnd/egl_vendor.d/10_nvidia.json"`
   - Chromium 引数: `--headless=new --use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist --disable-gpu-sandbox`
   - Playwright 導入時は必ずシステム依存ライブラリ込みで `npx playwright install --with-deps chromium` を実行する。
3. **実稼働確認ログ**:
   - `ANGLE (NVIDIA Corporation, NVIDIA L4/PCIe/SSE2, OpenGL ES 3.2)` / `WebGL 2.0 (OpenGL ES 3.0 Chromium)`

### 2.2 レンダリング性能と大容量転送の安定化

- **実測速度**: 1920×1080・PBR（`PMREMGenerator` スタジオソフトボックス反射）＋カスタム GLSL 流体シェーダ＋`EffectComposer`（`UnrealBloomPass` + `OutputPass`）＋`ACESFilmicToneMapping` 込みの 450 フレームを、JPEG（quality 98）パイプ → FFmpeg（`libx264 -preset slow -crf 17 -pix_fmt yuv420p` + 192k AAC）で **平均 10.7 fps（計 44.5 秒）** で書き出し完了（PNG パイプ比で約 5.6 倍高速）。
- **20 MB 超ファイル転送対策**: Colab プロキシは 20 MB 前後を超える単一 HTTP ダウンロードで途中切断が起きやすいため、リモート側で `split -b 4m` 分割＋ローカル結合＋ SHA-256 照合を標準化する。
- **ランタイム自動削除**: レンダリング完了・失敗にかかわらず `finally` で Colab L4 ランタイムを必ず削除し、残存ランタイム数 `0` を確認する。

### 2.3 ビジュアル設計の基準

1. **主役オブジェクトの多層質感**: 暗い `transmission` ガラス球を発光コアに被せると不透明な黒球になりやすく、点光源の四角い反射が浮く。**クローム・オブシディアン系 PBR 造形（`TorusKnotGeometry` 等）＋カスタム GLSL 発光流体コア＋透過フレネル光学シェル＋切削チタン製ジャイロリング** の多層構造にすると、商用ハードウェア発表映像級の質感が出る。
2. **パーティクルの近距離除外**: カメラレンズ直前を通過する粒子は巨大な白四角ブロブとしてブルーム膨張する。粒子サイズを極小（`0.022` 級）に抑え、カメラ距離の二乗が閾値未満（例: `camDistSq < 6.5`）のインスタンスは `scale = 0` に落とす。
3. **控えめな光学ブルーム**: `UnrealBloomPass` は `threshold: 0.76, strength: 0.42, radius: 0.34` 程度に抑え、画面全体が白く霞まないよう HDR 発光エッジ・光ファイバーパルス・コア脈動のみを光らせる。
4. **日本語タイポグラフィの視認性**:
   - `background-clip: text` のグラデーション強調文字には暗い `text-shadow` を重ねない（文字が沈むため `text-shadow: none; filter: drop-shadow(...)` を使う）。
   - 見出しは `word-break: keep-all`（必要に応じて 1 行収まり調整）でカタカナ語の途中改行を防ぎ、背後に暗いグラデーションスクリムを敷いて 100% の可読性を確保する。

### 2.4 Remotion への統合アプローチ

状況に応じて以下の 2 方式を使い分ける。

- **方式 A（標準候補）: `@remotion/three`（`<ThreeCanvas>`）**
  - Remotion の `useCurrentFrame()` から直接 Three.js カメラ・シェーダ・props を駆動。`render-colab.py` 側に NVIDIA EGL ICD（`10_nvidia.json`）と `--gl=angle-egl` を組み込めば、既存の Remotion レンダリングパイプライン内でシームレスに完結する。
- **方式 B（高負荷シーン・先行プロトタイプ用）: 決定論 WebGL 事前レンダリング＋`<OffthreadVideo>` 合成**
  - 複雑なポストプロセスや独自 GLSL を独立ページで L4 事前書き出しし、Remotion 側で `<OffthreadVideo>` として合成する。

---

## 3. 3D 部品一覧（Component Registry）

| 部品名 | 役割・表現内容 | ステータス | 実装パス |
| :--- | :--- | :--- | :--- |
| `Opener3DStage` | 2 話者フック（NG→割り込み→OK 結論）と同期する 3D オープニング（16:9・9:16） | ✅ 標準有効 | `src/components/Opener3DStage.tsx` |
| `CutIn3DBurst` | カットイン／スタンプ発動時の透過 WebGL 光線・衝撃リング・破片バースト（16:9・9:16） | ✅ 標準有効 | `src/components/CutIn3DBurst.tsx` |
| `ChapterTransition3D` | チャプター切替時の 18f 3D トンネルゲート＆ネオンスラッシュワイプ（16:9・9:16） | ✅ 標準有効 | `src/components/ChapterTransition3D.tsx` |
| `EndCard3DBackdrop` | PMREM 反射・多軸ジャイロリング・遠近グリッドのエンディング 3D 背景 | ✅ 標準有効 | `src/components/EndCard3DBackdrop.tsx` |
| `MeshPipeline3DViewport` | 3D 生成ツール向け：台詞同期 4 段階 3D ターンテーブル（16:9・9:16） | ✅ 利用可能 | `src/components/MeshPipeline3DViewport.tsx` |
| `AudioWave3DStage` | 音声・推論ツール向け：台詞同期 4 段階 3D 音響ステージ＋ライブ文字起こし HUD（`transcriptDemo`、16:9・9:16） | ✅ 利用可能 | `src/components/AudioWave3DStage.tsx` |
| `ArchitectureStack3D` | フロストガラス立体階層＋光ファイバーデータフロー＋台詞同期 HUD（`focus: "arch3d"`, 16:9・9:16） | ✅ 利用可能 | `src/components/ArchitectureStack3D.tsx` |
| `ComparisonStage3D` | 他ツール比較・実測軸の立体ピラー＋台詞同期 HUD（`focus: "compare3d"`, 16:9・9:16） | ✅ 利用可能 | `src/components/ComparisonStage3D.tsx` |
| `SecurityRadar3D` | セキュリティ・診断ツール向け：3D レーダースキャン＋リスクノード HUD（`focus: "radar3d"`, 16:9・9:16） | ✅ 利用可能 | `src/components/SecurityRadar3D.tsx` |
| `DeformableCloth3DStage` | 物理・CG・ロボティクス向け：3D 布メッシュ変形＋球体衝突・貫通ゼロガードリング＋4 段階ソルバー HUD（`focus: "cloth3d"`, 16:9・9:16） | ✅ 利用可能 | `src/components/DeformableCloth3DStage.tsx` |
| `3D Device / UI Showcase` | 端末・ターミナル・実画面の 3D カメラワーク演出 | ⏳ 予定 | — |
