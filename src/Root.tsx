import React from 'react';
import {Composition, Still} from 'remotion';
import {ToolOverviewVideo} from './ToolOverviewVideo';
import {ToolThumbnail} from './ToolThumbnail';
import {computeChapterTimings, totalVideoFrames} from './timing';
import {FPS, HEIGHT, ToolVideoProps, WIDTH} from './types';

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
    score: 85,
  },
  characters: {
    lead: {
      name: '先輩',
      roleLabel: 'テックリード',
      avatar: 'characters/boss.png',
      accentColor: '#6366F1',
    },
    junior: {
      name: '新人',
      roleLabel: 'エンジニア',
      avatar: 'characters/junior.png',
      accentColor: '#0EA5E9',
    },
  },
  scenes: {
    hook: {
      headline: '一次資料を芋づる式に保存・機械照合するAIリサーチスキル',
      subheadline: '要約禁止の原文ストア × 相棒スキル imogui',
      highlights: ['MITライセンス・完全無料OSS', '行番号ベースの厳密な引用照合', '総合スコア 85 / 100'],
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
      title: '本音の評価（Pros / Cons）と関連ツール',
      score: 85,
      plusPoints: [
        {point: 6, reason: '原文保存＋行番号照合＋盲検監査でハルシネーションを機械的に防止'},
        {point: 5, reason: '図書館情報学に基づく体系的な探索設計と充実した日本語ドキュメント'},
        {point: 4, reason: 'MIT OSS・完全無料・Python標準ライブラリのみで依存負担が極小'},
      ],
      minusPoints: [
        {point: -2, reason: 'Gear 2〜3 の深い探索ではトークン消費量と実行時間が大きくなりやすい'},
        {point: -2, reason: 'Paywall・ログイン壁・画像主体の資料は手動取り込み（ingest.py）が必要'},
      ],
      relatedTools: ['Claude Code', 'OpenAI Codex CLI', 'Antigravity CLI', 'Agent Skills', 'Perplexity'],
    },
    closing: {
      title: 'まとめ & 詳細レポート',
      summary: '一次資料の徹底的な裏付けと検証済みの洞察構築を強制できる、完成度の高いリサーチスキル群。',
      cta: '詳しい比較表・導入コマンドは概要欄のレポートへ！',
    },
  },
  audio: {
    bgm: 'media/bgm-theme.mp3',
  },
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
        durationInFrames={totalVideoFrames(computeChapterTimings())}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={({props}) => {
          const chapters = computeChapterTimings(props.audio?.segmentDurations ?? []);
          return {
            durationInFrames: props.durationInFrames ?? totalVideoFrames(chapters),
          };
        }}
      />
      <Still
        id="ToolThumbnail"
        component={ToolThumbnail}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={DEFAULT_PROPS}
      />
    </>
  );
};
