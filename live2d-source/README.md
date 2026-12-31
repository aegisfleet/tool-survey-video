# Live2D 元データ・引き継ぎ（潮見巡・トレボ）

trending日次シリーズのキャラクター「潮見巡」「トレボ」のLive2Dモデル
再構築に必要な最小限の元データと引き継ぎメモ。モデル本体（展開形）は
`public/live2d/models/meguru/` と `public/live2d/models/trebo/`。
Cubism SDK本体はライセンスのため含めない（各マシンで公式から取得し
`scripts/setup-live2d-sdk.mjs` で配置）。

- [meguru/README.md](meguru/README.md) — 潮見巡の引き継ぎメモ
  （顔崩れの特定結果・修正・残課題・再構築手順）
- [trebo/README.md](trebo/README.md) — トレボの引き継ぎメモ
  （簡易リグ設計・肩の途切れ修正・残課題・再構築手順）。
  設計の正本は [trebo/DESIGN.md](trebo/DESIGN.md)

## 構成の約束

各キャラ配下は制作時の `work/` レイアウトをそのまま鏡写しにしている
（`meguru/work/...`、`trebo/work/...`）。スクリプトの相対パス参照が
そのまま効くよう、再構築時はキャラフォルダを作業フォルダへコピーして
使う。制作基盤は `image-to-live2d` スキル
（`~/workspace/image-to-live2d/skills/image-to-live2d`、実行環境
`~/.image-to-live2d`）で、このリポジトリには含めない。

## 保存しなかったもの

中間の試行フォルダ（`run-*` の最終以外、`face-*`、`qa-*`、`split*`、
`review-*` の stage/clips/pairs 等）、生成中間物（media-generation の
webp/json、ただしトレボの分割入力webpは再現に必要なため保存）、
モデルZIP（展開形と重複）、修正前モデル等は保存していない。
詳細は各キャラの引き継ぎメモ参照。
