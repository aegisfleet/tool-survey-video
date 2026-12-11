# tool-survey-video 設計仕様書（Draft）

`tool-survey-report` の Markdown レポートから、16:9 横長の YouTube 向けハウツー動画を再現可能に生成するための設計メモです。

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

デフォルトペアは「**デキる女上司 × 等身大の新人くん**」を採用しつつ、Remotion 側では `characters` 設定として外出しし、立ち絵・名前・テーマカラー・音声設定を差し替え可能にする。

| 役割 | キャラクター像 | 話し方・トーンのガイドライン |
| :--- | :--- | :--- |
| **解説役（女上司）** | 仕事が速く要点整理が得意。面倒見が良く、たまに少し優しい | 知的で落ち着いたトーン。良い点だけでなく減点ポイント（Cons）もスパッと的確に伝える。キツすぎ・高圧的にならないよう配慮する |
| **聞き手（新人くん）** | コードは書けるし意欲もあるが、最新ツールが多すぎて追い切れていない等身大のエンジニア | 素直でテンポよく相槌・質問・ツッコミを入れる。視聴者が気になる疑問（「無料？」「落とし穴は？」）を代弁する |

- **台本ペース目安**: 2 人掛け合いの場合、**1 分あたり 250〜300 文字**（5 分で 1,300〜1,500 文字前後）。
- **音声エンジン**: Gemini TTS（2 話者対話モード）を標準想定としつつ、シーン単位の WAV / MP3 ファイルを渡せば任意の TTS（VOICEVOX 等）でもそのままレンダリングできる設計にする。

---

## 3. 入力レポートと動画セクションの対応

参照モデル: [`aegisfleet/tool-survey-report/_reports/imozuru.md`](https://raw.githubusercontent.com/aegisfleet/tool-survey-report/main/_reports/imozuru.md)

| 動画チャプター | 目安尺 | 参照するレポート要素 | 主な画面表現 |
| :--- | :--- | :--- | :--- |
| 1. フック & 結論 | 30s | frontmatter (`tool_name`, `tool_reading`, `category`, `description`, `quick_summary`, `evaluation.score`) | タイトルカード、OSS/無料/スコアバッジ |
| 2. 課題 & 利用フロー | 60s | セクション 2（目的と主な利用シーン）、2.1（Mermaid フロー図） | 課題ポイント＋フロー図（SVG/PNG） |
| 3. 主要機能 & 仕組み | 75s | セクション 3（主要機能）、4（動作原理・Mermaid 構成図） | 機能カード 3 選＋アーキテクチャ図 |
| 4. クイックスタート | 50s | セクション 5（前提条件・インストール手順） | ターミナル風コマンド表示＋前提条件チェック |
| 5. 評価 & 比較 | 55s | frontmatter (`evaluation.plus_points`, `minus_points`), セクション 17（類似ツール比較） | スコアゲージ、Pros/Cons 対比カード、比較ハイライト |
| 6. まとめ & 記事誘導 | 30s | frontmatter (`evaluation.summary`, `official_site`), セクション 18（総評） | 向いている人まとめ＋レポート記事・概要欄誘導 CTA |

---

## 4. `props.json` スキーマ案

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
      "name": "上司",
      "avatar": "characters/boss.png",
      "accentColor": "#4F46E5"
    },
    "junior": {
      "name": "新人",
      "avatar": "characters/junior.png",
      "accentColor": "#0EA5E9"
    }
  },
  "scenes": {
    "hook": {
      "headline": "AIリサーチの『浅い要約』を終わらせるスキル集",
      "highlights": ["MIT OSS / 完全無料", "原文の行番号照合", "評価 85点"]
    },
    "problem": {
      "painPoints": ["検索上位だけの浅い要約", "二次資料の孫引きとハルシネーション"],
      "flowDiagram": "diagrams/flow.png"
    },
    "features": [
      { "title": "3段階ギア構成", "summary": "Gear 1〜3 で軽調査から監査統合まで自動昇格" },
      { "title": "要約禁止＆行番号照合", "summary": "原文に一字一句ない引用はHTML生成を停止" },
      { "title": "相棒スキル imogui", "summary": "台帳・数値検算・4問盲検で洞察を統合" }
    ],
    "quickstart": {
      "prerequisites": ["Python 3.10+（標準ライブラリのみ）", "APIキー不要"],
      "commands": [
        "npx skills add MaryCache/imozuru"
      ]
    },
    "evaluation": {
      "score": 85,
      "pros": ["一次資料の機械照合による高い信頼性", "標準ライブラリのみで依存ゼロ"],
      "cons": ["深い探索ではトークン消費と実行時間が増えやすい", "Paywall資料は手動取り込みが必要"],
      "relatedTools": ["Claude Code", "Codex CLI", "Antigravity CLI"]
    },
    "closing": {
      "summary": "一次資料ベースで厳密な技術調査をしたい開発者・リサーチャーに最適",
      "cta": "詳しい比較表と導入コマンドは概要欄のレポートから"
    }
  },
  "audio": {
    "bgm": "bgm-theme.mp3",
    "narrationSegments": [
      "audio/01-hook.wav",
      "audio/02-problem.wav",
      "audio/03-features.wav",
      "audio/04-quickstart.wav",
      "audio/05-evaluation.wav",
      "audio/06-closing.wav"
    ]
  }
}
```

---

## 5. レンダリングと品質検証の方針

- **実尺同期**: `ffprobe` で各 `narrationSegments` の秒数を計測し、Remotion の各 `<Sequence>` フレーム長を自動計算する。
- **チャプター出力**: 計算した各シーンの開始フレームから YouTube 概要欄用のタイムスタンプ（`chapters.txt`）を同時出力する。
- **オーディオ品質**: 書き出し後に `ffmpeg` の `ebur128` フィルタで統合ラウドネス（目標目安 `-16 〜 -14 LUFS` 付近、下限警告あり）を自動チェックする。
- **プレビュー対応**: 確認用には `--preview`（`960 × 540` の半解像度）で高速レンダリングし、本番書き出しのみ `1920 × 1080` で出力する。
