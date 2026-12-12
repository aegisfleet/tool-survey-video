# tool-survey-video 設計仕様書

`tool-survey-report` の Markdown レポートから、16:9 横長の YouTube 向けハウツー動画を再現可能に生成するための設計仕様です。

---

## 1. 運用前提と役割分担

- **公開先**: YouTube にそのまま公開し、`tool-survey-report` 側の各レポート記事に YouTube リンク／埋め込みを掲載する。
- **役割分担**:
  - **動画（約 5 分）**: ツールの概要、解決する課題、主要機能、導入イメージ、正直な評価（Pros / Cons）を 2 人の掛け合いで直感的に伝える。
  - **レポート記事**: 18 セクションの網羅情報、星取表の細部、コピペ用コマンド、最新アップデート履歴を担う。
- **YouTube 最適化**:
  - 各章（45〜75 秒）の開始時刻を `timing.ts` から算出し、YouTube 概要欄用のチャプター一覧（`00:00 ...`）を自動出力する。
  - 動画と同じ `props.json` から 16:9 サムネイル（`<Still>`）も書き出せるようにする。

---

## 2. キャラクター設計（差し替え可能な設定構造）

デフォルトペアは「**頼れる美人上司 × ポテンシャルの高い天然新人**」を採用しつつ、Remotion 側では `characters` 設定として外出しし、立ち絵・名前・テーマカラー・音声設定を差し替え可能にする。

| 役割 | キャラクター設定 | 性格・得意分野 | 口癖・トーク指針 |
| :--- | :--- | :--- | :--- |
| **解説・進行役（女性上司）** | **白石 美咲（しらいし みさき）** / 28歳<br>落ち着いたブラウンのセミロング | しっかり者、面倒見が良い、少しお茶目。<br>得意：ITツール全般、効率化、問題解決 | 口癖：**「そこは押さえておきましょう！」**<br>知的で温かみのあるトーン。強みだけでなく注意点（Cons）も的確に伝え、後輩の吸収力をさりげなく褒める |
| **視聴者目線・質問役（男性新人）** | **高橋 翔太（たかはし しょうた）** / 24歳<br>少し無造作な黒髪 | 素直、優秀、好奇心旺盛。<br>得意：吸収力、応用力、実践 | 口癖：**「えっ、そんなこともできるんですか？」**<br>視聴者の疑問をテンポよく代弁し、話を聞いた直後に実践的な使い分けへ応用する |

- **台本ペース目安**: 2 人掛け合いの場合、**1 分あたり 250〜300 文字**（5 分で 1,300〜1,500 文字前後）。
- **音声エンジン**: Gemini TTS（2 話者対話モード：`美咲 = Kore` / `翔太 = Puck`）を標準想定としつつ、シーン単位の WAV / MP3 ファイルを渡せば任意の TTS（VOICEVOX 等）でもそのままレンダリングできる設計にする。

---

## 3. 入力レポートと動画セクションの対応

参照モデル: [`aegisfleet/tool-survey-report/_reports/imozuru.md`](https://raw.githubusercontent.com/aegisfleet/tool-survey-report/main/_reports/imozuru.md)

| 動画チャプター | 目安尺 | 参照するレポート要素 | 主な画面表現 |
| :--- | :--- | :--- | :--- |
| 1. フック & 結論 | 30s | frontmatter (`tool_name`, `tool_reading`, `category`, `description`, `quick_summary`, `evaluation.score`) | タイトルカード、OSS/無料/スコアバッジ、Gemini Omni OP 動画対応 |
| 2. 課題 & 利用フロー | 60s | セクション 2（目的と主な利用シーン）、2.1（Mermaid フロー図） | 課題ポイント＋利用フロー |
| 3. 主要機能 & 仕組み | 75s | セクション 3（主要機能）、4（動作原理・Mermaid 構成図） | 機能カード 3 選＋構成ポイント |
| 4. クイックスタート | 50s | セクション 5（前提条件・インストール手順） | ターミナル風コマンド表示＋前提条件チェック |
| 5. 評価 & 比較 | 55s | frontmatter (`evaluation.plus_points`, `minus_points`), セクション 17（類似ツール比較） | スコア表示、Pros/Cons 対比カード、関連ツール |
| 6. まとめ & 記事誘導 | 30s | frontmatter (`evaluation.summary`, `official_site`), セクション 18（総評） | 向いている人まとめ＋レポート記事・概要欄誘導 CTA、Gemini Omni ED 動画対応 |

---

## 4. `props.json` スキーマ

```json
{
  "meta": {
    "toolName": "imozuru",
    "toolReading": "イモヅル",
    "category": "エージェントスキル集",
    "developer": "MaryCache",
    "officialSite": "https://github.com/MaryCache/imozuru",
    "reportUrl": "https://tool-survey-report.example/reports/imozuru",
    "isOss": true,
    "hasFreePlan": true,
    "startingPrice": "無料",
    "score": 85
  },
  "characters": {
    "lead": {
      "name": "白石 美咲",
      "roleLabel": "解説・進行",
      "avatar": "characters/boss.png",
      "accentColor": "#6366F1"
    },
    "junior": {
      "name": "高橋 翔太",
      "roleLabel": "新人・質問役",
      "avatar": "characters/junior.png",
      "accentColor": "#0EA5E9"
    }
  }
}
```

---

## 5. レンダリングと品質検証の方針

- **実尺同期**: `ffprobe` で各 `narrationSegments` の秒数を計測し、Remotion の各 `<Sequence>` フレーム長を自動計算する。
- **チャプター出力**: 計算した各シーンの開始フレームから YouTube 概要欄用のタイムスタンプ（`.chapters.txt`）を同時出力する。
- **スマホ視認性**: 16:9 画面をスマートフォン縦持ちで視聴しても読めるよう、字幕 `42px`・スライド本文 `30〜34px`・見出し `54px` 以上を標準とする。
- **プレビュー対応**: 確認用には `--preview`（`960 × 540` の半解像度）で高速レンダリングし、本番書き出しのみ `1920 × 1080` で出力する。
