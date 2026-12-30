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

`TrendingThumbnail`（1280×720 Still）が日次シリーズ専用のサムネイル型。動画と同じ配色・フォントで、propsの `date`（「12/30」表示）・`title`・`thumbnailKeywords`（2〜3個の短いキーワード。省略時は30秒サマリーのトピック名）を受け取る。巡（playful）×トレボ（normal）を右側に配置し、右下の再生時間バッジと重ならない位置に置く。

```bash
npx remotion still src/index.ts TrendingThumbnail out/trending-YYYY-MM-DD-thumbnail.jpg \
  --props=public/trending-YYYY-MM-DD-props.json
```

生成後は目視確認（文字の切れ・重なり）と `python3 scripts/review-thumbnail.py --image <jpg>` のQAを通す。アップロード時は `scripts/upload-youtube.mjs --thumbnail <jpg>` で設定する。

## 日次シリーズの例外

日次ダイジェストには、単体深掘り向けの「1動画1つの3D表現追加」「4エージェント分業」「実演シーン必須」を適用しない。台本生成以外は決定的な処理に寄せ、音声検品（無音・誤読チェック）と代表フレーム目視を品質ゲートとする。
