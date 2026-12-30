# trending日次ダイジェスト動画（TrendingDailyVideo）

`tool-survey-report` の `_trending/YYYY-MM-DD.md`（日次トレンド記事）を、潮見巡（しおみめぐる）×トレボの掛け合いで解説する日次シリーズ。単体ツールの深掘り動画（白石美咲×高橋翔太）とは別シリーズとして、同じチャンネル内で再生リストとタイトル形式を分けて運用する。

## 構成

- 1920×1080 / 30fps、3分弱。30秒サマリー→緊急セキュリティ（該当者と対策中心）→メジャーリリース→注目ツール→総評。
- 全トピックは読まず、各セクション2〜3件に絞る。台本は記事の範囲内に留め、断定を強めない。概要欄に記事リンクを置く。
- キャラクター: 潮見巡（`public/characters/meguru-*.png`）×トレボ（`public/characters/trebo-*.png`）。表情は normal / explain / playful / caution。切り抜きは統一幅の白いステッカーフチ付き（元画像のフチは削って付け直す）。
- 配色は巡のコーラル（`#FF6B4A`）×トレボのティール（`#14B8A6`、補色方向）。トレボのデザイン色と吹き出し（話者アクセント）色はティールで揃える。
- 声はMuse TTS（速度112）。潮見巡は「おちゃめなグミ」`avocado_v2:vd5007_ja_jp_34cb081f`、トレボは「温厚な掛け軸」`avocado_v2:vd9341_ja_jp_05e99074`（ロボット音声は使わない）。
- BGMは日次シリーズ専用の `public/media/bgm-future-pulse.mp3`（約170秒）。props の `audio.bgmLoopDurationSec` を168に設定し、動画尺内ではループさせず頭から再生する。

## props

日次生成propsは `public/trending-YYYY-MM-DD-props.json` に生成する（gitignore対象、コミットしない）。日付・タイトル・characters・sections（話題カード＋対話行）を持ち、対話行は字幕 `text` とTTS原稿 `ttsText`（かな読み表記）を分ける。`topicIndex` で発話中に強調する話題カードを指定する。サンプルは `prototypes/trending-daily/trending-2026-12-30-props.json`（`src/Root.tsx` のdefaultPropsもこれを参照する）。

## 音声生成とレンダリング

音声ファイルは `public/staged/` 配下（gitignore対象）に生成し、コミットしない。再生成は次で行う（Muse環境のTTS CLIを使う）。

```bash
node scripts/generate-trending-voice.mjs --props public/trending-YYYY-MM-DD-props.json
npx remotion render src/index.ts TrendingDailyVideo out/trending-YYYY-MM-DD.mp4 \
  --props=public/trending-YYYY-MM-DD-props.json
```

生成スクリプトはセリフ単位でTTSを生成し、`ffprobe` の実尺を props の `durationSec` へ書き戻す。字幕・話者ハイライト・セクション尺はこの実尺で同期する。

## サムネイル

`TrendingThumbnail`（1280×720 Still）が日次シリーズ専用のサムネイル型。毎日代わり映えするよう、その日の一番のニュースを主役にする。

- `thumbnailHeadline`: 具体的なニュース見出し（例「Google・SonicWall・Movable Typeに緊急パッチ」）。サムネイルの主役テキストで、最大3行。`\n` で改行位置を指定でき、指定が無ければ英単語を割らない自動改行＋フォントサイズ自動調整が入る。省略時はシリーズタイトルを表示する。
- `thumbnailSub`: 補足1行（例「MAGI-2登場／注目ツール2件」）。省略時は `thumbnailKeywords`（2〜3個の短いキーワード、省略時は30秒サマリーのトピック名）のチップ表示になる。
- `thumbnailArt`: その日のニュースを象徴するメタファー絵のパス（`public/staged/thumbnail-art-YYYY-MM-DD.png`、gitignore対象）。背景として全面に敷き、左側は見出し用に暗く落とす。巡×トレボは絵の手前・右下に大きく立たせる（再生時間バッジと重ならない位置）。省略時はフォールバックとして巡×トレボが右側に大きく入るレイアウトになる。
- `thumbnailMotif`: 使ったメタファーのモチーフの短い記録（例「ひび割れた盾と絆創膏」）。描画には使わない。単調化を避けるため、日次制作時に直近数日分のpropsを確認する材料にする。
- 日付バッジ（「12/30」）とシリーズタイトルは小さめに残す。

### メタファー絵の生成（日次）

台本作成時に、その日の一番目を引くニュースからメタファーを1つ決め、Museの画像生成機能でイラストを生成して `public/staged/thumbnail-art-YYYY-MM-DD.png` に置き、propsの `thumbnailArt` に `staged/thumbnail-art-YYYY-MM-DD.png` を入れ、使ったモチーフを `thumbnailMotif` に短く記録する。

題材の選び方（単調化対策）:

- 題材は必ずしもセキュリティでなくてよい。緊急セキュリティはほぼ毎日あるため、そればかり選ぶと似た絵が続く。その日の一番目を引くニュース（メジャーリリースや注目ツールでもよい）から選ぶ。見出し（`thumbnailHeadline`）と題材は同じニュースに揃える。
- セキュリティ題材でも盾の繰り返しを避け、モチーフを回す。例: 鍵と鍵穴、城門、虫取り網、消防（消火・防火）、ワクチン、鍵屋、見張り台、落とし穴、雨漏り修理、絆創膏、南京錠、監視カメラ、迷路、金庫、橋の点検など。
- 決める前に直近数日分（目安5日）の `public/trending-*-props.json` の `thumbnailMotif` を確認し、同じ・似たモチーフと構図を避ける。

プロンプトの型:

> YouTubeサムネイル用のメタファーイラスト、16:9横長。題材は「<メタファー>」：<具体的な絵の説明>。フラットイラスト、太い輪郭、シンプルで大きなモチーフ、スマホの小さいサムネイルでも一目で分かる構図。前日までとモチーフ・構図を変える。配色はコーラル（#FF6B4A）とティール（#14B8A6）を主役に、背景は深い紺色（#0F1624）の単色〜弱いグラデーション。主題は画面の右半分〜中央に大きく配置し（右下はキャラクターが立つため主題の中心を少し上寄りにする）、左半分は文字を載せるため暗く余白多めにする。文字・ロゴ・数字は一切入れない。実在企業のロゴや製品画面は描かない。

例（2026-12-30、緊急セキュリティパッチ）: ひび割れた盾にコーラルの絆創膏とティールのパッチ、警告ランプと鍵穴（`thumbnailMotif` は「ひび割れた盾と絆創膏」）。生成に失敗した日は `thumbnailArt` を入れずフォールバックで投稿し、投稿自体は止めない。生成物に文字やロゴが入っていたら使わない。

```bash
npx remotion still src/index.ts TrendingThumbnail out/trending-YYYY-MM-DD-thumbnail.jpg \
  --props=public/trending-YYYY-MM-DD-props.json
```

生成後は目視確認（文字の切れ・重なり・見出しの可読性）と `python3 scripts/review-thumbnail.py --image <jpg>` のQAを通す。アップロード時は `scripts/upload-youtube.mjs --thumbnail <jpg>` で設定する。

## 投稿（日次運用）

再生リストは「今日のAI開発トレンド」（`PLR_TfgrjbF1M`、https://www.youtube.com/playlist?list=PLR_TfgrjbF1M）。スクリプト定数 `DEFAULT_PLAYLIST_IDS.trending` にも記録済みで、`--trending` で指定できる。

日次運用は14時ごろ制作開始（記事取得→台本→TTS→レンダリング→検品→サムネイル）、当日19:00 JST公開の予約投稿としてアップロードし、再生リストへ追加するところまで自動化する。予約公開は `--publish-at`（ISO 8601、例 `2026-12-31T19:00:00+09:00`）で指定し、スクリプトが `privacyStatus=private` + `status.publishAt` を送る。予約公開待ち（非公開）の動画を再生リストへ入れるため、追加時は `--allow-non-public` を明示する（自分のチャンネルの動画のみ許可される）。

```bash
node scripts/upload-youtube.mjs --video out/trending-YYYY-MM-DD.mp4 \
  --thumbnail out/trending-YYYY-MM-DD-thumbnail.jpg \
  --title "【M/D】今日のAI開発トレンド｜<主要トピック>ほか" \
  --description "<説明文>" --tags "AI開発,トレンド,セキュリティ,開発ツール" \
  --publish-at "YYYY-MM-DDT19:00:00+09:00" --channel-id <channel-id>
node scripts/upload-youtube.mjs --add-to-playlist <videoId> --trending --allow-non-public \
  --channel-id <channel-id>
```

- タイトル型: `【M/D】今日のAI開発トレンド｜<主要トピック1〜2件>ほか`（日付は記事の日付）。
- 説明文型: 冒頭に当日の要点を1〜2行、元記事URL（propsの `reportUrl`）、AI生成コンテンツである旨、訂正は記事側で行う旨、再生リストへのリンクを含める。
- タグ型: `AI開発,トレンド,セキュリティ,開発ツール` を基本とし、当日の主要トピックに応じて1〜2個足してよい。
- 既存動画の公開状態変更は `--update <videoId> --privacy public|unlisted|private`、予約公開の設定・変更は `--update <videoId> --publish-at <ISO8601>` で行う（タイトル等を指定しなければ既存メタデータは保持される）。
- 記事が制作開始時点で無い日は一度だけ再確認し、無ければその日は見送って報告する。失敗時は19時に間に合う範囲で再試行し、二重アップロードを避けるため再試行前に既存動画の有無を確認する。

## 日次シリーズの例外

日次ダイジェストには、単体深掘り向けの「1動画1つの3D表現追加」「4エージェント分業」「実演シーン必須」を適用しない。台本生成以外は決定的な処理に寄せ、音声検品（無音・誤読チェック）と代表フレーム目視を品質ゲートとする。
