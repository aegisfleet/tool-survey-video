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
- **初回ターゲット（次回動画）**:
  - 最初の実戦導入は **オープニング部分の 3D 表現（`3D Opening`）** とする。既存の 2 話者冒頭フック（`opener`）やタイトルイン（`hook`）の流れ・テンポを損なわず、冒頭の数秒で視聴者の目を引き込む商用クオリティの 3D モーションを組み込む。
- **品質ゲート（中途半端な 3D の採用禁止）**:
  - 3D 表現を導入・更新する際は、以下の 4 条件をすべて満たすこと。
    1. **実 GPU WebGL のログ確認**: `WEBGL_debug_renderer_info` で `NVIDIA L4`（ハードウェア WebGL）が動作していることを確認し、CPU（`SwiftShader` / `llvmpipe`）へのサイレントフォールバックを許さない。
    2. **2 パス以上のキーフレーム目視 QA**: 本レンダリング前に代表フレームを複数枚抽出し、ライティング・ブルーム・文字コントラスト・改行・立体構図を最低 2 パス以上レビュー＆改善する。
    3. **決定論的フレーム同期**: `requestAnimationFrame` や実時間 `Date.now()` に依存させず、すべてフレーム番号（`frame / fps`）から位置・回転・シェーダ波形・トランジションを算出して音声・字幕と 1 フレーム単位で完全同期させる。
    4. **16:9 本編・9:16 Shorts 両立**: 9:16 縦画面（上部 `108px`・右端 `92px`・下部 `430px` セーフゾーン）でも主役オブジェクトとテキストが破綻しないカメラフレーミング／レスポンシブ設計にする。
- **導入台帳の更新**:
  - 新しい 3D 部品を本番動画へ導入したら、本ドキュメント末尾の「導入台帳（Component Registry）」へ導入動画と技術メモを追記する。

---

## 2. 検証済み技術知見（2026-12-18 プロトタイプ実証）

参照プロトタイプ: [`prototypes/commercial-3d-demo/`](../prototypes/commercial-3d-demo/)（15 秒・1920×1080・30fps・450 フレーム）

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

### 2.3 3 パス目視 QA で確立したビジュアル設計の鉄則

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

## 3. 3D 部品ロードマップ＆導入台帳（Component Registry）

| Phase | 部品名 | 役割・表現内容 | ステータス | 導入動画 / 備考 |
| :--- | :--- | :--- | :--- | :--- |
| **Prototype** | `commercial-3d-demo` | PBR・カスタム GLSL・光学ブルーム・3D UI パネル・L4 実 WebGL 実証 | ✅ 検証完了 | `prototypes/commercial-3d-demo/`（10.7 fps @ 1080p 実証） |
| **Phase 1** | `3D Opening` (`Opener3DStage`) | 2 話者フック（NG→割り込み→OK 結論）と完全同期する Three.js/WebGL 3D オープニング部品（16:9・9:16 両対応） | ✅ **実装完了（標準有効）** | `src/components/Opener3DStage.tsx`（L4 実機 180f / 11.6s・15.5 fps 実証、Tripo Studio 回より本番稼働） |
| **Phase 1.5** | `3D Mesh Pipeline Viewport` (`MeshPipeline3DViewport`) | 台詞同期 4 段階 3D ターンテーブル（クレイ形状→クアッドワイヤー→8K PBR メタリック→自動リギング X 線骨格＋ホログラム走査、16:9・9:16 両対応） | ✅ **実装完了** | `src/components/MeshPipeline3DViewport.tsx`（Tripo Studio 回で初導入） |
| **Phase 1.6** | `3D Audio Wave Stage` (`AudioWave3DStage`) | 台詞同期 4 段階 3D 音響・CPU 推論ステージ（テキスト正規化→CPU SIMD 並列バー＆RF-DiT コア→48kHz 立体波形＆スペクトラム→マルチ形式/API パルス出力、16:9・9:16 両対応） | ✅ **実装完了** | `src/components/AudioWave3DStage.tsx`（irodori-cpu 回で初導入） |
| **Phase 1.7** | `3D Cut-In & Stamp Burst` (`CutIn3DBurst`) | テキスト画面に動きと迫力を足す透過 WebGL 3D 演出エフェクト（カットイン／スタンプ発動時の立体光線・衝撃リング・3D メタリック破片バースト＋3D パース傾き、16:9・9:16 標準統合） | ✅ **実装完了（標準有効）** | `src/components/CutIn3DBurst.tsx`（`DialogueCueLayer` / `ShortsCutIn` に統合） |
| **Phase 2** | `3D Chapter Transition` (`ChapterTransition3D`) | チャプター切替時の 18f 高速 3D トンネルゲート＆斜めネオンスラッシュ＆Z 深度破片ワイプ（16:9・9:16 標準有効） | ✅ **実装完了（標準有効）** | `src/components/ChapterTransition3D.tsx`（Opensky 回より本番稼働） |
| **Phase 3** | `3D Architecture Stack` | フロストガラス立体階層＋光ファイバーデータフロー図解 | ⏳ 予定 | 技術構成・仕組み解説シーンの 3D 化 |
| **Phase 4** | `3D Metric / Comparison Stage` | 比較表・実測データの立体ビジュアルステージ | ⏳ 予定 | 競合比較・検証結果シーンの強化 |
| **Phase 5** | `3D Device / UI Showcase` | 端末・ターミナル・実画面の 3D カメラワーク演出 | ⏳ 予定 | 実演デモシーンの立体演出 |
| **Phase 6** | `3D End Card` (`EndCard3DBackdrop`) | PMREM スタジオ反射・切削ゴールド＆チタン多軸ジャイロリング・遠近法グリッド・立体ポリヘドラ粒子によるエンディング 3D 背景 | ✅ **実装完了（標準有効）** | `src/components/EndCard3DBackdrop.tsx`（`EndingOutroSlide` に統合、TokenEconomizer 回より本番稼働） |
