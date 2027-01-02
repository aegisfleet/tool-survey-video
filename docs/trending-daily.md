# trending日次ダイジェスト動画（TrendingDailyVideo）

`tool-survey-report` の `_trending/YYYY-MM-DD.md`（日次トレンド記事）を、潮見巡（しおみめぐる）×トレボの掛け合いで解説する日次シリーズ。単体ツールの深掘り動画（白石美咲×高橋翔太）とは別シリーズとして、同じチャンネル内で再生リストとタイトル形式を分けて運用する。

## 構成

- 1920×1080 / 30fps、3分弱。30秒サマリー→緊急セキュリティ（該当者と対策中心）→メジャーリリース→注目ツール→総評。
- 台本の分量目安は字幕text合計で約1,000〜1,100字。これを超えると音声生成後に3分を超えやすく、再生成の手戻りになるため、props作成時点で数えて収める。`validate:trending` は推定尺が180秒を超えると警告する。
- 全トピックは読まず、各セクション2〜3件に絞る。台本は記事の範囲内に留め、断定を強めない。概要欄に記事リンクを置く。
- **冒頭挨拶は投稿時間帯に合わせる**: 日次動画は14時台制作・15時ごろ公開のため、冒頭挨拶は「こんにちは」を基本とし、「こんばんは」「おはよう」等の時間帯とずれる挨拶を使わない。
- **件数を強調しない**: 台本（セリフ・字幕）、話題カード、セクション見出し、サムネイル見出し・補足、動画タイトルで「○件」のような件数を売り・区切りにしない。件数ではなく具体名・内容で伝える（例:「注目ツール2件」→「NOCAとreverse-api-engineer」、「緊急セキュリティ3件」→対象名や「緊急パッチ」）。順序を示す「1件目」「もう1件」のような言い回しも避け、名前でつなぐ。ただし記事の事実として件数自体に意味がある場合（影響範囲の規模など）は、自然な文脈で触れてよい。
- キャラクター: 潮見巡×トレボ。動画内ではLive2Dモデル（`public/live2d/models/meguru/`・`trebo/`）で描画する（後述「Live2D描画とSDK配置」が前提）。PNG（`public/characters/meguru-*.png`・`trebo-*.png`、表情 normal / explain / playful / caution、統一幅の白いステッカーフチ付き）はサムネイルとSDK未配置時のフォールバック用。
- 配色は巡のコーラル（`#FF6B4A`）×トレボのティール（`#14B8A6`、補色方向）。トレボのデザイン色と吹き出し（話者アクセント）色はティールで揃える。
- 声はMuse TTS（速度112）。潮見巡は「おちゃめなグミ」`avocado_v2:vd5007_ja_jp_34cb081f`、トレボは「温厚な掛け軸」`avocado_v2:vd9341_ja_jp_05e99074`（ロボット音声は使わない）。
- BGMは日次シリーズ専用の `public/media/bgm-future-pulse.mp3`（約170秒）。props の `audio.bgmLoopDurationSec`（168秒）を超える長尺シナリオではクロスフェードで自動ループ再生する（超過が僅差でもループする。ループしないとBGMファイル終端以降のセリフ間で無音区間が生じ、アップロード前の音声レビューで弾かれる）。

## props

日次生成propsは `public/trending-YYYY-MM-DD-props.json` に生成する（gitignore対象、コミットしない）。日付・タイトル・characters・sections（話題カード＋対話行）を持ち、対話行は字幕 `text` とTTS原稿 `ttsText`（かな読み表記）を分ける。`topicIndex` で発話中に強調する話題カードを指定する。サンプルは `prototypes/trending-daily/trending-2026-12-30-props.json`（`src/Root.tsx` のdefaultPropsもこれを参照する）。

## 音声生成とレンダリング

音声ファイルは `public/staged/` 配下（gitignore対象）に生成し、コミットしない。再生成は次で行う（Muse環境のTTS CLIを使う）。

```bash
node scripts/generate-trending-voice.mjs --props public/trending-YYYY-MM-DD-props.json
npx remotion render src/index.ts TrendingDailyVideo out/trending-YYYY-MM-DD.mp4 \
  --props=public/trending-YYYY-MM-DD-props.json
```

生成スクリプトはセリフ単位でTTSを生成し、前後無音トリム＋`-14 LUFS` 音量正規化（`--no-normalize` で省略可）を行ってから `ffprobe` の実尺を props の `durationSec` へ書き戻す。字幕・話者ハイライト・セクション尺はこの実尺で同期する。

レンダリング・投稿前には専用バリデータで件数強調の混入・`topicIndex` 範囲・動画尺を検証し、チャプターと概要欄テンプレートを自動生成する。

```bash
npm run validate:trending -- public/trending-YYYY-MM-DD-props.json   --title "【M/D】今日のAI開発トレンド｜<主要トピック>ほか"   --emit-chapters out/trending-YYYY-MM-DD.chapters.txt   --emit-description out/trending-YYYY-MM-DD.description.txt
```

## Live2D描画とSDK配置

日次動画のキャラクターは、巡・トレボのLive2Dモデルで描画する（リップシンク・まばたき・表情・モーション付き）。モデル本体はリポジトリ内 `public/live2d/models/meguru/`・`trebo/` にあるが、描画ランタイム（Cubism SDK for Web）と `public/live2d/manifest.json` はライセンスのためコミットせず、制作環境ごとにローカル配置する前提。配置済み環境でのみLive2D描画になり、配置が無い環境では白フチ付きPNG表示に自動フォールバックする（投稿自体は止まらない）。

SDK配置手順（環境構築時・VM再作成時に1回）:

1. Cubism SDK for Web を公式サイトから取得する。使用許諾への同意とダウンロードはユーザーが行う。
2. ZIPをリポジトリ外（例 `~/workspace/live2d-sdk-web/`）に展開する。公式ZIPには `framework.js` が含まれない（FrameworkはTypeScriptソースのみ）ため、展開先直下に自前生成する:
   - エントリで `Framework/src/live2dcubismframework.ts` から `CubismFramework` / `Option` / `LogLevel`、`Framework/src/model/cubismusermodel.ts` から `CubismUserModel`、`Framework/src/math/cubismmatrix44.ts` から `CubismMatrix44` をimportし、`Framework/Shaders/WebGL/` のシェーダー16点（`.frag` 11点・`.vert` 5点）を「ファイル名→本文」のレコード `shaders` として埋め込み、`window.L2VFramework = {CubismFramework, Option, LogLevel, CubismUserModel, CubismMatrix44, shaders}` を公開する形にする（`Live2DAvatar` がこの形を読み、シェーダーは埋め込みテーブルから供給される）。
   - esbuild（リポジトリの `node_modules/.bin/esbuild` が使える）で単一ファイルにバンドルし、展開先直下の `framework.js`（約560KB）として置く。
3. `node scripts/setup-live2d-sdk.mjs --sdk-dir <展開先>` を実行し、`public/live2d/sdk/`（`live2dcubismcore.min.js`＋`framework.js`）と `public/live2d/manifest.json`（lead / junior / meguru / trebo の4体）を配置する。両方ともgitignore対象で、SDK本体はコミットしない。日次運用の `git pull` では消えないが、VM再作成時はこの手順で再配置が必要。

日次制作時の確認:

- レンダリング時間は全編（3分弱）で約27〜30分が目安。14時台開始で17時過ぎまでに公開・再生リスト追加まで終える運用に収まる。
- レンダリングは出力をログファイルへ残して実行する（例: `> /tmp/render-YYYY-MM-DD.log 2>&1`）。VM再起動等で中断した場合は、props・音声・サムネイル絵はgitignore対象でも作業ツリーに残るため、最初から作り直さず、`out/trending-YYYY-MM-DD.mp4` の有無と尺（ffprobe）を確認してからレンダリングだけ再実行する。画像生成の出力がWebP等で返った場合は `public/staged/thumbnail-art-YYYY-MM-DD.png` へ変換してからpropsに指定する。
- 代表フレーム目視で、キャラクターがLive2D描画になっているか（白フチ付きPNG表示になっていないか）を必ず確認する。フォールバックしていたら、SDK配置が消えている可能性が高いため、その旨を完了報告に含める（再配置は上記手順）。

## サムネイル

`TrendingThumbnail`（1280×720 Still）が日次シリーズ専用のサムネイル型。毎日代わり映えするよう、その日の一番のニュースを主役にする。

- `thumbnailHeadline`: 具体的なニュース見出し（例「Google・SonicWall・Movable Typeに緊急パッチ」）。サムネイルの主役テキストで、最大3行。`\n` で改行位置を指定でき、指定が無ければ英単語を割らない自動改行＋フォントサイズ自動調整が入る。省略時はシリーズタイトルを表示する。
- `thumbnailSub`: 補足1行（例「MAGI-2登場／NOCAとreverse-api-engineer」。件数ではなく具体名で書く）。省略時は `thumbnailKeywords`（2〜3個の短いキーワード、省略時は30秒サマリーのトピック名）のチップ表示になる。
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

日次運用は14時ごろ制作開始（記事取得→台本→TTS→レンダリング→検品→サムネイル）、アップロードしてそのまま公開し、再生リストへ追加するところまで自動化する（予約公開はしない。`--publish-at` による予約公開機能自体はスクリプトに残っている）。

```bash
node scripts/upload-youtube.mjs --video out/trending-YYYY-MM-DD.mp4 \
  --thumbnail out/trending-YYYY-MM-DD-thumbnail.jpg \
  --title "【M/D】今日のAI開発トレンド｜<主要トピック>ほか" \
  --description "<説明文>" --tags "AI開発,トレンド,セキュリティ,開発ツール" \
  --privacy public --channel-id <channel-id>
node scripts/upload-youtube.mjs --add-to-playlist <videoId> --trending \
  --channel-id <channel-id>
```

- タイトル型: `【M/D】今日のAI開発トレンド｜<主要トピックの具体名>ほか`（日付は記事の日付。件数は入れない）。
- 説明文型: `npm run validate:trending -- --emit-description` で自動生成する（冒頭要点・元記事URL・チャプター目次・再生リスト `PLR_TfgrjbF1M` へのリンク・AI生成注記を含む）。
- レポートサイト（`tool-survey-report`）の `_trending/YYYY-MM-DD.md` への埋め込みは、動画を再生リスト `PLR_TfgrjbF1M` へ追加すれば `site.data.youtube_videos.trending` 経由で自動反映される。
- タグ型: `AI開発,トレンド,セキュリティ,開発ツール` を基本とし、当日の主要トピックに応じて1〜2個足してよい。
- 既存動画の公開状態変更は `--update <videoId> --privacy public|unlisted|private`、予約公開の設定・変更は `--update <videoId> --publish-at <ISO8601>` で行う（タイトル等を指定しなければ既存メタデータは保持される）。
- 記事が制作開始時点で無い日は一度だけ再確認し、無ければその日は見送って報告する。失敗時は17時ごろまでに再試行し、二重アップロードを避けるため再試行前に既存動画の有無を確認する。

## 投稿後のふりかえり・改善（日次版）

単体動画の第6章（公開時の振り返り・継続的改善）を、日次運用に合わせた軽量版として毎回実施する。少しずつ良くしていくための仕組みで、公開したら終わりにしない。

- **毎回、公開後にふりかえりを実施する**。観点:
  1. 代表フレーム目視: 字幕・話題カード・サムネイルの可読性、改行・余白、文字切れ・重なり。キャラクターがLive2D描画になっていること（PNGフォールバックでないこと）。
  2. 台本: 掛け合いのテンポ、1セリフの長さ、件数強調のような不要な言い回し、断定の強さ。
  3. 音声: 誤読、無音、BGMとのバランス。
  4. 制作工程: エラー・リトライ・手作業の発生箇所。次回1回で通るよう事前に寄せる。
- **改善点はその日限りで終わらせない**。確定した改善はこのドキュメント、共通コンポーネント、チェックのいずれかへ還元し、PR作成→CI通過→マージまで行う。日次運用を圧迫しないよう、1回の改善は1〜2点まで。大きな変更（構成・キャラ・尺の変更など）はユーザーへ相談する。
- **日付別の振り返りログは残さない**。確定したルールのみをこのドキュメントへ統合する（第6章の追記方針を踏襲。過去経緯はGit履歴を参照）。
- 日次の完了報告に、ふりかえり結果と反映した改善（無ければ確認済みの旨）を含める。

## 日次シリーズの例外

日次ダイジェストには、単体深掘り向けの「1動画1つの3D表現追加」「4エージェント分業」「実演シーン必須」を適用しない。台本生成以外は決定的な処理に寄せ、音声検品（無音・誤読チェック）と代表フレーム目視を品質ゲートとする。
