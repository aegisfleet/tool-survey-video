# tool-survey-video 設計仕様書

YouTube チャンネル **[ポちのツール情報紹介チャンネル（@pochitools）](https://youtube.com/@pochitools)** を運営するための動画・クリエイティブ制作仕様です。`tool-survey-report` の Markdown レポートから、16:9 通常解説動画・9:16 YouTube Shorts・サムネイル・チャンネルバナーを再現可能に生成します。

---

## 1. 運用前提と役割分担

- **公開先**: [ポちのツール情報紹介チャンネル（`https://youtube.com/@pochitools`）](https://youtube.com/@pochitools) に公開し、`tool-survey-report` 側の各レポート記事に YouTube リンク／埋め込みを掲載する。
- **役割分担**:
  - **動画（約 3〜4 分）**: ツールの概要、解決する課題、主要機能、導入イメージ、強みと注意点（Pros / Cons）を 2 人の掛け合いで直感的に伝える。**調査時点の数値スコアは掲載せず、ツール自体の機能・特徴にフォーカスする。**
  - **レポート記事**: 18 セクションの網羅情報、星取表の細部、コピペ用コマンド、最新アップデート履歴を担う。
- **YouTube 最適化**:
  - 各章の開始時刻を `timing.ts` から算出し、YouTube 概要欄用のチャプター一覧（`00:00 ...`）を自動出力する。
  - 動画と同じ `props.json` から 16:9 / 9:16 サムネイル（`ToolThumbnail` / `ToolShortsThumbnail`）および 2560×1440 チャンネルバナー（`ChannelBanner`）を書き出せるようにする。

---

## 2. キャラクター設計（差し替え可能な設定構造）

デフォルトペアは「**頼れる美人上司 × ポテンシャルの高い天然新人**」を採用しつつ、Remotion 側では `characters` 設定として外出しし、立ち絵・名前・プロフィール・テーマカラー・音声設定を差し替え可能にする。

| 役割 | キャラクター設定 | 性格・得意分野 | 口癖・トーク指針 |
| :--- | :--- | :--- | :--- |
| **解説・進行役（女性上司）** | **白石 美咲（しらいし みさき）** / 28歳<br>落ち着いたブラウンのセミロング | しっかり者、面倒見が良い、少しお茶目。<br>得意：ITツール全般、効率化、問題解決 | 担当スタンス：**仕組み・比較・注意点まで全体像を整理**<br>知的で温かみのあるトーン。強みだけでなく注意点（Cons）も的確に伝え、後輩の吸収力をさりげなく褒める |
| **視聴者目線・質問役（男性新人）** | **高橋 翔太（たかはし しょうた）** / 24歳<br>少し無造作な黒髪 | 素直、優秀、好奇心旺盛。<br>得意：吸収力、応用力、実践 | 担当スタンス：**料金・対応環境・導入前の疑問を代弁**<br>視聴者の疑問をテンポよく代弁し、話を聞いた直後に実践的な使い分けへ応用する |

- **台本ペース目安**: 2 人掛け合いの場合、**1 分あたり 250〜300 文字**（3〜4 分で 850〜1,150 文字前後）。
- **音声エンジンと声質統一ルール**: 2話者同時生成による男女声の混在・入れ替わりを防ぐため、**キャラクター別・セリフ単位の単一話者生成**を標準とする。各キャラクターに固定の `ttsVoice` と `ttsStyle`（`美咲 = Leda`：若くて元気のある女性上司 / `翔太 = Puck`：明るく好奇心旺盛な新人男性）を `props.json` へ定義し、全セリフで同一スタイルを渡す。さらに `scripts/render.mjs` 側で各クリップを短尺（3秒未満）でも音量崩壊しない線形 RMS ゲイン（目標 `-16 dB`）＋ピークリミッター（`-1.0 dBFS` 上限）で自動正規化し、正規化後に `-26 dB` 未満の異常クリップがあれば自動停止する品質ゲートを通したうえで、セリフ間に一定のポーズ（標準 `0.28s`）を挟んで結合する。任意の TTS（VOICEVOX 等）で生成したセリフ単位 WAV/MP3 もそのまま流し込める。

---

## 3. 入力レポートと動画セクションの対応（全 7 章）

参照モデル: [`aegisfleet/tool-survey-report/_reports/imozuru.md`](https://raw.githubusercontent.com/aegisfleet/tool-survey-report/main/_reports/imozuru.md)

| 動画チャプター | 目安尺 | 参照するレポート要素 | 主な画面表現 |
| :--- | :--- | :--- | :--- |
| 1. オープニング・キャラ紹介 | 15〜20s | `characters` プロフィール設定 | 白石 美咲・高橋 翔太のプロフィールカード、口癖紹介、Gemini Omni OP 動画対応 |
| 2. 概要・結論 | 30s | frontmatter (`tool_name`, `tool_reading`, `category`, `description`, `quick_summary`, `is_oss`, `starting_price`) | タイトルカード、OSS/料金バッジ、主要ハイライト 3 点、Gemini Omni OP 動画対応 |
| 3. 課題と流れ | 60s | セクション 2（目的と主な利用シーン）、2.1（Mermaid フロー図） | 課題ポイント＋利用フロー |
| 4. 主要機能と仕組み | 75s | セクション 3（主要機能）、4（動作原理・Mermaid 構成図） | 機能カード 3 選＋構成ポイント |
| 5. クイックスタート | 50s | セクション 5（前提条件・インストール手順） | ターミナル風コマンド表示＋前提条件チェック |
| 6. 強みと注意点（Pros/Cons） | 55s | frontmatter (`evaluation.plus_points`, `minus_points` の理由テキスト), セクション 17（類似ツール比較） | 数値スコアなしの Pros / Cons 対比カード＋関連ツール一覧 |
| 7. まとめ・レポート案内 | 30s | frontmatter (`evaluation.summary`, `official_site`), セクション 18（総評） | 使い分けまとめ＋レポート記事・概要欄誘導 CTA、Gemini Omni ED 動画対応 |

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
    "startingPrice": "無料"
  },
  "characters": {
    "lead": {
      "name": "白石 美咲",
      "reading": "しらいし みさき",
      "age": "28歳",
      "roleLabel": "解説・進行",
      "bio": "ITツール全般・効率化・問題解決が得意な、しっかり者で面倒見の良い頼れる先輩上司。",
      "focusNote": "仕組み・比較・注意点まで全体像を整理",
      "avatar": "characters/boss.png",
      "accentColor": "#6366F1"
    },
    "junior": {
      "name": "高橋 翔太",
      "reading": "たかはし しょうた",
      "age": "24歳",
      "roleLabel": "新人・質問役",
      "bio": "素直で好奇心旺盛なポテンシャル新人。視聴者目線の疑問から実践的な応用まで引き出す。",
      "focusNote": "料金・対応環境・導入前の疑問を代弁",
      "avatar": "characters/junior.png",
      "accentColor": "#0EA5E9"
    }
  }
}
```

---

## 5. レンダリングと品質検証の方針

- **実尺同期**: `ffprobe` で各セリフ `dialogue[].audioFile`（またはフォールバックの `narrationSegments`）の秒数を計測し、Remotion の各 `<Sequence>`・字幕・アクティブ話者ハイライトを1フレーム単位で同期する。
- **チャプター出力**: 計算した各シーンの開始フレームから YouTube 概要欄用のタイムスタンプ（`.chapters.txt`）を同時出力する。
- **スマホ視認性**: 16:9 画面をスマートフォン縦持ちで視聴しても読めるよう、字幕 `42px`・スライド本文 `30〜34px`・見出し `54px` 以上を標準とする。
- **プレビュー対応**: 確認用には `--preview`（`960 × 540` の半解像度）で高速レンダリングし、本番書き出しのみ `1920 × 1080` で出力する。

## キャラクター表情差分（`avatars` / `emotion`）
- `characters.lead.avatars` / `characters.junior.avatars` に表情キーごとの透過PNG（`960x960` RGBA）を登録可能。
  - 白石 美咲: `normal` / `explain` / `playful` / `caution`
  - 高橋 翔太: `normal` / `thinking` / `surprised` / `sparkle`
- 各セリフ（`DialogueLine`）に `emotion` を指定すると、発話中のキャラクター立ち絵が自動切り替えされる（未指定・未定義キーは `normal` または `avatar` にフォールバック）。
