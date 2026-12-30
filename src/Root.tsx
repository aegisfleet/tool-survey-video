import type React from 'react';
import {Composition, Still} from 'remotion';
import trendingSampleProps from '../prototypes/trending-daily/trending-2026-12-30-props.json';
import {ChannelBanner} from './ChannelBanner';
import {SafeZoneShorts} from './SafeZoneShorts';
import {ToolOverviewVideo} from './ToolOverviewVideo';
import {ToolShortsThumbnail} from './ToolShortsThumbnail';
import {ToolShortsVideo} from './ToolShortsVideo';
import {ToolThumbnail} from './ToolThumbnail';
import {
  type TrendingDailyProps,
  TrendingDailyVideo,
  trendingDurationFrames,
} from './TrendingDailyVideo';
import {TrendingThumbnail, type TrendingThumbnailProps} from './TrendingThumbnail';
import {
  computeChapterTimings,
  computeShortsChapterTimings,
  DEFAULT_ENDING_SEC,
  DEFAULT_OPENER_SEC,
  filterShortsDialogue,
  totalVideoFrames,
} from './timing';
import {FPS, HEIGHT, SHORTS_HEIGHT, SHORTS_WIDTH, type ToolVideoProps, WIDTH} from './types';

const DEFAULT_PROPS: ToolVideoProps = {
  meta: {
    toolName: 'imozuru',
    toolReading: 'イモヅル',
    category: 'エージェントスキル集',
    developer: 'MaryCache',
    officialSite: 'https://github.com/MaryCache/imozuru',
    isOss: true,
    hasFreePlan: true,
    startingPrice: '無料',
  },
  characters: {
    lead: {
      name: '白石 美咲',
      reading: 'しらいし みさき',
      age: '28歳',
      roleLabel: '解説・進行',
      bio: 'ITツール全般・効率化・問題解決が得意な、しっかり者で面倒見の良い頼れる先輩上司。',
      focusNote: '仕組み・比較・注意点まで全体像を整理',
      avatar: 'characters/boss-normal.png',
      avatars: {
        normal: 'characters/boss-normal.png',
        explain: 'characters/boss-explain.png',
        playful: 'characters/boss-playful.png',
        caution: 'characters/boss-caution.png',
      },
      accentColor: '#6366F1',
      ttsVoice: 'Leda',
      ttsStyle:
        'Young, energetic, bright, and friendly 28-year-old Japanese female tech mentor. Clear articulation, upbeat natural pace, cheerful and reliable tone. Maintain consistent vocal pitch and energy throughout.',
    },
    junior: {
      name: '高橋 翔太',
      reading: 'たかはし しょうた',
      age: '24歳',
      roleLabel: '新人・質問役',
      bio: '素直で好奇心旺盛なポテンシャル新人。視聴者目線の疑問から実践的な応用まで引き出す。',
      focusNote: '料金・対応環境・導入前の疑問を代弁',
      avatar: 'characters/junior-normal.png',
      avatars: {
        normal: 'characters/junior-normal.png',
        thinking: 'characters/junior-thinking.png',
        surprised: 'characters/junior-surprised.png',
        sparkle: 'characters/junior-sparkle.png',
      },
      accentColor: '#0EA5E9',
      ttsVoice: 'Puck',
      ttsStyle:
        'Energetic, curious, and polite 24-year-old Japanese male junior engineer. Bright, friendly tone, natural upbeat pace, expressive genuine reactions. Maintain consistent vocal pitch and energy throughout.',
    },
  },
  scenes: {
    opener: {
      ngLabel: 'NG パターン',
      ngQuestion: 'AI検索の浅い要約をそのまま信じてない？',
      interruptBadge: '割り込み',
      interruptText: 'ちょっと待って！',
      okLabel: 'OK！結論から',
      okConclusion: '原文保存 × 行番号照合',
      okSubtext: '無料OSS「imozuru」で根拠ある調査へ！',
      durationSec: DEFAULT_OPENER_SEC,
    },
    intro: {
      title: '今日の解説メンバー',
      subtitle: '頼れる先輩上司 × ポテンシャル新人でお届けします',
    },
    hook: {
      headline: 'AIリサーチの『浅い要約』を終わらせる一次資料スキル集',
      subheadline: '要約禁止の原文ストア × 相棒スキル imogui',
      highlights: [
        'MITライセンス・完全無料OSS',
        '行番号ベースの厳密な引用照合',
        '相棒スキル imogui で4問盲検監査',
      ],
    },
    problem: {
      title: 'なぜ通常の AI 検索だけでは不十分なのか？',
      painPoints: [
        '検索上位の数件だけを読んで浅く要約しがち',
        '専門用語を外すと二次資料の孫引きになる',
        'ハルシネーションや根拠の欠落を防ぎにくい',
      ],
      solutionSteps: [
        '用語・人物・媒体を地図化して探索ルート（R1〜R6）を設計',
        '並列サブエージェントで一次資料を収集し原文のまま保存',
        '行番号ベースで引用を機械照合（不一致なら出力停止）',
        '相棒スキル imogui で台帳・監査済みの洞察レポートを統合',
      ],
    },
    features: {
      title: 'imozuru を支える 3 つの主要機能',
      items: [
        {
          title: '3段階ギア構成（Gear 1〜3）',
          summary: '軽い語彙把握から深い網羅調査・監査統合まで、調査条件に応じて自動で昇格。',
        },
        {
          title: '要約禁止＆行番号照合',
          summary: '原文を不変ストアに保存し、一字一句一致しない引用はHTML生成を止める厳格さ。',
        },
        {
          title: '相棒スキル imogui',
          summary: '台帳・数値検算・4問盲検監査を通して検証済みの洞察HTMLと知識の地図を構築。',
        },
      ],
      architectureNote:
        'Claude Code / Codex CLI / Antigravity 対応。4層ローカルワークスペース＋Python標準ライブラリCLIで構成。',
    },
    quickstart: {
      title: 'セットアップとクイックスタート',
      prerequisites: [
        'Python 3.10 以上（標準ライブラリのみで動作）',
        'Claude Code / Codex CLI / Antigravity 等の対応エージェント',
        'アカウント登録・API キー不要（OpenAlex もキー不要）',
      ],
      commands: [
        'npx skills add MaryCache/imozuru',
        '/plugin marketplace add MaryCache/imozuru',
        '/plugin install imozuru@imozuru',
      ],
      note: 'PDF抽出やOCRを使う場合のみ pdftotext / pdfminer.six 等を追加導入',
    },
    evaluation: {
      title: '強みと注意点（Pros / Cons）と関連ツール',
      pros: [
        '原文保存＋行番号照合＋盲検監査でハルシネーションを機械的に防止',
        '図書館情報学に基づく体系的な探索設計と充実した日本語ドキュメント',
        'MIT OSS・完全無料・Python標準ライブラリのみで依存負担が極小',
      ],
      cons: [
        'Gear 2〜3 の深い探索ではトークン消費量と実行時間が大きくなりやすい',
        'Paywall・ログイン壁・画像主体の資料は手動取り込み（ingest.py）が必要',
      ],
      relatedTools: [
        'Claude Code',
        'OpenAI Codex CLI',
        'Antigravity CLI',
        'Agent Skills',
        'Perplexity',
      ],
    },
    closing: {
      title: 'まとめ & 詳細レポート',
      summary:
        '一次資料の徹底的な裏付けと検証済みの洞察構築を強制できる、完成度の高いリサーチスキル群。',
      cta: '詳しい比較表・導入コマンドは概要欄のレポートへ！',
    },
    ending: {
      heading: 'ご視聴ありがとうございました！',
      subheading: '次のツール調査レポートもぜひチェックしてください',
      nextVideoLabel: '次のおすすめ動画はこちら',
      reportTitle: '詳しい比較表・導入コマンドは概要欄の調査レポートへ',
      reportUrlLabel: 'aegisfleet/tool-survey-report',
      subscribeLabel: 'チャンネル登録 & 高評価で応援よろしくお願いします！',
      durationSec: DEFAULT_ENDING_SEC,
    },
  },
  audio: {
    bgm: 'media/bgm-theme.mp3',
  },
};

const calculateShortsMetadata = ({props}: {props: ToolVideoProps}) => {
  const openerSec = props.scenes?.opener
    ? (props.scenes.opener.durationSec ?? DEFAULT_OPENER_SEC)
    : null;
  const chapters = computeShortsChapterTimings(
    {
      hook: filterShortsDialogue(props.scenes?.hook?.dialogue),
      problem: filterShortsDialogue(props.scenes?.problem?.dialogue),
      features: filterShortsDialogue(props.scenes?.features?.dialogue),
      quickstart: filterShortsDialogue(props.scenes?.quickstart?.dialogue),
      evaluation: filterShortsDialogue(props.scenes?.evaluation?.dialogue),
      closing: filterShortsDialogue(props.scenes?.closing?.dialogue),
    },
    {openerSec},
  );
  return {
    durationInFrames: totalVideoFrames(chapters),
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ToolOverviewVideo"
        component={ToolOverviewVideo}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={totalVideoFrames(
          computeChapterTimings([], undefined, {
            openerSec: DEFAULT_OPENER_SEC,
            endingSec: DEFAULT_ENDING_SEC,
          }),
        )}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={({props}) => {
          const dialogues = [
            props.scenes?.intro?.dialogue,
            props.scenes?.hook?.dialogue,
            props.scenes?.problem?.dialogue,
            props.scenes?.features?.dialogue,
            props.scenes?.quickstart?.dialogue,
            props.scenes?.evaluation?.dialogue,
            props.scenes?.closing?.dialogue,
          ];
          const openerSec = props.scenes?.opener
            ? (props.scenes.opener.durationSec ?? DEFAULT_OPENER_SEC)
            : null;
          const endingSec = props.scenes?.ending
            ? (props.scenes.ending.durationSec ?? DEFAULT_ENDING_SEC)
            : null;
          const chapters = computeChapterTimings(props.audio?.segmentDurations ?? [], dialogues, {
            openerSec,
            endingSec,
          });
          return {
            durationInFrames: props.durationInFrames ?? totalVideoFrames(chapters),
          };
        }}
      />
      <Composition
        id="ToolShortsVideo"
        component={ToolShortsVideo}
        width={SHORTS_WIDTH}
        height={SHORTS_HEIGHT}
        fps={FPS}
        durationInFrames={totalVideoFrames(
          computeShortsChapterTimings({}, {openerSec: DEFAULT_OPENER_SEC}),
        )}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={calculateShortsMetadata}
      />
      <Composition
        id="SafeZoneShorts"
        component={SafeZoneShorts}
        width={SHORTS_WIDTH}
        height={SHORTS_HEIGHT}
        fps={FPS}
        durationInFrames={totalVideoFrames(
          computeShortsChapterTimings({}, {openerSec: DEFAULT_OPENER_SEC}),
        )}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={calculateShortsMetadata}
      />
      <Still
        id="ToolThumbnail"
        component={ToolThumbnail}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={DEFAULT_PROPS}
      />
      <Still
        id="ToolShortsThumbnail"
        component={ToolShortsThumbnail}
        width={SHORTS_WIDTH}
        height={SHORTS_HEIGHT}
        defaultProps={DEFAULT_PROPS}
      />
      <Composition
        id="TrendingDailyVideo"
        component={TrendingDailyVideo}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={trendingDurationFrames(
          trendingSampleProps as unknown as TrendingDailyProps,
        )}
        defaultProps={trendingSampleProps as unknown as TrendingDailyProps}
        calculateMetadata={({props}) => ({
          durationInFrames: trendingDurationFrames(props),
        })}
      />
      <Still
        id="TrendingThumbnail"
        component={TrendingThumbnail}
        width={1280}
        height={720}
        defaultProps={trendingSampleProps as unknown as TrendingThumbnailProps}
      />
      <Still id="ChannelBanner" component={ChannelBanner} width={2560} height={1440} />
    </>
  );
};
