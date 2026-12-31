# 潮見巡（Meguru）Live2D 引き継ぎメモ

モデル本体: `public/live2d/models/meguru/`（表情12・モーション24
＝idle S/L＋ワンショット22、耳ピクのみスキップ）。
顔修正済みの最終版で、本番ビルドは `work/run-18`。

## 保存したもの（このフォルダ）

- `work/input/source.png` … 原画（全身Aポーズ 1024x1536、透過）。
  `original.png` は元素材（上半身・白フチ付き）
- `work/sheets/` … 見本5枚（angles / expressions / wave / emphasize /
  excited）＋ `notes.json`
- `work/ready/project.json` … 計測・リグ設定の正本（顔修正反映済み）。
  参照先の `work/ready/source-padded.png` / `hands.png` / `signs.png` /
  `point-side.png` / `art/facefix/*.png`（顔パーツ正本29点＋Neck）も同梱
- `work/run-18/build/parts/` … 最終ビルドのパーツ一式、
  `work/run-18/build/layers.psd`、`composite.png`、計測・契約JSON/TXT類、
  `work/run-18/contract.json` / `hands.json`
- `work/face-fix-01/` … 顔修正記録 `README-face-fix.md`（崩れの特定結果・
  修正方法・検証経過の正本）、生成スクリプト
  `generate_face_parts.py` / `update_project.py`、
  比較画像 `before-after-compare.png`
- `work/review-01/reel.mp4` … 試写（24セクション）、
  `expressions.png`、`first/compare.png`
- `work/delivery/checks.json` … 納品時チェック結果

## 顔崩れの特定結果と修正（要約、正本は face-fix-01/README-face-fix.md）

ユーザーフィードバック「顔がかなり崩れている」への対応（2026-12-31）:

1. 主因: `project.json` の `inlays` が Face（両目・口）と WhiteR/WhiteL に
   矩形グラデーションを塗り、肌色と合わない白い四角が常時見えていた。
   白目自体も目の形でなく 66x58 の矩形だった。
2. 虹彩・まつ毛・眉の欠け、髪・ヘッドセットへの目片/肌片の混入、
   計測の水平化（原画の頭の傾き約12pxを無視し両目を同高登録）、
   口の開き過ぎ（デフォルトで大きく開いた口＋舌）、笑い目の逆向き。
3. 修正: `generate_face_parts.py` で顔パーツを再生成し
   `ready/art/facefix/` へ出力（矩形なしのFace、アーモンド型White、
   全円Iris、描き直したLash/Brow/口まわり、髪・ヘッドセットの実色抽出＋
   インペイント）。`update_project.py`（冪等）で `ready/project.json` を
   更新（矩形inlays除去、両目計測を原画の傾きに合わせ、口の
   rest=0.55/open_at=1、portrait volume/occlusion有効化。
   crown追加は下向きで悪化したため不採用）。
4. 検証: 顔試写（ウインク・笑い目・最大開口で破綻なし）、全身produce
   run-18 数値チェック通過・88軸、quality_gate needs_review（目視確認済み）、
   audition代表22組verify通過、face_audit 9方向・表情13・詳細11。

## 残課題・既知の弱点

- 斜め上下の極端角度（AngleX±20×AngleY±12）では顔が潰れ、遠い側の目が
  歪む。通常モーション範囲では目立たないが極端ポーズは避ける。
- 横向きでヘッドセットのイヤーカップが大きく、マイクアームは短め。
- 前髪の生え際・こめかみに肌の三角、ツインテールとサイドロックの間に
  背景の三角が残る箇所がある（旧モデル由来）。
- 表情差は全身では控えめ（眉の動きが小さい）。
- 腕を上げたとき肘の袖先が尖る／腰脇に細い布片状の残像（未対応）。

## 再構築手順

前提: `image-to-live2d` スキルと実行環境（`~/.image-to-live2d`、
Cubism SDK for Native。Web版はビューア用に任意）が別途必要。
SDK本体はこのリポジトリに含めない。

```sh
# このフォルダを作業フォルダへコピーして使う（work/ レイアウト維持）
SKILL=~/workspace/image-to-live2d/skills/image-to-live2d
PY=~/.image-to-live2d/venv/bin/python
# 顔パーツ再生成（通常は不要。ready/art/facefix/ が正本。
# generate_face_parts.py は旧 run-17/build/parts/HairBack{R,L}.png を
# 参照するため、再生成する場合は run-18/build/parts/ の同名ファイルを
# work/run-17/build/parts/ へ置いてから実行する）
$PY work/face-fix-01/generate_face_parts.py
python3 work/face-fix-01/update_project.py
# 全身ビルド（新しい run 番号で。baseline は前回 contract）
$PY -B $SKILL/scripts/produce.py work/ready/project.json --out work/run-NN --size 960 \
  --baseline work/run-18/contract.json
$PY -B $SKILL/scripts/quality_gate.py work/run-NN --source work/input/source.png \
  --sheets work/sheets --out work/qa-NN
$PY -B $SKILL/scripts/edition.py work/run-NN/build --out work/delivery
$PY -B $SKILL/scripts/audition.py work/delivery/Meguru-model.zip \
  --source work/run-NN/build/source.png --size 960 --out work/review-NN --physics --sample-pairs
$PY -B $SKILL/scripts/audition.py work/delivery/Meguru-model.zip --verify-sample work/review-NN
# リポジトリへ反映: ZIPを public/live2d/models/meguru/ へ展開するか
# node scripts/setup-live2d-sdk.mjs --sdk-dir <Web SDK> --meguru work/delivery/Meguru-model.zip
```

## 保存しなかったもの

中間run（run-02〜17）、face-01〜08、qa-01〜06、split系、arm系、
review-01 の stage/clips/pairs/faces、face-fix-01 の before/after 画像群と
修正前ZIP、モデルZIP自体（展開形と重複）、見本生成の中間webp/json。
