# AGENTS.md — ポちのツール情報紹介チャンネル（@pochitools）運営ルール

このリポジトリ（`aegisfleet/tool-survey-video`）は、YouTube チャンネル **[ポちのツール情報紹介チャンネル（`https://youtube.com/@pochitools`）](https://youtube.com/@pochitools)** の公式運営・動画制作リポジトリです。動画生成・YouTube 投稿・チャンネル管理・コード変更を行う際は、以下のルールを必ず順守してください。

## 1. YouTube タイトル・概要欄・チャンネル運用ルール（必須）

- タイトル・概要欄・タグ・サムネイル・バナーは必ず [`docs/youtube-guidelines.md`](./docs/youtube-guidelines.md) に従うこと。
  - **横動画（16:9）**: `<具体的なベネフィット・課題解決>｜<ツール名>解説`（目安 32〜50 文字、最大 60 文字、`【ツール解説】` 固定プレフィックスおよび `#Shorts` 禁止）
  - **ショート動画（9:16）**: `<一言フック・ベネフィット>｜<ツール名> #Shorts`（または `<ツール名>｜<一言フック> #Shorts`。目安 25〜42 文字、最大 50 文字、末尾 ` #Shorts` 必須）
- **横動画サムネイル（16:9）は高CTRな AI 画像生成を標準とする（`ToolThumbnail` は暫定フォールバック）**:
  - スマホ一覧での視認性とクリック率を最優先し、**大文字 3 要素上限**（①結果・ベネフィット 1〜2 行の立体インパクト文字、②ツール名＋短い条件タグ、③コマンド／コード／UIから結果が見える立体ビジュアル）で構成する。
  - 生成後は必ず目視で日本語・英字の誤字や文字潰れがないか確認し、`1920×1080` JPEG（2 MB 未満）へ変換してから設定する。
- ショート動画をアップロードする際は `scripts/upload-youtube.mjs` に `--shorts` を指定し、自動タイトル検証を通すこと。
- 概要欄に記載する公式リポジトリ URL は、必ず `aegisfleet/tool-survey-report` 側の `_reports/<slug>.md` に記載された実 URL と一致させること。
- チャンネルバナー（`ChannelBanner`）を更新する場合は、モバイル対応セーフエリア（`1546 × 423 px`）内に主要テキスト・キャラクターが収まることを目視確認してから反映すること。

## 2. シナリオ作成・冒頭フック・実演シーン・Shorts 一貫性ルール（必須）

- **冒頭フック（`scenes.opener`）は必ず 2 話者掛け合い＆結論先出し**:
  - 必ず **高橋（NG 課題提起）→ 白石（「ちょっと待って！」割り込み＋結論・結果先出し）** の 2 話者音声で生成すること（単一話者生成は禁止）。冒頭の高橋はフックとして勢いのある高エネルギーなトーンで生成し、後半の白石と比べて音量・テンションが落ち込まないようにする（`scripts/review-audio.mjs --props` が前半・後半の音量バランスを自動検証する）。
  - 全体の尺は **9〜13 秒（上限 16 秒）**、白石の割り込み切替は **3〜5 秒（上限 6.5 秒）** を目安にし、`audioSwitchRatio` を割り込み直前の実時刻へ正確に合わせる。
  - `ngQuestion` は 2 行に収まる **34 文字以内** を目安にする。
- **数値・ベンチマーク訴求の一次情報・第三者検証ルール（根拠の薄いフック防止）**:
  - ベンダー自社ベンチマークのみの倍率・削減率（例: 「トークン1/9」「精度4.7倍」「90%削減」等）は、第三者の独立実測データや具体的な再現事例が確認できない限り **タイトル・サムネイル・冒頭フック（`opener` / `hook`）の主訴求に据えない** こと。
  - 第三者実測データが不足している場合は、**検証可能な設計構造・実用メリット・導入コスト（ライセンス・既存契約枠の流用・実運用実績）** を主軸に据え、公式ベンチマーク数値は中盤（`features` / `evaluation`）で「公式ベンチマーク参考値」としてトレードオフ（例: Recall 低下・自社ベンチバイアス）とセットで控えめに紹介する（`scripts/validate-props.mjs` が冒頭・サムネの倍率／削減率表現を自動警告する）。
- **話者役割（メンター導入・後輩質問）の徹底**:
  - ツールの紹介・解説を切り出す役割は常にメンター（`lead` / 白石美咲）とし、後輩（`junior` / 高橋翔太）は疑問・課題提起・リアクションを担う。`intro` で後輩がツール紹介を切り出す不自然な構成は避けること（`scripts/validate-props.mjs` が警告）。
- **部分修正時のシーン通し読みチェック（前後セリフの噛み合い確認）**:
  - シーン内の一部のセリフだけを差し替えた場合、未修正の隣接行（例: 質問行を書き換えた直後に「すごく簡単ですよ！」等の返答行が残るケース）との接続が破綻しやすい。部分修正後は必ず対象シーンの `dialogue[0]`〜末尾を通し読みし、全隣接行が自然につながることを確認すること（`scripts/validate-props.mjs` が非質問行の直後に直接返答が続くケースを自動警告）。
- **ローカルAIモデルのハードウェア要件・実測生成時間の明示（必須）**:
  - ローカル実行AIモデル（TTS・LLM・画像/動画生成等）を扱う際は、① **GPU必須か、CPUやApple Silicon（Mac / MPS）でも動くか**、② 相対倍率（「○倍高速」）だけでなく **計測GPU・環境名と具体的な実測生成時間（ms / 秒 / RTF）** を `quickstart`・`evaluation` に明記すること（`scripts/validate-props.mjs` が自動警告）。
- **導入手順の専門用語噛み砕き・公式手順の明示**:
  - `quickstart` のセリフでは `最新HEAD`・`ピン留め`・`モンキーパッチ`・`上流パッケージ` などの生の開発用語をそのまま使わず、視聴者に伝わる平易な日本語（「公式READMEの案内どおり、動作確認済みの特定バージョンを指定して入れ、推論部分だけ差し替える」等）へ噛み砕き、特殊な手順であっても公式の正規手順であることを明示すること（`scripts/validate-props.mjs` が自動警告）。
- **リモート・ネットワーク・セルフホスト系ツールの認証・セキュリティ明示（必須）**:
  - 遠隔操作・画面共有・VPN・セルフホスト系ツールを取り上げる際は、公式 `SECURITY.md` やドキュメントの一次情報を確認したうえで、①ホスト側の認証・接続許可方式（パスワード／トークン／ACL／都度承認の有無）、②外部（インターネット・外出先）からの接続可否と安全な境界（LAN 限定・Tailscale／VPN 経由・ポート開放厳禁）を `quickstart` または `evaluation` で必ず明示すること（`scripts/validate-props.mjs` が自動警告）。
- **冒頭 `intro` での定型キャラ自己紹介は省略・最小化する**:
  - 新規視聴者の離脱を防ぐため、`opener` で結論を先出しした後、`intro` で毎回「こんにちは、白石美咲です。後輩の高橋翔太です」といった定型自己紹介を入れず、そのままツールの要点・本題へ入ること（キャラ名は画面表示と掛け合いで自然に伝え、チャンネル紹介はエンディングに回す）。
- **本編（16:9）は「画面で変化が見える実演シーン」を 1 つ必須にする**:
  - 本編の尺は 4〜6 分を維持しつつ、検索意図（「どう使うか」）に応えるため、`CodePreviewCard`（コード／コマンド実行→出力変化）や `UiSpotlight`（実画面操作・UI ハイライト）を用いた実演シーンを最低 1 つ組み込むこと。
  - 導入時の注意点・制約・ハマりどころを正直に扱う評価セクションは、煽り一辺倒の競合との差別化要素として必ず残すこと。
- **Shorts の会話一貫性を壊さない（`intro` 省略・`shortsExclude` 対策）**:
  - `ToolShortsVideo` は `scenes.intro` を省略し、`shortsExclude: true` の行を除外して再生する。このため、直前の質問が省略された状態で「はい。」「たしかに、」「とても簡単です。」などの相槌・返答だけが残ると不自然な会話になる。
  - 質問と回答は原則 **ペアで残す** か、Shorts だけ言い回しを変える行に **`DialogueLine.shortsText` と `DialogueLine.shortsAudioFile` をセットで指定**すること（`scripts/validate-props.mjs` がレンダリング前に自動検証する）。
  - **Shorts の尺方針**: 発見・興味喚起の役割に特化し、テンポ（`1.10x`）が良ければ 3 分以内（目安 **2:30〜2:55**）で内容の濃さを優先し、無理に間引いて会話の流れを壊さないこと。

## 3. 音声・BGM・視覚品質レビュー（必須）

- レンダリング前・レンダリング後・アップロード前の 3 段階で `scripts/review-audio.mjs` が自動実行される。`--skip-audio-review` は原則使用しないこと。
- BGM 素材を差し替える場合は事前に `npm run review:audio -- --bgm <file>` で先頭・内部・末尾の無音がないことを確認すること。
- TTS 音声クリップは `npm run review:audio -- --voice <file_or_dir>`（および `render.mjs` ステージング時）でクリッピング・DC オフセット・デジタルクリックを自動検査すること。
- **TTS ボイス・`style` 指定ルール（白石美咲 `Leda` の声質劣化・読み揺れ防止）**:
  - 白石美咲（`voice: "Leda"`）を生成する際は、必ず `characters.lead.ttsStyle` 準拠の若年・高エネルギー指定（`"Young, energetic, bright, and friendly 28-year-old Japanese female tech mentor. Clear articulation, brisk upbeat pace, lively cheerful tone, youthful pitch. Maintain high energy throughout."`）をそのまま渡すこと。`28-year-old` / `Young, energetic, bright` を省略したり、`at moderate volume` / `Warm` 等を含めると年配・低速な声質へ変化するため禁止。
  - TTS 台本内で「白石美咲」を読ませる際は `しらいしみさき` とひらがな表記にすること（「美咲」が「みずき」と誤読されるのを防ぐ）。
  - **数字の誤読防止（ひらがな表記ルール）**: ニューラル TTS は「4万」を「しまん」、「7万」を「しちまん」、「9万」を「くまん」等と誤読しやすいため、**画面字幕（`props.json`）は数字表記のままにしつつ、TTS 入力台本では `よんまん`・`よんせん`・`ななまん`・`きゅうまん` のようにひらがなで明記**すること（`scripts/validate-props.mjs` が誤読しやすい数詞を警告する）。
  - **短尺クリップのノーマライズ**: `npm run audio:normalize`（`scripts/normalize-voice.mjs`）は 3.2 秒未満の短尺クリップで 2-pass `loudnorm` が音量を落とす問題を回避するため、自動的に `volumedetect`＋リミッター経路へフォールバックする。
- **レンダリング前 TTS 直接聴取チェック（必須）**: ニューラル TTS 特有のボコーダー歪み（ザラつき・金属音）や読み間違いは DSP のみでは日本語の破裂音・摩擦音と分離しきれないため、Colab レンダリング前に必ず冒頭音声（`*_opener.wav`）および Hook 音声（`*_hook_*.wav`）、カタカナ専門用語が密集するセリフを直接聴取検品し、ノイズがあれば読点（`、`）追加などで息継ぎを入れて該当クリップのみ再生成すること。
- 背景動画（`<OffthreadVideo>` / `OmniClipLayer` / `ShortsBackdrop`）は必ず `<Loop durationInFrames={...}>` でラップし、途中表示シーンでは `<Sequence from={...}>` 内に配置して 0 秒目から再生・ループさせること（`render.mjs` が `ffprobe` で `omniVideoDurationSec` を自動計測・注入する）。
- Shorts 動画は `SafeZoneShorts` 静止画で上部 `108px`・右端 `92px`・下部 `330px` の UI 被りがないことを確認し、サムネイルは JPEG 2 MB 未満かつ文字切れ・不自然な改行がないことを目視確認すること。
- **ツール固有SVG図解の原則（動画編集UI等の無関係パーツ流用禁止）**: `CodePreviewCard` のデフォルト動画編集タイムライン（`FRAME 0000`・音声レベルメーター・`TSX / GPU / BGM` 3トラック）は動画生成ツール専用。CLI・ネットワーク・セキュリティ・リモートデスクトップ等の非動画ツールでは必ず `previewKind: 'terminal'` を指定するか、`AnimatedRemoteDesktopDemo` / `AnimatedDiffReview` / `AnimatedArchitectureDiagram` のように対象ツールの仕組みを直接描写する専用SVGコンポーネントを作成・接続すること。
- **見出しディセンダー見切れ・図解ヘッダー重なり防止（必須QA）**: `MaskRevealText` 等のアニメーションラッパーやツール名大見出しは、英字ディセンダー（`g`・`p`・`y`・`q`・`j` 等）が下部で見切れないよう `lineHeight >= 1.15` とアニメーション完了後の `overflow: 'visible'` を維持し、`layeredArchitecture.title` は Shorts コンパクト表示で右側のフェーズバッジと重ならない **18 文字以内** を目安にする（`scripts/validate-props.mjs` が自動警告）。アップロード前のフレーム検品では必ず `02 / OVERVIEW`（Hook）のツール名見出しと Shorts の図解フレームを抽出して文字見切れがないか目視確認すること。

## 4. コード品質・セキュリティ・公開設定

- コード変更時は `npm run lint`（Biome）および `npm run typecheck` の通過を確認し、PR 経由（squash merge）で `main` に反映すること。CI がすべて通過した PR は `npm run pr:merge -- --create --title "..." --body "..."`（または `--pr <番号>`）で CI 通過監視＋自動 squash merge まで 1 コマンドで完了してよい。
- YouTube チャンネル ID、OAuth クライアントシークレット、リフレッシュトークンは絶対にリポジトリや PR・チャット履歴へコミット／出力しないこと（公開ハンドル `https://youtube.com/@pochitools` は可。チャンネル ID は `--channel-id` または `YOUTUBE_CHANNEL_ID` で実行時のみ渡す）。
- YouTube へのアップロードは既定の `--privacy private` のまま行い、ユーザーが YouTube Studio で確認したうえで公開する運用とする。承認回数を減らすため、16:9 本編と 9:16 Shorts の一括アップロード（サムネイル自動 JPEG 2 MB 未満圧縮込み）には `npm run upload:pair` を、動画公開後の再生リスト同期＋`tool-survey-report` への動画リンク PR 作成・CI 通過後自動マージには `npm run upload:pair -- --post-publish --slug <slug> --overview-id <id> --shorts-id <id>` を標準使用する。
- **再生リスト追加のタイミング（公開後・レポート反映とセット）**: 削除済み・非公開の空枠が再生リストに残るのを防ぐため、非公開アップロード時には再生リストへ追加せず、**YouTube Studio で公開した後、`tool-survey-report` の `_reports/<slug>.md` へ動画リンクを反映するタイミングで** `node scripts/upload-youtube.mjs --add-to-playlist <videoId>`（Shorts は `--shorts` 付与）を実行して公開再生リストへ追加する。これによりレポート反映 PR のマージ時の Pages ビルドでホーム画面の「新着解説動画」にも即座に反映される。
