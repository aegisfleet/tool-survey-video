# tool-survey-video

[aegisfleet/tool-survey-report](https://github.com/aegisfleet/tool-survey-report) のツール調査レポート（Markdown）を入力として、**16:9 横長の YouTube 向け解説・ハウツー動画**を [Remotion](https://www.remotion.dev/) で再現性高く生成するためのリポジトリです。

> **Status**: プロトタイプ実装済み（`v0.1.0`）。`sample/imozuru.md` を使った 7 章構成（冒頭キャラクター紹介付き・スコア非掲載）の動画・サムネイル・YouTube チャプターの書き出し、および Gemini Omni の OP/ED 動画差し込みに対応しています。

## コンセプト

- **レポートを渡せば再現できる構成**: `_reports/*.md`（例: `imozuru.md`）の YAML frontmatter と構造化セクションを `props.json` へ変換し、テンプレートに流し込むだけで動画本体・YouTube サムネイル・概要欄用チャプターを一括生成します。
- **ツールの内容にフォーカス**: 調査時点の数値スコアは掲載せず、ツールの仕組み・できること・強みと注意点（Pros / Cons）・導入手順に絞って、時間が経っても色あせにくい構成にしています。
- **2人の掛け合い形式**: 「**頼れる美人上司（白石 美咲 / 28歳）× ポテンシャルの高い天然新人（高橋 翔太 / 24歳）**」の掛け合いで進行し、冒頭のキャラクター紹介から自然なテンポで届けます。
- **Gemini Omni OP/ED 対応**: オープニング（Chapter 1〜2）とエンディング（Chapter 7）の背景に Gemini Omni 等で生成した MP4 動画をそのまま合成できます（未指定時はテックグリッド背景へ自動フォールバック）。

## 動画仕様（標準ターゲット）

| 項目 | 仕様 |
| :--- | :--- |
| 解像度 / FPS | `1920 × 1080`（16:9 横長）/ `30 fps` |
| 推奨尺 | **約 3〜4 分**（本番運用の標準尺。テンポよく要点と使い分けを伝える構成） |
| ナレーション | 2人掛け合い（**キャラ別・セリフ単位の単一話者生成**＋線形 RMS 音量正規化（`-16 dB` 目標・短尺安全＋自動品質ゲート）＋`ffprobe` 実尺による1フレーム単位の字幕・話者同期） |
| 出力物 | MP4 動画本体、16:9 サムネイル PNG、YouTube 概要欄用チャプター（`.chapters.txt`） |

### 標準 7 章構成

1. **オープニング・キャラ紹介（Intro）**: 白石 美咲 × 高橋 翔太のプロフィールと役割をコンパクトに紹介（Gemini Omni OP 動画対応）
2. **概要・結論（Hook）**: 「何ができるツール？」→ 一言で結論、OSS / 料金と主要ハイライト 3 点を先出し
3. **課題と流れ（Problem & Flow）**: 従来の困りごとを新人くんが代弁 → 利用フローをステップ表示
4. **主要機能と仕組み（Features）**: 主要機能 3 選をカード表示＋仕組みを噛み砕いて説明
5. **クイックスタート（Quickstart）**: 前提条件とインストール手順をターミナル風 UI で視覚化
6. **強みと注意点（Pros / Cons）**: 強み・メリットと注意点・関連ツールを整理（数値スコア非掲載）
7. **まとめ・レポート案内（Closing）**: 使い分けの総評と、詳細レポートへの導線（Gemini Omni ED 動画対応）

## クイックスタート

### 1. セットアップ

Node.js 18+ および `ffmpeg` / `ffprobe` が必要です。

```bash
npm install
npm run typecheck
```

### 2. レポートから `props.json` を生成

```bash
npm run parse -- --in sample/imozuru.md --out sample/props-imozuru.json
```

### 3. 動画・サムネイルをレンダリング

```bash
# フルHD動画（1920x1080）＋ YouTubeチャプター書き出し
npm run render -- --comp ToolOverviewVideo --props sample/props-imozuru.json --out out/imozuru.mp4

# 確認用の軽量プレビュー（960x540 / 0.5xスケール）
npm run render -- --comp ToolOverviewVideo --props sample/props-imozuru.json --out out/imozuru_preview.mp4 --preview

# YouTube用サムネイル（1920x1080 PNG）
npm run render -- --comp ToolThumbnail --props sample/props-imozuru.json --out out/imozuru_thumbnail.png

# 9:16 ショート動画（本編セリフは既定 1.10x 自動テンポアップ・ピッチ維持、`--shorts-tempo 1.0` で等速）
npm run render -- --comp ToolShortsVideo --props sample/props-imozuru.json --out out/imozuru_shorts.mp4

# 9:16 Shorts SafeZone QA チェック静止画（上部108px・右端92px・下部330pxのUI被り領域を可視化）
npm run render -- --comp SafeZoneShorts --props sample/props-imozuru.json --out out/safezone_qa.png --frame 150
```

### 4. Google Colab で高速リモート書き出し（横長 16:9 ＋ 縦長 Shorts 一括対応）

低スペックな VM やローカル端末ではフルHD書き出しに時間がかかるため、Google Colab MCP 経由で **CPU High-RAM（8 vCPU / 50 GiB RAM）** の一時ランタイムを起動し、共有バンドルを1回だけアップロードして **16:9 本編と 9:16 ショート動画を同一ランタイム内で連続書き出し**できます。書き出し完了・エラー・中断（`SIGINT`/`SIGTERM`）のいずれの場合も `finally` でランタイムを自動削除します。

```bash
# 推奨: 1回の Colab セッションで 16:9 本編 ＋ 9:16 ショート動画を一括書き出し（チャプターも自動出力）
npm run render:colab -- \
  --props sample/props-imozuru.json \
  --job ToolOverviewVideo:out/imozuru.mp4 \
  --job ToolShortsVideo:out/imozuru_shorts.mp4

# 単一コンポジション書き出し
npm run render:colab -- \
  --comp ToolShortsVideo \
  --props sample/props-imozuru.json \
  --out out/imozuru_shorts.mp4
```

- 認証は `COLAB_ACCESS_TOKEN`、`google-colab-cli` の OAuth2 認証情報、または ADC（`gcloud auth application-default login`）を自動参照します（長時間実行中の 401 トークン失効時も自動リフレッシュ対応）。
- 既定は `--variant cpu --shape auto`（`SHAPE_HIGHMEM` 優先 → 空きがなければ `SHAPE_STANDARD` へ自動フォールバック、最大 5 分間リトライ）。GPU を試す場合は `--variant gpu --accel T4` 等を指定できます。

Remotion Studio でブラウザプレビューする場合:

```bash
npm run studio
```

## 自動音声・BGM レビューフェーズ（再発防止ゲート）

レンダリング前・レンダリング後・YouTube アップロード前の3段階で `scripts/review-audio.mjs` が自動実行され、BGM のループ切れや意図しない無音区間（BGM 欠落）を検出してブロックします。

```bash
# BGM 素材の前後・内部無音チェック（ループ時の音切れ防止）
npm run review:audio -- --bgm public/media/bgm-theme.mp3

# 書き出し済み MP4 の BGM 欠落・無音区間・ラウドネスチェック
npm run review:audio -- --video out/aws_emulator.mp4
```

- **BGM 素材チェック**: `-45 dB` 以下が `0.35s` 以上続く先頭・内部・末尾無音を検出します。
- **書き出し動画チェック**: 冒頭・末尾のフェード領域を除き、本編中に `-35 dB` 以下が `0.35s` 以上続く BGM 欠落・無音区間を `MM:SS.s` 単位で報告し、エラー終了します。
- **BGM ダッキング方針**: `src/components/Bgm.tsx` はアクセント区間でも完全無音（`0`）にせず `25%` のダッキング下限を保つため、効果音だけになって BGM が途切れたように聞こえる現象を防止します。

## Gemini Omni 動画（OP / ED）と音声の差し込み

`props.json` の `scenes.intro.omniVideo` / `scenes.hook.omniVideo` / `scenes.closing.omniVideo` や `audio.narrationSegments` にローカルファイルパスを指定すると、`scripts/render.mjs` が自動的に `public/staged/` へステージングして合成します。

- `omniVideo` は `<OffthreadVideo muted>` で背景レイヤーに合成されます（未指定時はアニメーション付きダーク背景へ自動フォールバック）。
- 各シーンの `dialogue[].audioFile` にキャラクター別の単一話者音声（WAV/MP3）を指定すると、`scripts/render.mjs` が自動的に 線形 RMS ゲイン（`-16 dB` 目標）＋ピークリミッターで音量正規化・自動品質チェックしたうえで `ffprobe` で実尺を計測し、字幕・話者ハイライト・動画全体のフレーム数・`.chapters.txt` を完全同期します（`characters.*.ttsVoice` / `ttsStyle` に固定スタイルを定義）。従来の章単位 `audio.narrationSegments` 指定にもフォールバック対応しています。

## ドキュメント

- [docs/spec.md](./docs/spec.md): キャラクター設計、入力レポート対応表、`props.json` スキーマ、レンダリング・QA 方針の詳細
- [docs/youtube-guidelines.md](./docs/youtube-guidelines.md): YouTube タイトル・概要欄・タグ・サムネイル運用ルール（`scripts/upload-youtube.mjs` が自動検証）
- [AGENTS.md](./AGENTS.md): 動画生成・YouTube アップロード時の必須ルール

## ロードマップ

- [x] コンセプト・尺・キャラクター方針の整理と設計ドキュメント作成
- [x] `imozuru.md` を使った 16:9 Remotion プロトタイプ実装（動画＋サムネイル）
- [x] Markdown → `props.json` / YouTube チャプター生成スクリプト実装
- [x] 2話者 TTS 音声・BGM・Gemini Omni OP/ED 動画連携（`scripts/render.mjs`）整備
- [x] 冒頭キャラクター紹介シーン追加＆スコア非掲載（ツール内容フォーカス）化
- [x] セリフ単位の単一話者音声生成（美咲=`Leda` / 翔太=`Puck`）・固定スタイル定義・自動ラウドネス正規化・字幕完全同期
- [x] キャラクター前面レイアウトのサムネイル量産テンプレート実装
- [x] YouTube Data API v3 アップロード自動化（`scripts/upload-youtube.mjs`）
- [x] 宣言的スライドフォーカス制御＆レンダリング前 `props.json` バリデーション（`scripts/validate-props.mjs`）
- [x] 本番標準尺（約 3〜4 分）での運用構成の確立
- [x] エンタメ性・視聴維持アップ演出（キネティック字幕・ShineSweep・MicroShake・タイプライターコマンド・Sparkle・キャラ待機モーション・チャプター遷移・Shorts 1.10x 自動テンポ・SafeZoneShorts QA）
- [ ] レポート内 Mermaid 図の自動 SVG レンダリング＆スライド埋め込み対応
- [ ] 本番標準尺（約 3〜4 分）ナレーション台本生成の完全自動化

## License

MIT License — see [LICENSE](./LICENSE) for details.

## キャラクター表情差分
- 白石 美咲（`normal` / `explain` / `playful` / `caution`）と高橋 翔太（`normal` / `thinking` / `surprised` / `sparkle`）の透過PNG表情差分を `public/characters/` に収録しています。
- 台本 JSON の各セリフに `emotion` を指定するだけで、発話に同期して表情が自動で切り替わります。
