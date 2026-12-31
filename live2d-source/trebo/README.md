# トレボ（Trebo）Live2D 引き継ぎメモ

モデル本体: `public/live2d/models/trebo/`（表情4種
normal/explain/playful/caution、モーション7種 idle_s/idle_l/wave/nod/
shake_head/head_tilt/excited、アンテナ物理、LipSync/EyeBlinkグループ）。
肩修正済みの最終版。設計・仕様・修正経緯の正本は [DESIGN.md](DESIGN.md)。

## 保存したもの（このフォルダ）

- `DESIGN.md` … 簡易リグ設計・実装結果・肩修正の記録（正本）
- `work/input/source.png` … 原画（中立ベース 1600x1600、透過）。
  分割入力の生成webpも `work/input/` に同梱（`split_parts.py` 再実行用）
- `work/parts/` … 分割済みパーツ8点＋表情バリアント7点（`face/`）＋
  `parts.json`、`composite.png` / `contact-sheet.png` / `face-variants.png`
- `work/ready/trebo-parts.psd`、`work/ready/rig-spec.json`（パラメータ・
  デフォーマ・表情・モーション仕様）、`work/ready/parts.json`
- `work/build_trebo.py` … 自前ビルダー（rigpack/binary.py の moc3
  ライターで生成）、`work/split_parts.py` … パーツ分割
- `work/review-02/reel.mp4` … 試写、`compare-head-tilt.png`（肩修正の
  前後比較）、`motions-sheet.png`、`expressions.png`、`probe.log` 等

## 設計の要点（要約、正本は DESIGN.md）

- 指・脚・白目・口腔・髪がないため image-to-live2d の標準フロー
  （produce.py / quality_gate.py）は通らない。2026-12-31 ユーザー決定で
  簡易リグ（バイザーの発光表示で表情、頭・腕・浮遊・アンテナ物理）に絞り、
  `build_trebo.py` が標準フロー外でモデルを生成する。
- 表情切替は ParamEyeStyle（0通常/1笑い/2注意）と ParamMouthForm の
  メッシュ不透明度キー。腕・アンテナ回転はメッシュ頂点の厳密回転
  （ワープ格子近似だと肩に筋が出たため）。
- 肩の途切れ修正（2026-12-31）: head_tilt でヘルメット下端が持ち上がり
  肩との間に白い楔状の隙間が出た。原因は頭・胴体・腕の分割が y=1120 の
  水平カットで重なりゼロだったこと。修正は (1) リグ側で頭の傾き寄せ・
  沈み込み（dx=1.4·Z、dy=2.6·|Z| px）、(2) `split_parts.py` が Body に
  首元下塗りを補画（中立ポーズ不変、露出時は首・肩の影として読める）。
  検証は `work/review-02/`（比較画像・試写・probe expressions 4/4・
  motions 7/7）。

## 残課題・既知の弱点

- 振り向き（ParamAngleX）は目・口・イヤーキャップの視差代替で、
  シェルの3D感は弱い。可動域を広げる場合は試写で破綻確認が要る。
- 傾き±15°では肩ストラップ上端に小さな暗い突起が残る。
- 挙手時に肩の切り口が小さな暗部として見える。
- MouthO バリアントは未使用。explain の「指差し」は指がないため
  片腕上げ＋開口で代替。

## 再構築手順

前提: `image-to-live2d` スキル（`~/workspace/image-to-live2d/skills/
image-to-live2d`。`build_trebo.py` が rigpack 等をそこから読む）と
Python環境（Pillow / NumPy / SciPy）。Cubism SDK本体はこのリポジトリに
含めない（試写・ビューアには別途必要）。

```sh
# このフォルダを作業フォルダへコピーして使う（work/ レイアウト維持）
python3 work/split_parts.py   # パーツ再分割（通常は不要。work/parts/ が正本）
python3 work/build_trebo.py   # work/delivery/Trebo-model.zip を生成
# リポジトリへ反映: ZIPを public/live2d/models/trebo/ へ展開するか
# node scripts/setup-live2d-sdk.mjs --sdk-dir <Web SDK> --trebo work/delivery/Trebo-model.zip
```

## 保存しなかったもの

元素材4種（normal/explain/playful/caution の各PNG）、psd-check、
review-01（肩修正前）、review-02 の audition 中間物と before/after 個別
フレーム、モデルZIP自体（展開形と重複）。
