#!/usr/bin/env node
/**
 * Parse a tool-survey-report Markdown file into a Remotion props JSON skeleton.
 *
 * Usage:
 *   node scripts/parse-report.mjs --in sample/imozuru.md --out sample/props-generated.json
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const getArg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const inputPath = getArg('in');
const outputPath = getArg('out');

if (!inputPath || !outputPath) {
  console.error('Usage: node scripts/parse-report.mjs --in <report.md> --out <props.json>');
  process.exit(1);
}

const raw = fs.readFileSync(path.resolve(inputPath), 'utf8');

// Extract YAML frontmatter
const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
if (!fmMatch) {
  console.error('No YAML frontmatter found in input Markdown.');
  process.exit(1);
}
const fmText = fmMatch[1];
const bodyText = fmMatch[2];

const pickScalar = (key) => {
  const re = new RegExp(`^\\s*${key}:\\s*(.+)$`, 'm');
  const m = fmText.match(re);
  return m ? m[1].trim().replace(/^['"]|['"]$/g, '') : '';
};

const pickBool = (key) => pickScalar(key).toLowerCase() === 'true';

const pickNestedList = (parentKey) => {
  const lines = fmText.split(/\r?\n/);
  const items = [];
  let inBlock = false;
  let baseIndent = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!inBlock) {
      if (new RegExp(`^\\s*${parentKey}:\\s*$`).test(line)) {
        inBlock = true;
        baseIndent = line.search(/\S/);
      }
      continue;
    }
    if (!trimmed) continue;
    const indent = line.search(/\S/);
    if (indent <= baseIndent) break;
    const itemMatch = trimmed.match(/^-\s+(.+)$/);
    if (itemMatch) items.push(itemMatch[1].trim().replace(/^['"]|['"]$/g, ''));
  }
  return items;
};

const pickEvalPoints = (key) => {
  const lines = fmText.split(/\r?\n/);
  const res = [];
  let inBlock = false;
  let baseIndent = 0;
  let cur = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!inBlock) {
      if (new RegExp(`^\\s*${key}:\\s*$`).test(line)) {
        inBlock = true;
        baseIndent = line.search(/\S/);
      }
      continue;
    }
    if (!trimmed) continue;
    const indent = line.search(/\S/);
    if (indent <= baseIndent) break;
    const pt = trimmed.match(/^-\s+point:\s*(-?\d+)/);
    if (pt) {
      if (cur) res.push(cur);
      cur = {point: Number(pt[1]), reason: ''};
      continue;
    }
    const rs = trimmed.match(/^reason:\s*(.+)$/);
    if (rs && cur) {
      cur.reason = rs[1].trim().replace(/^['"]|['"]$/g, '');
    }
  }
  if (cur) res.push(cur);
  return res;
};

const pickSection = (num) => {
  const re = new RegExp(`^##\\s+\\*{0,2}${num}\\.[^\\n]*\\n([\\s\\S]*?)(?=^##\\s+|$)`, 'm');
  const m = bodyText.match(re);
  return m ? m[1].trim() : '';
};

const pickBullets = (sectionText, limit = 3) => {
  const res = [];
  for (const line of sectionText.split(/\r?\n/)) {
    const m = line.match(/^\*\s+\*\*(.+?)\*\*:\s*(.+)$/);
    if (m) {
      res.push({title: m[1].trim(), summary: m[2].trim().replace(/`([^`]+)`/g, '$1')});
      if (res.length >= limit) break;
    }
  }
  return res;
};

const pickCommands = (sectionText, limit = 3) => {
  const cmds = [];
  const codeBlocks = sectionText.matchAll(/```(?:sh|bash|text)?\r?\n([\s\S]*?)```/g);
  for (const block of codeBlocks) {
    for (const line of block[1].split(/\r?\n/)) {
      const t = line.trim();
      if (t && !t.startsWith('#')) {
        cmds.push(t);
        if (cmds.length >= limit) return cmds;
      }
    }
  }
  return cmds;
};

const toolName = pickScalar('tool_name') || 'Tool';
const toolReading = pickScalar('tool_reading') || toolName;
const category = pickScalar('category') || '開発ツール';
const developer = pickScalar('developer') || '';
const officialSite = pickScalar('official_site') || '';
const description = pickScalar('description') || '';
const startingPrice = pickScalar('starting_price') || '無料';
const score = Number(pickScalar('score') || 80);
const evalSummary = pickScalar('summary') || description;

const sec3 = pickSection(3);
const sec5 = pickSection(5);
const features = pickBullets(sec3, 3).map((f) => ({
  title: f.title.slice(0, 28),
  summary: f.summary.slice(0, 68) + (f.summary.length > 68 ? '…' : ''),
}));

const plusPoints = pickEvalPoints('plus_points').slice(0, 3);
const minusPoints = pickEvalPoints('minus_points').slice(0, 2);
const relatedTools = pickNestedList('related_tools').slice(0, 5);
const commands = pickCommands(sec5, 3);

const props = {
  meta: {
    toolName,
    toolReading,
    category,
    developer,
    officialSite,
    isOss: pickBool('is_oss'),
    hasFreePlan: pickBool('has_free_plan'),
    startingPrice,
    score,
  },
  characters: {
    lead: {
      name: '白石 美咲',
      roleLabel: '解説・進行',
      avatar: 'characters/boss.png',
      accentColor: '#6366F1',
    },
    junior: {
      name: '高橋 翔太',
      roleLabel: '新人・質問役',
      avatar: 'characters/junior.png',
      accentColor: '#0EA5E9',
    },
  },
  scenes: {
    hook: {
      headline: description.slice(0, 44) + (description.length > 44 ? '…' : ''),
      subheadline: `${category} / ${startingPrice}`,
      highlights: [
        pickBool('is_oss') ? `OSS / ${startingPrice}` : `料金: ${startingPrice}`,
        plusPoints[0]?.reason.slice(0, 26) || '高い実用性と独自性',
        `総合スコア ${score} / 100`,
      ],
    },
    problem: {
      title: `${toolName} が解決する課題と利用の流れ`,
      painPoints: [
        '一般的なAI検索では上位記事の浅い要約になりがち',
        '一次資料の裏付けや専門用語の網羅が難しい',
        '検証なしのハルシネーションを防ぎにくい',
      ],
      solutionSteps: [
        '調査テーマ・問いと探索ルートを設計',
        '一次資料を要約せずローカルへ保存',
        '引用を行番号ベースで機械照合',
        '検証済みのレポート・洞察を出力',
      ],
    },
    features: {
      title: `${toolName} の主要機能 3 選`,
      items:
        features.length > 0
          ? features
          : [{title: '主要機能', summary: description.slice(0, 64)}],
      architectureNote: `${category} としてローカル環境で再現性高く運用可能。`,
    },
    quickstart: {
      title: 'セットアップとクイックスタート',
      prerequisites: ['公式ドキュメントの動作環境を確認', '基本機能は無料／APIキー不要から開始可能'],
      commands: commands.length > 0 ? commands : ['# 公式サイトのインストール手順を参照'],
    },
    evaluation: {
      title: '本音の評価（Pros / Cons）と関連ツール',
      score,
      plusPoints,
      minusPoints,
      relatedTools,
    },
    closing: {
      title: 'まとめ & 詳細レポート',
      summary: evalSummary,
      cta: '詳しい比較表・導入コマンドは概要欄のレポートへ！',
    },
  },
  audio: {
    bgm: 'media/bgm-theme.mp3',
    narrationSegments: [],
  },
};

fs.mkdirSync(path.dirname(path.resolve(outputPath)), {recursive: true});
fs.writeFileSync(path.resolve(outputPath), JSON.stringify(props, null, 2) + '\n', 'utf8');
console.log(`Generated props JSON: ${path.resolve(outputPath)}`);
