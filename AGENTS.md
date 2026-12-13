# AGENTS.md — ポちのツール情報紹介チャンネル（@pochitools）運営ルール

このリポジトリ（`aegisfleet/tool-survey-video`）は、YouTube チャンネル **[ポちのツール情報紹介チャンネル（`https://youtube.com/@pochitools`）](https://youtube.com/@pochitools)** の公式運営・動画制作リポジトリです。動画生成・YouTube 投稿・チャンネル管理・コード変更を行う際は、以下のルールを必ず順守してください。

## 1. YouTube タイトル・概要欄・チャンネル運用ルール（必須）

- タイトル・概要欄・タグ・サムネイル・バナーは必ず [`docs/youtube-guidelines.md`](./docs/youtube-guidelines.md) に従うこと。
  - **横動画（16:9）**: `【ツール解説】<ツール名>｜<一言メリット・特徴>`（目安 32〜48 文字、最大 60 文字、`#Shorts` 禁止）
  - **ショート動画（9:16）**: `<ツール名>｜<一言フック> #Shorts`（目安 25〜40 文字、最大 50 文字、末尾 ` #Shorts` 必須）
- ショート動画をアップロードする際は `scripts/upload-youtube.mjs` に `--shorts` を指定し、自動タイトル検証を通すこと。
- 概要欄に記載する公式リポジトリ URL は、必ず `aegisfleet/tool-survey-report` 側の `_reports/<slug>.md` に記載された実 URL と一致させること。
- チャンネルバナー（`ChannelBanner`）を更新する場合は、モバイル対応セーフエリア（`1546 × 423 px`）内に主要テキスト・キャラクターが収まることを目視確認してから反映すること。

## 2. 音声・BGM・視覚品質レビュー（必須）

- レンダリング前・レンダリング後・アップロード前の 3 段階で `scripts/review-audio.mjs` が自動実行される。`--skip-audio-review` は原則使用しないこと。
- BGM 素材を差し替える場合は事前に `npm run review:audio -- --bgm <file>` で先頭・内部・末尾の無音がないことを確認すること。
- TTS 音声クリップは `npm run review:audio -- --voice <file_or_dir>`（および `render.mjs` ステージング時）でクリッピング・DC オフセット・デジタルクリックを自動検査すること。
- **レンダリング前 TTS 直接聴取チェック（必須）**: ニューラル TTS 特有のボコーダー歪み（ザラつき・金属音）や読み間違いは DSP のみでは日本語の破裂音・摩擦音と分離しきれないため、Colab レンダリング前に必ず冒頭音声（`*_opener.wav`）および Hook 音声（`*_hook_*.wav`）、カタカナ専門用語が密集するセリフを直接聴取検品し、ノイズがあれば読点（`、`）追加などで息継ぎを入れて該当クリップのみ再生成すること。
- 背景動画（`<OffthreadVideo>` / `OmniClipLayer` / `ShortsBackdrop`）は必ず `<Loop durationInFrames={...}>` でラップし、途中表示シーンでは `<Sequence from={...}>` 内に配置して 0 秒目から再生・ループさせること（`render.mjs` が `ffprobe` で `omniVideoDurationSec` を自動計測・注入する）。
- Shorts 動画は `SafeZoneShorts` 静止画で上部 `108px`・右端 `92px`・下部 `330px` の UI 被りがないことを確認し、サムネイルは JPEG 2 MB 未満かつ文字切れ・不自然な改行がないことを目視確認すること。

## 3. コード品質・セキュリティ・公開設定

- コード変更時は `npm run lint`（Biome）および `npm run typecheck` の通過を確認し、PR 経由（squash merge）で `main` に反映すること。
- YouTube チャンネル ID、OAuth クライアントシークレット、リフレッシュトークンは絶対にリポジトリや PR・チャット履歴へコミット／出力しないこと（公開ハンドル `https://youtube.com/@pochitools` は可。チャンネル ID は `--channel-id` または `YOUTUBE_CHANNEL_ID` で実行時のみ渡す）。
- YouTube へのアップロードは既定の `--privacy private` のまま行い、ユーザーが YouTube Studio で確認したうえで公開する運用とする。
- **再生リスト追加のタイミング（公開後・レポート反映とセット）**: 削除済み・非公開の空枠が再生リストに残るのを防ぐため、非公開アップロード時には再生リストへ追加せず、**YouTube Studio で公開した後、`tool-survey-report` の `_reports/<slug>.md` へ動画リンクを反映するタイミングで** `node scripts/upload-youtube.mjs --add-to-playlist <videoId>`（Shorts は `--shorts` 付与）を実行して公開再生リストへ追加する。これによりレポート反映 PR のマージ時の Pages ビルドでホーム画面の「新着解説動画」にも即座に反映される。
