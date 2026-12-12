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

const pickEvalReasons = (key) => {
  const lines = fmText.split(/\r?\n/);
  const res = [];
  let inBlock = false;
  let baseIndent = 0;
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
    const rs = trimmed.match(/^reason:\s*(.+)$/);
    if (rs) {
      res.push(rs[1].trim().replace(/^['"]|['"]$/g, ''));
    }
  }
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
    const m = line.match(/^[*-]\s+\*\*(.+?)\*\*[：:]\s*(.+)$/);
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
const reportSlug = path.basename(inputPath, path.extname(inputPath));
const reportUrl = `https://aegisfleet.github.io/tool-survey-report/reports/${reportSlug}/`;
const description = pickScalar('description') || '';
const startingPrice = pickScalar('starting_price') || '無料';
const evalSummary = pickScalar('summary') || description;

const sec3 = pickSection(3);
const sec5 = pickSection(5);
const features = pickBullets(sec3, 3).map((f) => ({
  title: f.title.slice(0, 28),
  summary: f.summary.slice(0, 68) + (f.summary.length > 68 ? '…' : ''),
}));

const pros = pickEvalReasons('plus_points').slice(0, 3);
const cons = pickEvalReasons('minus_points').slice(0, 2);
const relatedTools = pickNestedList('related_tools').slice(0, 5);
const commands = pickCommands(sec5, 3);

const props = {
  meta: {
    toolName,
    toolReading,
    category,
    developer,
    officialSite,
    reportUrl,
    isOss: pickBool('is_oss'),
    hasFreePlan: pickBool('has_free_plan'),
    startingPrice,
  },
  characters: {
    lead: {
      name: '白石 美咲',
      reading: 'しらいし みさき',
      age: '28歳',
      roleLabel: '解説・進行',
      bio: 'ITツール全般・効率化・問題解決が得意な、しっかり者で面倒見の良い頼れる先輩上司。',
      catchphrase: '「そこは押さえておきましょう！」',
      avatar: 'characters/boss.png',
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
      catchphrase: '「えっ、そんなこともできるんですか？」',
      avatar: 'characters/junior.png',
      accentColor: '#0EA5E9',
      ttsVoice: 'Puck',
      ttsStyle:
        'Energetic, curious, and polite 24-year-old Japanese male junior engineer. Bright, friendly tone, natural upbeat pace, expressive genuine reactions. Maintain consistent vocal pitch and energy throughout.',
    },
  },
  scenes: {
    intro: {
      title: '今日の解説メンバー',
      subtitle: '頼れる先輩上司 × ポテンシャル新人でお届けします',
      dialogue: [
        {
          speaker: 'lead',
          text: 'こんにちは！ITツールの解説と進行を担当する、白石美咲です。気になるツールの要点を、わかりやすく解説していきます。',
        },
        {
          speaker: 'junior',
          text: '新人の高橋翔太です！視聴者のみなさんと同じ目線で、素朴な疑問をどんどん聞いていきます！',
        },
        {speaker: 'lead', text: 'それではさっそく、今日取り上げるツールを見ていきましょう。'},
      ],
    },
    hook: {
      headline: description.slice(0, 44) + (description.length > 44 ? '…' : ''),
      subheadline: `${category} / ${startingPrice}`,
      highlights: [
        pickBool('is_oss') ? `OSS / ${startingPrice}` : `料金: ${startingPrice}`,
        pros[0]?.slice(0, 28) || '高い実用性と独自性',
        pros[1]?.slice(0, 28) || `${category} の注目ツール`,
      ],
    },
    problem: {
      title: `${toolName} が解決する課題と利用の流れ`,
      ngLabel: 'NG · 従来の課題',
      painPoints: [
        '導入前の環境構築や手作業の負担が大きい',
        '再現性や安全性を保ちながら素早く検証しにくい',
        '既存ワークフローとの連携に手間がかかる',
      ],
      solutionSteps: [
        `${toolName} をローカルまたは開発環境に導入`,
        '最小構成で設定・初期化を実行',
        '日常の開発・検証フローに組み込み',
        'チーム全体で高速かつ安全に運用',
      ],
    },
    features: {
      title: `${toolName} の主要機能 3 選`,
      items:
        features.length > 0 ? features : [{title: '主要機能', summary: description.slice(0, 64)}],
      architectureNote: `${category} としてローカル環境で再現性高く運用可能。`,
    },
    quickstart: {
      title: 'セットアップとクイックスタート',
      prerequisites: [
        '公式ドキュメントの動作環境を確認',
        '基本機能は無料／APIキー不要から開始可能',
      ],
      commands: commands.length > 0 ? commands : ['# 公式サイトのインストール手順を参照'],
    },
    evaluation: {
      title: '強みと注意点（Pros / Cons）と関連ツール',
      pros,
      cons,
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
fs.writeFileSync(path.resolve(outputPath), `${JSON.stringify(props, null, 2)}\n`, 'utf8');
console.log(`Generated props JSON: ${path.resolve(outputPath)}`);
