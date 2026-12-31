# トレボ Live2D簡易リグ設計

2026-12-31 ユーザー決定「トレボは簡易リグで進めて」に基づく設計。
指・脚は足さない。バイザーの発光表示で表情を作り、頭・腕・体の動きに絞る。
image-to-live2d の標準フロー（人型必須パーツ前提の produce.py / quality_gate.py）は
通らないため、モデル構築は標準フロー外。流用できるのは layers.py（PSD化・照合）と
標準パラメータID・モーション形式の考え方のみ。

## ベース画像

- 元素材4種（normal/explain/playful/caution）はポーズ・表情がばらばらで
  （explainだけ指のある手、playfulは胴体が途切れる）、そのままでは分割できない。
- 画像生成で中立ベースを新規作成: 正面・左右対称、両腕を体側に下ろす、
  通常表情（楕円目＋小さい笑い口）、胴体は丸い下端で完結、脚なし、白フチなし。
  デザイン・配色（白×ティール #14B8A6）・絵柄は元素材に一致させた。
  - `work/input/source.png`（1600×1600、背景透過化済み）
  - 生成元 webp も `work/input/` に残置

## パーツ分割（実施済み、`work/split_parts.py` で再現可能）

同キャンバス透過PNG、`work/parts/`。描画順は奥→手前。
L/Rはキャラクター側（ArmL/EyeLは画面右）。

| パーツ | 内容 | 隠れ面の補画 |
|---|---|---|
| Body | 胴体（胸パネル・再生ボタン emblem 含む） | 肩の裏に横方向へ色を延長した下塗り（腕を上げた時の脇の穴対策、45px）＋首元下塗り（下記） |
| ArmR / ArmL | 腕＋ミトン手（指なし） | 肩の切り口は頭の下に隠れる位置で切断 |
| Head | ヘルメット＋バイザー＋イヤーキャップ | 目・口の跡はバイザー色 (20,28,37) で塗り潰し、アンテナ台座の跡はシェル色で補画 |
| EyeR / EyeL | 発光楕円目 | — |
| Mouth | 発光する笑い口の弧 | — |
| Antenna | アンテナ球＋支柱＋台座 | — |

照合: layers.py でPSD化し silhouetteIoU 0.9998 / meanPremultipliedError 0.0036。
成果物 `work/ready/trebo-parts.psd`、計測値 `work/ready/parts.json`、
目視用 `work/parts/contact-sheet.png` / `composite.png`。

表情バリアント（`work/parts/face/`、発光シアン (92,228,248) で描画＋グロー）:
EyeBlink（閉じ弧）/ EyeHappy（^ ^）/ EyeCaution（垂れ目）/
MouthOpen（開口）/ MouthFlat / MouthFrown / MouthO。
目視確認用 `work/parts/face-variants.png`。

## リグ設計（実装済み 2026-12-31、work/build_trebo.py）

パラメータは Cubism 標準IDに寄せる（詳細は `work/ready/rig-spec.json`）。

- 頭: ParamAngleX/Y/Z（±30/±30/±15想定。ロボットなので振り向きは
  バイザー内の目・口とイヤーキャップの視差で表現し、シェル自体は小さめに変形）。
  回転中心は首元 (800,1085)。
- 目: ParamEyeLOpen/ROpen（まばたき。楕円目の縦スケール→EyeBlink差し替え）、
  ParamEyeBallX/Y（目玉の平行移動、バイザー内に収まる範囲 ±18px）。
- 口: ParamMouthOpenY（リップシンク。Mouth弧→MouthOpenへの差し替え＋縦スケール）、
  ParamMouthForm（笑い↔への字）。
- 腕: ParamArmL/R（肩回転。中心は肩 (585,1150)/(1015,1150)、
  下ろした状態0、挙手で約140度）。手を振る動作は腕回転の往復。
- アンテナ: ParamAntenna（台座 (800,385) 中心の遅れ揺れ。物理演算の
  振り子1本、髪の揺れの読み替え）。
- 体: ParamBodyAngleZ（傾き）、ParamBreath（上下の浮遊 ±8px＋わずかな拡縮）。
  脚がないので待機は浮遊感で表現する。

表情（.exp3.json 相当、目・口バリアントの組み合わせ＋パラメータ）:
- normal: 楕円目＋笑い口
- explain: 楕円目＋開口気味、片腕を上げるモーションと併用
- playful: EyeHappy＋MouthOpen、両腕上げ
- caution: EyeCaution＋MouthFrown、頭を少し下げる（ParamAngleY負）

モーション（.motion3.json 相当）:
- idle_s / idle_l: 浮遊＋アンテナ揺れ＋まばたき（話す/聞くで口の動き有無）
- wave: 片腕挙手＋往復、nod（うなずき）、shake_head（首振り）、
  head_tilt（首かしげ）、excited（両腕上げ＋跳ね）

## 標準フロー外である点・残る課題

- produce.py の必須パーツ（指・脚・目の部品・口腔・髪）チェックは通らない。
  モデル構築（.moc3 生成）は、Cubism Editor での手作業か、SDK Core を使う
  自前ビルドスクリプトのどちらかが必要。どちらにするかはSDK到着後に判断。
- 頭の振り向き（ParamAngleX）はシェルの3D感が出にくい。目・口・イヤーキャップの
  視差で代替する前提で、試写で破綻したら可動域を狭める。
- 腕を大きく上げると肩の切り口と脇の下塗りの境目が見える可能性がある。
  試写で確認し、必要なら肩パーツを分離して補画する。
- explain の「指差し」は指がないため再現しない。片腕上げ＋開口で代替。

## SDK到着後の再開手順

1. 巡と同じく setup.sh を再実行（README.md の再開手順参照）。
2. `work/ready/trebo-parts.psd` を起点に、rig-spec.json のパラメータ・
   デフォーマ構成でモデルを構築する（Editor手作業 or 自前スクリプト）。
3. 表情4種・モーション6種を付け、試写で肩・首元・アンテナ台座の
   切り口が見えないか確認する。
4. モデルZIP（.moc3 / .model3.json / テクスチャ / 物理 / 表情 / モーション）を
   `work/delivery/` に出す。

## 実装結果（2026-12-31）
- produce.pyは使わず、rigpack/binary.py の Project（moc3ライター）を直接使う
  自前ビルド work/build_trebo.py でモデル化。成果物 work/delivery/Trebo-model.zip。
- 表情切替は ParamEyeStyle（0通常/1笑い/2注意）と ParamMouthForm の
  メッシュ不透明度キーで実現。ParamMouthForm既定は1（笑い弧）。
- 腕・アンテナの回転はワープ格子近似だと肩に細い筋が出たため、
  メッシュ頂点の厳密回転に変更。挙手時に手が頭に隠れないよう腕は頭より手前に描画。
- 検証: run_probe.py expressions 4/4・motions 7/7（全モーションでメッシュ移動確認）、
  audition.py で物理ON試写 reel.mp4（7セクション13.6秒）と表情シートを目視確認。
- 残る弱点: 振り向きは視差代替でシェルの3D感は弱い。肩の切り口は挙手時に
  小さな暗部として見える。MouthOバリアントは未使用。

## 首傾け時の肩の途切れ修正（2026-12-31、ユーザーフィードバック）
- 症状: head_tilt（ParamAngleZ +11）で画面左側のヘルメット下端が持ち上がり、
  肩との間に白い楔状の隙間が出て肩が途切れて見えた。原因は頭・胴体・腕の
  分割が y=1120 の水平カットで重なりゼロだったこと（回転中心 (800,1085) の
  純回転では傾きと反対側の下端が最大約50px浮く）。
- 修正1（リグ）: build_trebo.py の head_move に傾きへの寄せ・沈み込みを追加
  （dx=1.4·Z、dy=2.6·|Z| px）。肩へ頭を寄せる自然な首かしげになる。
- 修正2（下塗り）: split_parts.py が Body に首元下塗りを補画。頭の動き
  （傾き±15°＋上記寄せ、うなずき上げ14px、首振り±17px）で露出しうる
  中立時頭シルエットの差分領域だけ（y1065〜1120、x560〜1040）を、
  カット直下の胴体色から首の暗色 (20,27,36) へのグラデーションで塗る。
  中立シルエットの部分集合なので中立ポーズは不変（composite差分は
  アルファ縁の728pxのみ、目視同一）。露出時は首・肩の影として読める。
- 検証: work/review-02/（修正前 before-head-tilt.png、比較 compare-head-tilt.png、
  試写 audition/reel.mp4、probe.log）。run_probe expressions 4/4・motions 7/7。
- 残る弱点: 傾き±15°では肩ストラップ上端に小さな暗い突起が残る。
  挙手時の肩切り口の暗部は従来どおり。
