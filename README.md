# tool-survey-video

YouTube チャンネル **[ポちのツール情報紹介チャンネル（@pochitools）](https://youtube.com/@pochitools)** の**公式運営・動画制作リポジトリ**です。

[Tool Survey Report](https://aegisfleet.github.io/tool-survey-report/)（[aegisfleet/tool-survey-report](https://github.com/aegisfleet/tool-survey-report)）のツール調査レポート（Markdown）をもとに、[Remotion](https://www.remotion.dev/) による通常動画（16:9）・YouTube Shorts（9:16）・サムネイル・チャンネルバナーの生成から、品質ゲート・YouTube 投稿・チャンネル運用までを一貫して管理しています。

## このリポジトリの立ち位置と役割

- **運営対象チャンネル**: [ポちのツール情報紹介チャンネル（`https://youtube.com/@pochitools`）](https://youtube.com/@pochitools)
- **連動 Web メディア**: [Tool Survey Report](https://aegisfleet.github.io/tool-survey-report/)（詳細調査レポート・比較表・コマンド集）
- **管理している運用領域**:
  1. **動画制作（Remotion）**: 16:9 通常解説動画（`ToolOverviewVideo`）、9:16 YouTube Shorts（`ToolShortsVideo`）、SafeZone 検証静止画（`SafeZoneShorts`）
  2. **チャンネルクリエイティブ管理**: 横・縦サムネイル（`ToolThumbnail` / `ToolShortsThumbnail`）、チャンネルバナー（`ChannelBanner`）、キャラクター表情差分（白石美咲・高橋翔太）、BGM・SE
  3. **品質ゲート＆高速レンダリング**: `props.json` スキーマ検証、自動音声・BGM 途切れ検知（`review-audio.mjs`）、Google Colab による横・縦一括書き出し（`render:colab`）
  4. **YouTube 投稿・チャンネル運用**: YouTube Data API v3 による動画アップロード・タイトル/概要欄ルール検証・チャプター/サムネイル反映・チャンネル設定管理

## チャンネルコンセプト

- **レポート連動で再現性の高い制作**: `_reports/*.md` の YAML frontmatter と構造化セクションを `props.json` へ変換し、通常動画・Shorts・サムネイル・YouTube 概要欄用チャプターを一貫して生成します。
- **ツールの本質にフォーカス**: 調査時点の数値スコアは掲載せず、ツールの仕組み・できること・強みと注意点（Pros / Cons）・導入手順に絞って、時間が経っても色あせにくい構成にしています。
- **2人の掛け合い形式**: 「**頼れる先輩上司（白石 美咲 / 28歳）× ポテンシャルの高い新人（高橋 翔太 / 24歳）**」の対話形式で、視聴者目線の疑問から実践的な使い分けまでテンポよく届けます。
- **PV 品質の演出と視聴維持**: 斜めラインのシーン切り替え、キネティック字幕、シャイン演出、タイプライターコマンド表示、キャラの待機モーション、Shorts 本編 1.10x 自動テンポアップを組み込んでいます。

## 制作アセット仕様

| コンポジション | 解像度 / 形式 | 用途・特徴 |
| :--- | :--- | :--- |
| `ToolOverviewVideo` | `1920 × 1080` / `30 fps` MP4 | 通常動画（推奨尺 **約 3〜4 分**）。冒頭フック＋標準 7 章構成＋エンディング、チャプター（`.chapters.txt`）自動出力 |
| `ToolShortsVideo` | `1080 × 1920` / `30 fps` MP4 | YouTube Shorts（3 分以内）。冒頭フック→斜め発光ライン切替→本編 **1.10x 自動テンポ**（ピッチ維持） |
| `SafeZoneShorts` | `1080 × 1920` PNG | Shorts UI 被り領域（上 `108px`・右 `92px`・下 `330px`）の事前 QA チェック |
| `ToolThumbnail` | `1920 × 1080` JPEG / PNG | 横動画サムネイル（YouTube API 2 MB 未満推奨） |
| `ToolShortsThumbnail` | `1080 × 1920` JPEG / PNG | ショート動画サムネイル（YouTube API 2 MB 未満推奨） |
| `ChannelBanner` | `2560 × 1440` JPEG | チャンネルバナー（モバイル対応セーフエリア `1546 × 423` 準拠） |

### 通常動画の標準 7 章構成（＋冒頭フック＆エンディング）

1. **オープニング・キャラ紹介（Intro）**: 白石 美咲 × 高橋 翔太のプロフィールと役割をコンパクトに紹介
2. **概要・結論（Hook）**: 「何ができるツール？」→ 一言で結論、OSS / 料金と主要ハイライト 3 点を先出し
3. **課題と流れ（Problem & Flow）**: 従来の困りごとを新人くんが代弁 → 利用フローをステップ表示
4. **主要機能と仕組み（Features）**: 主要機能 3 選をカード表示＋仕組みを噛み砕いて説明
5. **クイックスタート（Quickstart）**: 前提条件とインストール手順をターミナル風 UI で視覚化
6. **強みと注意点（Pros / Cons）**: 強み・メリットと注意点・関連ツールを整理（数値スコア非掲載）
7. **まとめ・レポート案内（Closing）**: 使い分けの総評と、Tool Survey Report 詳細記事への導線

## クイックスタート

### 1. セットアップとコード検証

Node.js 22+（18+ 動作可）および `ffmpeg` / `ffprobe` が必要です。

```bash
npm install
npm run lint
npm run typecheck
```

### 2. レポートから `props.json` を生成・検証

```bash
npm run parse -- --in sample/imozuru.md --out sample/props-imozuru.json
npm run validate -- sample/props-imozuru.json
```

### 3. 動画・サムネイル・チャンネルバナーをレンダリング

```bash
# フルHD 通常動画（1920x1080）＋ YouTubeチャプター書き出し
npm run render -- --comp ToolOverviewVideo --props sample/props-imozuru.json --out out/imozuru.mp4

# 確認用の軽量プレビュー（960x540 / 0.5xスケール）
npm run render -- --comp ToolOverviewVideo --props sample/props-imozuru.json --out out/imozuru_preview.mp4 --preview

# 9:16 ショート動画（本編セリフは既定 1.10x 自動テンポアップ・ピッチ維持、`--shorts-tempo 1.0` で等速）
npm run render -- --comp ToolShortsVideo --props sample/props-imozuru.json --out out/imozuru_shorts.mp4

# 9:16 Shorts SafeZone QA チェック静止画
npm run render -- --comp SafeZoneShorts --props sample/props-imozuru.json --out out/safezone_qa.png --frame 150

# 横・縦サムネイル（YouTube API 2MB 未満の JPEG 推奨）
npm run render -- --comp ToolThumbnail --props sample/props-imozuru.json --out out/imozuru_thumbnail.jpg
npm run render -- --comp ToolShortsThumbnail --props sample/props-imozuru.json --out out/imozuru_shorts_thumbnail.jpg

# YouTube チャンネルバナー（2560x1440）
npx remotion still src/index.ts ChannelBanner out/channel_banner.jpg --image-format=jpeg --jpeg-quality=92
```

### 4. Google Colab で高速リモート書き出し（横長 16:9 ＋ 縦長 Shorts 一括対応）

Google Colab MCP 経由で **CPU High-RAM（8 vCPU / 50 GiB RAM）** の一時ランタイムを起動し、共有バンドルを 1 回だけアップロードして **16:9 本編と 9:16 ショート動画を同一ランタイム内で連続書き出し**できます。日本語フォント（`fonts-noto-cjk`）も自動導入され、完了・エラー・中断のいずれでも `finally` でランタイムを自動削除します。

```bash
# 推奨: 1回の Colab セッションで 16:9 本編 ＋ 9:16 ショート動画を一括書き出し（チャプターも自動出力）
npm run render:colab -- \
  --props sample/props-imozuru.json \
  --job ToolOverviewVideo:out/imozuru.mp4 \
  --job ToolShortsVideo:out/imozuru_shorts.mp4
```

- 認証は `COLAB_ACCESS_TOKEN`、`google-colab-cli` の OAuth2 認証情報、または ADC（`gcloud auth application-default login`）を自動参照します。
- 既定は `--variant cpu --shape auto`（`SHAPE_HIGHMEM` 優先 → 空きがなければ `SHAPE_STANDARD` へ自動フォールバック、最大 5 分間リトライ）。

Remotion Studio でブラウザプレビューする場合:

```bash
npm run studio
```

## 自動音声・BGM レビューフェーズ（再発防止ゲート）

レンダリング前・レンダリング後・YouTube アップロード前の 3 段階で `scripts/review-audio.mjs` が自動実行され、BGM のループ切れや意図しない無音区間（BGM 欠落）を検出してブロックします。

```bash
# BGM 素材の前後・内部無音チェック（ループ時の音切れ防止）
npm run review:audio -- --bgm public/media/bgm-theme.mp3

# 書き出し済み MP4 の BGM 欠落・無音区間・ラウドネスチェック
npm run review:audio -- --video out/e2e.mp4
```

- **BGM 素材チェック**: `-45 dB` 以下が `0.35s` 以上続く先頭・内部・末尾無音を検出します。
- **書き出し動画チェック**: 冒頭・末尾のフェード領域を除き、本編中の BGM 欠落・無音区間を `MM:SS.s` 単位で報告します。
- **BGM ダッキング方針**: `src/components/Bgm.tsx` はアクセント区間でも完全無音（`0`）にせず `25%` のダッキング下限を保ち、途切れ感を防止します。

## キャラクター表情差分・メディア差し込み

- **表情差分**: 白石 美咲（`normal` / `explain` / `playful` / `caution`）と高橋 翔太（`normal` / `thinking` / `surprised` / `sparkle`）の透過 PNG を `public/characters/` に収録しており、台本 JSON の `emotion` 指定で発話に同期して自動切替されます。
- **音声・動画ステージング**: `dialogue[].audioFile`・`scenes.opener.audioFile`・`omniVideo` にローカルパスを指定すると、`scripts/render.mjs` が `public/staged/` へステージングし、線形 RMS 正規化（`-15 dB` 目標）＋`ffprobe` 実尺計測で字幕・話者ハイライト・チャプターを完全同期します。

## ドキュメント・運用ルール

- [docs/youtube-guidelines.md](./docs/youtube-guidelines.md): チャンネル運営・タイトル・概要欄・タグ・サムネイル・バナーの標準ルール
- [docs/spec.md](./docs/spec.md): キャラクター設計、入力レポート対応表、`props.json` スキーマ、レンダリング・QA 仕様
- [AGENTS.md](./AGENTS.md): 動画制作・YouTube アップロード・チャンネル運用時の必須ルール
- [SECURITY.md](./SECURITY.md): 脆弱性報告ポリシー、認証情報の管理方針、CI / CodeQL / Dependabot / Biome による保護構成

## License

MIT License — see [LICENSE](./LICENSE) for details.
