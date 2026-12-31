# 潮見巡 顔崩れ修正メモ（2026-12-31）

ユーザーフィードバック「巡の顔がかなり崩れている」への対応記録。
Gemini等が引き継ぐ場合もこのファイルから再開できるようにする。

## 特定した崩れ（修正前、証拠は before/）

1. **目・口まわりの白い四角（主因）**: `ready/project.json` の `inlays` が
   Face（両目・口）と WhiteR/WhiteL に矩形グラデーションを塗っており、
   肌色と合わず硬い矩形として常時見えていた。デフォルト顔・試写・表情すべて。
2. **白目が矩形**: WhiteR/L の実体は目の形でなく 66x58 の矩形だった。
3. **虹彩・まつ毛・眉の欠け**: Iris は切り取られ小さく、LashL は断片のみ、
   BrowL は小片のみ。眉・まつ毛の一部は HairFront の前髪カットに混入した
   目片で代用されていたため、頭を傾けると目片が浮いた（試写 laugh フレーム）。
4. **髪・ヘッドセットへの混入**: HairSideR/L に目片、HeadsetL に肌・髪片、
   HeadsetR に白矩形が含まれていた。
5. **計測の水平化**: 原画は頭の傾きで画面左の目が右より約12px高いが、
   features の両目 corners/iris_center が同じ高さ（y240/248）で登録され、
   髪・輪郭の傾きと顔パーツがずれていた。
6. **口の開き過ぎ**: MouthRim の大きな輪郭＋Tongue のピンク楕円＋
   rest=0.4/open_at=0.45 で、デフォルトから大きく開いた口＋舌が見えた。
   原画は小さな歯見せ笑顔。SmileR/L（笑い目）も ∪ 型で逆向きだった。
7. 角度: angles.png 上段左右逆生成への入れ替え登録自体は妥当だった
   （views[0]=左向き、views[2]=右向きでシート上段右/左セルに対応）。
   ただし斜め上下（AngleX±20×AngleY±12）では顔が潰れ気味で、
   横向きヘッドセットのイヤーカップが大きく見える（既知弱点と同根）。

## 修正方法

- `face-fix-01/generate_face_parts.py` で顔パーツを再生成し
  `ready/art/facefix/*.png`（29点＋Neck）へ出力:
  - Face: 肌グラデーション＋原画の実肌（髪ライン下・目/眉/口ゾーン外）のみ合成。
    矩形なし。
  - White: アーモンド型。Iris: 全円グラデーション＋原画橙色ブレンド＋暗い縁。
    Pupil/Glint/Lash/Brow/Lower/Smile（∩型）: 描き直し。
  - MouthOpen: 全開アート（歯帯＋控えめな舌を口腔内に）、Tongue/Rim/Closed 描き直し。
  - HairFront/HairSide/Headset: ポリゴン内を実色抽出＋欠けは同色でインペイント。
    目ゾーンは抽出から除外（虹彩の橙が髪色判定に混入するため）。
    マイクアームは細い曲線で描き直し。HairBack は旧パーツの穴埋め＋髪留め復元。
  - Blush: 小さく柔らかく。
- `face-fix-01/update_project.py`（冪等）で `ready/project.json` を更新:
  - 上記パーツを `files` 化し旧 `cuts` を除去、Face/White の矩形 inlays 除去。
  - 両目計測を原画の傾きに合わせ（R iris [632,247] / L iris [727,259] 等）、
    gaze travel を [6,3.5] に抑制。
  - 口: corners [[648,306],[704,310]]、rest=0.55、open_at=1
    （デフォルトで原画相当の半開き、最大開口でも舌が突出しない）。
  - portrait: cheeks [602,756]、volume=true、occlusion=true。
    crown 追加は試したが下向きで悪化したため不採用（face-08）。
- 修正前 project.json は `face-fix-01/project-before.json` に保存。
  再構築データ（ready/、run-17/build/）は削除していない。

## 検証経過

- 合成比較: `face-fix-01/source-vs-new-v7.png`（白四角・目片なしを確認）。
- 顔試写: face-06（volumeなし）/ face-07（volume+occlusion、採用）/
  face-08（crown追加、不採用）。角度・表情・詳細シートは
  `face-fix-01/face06-*.png`、`face-07-angles.png`、`face-08-angles.png`。
  ウインク・笑い目・最大開口で破綻なし、舌の突出なし。
- 全身 produce run-18: 数値チェック通過・88軸（baseline run-17 contract 比較あり）。
- quality_gate qa-06: needs_review（数値blockedなし、目視確認済み）。
- edition: 表情12・モーション24ファイル、静的チェック通過。
  ZIP SHA256 e60040e1661becc9c0623cde055ebf3bea69ae8be07837624422136f2c54ec5e。
- audition（新ZIPから）: reel 24セクション82.6秒、代表pairs 22組verify通過
  （2069フレーム、ZIP/リスト/動画一致）。SDK Coreプローブ: parameters=88 drawables=143。
- face_audit: 9方向・表情13・詳細11、顎/目端の転送は計測範囲内。
- 納品差し替え済み: delivery/Meguru-model.zip、review-01/（reel・pairs・compare・expressions）、
  faces/。修正前ZIP/reel/顔比較は face-fix-01/before/ に保存。
- 比較画像: face-fix-01/before-after-compare.png。run-18 は retention --keep 済み。

## 残る弱点

- 斜め上下の極端角度（±20°×±12°）では顔が潰れ、遠い側の目が歪む。
  通常モーション範囲では目立たないが、極端ポーズは避けるのが安全。
- 横向きでヘッドセットのイヤーカップが大きく、マイクアームは短め。
- 前髪の生え際・こめかみに肌の三角が見える箇所、ツインテールと
  サイドロックの間に背景の三角が残る（旧モデル由来）。
- 表情差は全身では控えめ（眉の動きが小さい）。
- 腕上げ時の肘の袖（既知弱点）は今回未対応。

## 再開手順（引き継ぎ用）

```sh
cd ~/workspace/live2d-characters/meguru
SKILL=~/workspace/image-to-live2d/skills/image-to-live2d
PY=~/.image-to-live2d/venv/bin/python
# パーツ再生成（ready/source-padded.png と run-17/build/parts/HairBack*.png を使用）
$PY work/face-fix-01/generate_face_parts.py
python3 work/face-fix-01/update_project.py
# 顔試写
$PY -B $SKILL/scripts/build_avatar.py work/face-fix-01/head.json --face-only --out work/face-NN --no-psd
$PY -B $SKILL/scripts/face_audit.py work/face-NN/export/MeguruHead.model3.json \
  --project work/face-NN/project.json --angles work/sheets/angles.png --out work/face-NN/check
# 全身（新しい run 番号で。baseline は前回 contract）
$PY -B $SKILL/scripts/produce.py work/ready/project.json --out work/run-NN --size 960 \
  --baseline work/run-17/contract.json
$PY -B $SKILL/scripts/quality_gate.py work/run-NN --source work/input/source.png \
  --sheets work/sheets --out work/qa-NN
$PY -B $SKILL/scripts/edition.py work/run-NN/build --out work/delivery
$PY -B $SKILL/scripts/audition.py work/delivery/Meguru-model.zip \
  --source work/run-NN/build/source.png --size 960 --out work/review-NN --physics --sample-pairs
$PY -B $SKILL/scripts/audition.py work/delivery/Meguru-model.zip --verify-sample work/review-NN
$PY -B $SKILL/scripts/face_audit.py work/review-NN/stage/Meguru.model3.json \
  --out work/faces --project work/run-NN/build/project.json --angles work/sheets/angles.png
```

注: head.json は volume/occlusion 反映前の顔試写用。ready/project.json が正本。
トレボ側（../trebo/）には触れていない。
