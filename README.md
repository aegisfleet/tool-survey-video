# tool-survey-video

[aegisfleet/tool-survey-report](https://github.com/aegisfleet/tool-survey-report) のツール調査レポート（Markdown）を入力として、**16:9 横長の YouTube 向け解説・ハウツー動画**を [Remotion](https://www.remotion.dev/) で再現性高く生成するためのリポジトリです。

> **Status**: プロトタイプ実装済み（`v0.1.0`）。`sample/imozuru.md` を使った 6 章構成の動画・サムネイル・YouTube チャプターの書き出し、および Gemini Omni の OP/ED 動画差し込みに対応しています。

## コンセプト

- **レポートを渡せば再現できる構成**: `_reports/*.md`（例: `imozuru.md`）の YAML frontmatter と構造化セクションを `props.json` へ変換し、テンプレートに流し込むだけで動画本体・YouTube サムネイル・概要欄用チャプターを一括生成します。
- **YouTube × 調査レポートサイトの相互連携**: コピペ用コマンドや網羅比較表はサイト記事に任せ、動画は「全体像の把握・強みと弱みの腹落ち・導入イメージの理解」に集中します。
- **2人の掛け合い形式**: 「**頼れる美人上司（白石 美咲 / 28歳）× ポテンシャルの高い天然新人（高橋 翔太 / 24歳）**」の掛け合いで進行し、客観的な評価（Pros / Cons や注意点）を聞きやすく、記憶に残るテンポで届けます。
- **Gemini Omni OP/ED 対応**: 掴み（Chapter 1）とエンディング（Chapter 6）の背景に Gemini Omni 等で生成した MP4 動画をそのまま合成できます（未指定時はテックグリッド背景へ自動フォールバック）。

## 動画仕様（標準ターゲット）

| 項目 | 仕様 |
| :--- | :--- |
| 解像度 / FPS | `1920 × 1080`（16:9 横長）/ `30 fps` |
| 推奨尺 | **約 5 分（4〜7 分）** ※ハンズオン特化回でも上限 8〜10 分 |
| ナレーション | 2人掛け合い（シーン別に分割生成し、`ffprobe` で実尺に合わせてフレーム数を自動同期） |
| 出力物 | MP4 動画本体、16:9 サムネイル PNG、YouTube 概要欄用チャプター（`.chapters.txt`） |

### 標準 6 章構成

1. **概要・結論（Hook）**: 「何ができるツール？」→ 一言で結論、OSS / 無料枠 / 評価スコアを先出し（Gemini Omni OP 動画対応）
2. **課題と流れ（Problem & Flow）**: 従来の困りごとを新人くんが代弁 → 利用フローをステップ表示
3. **主要機能と仕組み（Features）**: 主要機能 3 選をカード表示＋仕組みを噛み砕いて説明
4. **クイックスタート（Quickstart）**: 前提条件とインストール手順をターミナル風 UI で視覚化
5. **本音の評価（Evaluation）**: スコア内訳・加点/減点ポイント・Pros / Cons を整理
6. **まとめ・レポート案内（Closing）**: 向いている人の総評と、詳細レポートへの導線（Gemini Omni ED 動画対応）

## クイックスタート

### 1. セットアップ

Node.js 18+ および `ffmpeg` / `ffprobe` が必要です。

```bash
npm install
npm run typecheck
```

### 2. レポートから `props.json` を生成

```bash
npm run parse -- --input sample/imozuru.md --output sample/props-imozuru.json
```

### 3. 動画・サムネイルをレンダリング

```bash
# フルHD動画（1920x1080）＋ YouTubeチャプター書き出し
npm run render -- --props sample/props-imozuru.json --out out/imozuru.mp4

# 確認用の軽量プレビュー（960x540 / 0.5xスケール）
npm run render -- --props sample/props-imozuru.json --out out/imozuru_preview.mp4 --preview

# YouTube用サムネイル（1920x1080 PNG）
npm run render -- --comp ToolThumbnail --props sample/props-imozuru.json --out out/imozuru_thumbnail.png
```

Remotion Studio でブラウザプレビューする場合:

```bash
npm run studio
```

## Gemini Omni 動画（OP / ED）と音声の差し込み

`props.json` の各シーンにローカルの音声ファイル（WAV/MP3）や Gemini Omni 動画（MP4）のパスを指定すると、`scripts/render.mjs` が自動的に `public/staged/` へステージングして合成します。

```json
{
  "scenes": {
    "hook": {
      "audio": "/path/to/ch01_hook.wav",
      "omniVideo": "/path/to/op_omni.mp4"
    },
    "closing": {
      "audio": "/path/to/ch06_closing.wav",
      "omniVideo": "/path/to/ed_omni.mp4"
    }
  }
}
```

- `omniVideo` は `<OffthreadVideo muted>` で背景レイヤーに合成されます（未指定時はアニメーション付きダーク背景へ自動フォールバック）。
- `audio` を指定すると `ffprobe` で各章の実尺を取得し、動画全体のフレーム数と `.chapters.txt` のタイムスタンプを自動計算します。

## ドキュメント

- [docs/spec.md](./docs/spec.md): キャラクター設計、入力レポート対応表、`props.json` スキーマ、レンダリング・QA 方針の詳細

## ロードマップ

- [x] コンセプト・尺・キャラクター方針の整理と設計ドキュメント作成
- [x] `imozuru.md` を使った 16:9 Remotion プロトタイプ実装（動画＋サムネイル）
- [x] Markdown → `props.json` / YouTube チャプター生成スクリプト実装
- [x] 2話者 TTS 音声・BGM・Gemini Omni OP/ED 動画連携（`scripts/render.mjs`）整備
- [ ] レポート内 Mermaid 図の自動 SVG レンダリング＆スライド埋め込み対応
- [ ] フル尺（約 5 分）ナレーション台本生成の自動化

## License

MIT License — see [LICENSE](./LICENSE) for details.
