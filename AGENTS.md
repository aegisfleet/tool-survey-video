# AGENTS.md — ポちのツール情報紹介チャンネル（@pochitools）運営ルール

このリポジトリ（`aegisfleet/tool-survey-video`）は、YouTube チャンネル **[ポちのツール情報紹介チャンネル（`https://youtube.com/@pochitools`）](https://youtube.com/@pochitools)** の公式運営・動画制作リポジトリです。動画生成・YouTube 投稿・チャンネル管理・コード変更を行う際は、以下のルールを必ず順守してください。

## 1. YouTube タイトル・概要欄・チャンネル運用ルール（必須）

- タイトル・概要欄・タグ・サムネイル・バナーは必ず [`docs/youtube-guidelines.md`](./docs/youtube-guidelines.md) に従うこと。
  - **横動画（16:9）**: `<具体的なベネフィット・課題解決>｜<ツール名>解説`（目安 32〜50 文字、最大 60 文字、`【ツール解説】` 固定プレフィックスおよび `#Shorts` 禁止）
  - **ショート動画（9:16）**: `<一言フック・ベネフィット>｜<ツール名> #Shorts`（または `<ツール名>｜<一言フック> #Shorts`。目安 25〜42 文字、最大 50 文字、末尾 ` #Shorts` 必須）
- **横動画（16:9）・ショート動画（9:16）の両サムネイルは「パターン2（黄色ポップ・エディトリアル×公式キャラ参照×ツールメタファー）」の AI 画像生成を標準とする（`ToolThumbnail` / `ToolShortsThumbnail` は暫定フォールバック）**:
  - **キャラクター参照（方法A）**: 必ず `public/characters/boss-explain.png`（白石 美咲）と `public/characters/junior-surprised.png`（高橋 翔太）を参照画像として渡し、太い白フチのステッカー切り抜き風で 16:9 は右側・9:16 は下半分へ 2 人並べて配置する。
  - **背景・配色**: 明るいゴールデンイエロー（`#FFD60A`）＋放射状コミック集中線（サンバースト）＋白いマンガ集中線のポップ・エディトリアル調で統一する（暗いサイバー／ネオン／回路基板系の「AI 生成感」のある背景は禁止）。
  - **大文字 3 要素上限＋ツールメタファー必須（箇条書き禁止）**: ①上部の黒丸ピル（ツール名）、②極太赤字＋白フチ黒影のメイン見出し＆太黒字＋白フチのサブ見出し、③黒枠の白角丸カード内にそのツールの働きが一目で伝わるフラットベクター図解メタファー（例: 分岐ツリー、クラウド7種 VS 自前OSS 4種、マイク→盾→PCカーソルなど）を必ず入れる。複数サービス比較回でも白カード内に細かい箇条書きリストを詰め込まず、「別パターン」作成時も黄色背景（`#FFD60A`）ルールは絶対に維持する。
  - 生成後は必ず目視で **①キャラクター（白石美咲ら）が抜けずに描画されていること**、②日本語・英字の誤字や文字潰れがないことを確認し、16:9 は `1920×1080`、9:16 は `1080×1920` の JPEG（2 MB 未満）へ変換してから設定する。参照画像のパスがツール側で弾かれる場合は `public/characters/boss-explain.png` 等をワークスペース直下へコピーして `file://` URI で渡すこと（参照省略によるキャラ抜き生成は禁止）。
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
- **前提知識ゼロから分かる平易な解説の徹底（全動画必須）**:
  - どの動画も「対象ツール・サービスを初めて聞く視聴者」が前半から迷わず理解できる構成にする。
  - **専門用語・ツール名・略語（例: `Devin`・`Cursor`・`トークン`・`VM`・`MCP`・`RAG`・`API` 等）は初出時に必ず 1 フレーズの平易な日本語で噛み砕く**（「自動でプログラムを書いてくれる人気開発AI『デビン』」「本を数冊まとめて読み込めるほどの記憶容量」など）。
  - **特典や注意点を唐突に出さない**: まず「そもそも何ができるサービス・ツールか」→「強み・特徴（日常の例え）」→「料金・特典・損しない注意点」の 3 段構成で段階的に伝える。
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
- **本編（16:9）は「画面で変化が見える実演シーン」を 1 つ必須にする（`layeredArchitecture` × `uiSpotlight` 併用標準）**:
  - 本編の尺は 4〜6 分を維持しつつ、検索意図（「どう使うか」）に応えるため、`CodePreviewCard`（コード／コマンド実行→出力変化）や `UiSpotlight`（実画面操作・UI ハイライト）を用いた実演シーンを最低 1 つ組み込むこと。
  - GUI / ダッシュボードを持つツールでは、`features` シーンに `layeredArchitecture` と `uiSpotlight`（公式スクリーンショット等）の両方を定義し、対話の `focus` を `"architecture"` → `"uispotlight"` で切り替えることで **16:9 本編・9:16 Shorts の両方でアーキ図解と実画面をシームレスに表示**できる。
  - 導入時の注意点・制約・ハマりどころを正直に扱う評価セクションは、煽り一辺倒の競合との差別化要素として必ず残すこと。
- **1 セリフ短文化・掛け合いテンポ指針（静的区間ゼロ化）**:
  - 各チャプターの 1 セリフは **5〜8 秒** を目安にし、10 秒を超える長い解説はメンターと後輩の 2 ターン以上の掛け合いに分割する（`ProblemSlide` / `EvaluationSlide` / `ShortsHookSlide` 側のナレーション進捗連動スポットライトと組み合わせ、6 秒以上の静止区間を作らない）。
- **Shorts の会話一貫性を壊さない（`intro` 省略・`shortsExclude` 対策）**:
  - `ToolShortsVideo` は `scenes.intro` を省略し、`shortsExclude: true` の行を除外して再生する。このため、直前の質問が省略された状態で「はい。」「たしかに、」「とても簡単です。」などの相槌・返答だけが残ると不自然な会話になる。
  - 質問と回答は原則 **ペアで残す** か、Shorts だけ言い回しを変える行に **`DialogueLine.shortsText` と専用の `DialogueLine.shortsAudioFile`（16:9 の `audioFile` とは別ファイル）をセットで指定**すること（`scripts/validate-props.mjs` が未設定・同一パス流用を自動エラー検知し、`scripts/render.mjs` が `shortsExclude` に連動して `stepsByLine` 等の図解ハイライトも自動再マップする）。
  - **Shorts の尺・掛け合い・本編誘導方針**: 発見・興味喚起の役割に特化し、基本 **60〜90 秒**（深掘り・番外編でも 160 秒以内・絶対上限 180 秒）を目安とする。`shortsExclude` で後輩の合いの手を削りすぎて同一話者が **3 行以上連続** するモノローグに崩さないこと（`scripts/validate-props.mjs` が自動警告）。`closing` の締めには `shortsText` ＋ `shortsAudioFile` で本編動画（関連動画）への誘導 CTA を自然に入れること。

## 3. 音声・BGM・視覚品質レビュー（必須）

- レンダリング前・レンダリング後・アップロード前の 3 段階で `scripts/review-audio.mjs` が自動実行される。`--skip-audio-review` は原則使用しないこと。
- BGM 素材を差し替える場合は事前に `npm run review:audio -- --bgm <file>` で先頭・内部・末尾の無音がないことを確認すること。
- **earshot によるオンデマンド SE 生成（`npm run se:generate`）**: 既存の Kenney CC0 素材（7 種）に加え、`tick`/`type`/`swoosh`/`riser`/`shimmer`/`pageFlip`/`resolve` の 7 種は [earshot](https://github.com/Leonxlnx/earshot)（CPU 完結・商用利用可・クレジット不要）で生成した実音源を標準同梱している。特定の動画で専用 SE が欲しい場合は `npm run se:generate -- --prompt "<英語プロンプト>" --out public/media/se/<name>.mp3` で即時合成し、`audio.se` へ指定できる（なお BGM やナレーションは earshot の対象外のため従来どおり別素材・TTS を使用する）。
- **効果音（SE）・BGM 抑揚方針＆エンディング重複禁止ルール**: チャプター遷移は Opensky 準拠の単一音（16:9 は `intro`: `chime`・その他: `whoosh`、Shorts は全チャプター `whoosh`）に統一し、ポップアップ（`pop`）・カットイン（`chime`/`sparkle`/`alert`）・スタンプ（`impact`/`alert`）・KPI カウントアップ（`tick`）など演出ごとに 16:9／Shorts 共通の `inferLineSe` およびスライド連動 SE を付与する。BGM は `<Bgm sectionGains={...}>` でセクション連動の緩やかな抑揚（`opener` 後半・`closing` 強調、`problem`・`evaluation` 控えめ）を自動適用する。`outro` ジングルは `EndingOutroSlide` 専用とし、直前の `closing`（まとめ）シーンでは絶対に使用しない（`scripts/validate-props.mjs` が自動エラー検知）。
- TTS 音声クリップは `npm run review:audio -- --voice <file_or_dir>`（および `render.mjs` ステージング時）でクリッピング・DC オフセット・デジタルクリックを自動検査すること。
- **TTS ボイス・`style`・話速統一ルール（白石美咲 `Leda`・高橋翔太 `Puck` の声質劣化・ピッチ低下・話速差防止）**:
  - 白石美咲（`voice: "Leda"`）は `characters.lead.ttsStyle` 準拠、高橋翔太（`voice: "Puck"`）は `characters.junior.ttsStyle` 準拠の**明るく高エネルギーな固定 `style`** を全シーン（`problem` や `evaluation` の注意点・懸念点セリフを含む）で一貫して渡すこと。`28-year-old` / `Young, energetic, bright` を省略したり、注意点セリフで `"Thoughtful"` / `"steady"` / `"Warm"` / `"serious"` 等へ切り替えると、声質が年配化したり高橋のピッチ（F0）が 50〜90 Hz 急落して別人のように聞こえるため厳禁。
  - **話速統一（`--lead-tempo 1.12` / `--junior-tempo 1.12`）**: `scripts/produce-video.mjs` はデフォルトで白石・高橋の双方に `1.12x` のテンポ補正を適用し、高橋側だけ遅く聞こえる話速差を防ぐ。
  - **話者別ピッチ（F0）一貫性自動検査**: `scripts/review-audio.mjs --props` は各話者のボディ全クリップの中央値 F0 を算出し、同一話者の中央値から `22% 以上かつ 35 Hz 以上` 低下したクリップを自動でエラー検知（レンダリング前にブロック）する。
  - TTS 台本内で「白石美咲」を読ませる際は `しらいしみさき` とひらがな表記にすること（「美咲」が「みずき」と誤読されるのを防ぐ）。また `ChatGPT dots` のように英単語が誤読されやすいサービス名は、読点を入れて `チャットジーピーティー、ドッツ` と指定し「ドットコム」誤読を防ぐこと。
  - **数字・難読熟語の誤読防止（ひらがな表記ルール）**: 「全部入り」を「ぜんぶはいり」と誤読するような熟語や、 ニューラル TTS は「4万」を「しまん」、「7万」を「しちまん」、「9万」を「くまん」等と誤読しやすいため、**画面字幕（`props.json`）は数字表記のままにしつつ、TTS 入力台本では `よんまん`・`よんせん`・`ななまん`・`きゅうまん`、また「400超」のように「ちょう（兆）」と聞き間違えやすい `数字+超` は `よんひゃくごえ`、「8つ」のように「エッジ」等へ誤読されやすい `1つ〜9つ` は `ひとつ`〜`やっつ`〜`ここのつ` のようにひらがなで明記**すること（`scripts/validate-props.mjs` が誤読しやすい数詞を警告する）。
  - **短尺クリップのノーマライズ**: `npm run audio:normalize`（`scripts/normalize-voice.mjs`）は 3.2 秒未満の短尺クリップで 2-pass `loudnorm` が音量を落とす問題を回避するため、自動的に `volumedetect`＋リミッター経路へフォールバックする。
- **レンダリング前・全クリップ音声聴取監査（必須・`--emit-audit-wavs`）**: ニューラル TTS 特有の語頭欠け（例: `ふたり対談` → `うと、対談`）・製品名誤読（例: `OpenShorts` → `オープンショット`）・ボコーダー歪みは DSP や一部サンプリング聴取だけでは見逃す。Colab レンダリング前に必ず `npm run review:audio -- --props <props.json> --emit-audit-wavs /tmp/<slug>_audit` で全クリップ結合 WAV（`main_part*.wav` / `shorts_all.wav`）と `audit-manifest.txt` を生成し、**全パートを `view_file` で直接聴取して実発話と字幕を 1 行ずつ突合**すること。不備があれば該当クリップのみ再生成・正規化・再聴取してからレンダリングへ進む。
- 背景動画（`<OffthreadVideo>` / `OmniClipLayer` / `ShortsBackdrop`）は必ず `<Loop durationInFrames={...}>` でラップし、途中表示シーンでは `<Sequence from={...}>` 内に配置して 0 秒目から再生・ループさせること（`render.mjs` が `ffprobe` で `omniVideoDurationSec` を自動計測・注入する）。
- Shorts 動画は `SafeZoneShorts` 静止画で上部 `108px`・右端 `92px`・下部 `430px` の UI 被りがないことを確認し、サムネイルは JPEG 2 MB 未満かつ文字切れ・不自然な改行がないことを目視確認すること。
- **複数サービス比較マップの原則（`layeredArchitecture` カタログモード）**: 比較・まとめ動画で複数サービスを並べる際は、2サービスを1枠に詰め込まず **1サービス1カード** で独立配置し、データフローではない比較マップでは意味のない矢印（`edges`）を引かず `edges: []` にすること。ノードの説明文は必ず `sublabel`（`sub` は誤記として `validate-props.mjs` が自動エラー検出）を使い、Shortsで複数サービスを1セリフにまとめる場合は `stepsByLine[*].shortsNodes` / `shortsCallout` で読み上げと強調枠を完全同期させる。
- **ツール固有SVG図解の原則（動画編集UI等の無関係パーツ流用禁止）**: `CodePreviewCard` のデフォルト動画編集タイムライン（`FRAME 0000`・音声レベルメーター・`TSX / GPU / BGM` 3トラック）は動画生成ツール専用。CLI・ネットワーク・セキュリティ・リモートデスクトップ等の非動画ツールでは必ず `previewKind: 'terminal'` を指定するか、`AnimatedRemoteDesktopDemo` / `AnimatedDiffReview` / `AnimatedArchitectureDiagram` のように対象ツールの仕組みを直接描写する専用SVGコンポーネントを作成・接続すること。
- **見出しディセンダー見切れ・図解ヘッダー重なり防止（必須QA）**: `MaskRevealText` 等のアニメーションラッパーやツール名大見出しは、英字ディセンダー（`g`・`p`・`y`・`q`・`j` 等）が下部で見切れないよう `lineHeight >= 1.15` とアニメーション完了後の `overflow: 'visible'` を維持し、`layeredArchitecture.title` は Shorts コンパクト表示で右側のフェーズバッジと重ならない **18 文字以内** を目安にする（`scripts/validate-props.mjs` が自動警告）。アップロード前のフレーム検品では必ず `02 / OVERVIEW`（Hook）のツール名見出しと Shorts の図解フレームを抽出して文字見切れがないか目視確認すること。

- **ツールスコアの動画内記載禁止（必須）**: 調査レポートの総合スコア（例：`総合84点`）は次回再調査時に変動する可能性があるため、スライド見出し・テロップ・台本・スタンプのいずれにも記載しない（`scripts/validate-props.mjs` が自動エラー検出）。
- **OSS動画での「クレカ不要」表現禁止（必須）**: `meta.isOss: true` のOSSツール紹介では「クレジット登録不要」「クレカ不要」を強調しない。代わりに Apache-2.0 / MIT などの商用利用条件、または OSS でも API キー課金・GPU 要件・別途辞書配置が必要な注意点がある場合のみ明示する（`scripts/validate-props.mjs` が自動エラー検出）。
- **文字揺れ禁止 & ミックス頭上余裕（True-Peak `-2.5 dB`）**: H.264/YouTube 圧縮での文字にじみを防ぐため、テキストを含むステージ全体への微細ドリフト（`computeOrganicDrift`）や Rough.js のフレーム再抽選シードは使わない。また音声ノーマライズは `TARGET_TP = -2.5 dB` で頭上余裕を確保し、`volume={1.15}`＋BGM＋SE ミックス時の `-0.1 dB` クリッピングを事前防止する。

## 4. コード品質・セキュリティ・公開設定

- コード変更時は `npm run lint`（Biome）および `npm run typecheck` の通過を確認し、PR 経由（squash merge）で `main` に反映すること。CI がすべて通過した PR は `npm run pr:merge -- --create --title "..." --body "..."`（または `--pr <番号>`）で CI 通過監視＋自動 squash merge まで 1 コマンドで完了してよい。
- YouTube チャンネル ID、OAuth クライアントシークレット、リフレッシュトークンは絶対にリポジトリや PR・チャット履歴へコミット／出力しないこと（公開ハンドル `https://youtube.com/@pochitools` は可。チャンネル ID は `--channel-id` または `YOUTUBE_CHANNEL_ID` で実行時のみ渡す）。
- YouTube へのアップロードは既定の `--privacy private` のまま行い、ユーザーが YouTube Studio で確認したうえで公開する運用とする。承認回数を最小化するため、音声ノーマライズ・props 検証・Colab L4 一括レンダリング・QA コンタクトシート抽出・動画品質自動 QA ゲート（`quality-overview.json` / `quality-shorts.json` とも `PASS` 必須）・16:9／9:16 両サムネイル JPEG 変換・非公開一括アップロードまでは 1 コマンド `npm run produce -- ... --upload --privacy private`（`scripts/produce-video.mjs`）に統合して実行する。
  - **単一承認バックグラウンド監視パターン**: Colab レンダリングは 15〜20 分かかるため、`nohup npm run produce -- --slug <slug> --props <props.json> --overview-thumb <16x9> --shorts-thumb <9x16> --title "..." --shorts-title "..." --upload --privacy private > /tmp/produce-<slug>.log 2>&1 &` のようにログファイルへ切り離して 1 回で起動し、完了監視（`[produce] ALL_DONE`）および Colab ランタイム削除確認はローカルの `/tmp/produce-<slug>.log` 閲覧のみで完結させる（待機中に `colab_mcp.py runtimes` を繰り返し実行しない）。なお自動 QA 通過後に上がる動画は `private` であり、公開前には必ず抽出済みの `qa_overview.jpg` / `qa_shorts.jpg` を目視検品する。
  - 個別アップロード時は `npm run upload:pair` に必ず `--overview-thumbnail` と `--shorts-thumbnail` の両方を渡し、動画公開後の再生リスト同期＋`tool-survey-report` への動画リンク PR 作成・CI 通過後自動マージには `npm run upload:pair -- --post-publish --manifest <outDir>/<slug>-upload-result.json`（または `--slug <slug> --overview-id <id> --shorts-id <id>`）を標準使用する。
- **再生リスト追加のタイミング（公開後・レポート反映とセット）**: 削除済み・非公開の空枠が再生リストに残るのを防ぐため、非公開アップロード時には再生リストへ追加せず、**YouTube Studio で公開した後、`tool-survey-report` の `_reports/<slug>.md` へ動画リンクを反映するタイミングで** `node scripts/upload-youtube.mjs --add-to-playlist <videoId>`（Shorts は `--shorts`、番外編は `--extra` を付与）を実行して公開再生リストへ追加する。通常のツール解説（本編 `PLXVgReDnqtlg` / Shorts `PLN_9hnY8ZxHs`）と番外編（本編 `PLAWZTDZzHDqI` / Shorts `PLFgx22sR4nBs`）は再生リストを完全分離して管理する。これによりレポート反映 PR のマージ時の Pages ビルドでホーム画面の「新着解説動画」にも即座に反映される。

## 5. 3D モーション部品の段階的導入・自発的クオリティ向上ルール（必須）

- **1 動画 1 表現の自発的アップグレード**:
  - 動画の映像クオリティを継続的に引き上げるため、**新しい動画を 1 本制作するたびに、ユーザーからの都度指示を待たずに自発的に「新たな商用レベルの 3D 表現（新規 3D 部品の追加、または既存 3D 部品の高度化）」を 1 つ以上組み込む**こと（運用詳細・技術知見・導入台帳は [`docs/3d-motion-evolution.md`](./docs/3d-motion-evolution.md) を参照）。
  - 追加する 3D 表現は単発で使い捨てず、次以降の動画でも props 切替で再利用できる共通部品としてリポジトリへ定着させること。
- **次回動画の初回ターゲット**:
  - 次の動画制作では、まず **オープニング部分の 3D 表現（`3D Opening`）** を導入し、以降はチャプター遷移・立体アーキテクチャ図解・比較ステージ・実演 UI ショーケース・エンディングへと 1 動画ずつ段階的に拡充する。
- **商用クオリティ基準（中途半端な 3D 表現の禁止）**:
  - 3D 部品を本番投入する際は必ず ① Google Colab L4 で `/usr/share/glvnd/egl_vendor.d/10_nvidia.json` による **実 NVIDIA L4 ハードウェア WebGL（`ANGLE ... NVIDIA L4`）稼働をログ確認**（CPU フォールバック禁止）、② **2 パス以上のキーフレーム目視 QA** によるライティング・ブルーム・タイポグラフィ視認性の検証、③ **フレーム番号ベースの決定論的同期**（音声・字幕と 1 フレーム単位で一致）を満たすこと。
  - 新規 3D 部品を動画へ導入したら、[`docs/3d-motion-evolution.md`](./docs/3d-motion-evolution.md) の導入台帳（Component Registry）を更新すること。

## 6. 動画公開時の振り返り・継続的シフトレフト改善ルール（必須）

- **毎回公開のタイミングで振り返りを実施する（自発実行）**:
  - ユーザーが YouTube Studio で動画を公開し、公開後同期（`npm run upload:pair -- --post-publish ...`）を実行するタイミングで、**ユーザーからの個別指摘の有無にかかわらず、必ずその回の制作作業全体を振り返る**こと。
- **振り返りの必須観点**:
  1. **承認回数・やり直し回数の削減（シフトレフト）**: 制作中に発生したエラー、手動リトライ、コマンド失敗、タイムアウト、CLI・ファイル名の不整合などを洗い出し、次回は 1 回の実行で通るよう事前プリフライト・自動補正・スクリプト統合へ前倒しする。
  2. **完成動画の客観的レビュー（必須・16:9 本編 & 9:16 Shorts 両方）**: 公開済み **16:9 本編**（12 枚コンタクトシート＋`quality-overview.json`）と **9:16 Shorts**（10 枚コンタクトシート＋`quality-shorts.json`）の両方から代表フレームを抽出して目視し、定量指標（静的 lull 数・モーション量・輝度ドロップ等）と照合したうえで、①Opener の改行・余白、②1 セリフ長・掛け合いテンポ・Shorts 連続モノローグ崩れの有無、③チャプター名やテンプレート文言の適合度、④字幕行数・文字サイズ・コントラスト・画面と音声の一致（特に Shorts の `evaluation`）、⑤視覚的フックと Shorts→本編誘導 CTA の 5 観点で客観評価を行う。
  3. **映像・音声・レイアウト QA の仕組み化**: 客観レビューで見つかった表示崩れ・改行・余白・テンポ・演出上の課題を、その動画限りの対処で終わらせず、共通コンポーネント・静的チェック・`docs/agents/01〜04` へ還元する。
- **更新対象と反映フロー**:
  - 見つかった改善点に応じて、**自動チェック（`scripts/validate-props.mjs` / `produce-video.mjs` / `review-audio.mjs`）・制作ツール／共通コンポーネント・運用手順書（`AGENTS.md` / `docs/*.md`）** のうち必要なものを更新し、PR 作成 → CI 通過 → `main` マージまで完了させる。
  - 公開後同期の完了報告とあわせて、実施した振り返り内容と反映した改善 PR（改善点がなかった場合は確認済みの旨）をユーザーへ簡潔に共有する。

- **Shift-left lessons (2026-12-20 `nanomuse` retrospective)**:
  - **No `● REC` viewfinder decoration**: Keep `OpenerHookSlide` free of meaningless `REC` camera labels.
  - **Never mix React inline `border` shorthand with `borderTop`/`borderLeft`**: Always use explicit per-side borders on panels with state-dependent focus colors so transitioning to active never overwrites the thick top/left accent bar.
  - **Channel Thumbnail Brand Consistency (Yellow Sunburst Pattern 2)**: Always match the `@pochitools` bright yellow sunburst comic-halftone Pattern 2 style (black tool pill, red-and-white headline, white diagram card, white-outlined characters) rather than switching to dark backgrounds.
  - **Japan-User Practical Caveats for Overseas Tools**: When covering overseas or self-hostable OSS tools, explicitly verify and state the account authentication model (e.g., email OTP vs. Google OAuth), official relay/cloud hosting jurisdiction, and practical Japan-usage recommendations (e.g., self-host + BYOK) in `quickstart` and `evaluation`.

- **Shift-left lessons (2026-12-21 `cinetic` retrospective)**:
  - **TTS 入力台本の英字・略語カタカナ統一ルール**: 画面字幕（`props.json`）は正確な英語表記（`Codex CLI`・`Claude Code`・`Cinetic` 等）を維持しつつ、TTS 生成へ渡す入力テキストでは英字製品名・略語を明示的にカタカナ表記（例：`コーデックス シーエルアイ`・`クロードコード`・`シネティック`）へ統一し、クリップ間での読み揺れ（例：`intro[0]` だけ「コーダックス」になる現象）を事前防止する。レンダリング前の直接聴取対象に `intro[0]` も含める。
  - **単一フォーマット差し替えの高速化**: `ToolShortsVideo` は `scenes.intro` を含まないため、`intro[*]` のみ修正する場合は `scripts/render-colab.py --job ToolOverviewVideo:...` と `scripts/upload-youtube.mjs` で 16:9 本編のみ再レンダリング・差し替えを行い、Shorts の重複アップロードと不要な GPU 時間を省く。
  - **動画品質自動 QA（`scripts/review-video-quality.py`, PR #118）の継続活用**: `produce-video.mjs` で毎回 H.264／Rec.709 メタデータ・PTS フレーム間隔異常（0件）・5秒以上の低変化区間（lull）を定量記録し、次期改善（`-colorspace bt709` 明示タグ付け・静止区間のマイクロ演出強化）の指標として活用する。

- **Shift-left lessons (2026-12-21 `token-economizer` retrospective)**:
  - **サムネイル参照画像のステージング手順**: 過去ターンの `watermarked_img_*` 参照 ID が失効している場合や `artifacts/file_generation/...` 配下がツール側で弾かれる場合は、直近の公開済み黄色サンバーストサムネイルをワークスペース直下（例: `ref_thumb_16x9.jpg` / `ref_thumb_9x16.jpg`）へコピーして `file://` URI で参照することで、一発でブランド統一デザインを生成できる。
  - **Rec.709 明示タグ付けの定着（PR #120）**: `scripts/render-colab.py` の `--color-space=bt709` 指定により、`review-video-quality.py` で `color_space` / `color_transfer` / `color_primaries` すべて `bt709`・PTS コマ落ち 0 件を本編・ショート両方で確認できた。
  - **TTS カタカナ統一の初回一発通過**: `トークンエコノマイザー`・`コパイロット シーエルアイ`・`エムシーピー`・`スイーベンチ`・`アールティーケー` を最初からカタカナ表記で生成したことで、読み揺れによる差し替え再レンダリングが 0 回となった。

- **Shift-left lessons (2026-12-23 `sourcery` retrospective)**:
  - **単一承認バックグラウンド実行 & QA ゲート付き非公開アップロード**: `npm run produce` が 10 分超でコマンドタイムアウトした後に `colab_mcp.py runtimes` で状態ポーリングすると追加承認が発生するため、`nohup ... > /tmp/produce-<slug>.log 2>&1 &` で起動しログ閲覧のみで進捗・ランタイム削除・`[produce] ALL_DONE` を確認する運用へ統一。`scripts/produce-video.mjs` に `quality-overview.json` / `quality-shorts.json` の `PASS` を検証する QA ゲート（`--force-upload` で上書き可）を追加し、`--upload --privacy private` を安全に一気通貫実行できるようにした。
  - **`--post-publish --manifest` 対応**: `scripts/upload-pair.mjs` が自身の出力 `<slug>-upload-result.json` から `slug` / `overviewId` / `shortsId` を自動読み込みできるようにし、公開後同期コマンドの引数指定ミスを防止。

- **Shift-left lessons (2026-12-24 `omniroute` retrospective)**:
  - **`数字+超` の TTS 読み誤り防止（`400超` → `よんひゃくごえ`）**: 「400超」を TTS へそのまま渡すと「よんひゃくちょう（400兆）」と読まれるため、画面字幕は `400超` のまま維持しつつ TTS 台本では必ず `よんひゃくごえ` とひらがな表記する。`scripts/validate-props.mjs` の `TTS_MISREAD_NUMERAL_RE` に `数字+超` を追加し、事前警告で検知できるようにした。
  - **完全デタッチ起動による 1 回承認の定着**: `nohup ... &` だとサブシェルが標準出力 FD を保持して 10 分タイムアウトすることがあるため、Python `subprocess.Popen(..., stdin=DEVNULL, stdout=log, stderr=STDOUT, start_new_session=True, close_fds=True)` で起動することで 3 秒以内に即座に制御を戻し、以降の進捗監視・QA・公開後 `--post-publish --manifest` まで最小承認で完結できることを確認した。

- **Shift-left lessons (2026-12-24 `earshot` retrospective)**:
  - **レンダリング前スキーマ検証の強化（`scripts/validate-props.mjs`）**: `characters.{lead,junior}.avatar`・`scenes.opener.{interruptText,okConclusion}`・`scenes.features.architectureNote`・`scenes.closing.title`・`layeredArchitecture.layers[].id` / `edges` を事前エラー化し、Colab レンダリング開始後のランタイムクラッシュをローカル段階で即検知できるようにした。
  - **OSS ライセンス表記の誤検知解消**: `OSS_NO_CARD_RE` をクレジットカード系（`クレジットカード` / `クレカ` / `カード登録` / `クレジット登録`）に限定し、CC0・MIT 由来の「クレジット表記不要」が誤ってエラーにならないよう修正した。
  - **サムネイル生成時の公式キャラ必須チェックと参照ステージング**: ツール制約で `artifacts/file_generation/...` 配下の参照画像が読めない場合に参照を省略するとキャラ抜きサムネになるため、必ず `public/characters/boss-explain.png` 等をワークスペース直下へコピーして渡し、16:9・9:16 両方でキャラクター描画を目視確認してからアップロードする。

- **Shift-left lessons (2026-12-27 `hugo` & `ai-campaigns-202612` retrospective)**:
  - **Opener `ngQuestion` 読点禁止＆切替前後フレーム確認**: `scenes.opener.ngQuestion` に読点（`、`）があると `normalize-voice.mjs` の無音検出が文中の読点ポーズへ `audioSwitchRatio` を誤スナップし、高橋のセリフ途中で白石の「ちょっと待って！」へ切り替わる事故が起きる。読点なしの短い一息フレーズ（5.5秒以内）を徹底し、`validate-props.mjs` の読点警告＋切替時刻の前後フレーム目視確認を必須とする。
  - **Shorts `shortsExclude` 直後の接続語断絶と `layeredArchitecture` コールアウトはみ出しの恒久対策**: `shortsExclude` で直前の文脈を削った直後に「そこで今回は」「そのため」「だからこそ」「なので」等で始まるセリフは脈絡が切れるため、`SHORTS_ORPHAN_REPLY_RE` に接続語パターンを追加して事前エラー化した。また `LayeredArchitecture` 右上コールアウトピルは 9:16 縦画面で幅上限（430px）を超えるとはみ出すため、SVG 側でフォント自動縮小＋`textLength` 上限ガードを実装し、`validate-props.mjs` でも `stepsByLine[*].callout` の 18 文字超を事前警告するようにした。
  - **キャンペーン・無料枠の個人 vs 法人・VC 条件の厳密化**: SNS まとめ投稿の検証時は「個人プラン対象」と「法人・VC調達必須」を混同しない（例：ChatGPT の GPT-6.3 Astra 3倍枠は個人 Plus/Pro も対象だが Fast 通常消費は Business 限定、AWS Activate Founders は個人開発者も対象だが Google for Startups Start や Grok for Startups は VC 等の条件がある）。
  - **画像生成クォータ枯渇時の Pillow Pattern 2 サムネイル生成**: 画像生成ツールがクォータ超過した場合でも、`public/characters/boss-explain.png`・`junior-surprised.png` と `NotoSansCJK-Bold.ttc` を用いた Pillow 合成で黄色サンバースト Pattern 2（16:9 / 9:16）を文字化けゼロ・1秒未満で代替生成できる。

- **Shift-left lessons (2026-12-28 `cloudflare` retrospective)**:
  - **`1つ〜9つ` の TTS 数詞誤読防止（`8つ` → `やっつ`）**: 「どんな8つのサービス」を数字のまま TTS へ渡すと「どんなエッジサービス」と誤読された。画面字幕は `8つ` のまま維持しつつ TTS 入力台本では `やっつ` とひらがな表記し、`scripts/validate-props.mjs` の `TTS_MISREAD_NUMERAL_RE` に `[1-9１-９一二三四五六七八九]つ` を追加して事前警告できるようにした。
  - **`props.audio.bgm` / `props.audio.se.*` の `public/` 実在検証**: `props.audio.se` に誤ったパス（例: `media/se-*.wav` vs 実体は `public/media/se/*.wav`）を指定すると Colab レンダリング開始後に 404 で落ちるため、`scripts/validate-props.mjs` で `public/` 配下の実在を事前エラー検知するガードを追加した（標準 SE を使う場合は `props.audio.se` を省略する）。

- **Shift-left lessons (2026-12-28 `alma` retrospective)**:
  - **必須キャラクタープロフィール項目の事前検証（`scripts/validate-props.mjs`）**: `props.characters.{lead,junior}` の `reading`・`age`・`roleLabel`・`bio`・`focusNote` が欠けると 16:9 イントロの `CharacterIntroCard` が空白になるため、`validate-props.mjs` で必須・非空文字列として事前エラー化。
  - **サブスク / OAuth 認証と API キー対応の一次ソース確認**: ツール紹介の `quickstart` 台本を書く前に、上流ソース（例: `settings_providers.go`）で直接 OAuth 対応（Claude Pro/Max・GitHub Copilot 等）や CLI/ACP 経由のサブスク利用可否（ChatGPT Codex CLI・Gemini CLI 等）を必ず確認し、「APIキー必須」と誤って説明しない。

- **Shift-left lessons (2026-12-28 `anno-ai-7battles` retrospective)**:
  - **プリフライトと `upload-youtube.mjs` のタイトル規約完全一致（`scripts/produce-video.mjs`）**: `produce-video.mjs` の Step 0 プリフライトが半角パイプ `|` を許容していたため、Colab レンダリング完了後の Step 5 で初めて全角パイプ `｜` エラーとなった。`produce-video.mjs` でも全角 `｜` と大文字 `#Shorts` を厳格検証するよう統一し、レンダリング開始前に 0 秒で検知できるようにした。
  - **9:16 Shorts の 3 分（180 秒）上限の事前ガード（`scripts/validate-props.mjs`）**: `shortsExclude` 除外後の Shorts 推定尺（`opener + body/1.10 + 10s`）が 175 秒を超えるとエラー、160 秒超で警告を出すガードを追加し、長編記事の解説動画でもレンダリング前に Shorts 尺超過を確実に防止できるようにした。

- **Shift-left lessons (2026-12-29 `openshorts` retrospective)**:
  - **早口・自然キーの Opener 音声レシピ＋事前 WAV プレビュー**: Gemini TTS で過度なハイテンション指示を行うと基本周波数（F0）が本編比 +25〜35%（例: 白石 245 Hz → 333 Hz）跳ねて別人の声に聞こえる。本編と同じ自然な声域（高橋 約 190〜200 Hz・白石 約 230〜250 Hz）のまま軽快・ハキハキ生成し、ピッチ維持の `ffmpeg atempo=1.18`＋`-14 LUFS` 正規化で 7.5〜8.0 秒へ仕上げる。テンションやキーを調整する際は、動画レンダリング前にチャットで WAV プレビュー確認を挟む。
  - **Colab ランタイム選定（`T4 High-RAM` 優先・2 vCPU 回避）とタイムアウト延長**: `scripts/render-colab.py` は `--variant gpu --accelerator T4 --shape highmem`（8 vCPU + 50 GB RAM + T4、本編＋Shorts 一括で約 16 分）を優先し、2 vCPU の `T4 SHAPE_STANDARD`（60 分超）は回避して `CPU High-RAM`（8 vCPU）へフォールバックする。また Remotion CLI へ `--timeout=120000`（PR #178）を渡して Live2D 初回フレームのタイムアウトを防止する。
  - **Live2D 欠け／カクつき・Shorts 空チャプターの恒久ガード（PR #175–#180）**: `Live2DAvatar.tsx` の直接欠け判定＋隣接フレーム限定 `lastGood`（`<= 2` フレーム、並列タブの 12 フレーム鋸歯状カクつき解消）・`cov.core >= 0.50` チューニング、`src/timing.ts` の共通 `filterShortsDialogue()` による `shortsExclude` 空チャプター自動スキップ（16 秒無音静止を防止）、`scripts/review-video-quality.py` の `openerSawtoothHits`・Shorts 10 秒以上／本編 14 秒以上の静止区間 FAIL・Shorts 顔 ROI 拡張（`y=255..345`）＋単発 1.5% 抜け検知を標準化した。

## 7. サブエージェント分業・再帰的レビュー制作フロー（標準運用）

動画制作の前工程（調査・シナリオ・Props 設計・レビュー）は、責務とコンテキストを分離するため **4 つの専門サブエージェント** に分業し、各ロール専用の独立ドキュメント（`docs/agents/`）のみを読み込ませて実行する。

### 役割分担と独立ドキュメント
1. **① Researcher（ネタ調査）**: [`docs/agents/01-researcher.md`](./docs/agents/01-researcher.md) — 一次ソース裏取りと構造化ファクトシート作成
2. **② Scriptwriter（シナリオ作成）**: [`docs/agents/02-scriptwriter.md`](./docs/agents/02-scriptwriter.md) — 16:9 本編・9:16 Shorts の掛け合い台本、初見向け用語補足、TTS 読み台本、タイトル案作成
3. **③ Props Builder（Props 設計）**: [`docs/agents/03-props-builder.md`](./docs/agents/03-props-builder.md) — `ToolVideoProps` 当てはめと `validate-props.mjs` 検証
4. **④ Reviewer（独立レビュー）**: [`docs/agents/04-reviewer.md`](./docs/agents/04-reviewer.md) — ①〜③の突合チェックと `PASS` / `REVISE` 判定

### オーケストレーション & 再帰的改善ループ（親エージェント担当）
- **独立読み込み**: 各サブエージェント起動時は、自身の担当ドキュメント（`docs/agents/0X-*.md`）と前工程の成果物のみを渡す（他ロールのドキュメントや `AGENTS.md` 全体は読ませない）。
- **原因別差し戻し（最大 3 ラウンド）**:
  - ④ Reviewer が `REVISE` を返した場合、Blocker の差し戻し先に応じて上流サブエージェントへ修正指示を送り、影響する下流工程を再実行して再度 ④ Reviewer へ回す:
    - `01-researcher` 差し戻し → ① → ② → ③ → ④
    - `02-scriptwriter` 差し戻し → ② → ③ → ④
    - `03-props-builder` 差し戻し → ③ → ④
  - Blocker が 0 件（`PASS`）になった時点でループ終了。3 ラウンド目で残った判断事項のみユーザーへ確認する。
- **実制作の実行（親エージェント集約）**: ④ Reviewer が `PASS` を出した後、TTS 生成・音声正規化・サムネイル作成・Colab レンダリング・品質 QA・非公開アップロード・公開後同期・振り返り PR は親エージェントが一気通貫で実行する。
- **振り返りルールの反映先**: 公開後の振り返りで得た新ルールは、該当ロールの `docs/agents/0X-*.md` と `docs/agents/04-reviewer.md` へ直接反映し、ドキュメントの肥大化を防ぐ。
