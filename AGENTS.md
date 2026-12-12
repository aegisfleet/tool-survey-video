# AGENTS.md — tool-survey-video 運用ルール

このリポジトリで動画生成・YouTube アップロード作業を行う際は、以下のルールを必ず順守してください。

## 1. YouTube タイトル・概要欄ルール（必須）

- タイトル・概要欄・タグは必ず [`docs/youtube-guidelines.md`](./docs/youtube-guidelines.md) に従うこと。
  - **横動画（16:9）**: `【ツール解説】<ツール名>｜<一言メリット・特徴>`（目安 32〜48 文字、最大 60 文字、`#Shorts` 禁止）
  - **ショート動画（9:16）**: `<ツール名>｜<一言フック> #Shorts`（目安 25〜40 文字、最大 50 文字、末尾 ` #Shorts` 必須）
- ショート動画をアップロードする際は `scripts/upload-youtube.mjs` に `--shorts` を指定し、自動タイトル検証を通すこと。
- 概要欄に記載する公式リポジトリ URL は、必ず `aegisfleet/tool-survey-report` 側の `_reports/<slug>.md` に記載された実 URL と一致させること。

## 2. 音声・BGM 品質レビュー（必須）

- レンダリング前・レンダリング後・アップロード前の 3 段階で `scripts/review-audio.mjs` が自動実行される。`--skip-audio-review` は原則使用しないこと。
- BGM 素材を差し替える場合は事前に `npm run review:audio -- --bgm <file>` で先頭・内部・末尾の無音がないことを確認すること。

## 3. セキュリティ・公開設定

- YouTube チャンネル ID、OAuth クライアントシークレット、リフレッシュトークンは絶対にリポジトリや PR・チャット履歴へコミット／出力しないこと（`--channel-id` または `YOUTUBE_CHANNEL_ID` で実行時のみ渡す）。
- YouTube へのアップロードは既定の `--privacy private` のまま行い、ユーザーが YouTube Studio で確認したうえで公開する運用とする。
