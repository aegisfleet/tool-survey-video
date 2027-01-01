# Live2D Cubism 5 モデル制作・Remotion 組み込みノウハウ集

本ドキュメントは、`@pochitools` のキャラクター（白石 美咲・高橋 翔太）向けに **Live2D Cubism 5（`.moc3`）モデルをゼロから構築し、Remotion へ組み込んだ際の実戦ノウハウ**をまとめたものです。今後、別シリーズや新キャラクターを制作する際の再現用リファレンスとして利用します。

---

## 1. 全体パイプラインと前提環境

1. **モデル生成基盤**: [`mvrks-inc/image-to-live2d`](https://github.com/mvrks-inc/image-to-live2d)（Apache-2.0）
2. **必要な公式 SDK（ユーザー自身の規約同意・取得が必要）**:
   - `CubismSdkForNative-5-r.5.zip`（`.moc3` 書き出し・オフライン動画レンダリング用 / Core 6.0.1）
   - `CubismSdkForWeb-5-r.5.zip`（確認用 HTML ビューアー・Remotion WebGL 描画用）
3. **ビルド環境**: Python 3.12 venv（Pillow / NumPy）、`g++`（C++17）、Cairo、`ffmpeg`（libx264）
4. **公開リポジトリのライセンス原則**:
   - Cubism SDK のプロプライエタリファイル（`live2dcubismcore.min.js`, `framework.js`）は **絶対に Git へコミットしない**（`.gitignore` で `public/live2d/sdk/` と生成物 `public/live2d/manifest.json` を除外）。キャラクターモデル本体（`.moc3` 一式）は `public/live2d/models/<name>/` に展開形でリポジトリ管理する（白石・高橋・潮見巡・トレボ）。
   - ローカル環境または Colab レンダリング前に `scripts/setup-live2d-sdk.mjs` で SDK を配置し `manifest.json` を生成する。未配置環境（CI 等）では `Live2DAvatar` が既存 2D PNG へ自動フォールバックする設計を維持する。

---

## 2. 立ち絵（`source.png`）の設計ガイドライン

モデル品質の 8 割は最初の立ち絵で決まります。新シリーズ立ち絵を生成・選定する際は以下を守ります。

- **フォーマット**: `832×1248`（縦横比 2:3）・透過 PNG・アニメ調セル画スタイル（フォトリアル禁止）。
- **ポーズ**: 正面向き・直立・腕は体側に軽く下ろした状態（腕組みや手を隠したポーズは切り分けが崩れる）。
- **避けるべき装飾**:
  - **眼鏡**: まばたき・顔向き変形時にフレームが歪みやすい。
  - **首掛け ID ストラップ / 複雑なアクセサリー**: 首〜胸の境界や脇の補完で破綻しやすい。
  - **髪と服の同色重なり**: 輪郭分離が難しくなるため、髪色と上着の明度差を確保する。

---

## 3. 参照シート 5 枚 + NanoBanana3「T ポーズ差分」の活用

### 3.1 標準参照シート 5 枚
`image-to-live2d` の仕様に従い、立ち絵と同一キャラクター・同一画風で以下 5 枚と `notes.json` を用意します。
- `angles.png`（3×3 グリッドの 9 方向顔）
- `expressions.png`（`happy`, `gentle`, `surprise`, `sad`, `serious`, `embarrassed`, `thinking`, `angry` の 8 表情）
- `wave.png` / `emphasize.png` / `excited.png`（手振り・強調・喜びポーズ）

### 3.2 一枚絵切り出しの限界を超える「T ポーズ差分」（重要）
一枚絵から腕を切り抜いただけだと、腕を上げた際に **脇の下が大きく欠けたり、不自然な直線カットが目立ったり** します。これを根本解消するため、一枚絵に拘らず **NanoBanana3 で差分画像を生成** します。

1. 元立ち絵を参照入力にして、**完全に同一構図・同一サイズ（`832×1248`）・純白背景** の **T ポーズ（両腕を左右に広げた姿勢）** を生成する。
2. 胴体中央（襟・ネクタイ・ジャケット前身頃）で位置合わせチェックを行い、`dx=0, dy=0` 付近・平均輝度誤差 `< 2.0 / 255` であることを確認する。
3. T ポーズ画像から「元立ち絵では腕に隠れていた脇腹・スーツ側面・ウエスト輪郭」を抽出し、`Body.png` と `Dress.png` に合成する。

---

## 4. 品質を決定づける 7 つの実戦ノウハウ（ハマりどころと対策）

### ① 顔の破綻防止：5 倍拡大グリッドによる 1px 座標計測 & 眉ゴミ除去
- 自動推定のまま進めると、目の切り抜き位置が数 px ズレて閉眼・ウインク時に顔が破綻することがある。
- 顔領域を **5 倍拡大＋10px/5px グリッド付き画像** に出力し、左右の目・眉・口・鼻の座標を 1px 単位で確定する。
- **眉の残り線チェック**: パーツ分割後、`Face.png` の眉位置に 1〜2px の暗い輪郭線のゴミが残ることがある。`Face.png` の該当箇所を拡大確認し、直下の肌色ピクセルで綺麗に塗り潰す（前髪は別レイヤー `HairFront` なので干渉しない）。

### ② 瞳の色が薄くなる・中抜けする問題の根本解決（最重要）
- Live2D の `WhiteR.png` / `WhiteL.png`（白目）は、`Iris`（虹彩）・`Pupil`（瞳孔）・`Glint`（ハイライト）の **クリッピングマスク** として機能する。
- 分割処理で `WhiteR/L` の中央に透過穴が開くと、虹彩や瞳孔がくり抜かれて白っぽく中抜けした不自然な目になる。
- **対策**:
  1. `WhiteR.png` / `WhiteL.png` の内部にある透過穴を、完全不透明な白目色（例: `#f8f6fa`, `alpha=255`）で完全に塗り潰す。
  2. `IrisR.png` / `IrisL.png` の色味を元立ち絵 `source.png` から復元して不透明に整える。
  3. ビルド後に `source.png` と出力フレームの目元を並べて比較（`eye_compare`）し、瞳の色・グラデーション・ハイライトが元絵と一致していることを確認する。

### ③ 脇の隙間・肘の切り欠き・肩トップの突起対策
- **脇の隙間**: T ポーズ差分の `Body.png` / `Dress.png` 合成に加え、`project.json` に `"armhole": {"hold": 48〜52, "overlap": 4}` を設定する。
- **肘の切り欠き**: `ShoulderL.png` / `ShoulderR.png` の肘側先端に、袖幅へ内接する丸い接線キャップ（スーツ生地色）を **背面合成** し、肘を深く曲げても角が欠けないようにする。
- **肩トップの突起（要注意）**: 肩の脇側インナー補完楕円を大きくしすぎると、スーツ肩の傾斜ラインより上に飛び出してコブのように見える。**必ず肩トップの輪郭より下（例: `y >= 332`）で垂直クリップ** してから背面合成する。

### ④ 手パーツの指先スナップと袖口ゴミ除去
- `equip_hands.py` で複数ハンドシェイプを装備した後、10 本すべての指先 `tip` 座標を `Hand{L,R}<Finger>.png` の実際の最下端不透明ピクセルへスナップする（ズレが大きいと `check_motion` で警告が出る）。
- 手パーツの付け根にジャケット袖口の暗いピクセルが混入している場合は除去する。

### ⑤ パーツ編集は必ず原本を残して `--parts` で非破壊ビルド
- 最初の分割結果 `work/split-01/parts/` は原本として一切上書きしない。
- `work/parts-v1` → `work/parts-v2` のように別ディレクトリへ複製して加工し、以下のように `--parts` 指定でビルドする。

```bash
python produce.py work/equipped/project.json \
  --parts work/parts-v2 \
  --out work/run-03 \
  --size 640
```

- 確認用ツールの正しい引数（よく間違えるポイント）:
  - `face_audit.py` は `.zip` ではなく展開済みの `<build>/export/<Name>.model3.json` を渡す。
  - `viewer.py <Name>-model.zip --out work/review.html` で単体HTMLビューアーを生成する。

### ⑥ 納品前 QA チェックリスト（全 5 項目）
モデルを本採用する前に、以下の画像を必ず目視確認する。
1. **目元比較**: 元立ち絵 vs 出力モデルの瞳の色・ハイライト・まぶた形状が一致しているか。
2. **顔監査（`face_audit.py`）**: 閉眼・ウインク・口開け・8 表情すべてで眉の残り線やパーツズレがないか。
3. **腕上げ動作（`excited` / `wave`）**: 肩トップに突起がないか、脇に白い隙間がないか、肘の曲がりが自然か。
4. **自動検証（`movement.json`）**: エラー 0 件（`wave` の 1 箇所の flipped triangles 警告のみで他 0 件が実用ライン）。
5. **単体 HTML ビューアー**: スライダー・表情・モーションが一通り正常に動くか。
6. **首・襟元・肩の 4 ポーズ目視（`Neutral` / `X=-12, Z=-8` / `X=+12, Z=+8` / `X=+12, Y=+8`）**: `ArtMeshNeck` 上端の透過ギャップ・顎線やマイクの焼き付き・傾き時の角はみ出しがないか、`ArtMeshFace` 顎下の残存ピクセルや `ArtMeshBody` の肩・襟元の欠け（髪切り抜き由来の穴・黒点）がないかを確認する。

### ⑦ Remotion 組み込み時の決定論設計 & ZIP タイムスタンプ罠
- **決定論的フレーム描画**: Remotion は複数タブで順不同にフレームを描画するため、`requestAnimationFrame` や累積 `dt` を使ってはならない。`src/components/Live2DAvatar.tsx` のように `frame` と `fps` だけから `.exp3.json` 表情・`ParamMouthOpenY` リップシンク・位相差まばたき・呼吸・首振りを毎フレーム算出する。
- **2 体同時表示時のメモリ & WebGL 後始末**:
  - `CubismFramework.initialize(256 * 1024 * 1024)` を確保し、2 体同時ロードでのヒープ不足を防ぐ。
  - コンポーネントのアンマウント時に `user.release()` と `gl.getExtension('WEBGL_lose_context')?.loseContext()` を呼び、複数シーン遷移時の WebGL コンテキスト枯渇を防ぐ。
- **WebGL バックエンド & 並列数上限**: Linux ヘッドレス CPU 環境では `--gl=swangle`、GPU 環境（Colab T4/L4 等）では `--gl=angle-egl` を使用する（`--gl=swiftshader` は Chromium 新版で非推奨のため WebGL が null になる場合がある）。また高 vCPU の GPU ランタイムで `--concurrency` を上げすぎると Chromium WebGL のクリッピングマスク（白目）が単発で黒潰れするため、Live2D 描画時の並列数は **`4` 以下**（`scripts/render-colab.py` の `auto` 上限 = `4`）に抑える。
- **ZIP エントリの 1980 年タイムスタンプ罠**:
  - モデル ZIP 内のファイルは更新日時が `1980-01-01` になっている場合がある。TTL 管理された一時領域配下へそのまま展開すると、古いファイルと誤認されて自動削除されることがある。
  - 展開時は必ず `unzip -DD` を使い、展開後に全ファイルの権限を `0644`・更新日時を現在時刻へ正規化する（`scripts/setup-live2d-sdk.mjs` に実装済み）。

---

## 5. 新シリーズ・別キャラを追加する最短手順

1. **立ち絵生成**: 2 章の基準で `832×1248` 透過 PNG を用意。
2. **差分生成**: 参照 5 シート + NanoBanana3 の T ポーズ差分を生成。
3. **モデル生成 & 調整**: `image-to-live2d` で分割 → 4 章の ①〜④ を `work/parts-v1` へ適用 → `produce.py` → ⑥ の目視 QA を通過させて `<CharName>-model.zip` を確定。
4. **リポジトリへの配置**:
   - モデルを `public/live2d/models/<name>/` へ展開形で置き、`scripts/setup-live2d-sdk.mjs` に新キャラの引数・`manifest.json` エントリを追加する（潮見巡=`meguru`、トレボ=`trebo` キーで追加済み。`Live2DAvatar` の `lead`/`junior` は白石・高橋のまま）。
   - `src/components/Live2DAvatar.tsx` 経由で `CharacterStage.tsx` / `ToolShortsVideo.tsx` 等から呼び出し。
5. **検証**:
   - `npm run typecheck && npm run lint`（エラー 0 件）
   - `npx remotion still ... --gl=swangle` でバストアップ構図（`bustFraction`）と透過合成を目視確認。
