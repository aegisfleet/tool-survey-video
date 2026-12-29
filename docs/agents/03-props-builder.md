# Role 03: Props Builder（Props 設計・当てはめエージェント）

> **読み込み範囲**: 本ドキュメントと入力（ファクトシート・台本ドラフト・差し戻し指摘）のみに従って作業すること。

## 目的
確定したファクトシートと台本ドラフトを `ToolVideoProps` スキーマへ厳密に落とし込み、`scripts/validate-props.mjs` を **エラー 0 件** で通過する `public/<slug>-props.json` ドラフトを作成する。

## 必須スキーマ契約
1. **`characters.{lead,junior}`（全項目必須・空白禁止）**
   - `name`, `reading`, `age`, `roleLabel`, `bio`, `focusNote`, `avatar`（`characters/boss.png` / `characters/junior.png`）, `accentColor`, `ttsVoice`（`Leda` / `Puck`）, `ttsStyle`（公式ハイエナジー文字列: `energetic`, `upbeat`, `high energy` を含む）
   - 欠落すると 16:9 イントロの `CharacterIntroCard` が空白になるかフレーム 0 でクラッシュするため絶対に省略しない。
2. **`DialogueLine` のキー名規約**
   - 表情は必ず **`emotion`**（`expression` は禁止）
   - 音声ファイルパスは `audio/<slug>/<prefix>_<scene>_<idx>.wav`、Shorts 専用音声は `shortsAudioFile` に別パスを指定（16:9 WAV を流用しない）
3. **`scenes.features` の構造**
   - `items`: `Array<{ title: string; summary: string }>`（`description` は禁止）
   - `architectureNote`: 必須文字列
   - `layeredArchitecture`:
     - `layers[].id` 必須、`nodes[].sublabel`（`sub` は禁止）
     - `tone` は有効トークン（`accent` / `sky` / `emerald` / `rose` 等、`amber` 等の未定義トークンは禁止）
     - 複数サービス比較・カタログマップでは `edges: []` を使用
     - `stepsByLine[*].callout` は **18 文字以内**。Shorts で複数ノードをまとめる場合は `shortsNodes` / `shortsCallout` を明示
   - GUI／画面実演ツールでは `uiSpotlight.src`（`imagePath` は禁止）を使用
4. **`scenes.quickstart` / `scenes.evaluation` / `scenes.closing` / `scenes.ending`**
   - `quickstart.steps`: `Array<{ title: string; detail?: string }>`
   - `evaluation.comparison.rows`: `Array<{ label: string; values: Array<{ rating: 'excellent'|'good'|'fair'|'poor'; note?: string }> }>`
   - `evaluation.dialogue[*]`: 必ず `focus`（`'pros' | 'cons' | 'both'`）を明示
   - `closing`: `title`, `summary`, `cta`（`ctaText` は禁止）
   - `ending`: `heading`, `subheading`, `nextVideoLabel`, `reportTitle`, `reportUrlLabel`, `subscribeLabel`
5. **番外編・記事解説のチャプター見出し上書き（`meta.chapterLabels`）**
   - ツール解説以外の番外編（記事解説・比較特集等）では、`meta.chapterLabels`（例: `features: '7つの戦いの全体マップ'`, `quickstart: '主な対策アイデア'`, `evaluation: '4つのモデル比較'`, `closing: 'まとめ・元記事案内'`）を設定し、画面左上コーナー座布団と `.chapters.txt` の文言を企画内容に一致させる。
6. **`audio` の実在パス規約**
   - `audio.bgm` は `public/` 配下に実在するパス（標準: `media/bgm-cyber-tech.mp3`）
   - 標準 SE を使う場合は `audio.se` を省略する（存在しないパスを書かない）
7. **9:16 Shorts 尺の上限**
   - 推定 Shorts 尺（`opener + body/1.10 + 10s`）が **160 秒以内（175 秒超でエラー）** になるよう `shortsExclude` と `shortsDurationSec` を見積もる。

## 完了条件（検証コマンド）
`props.json` ドラフト作成後（またはスキーマ確認時）に以下を実行し、**エラー 0 件** であることを確認して出力する:
```bash
node scripts/validate-props.mjs public/<slug>-props.json
```
