#!/usr/bin/env node
/**
 * Validate a TrendingDailyVideo props JSON and generate YouTube chapters & description.
 *
 * Usage:
 *   node scripts/validate-trending.mjs <props.json> [--title "<title>"]
 *     [--emit-chapters <file.txt>] [--emit-description <file.txt>] [--print-meta]
 */
import fs from 'node:fs';
import path from 'node:path';

const FPS = 30;
const TRENDING_SECTION_HEAD_SEC = 0.6;
const TRENDING_TAIL_SEC = 1.2;
const DEFAULT_LINE_PAUSE_SEC = 0.28;
const TRENDING_PLAYLIST_URL = 'https://www.youtube.com/playlist?list=PLR_TfgrjbF1M';

// Count emphasis patterns prohibited by docs/trending-daily.md (e.g. "3件", "1件目", "もう1件")
const COUNT_EMPHASIS_RE = /(?:\d+\s*件目?|もう\s*[1一]\s*件)/;

const args = process.argv.slice(2);
const getOpt = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : undefined;
};
const propsArg = args.find((a) => !a.startsWith('--'));
if (!propsArg) {
  console.error(
    'Usage: node scripts/validate-trending.mjs <props.json> [--title "<yt-title>"] [--emit-chapters <path>] [--emit-description <path>] [--print-meta]',
  );
  process.exit(1);
}

const propsPath = path.resolve(propsArg);
const props = JSON.parse(fs.readFileSync(propsPath, 'utf8'));
const ytTitle = getOpt('--title');
const emitChapters = getOpt('--emit-chapters');
const emitDescription = getOpt('--emit-description');
const printMeta = args.includes('--print-meta');

const errors = [];
const warnings = [];

const lineFrames = (line, isLast) => {
  const sec =
    typeof line.durationSec === 'number' && line.durationSec > 0
      ? line.durationSec
      : Math.max(1.8, String(line.text || '').length * 0.14);
  const pauseSec = isLast ? 0 : (line.pauseAfterSec ?? DEFAULT_LINE_PAUSE_SEC);
  return Math.ceil(sec * FPS) + Math.round(pauseSec * FPS);
};

const formatTimestamp = (frames) => {
  const totalSec = Math.floor(frames / FPS);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

// Required top-level fields
for (const key of ['date', 'dateLabel', 'title', 'characters', 'sections']) {
  if (!props[key]) errors.push(`Missing required top-level field: ${key}`);
}
if (!Array.isArray(props.sections) || props.sections.length === 0) {
  errors.push('sections must be a non-empty array.');
}

// Count emphasis checks on title & thumbnail text
const checkNoCount = (label, text, asError = false) => {
  if (typeof text !== 'string' || !text.trim()) return;
  const m = text.match(COUNT_EMPHASIS_RE);
  if (m) {
    const msg = `${label} contains count emphasis "${m[0]}" ("${text.replace(/\n/g, ' / ')}") — use concrete names instead of item counts.`;
    if (asError) errors.push(msg);
    else warnings.push(msg);
  }
};

if (ytTitle) checkNoCount('YouTube title', ytTitle, true);
checkNoCount('thumbnailHeadline', props.thumbnailHeadline, true);
checkNoCount('thumbnailSub', props.thumbnailSub, true);

// Section & dialogue validation + chapter timing calculation
let cursorFrames = 0;
const chapters = [];

for (let sIdx = 0; sIdx < (props.sections || []).length; sIdx++) {
  const sec = props.sections[sIdx];
  chapters.push({from: cursorFrames, label: sec.label || sec.id});
  checkNoCount(`sections[${sIdx}].label`, sec.label, false);
  checkNoCount(`sections[${sIdx}].heading`, sec.heading, false);

  const topics = Array.isArray(sec.topics) ? sec.topics : [];
  if (topics.length === 0) {
    errors.push(`sections[${sIdx}] (${sec.id}) must have at least 1 topic.`);
  } else if (topics.length > 3) {
    warnings.push(
      `sections[${sIdx}] (${sec.id}) has ${topics.length} topics (recommended <= 3 for readability).`,
    );
  }

  for (let tIdx = 0; tIdx < topics.length; tIdx++) {
    checkNoCount(`sections[${sIdx}].topics[${tIdx}].name`, topics[tIdx]?.name, false);
    if (topics.length >= 3 && String(topics[tIdx]?.summary || '').length > 56) {
      warnings.push(
        `sections[${sIdx}].topics[${tIdx}].summary is ${topics[tIdx].summary.length} chars in a 3-card row (recommended <= 56 chars to avoid truncation).`,
      );
    }
  }

  const dialogue = Array.isArray(sec.dialogue) ? sec.dialogue : [];
  if (dialogue.length === 0) {
    errors.push(`sections[${sIdx}] (${sec.id}) has no dialogue lines.`);
  }

  let secFrames = Math.round(TRENDING_SECTION_HEAD_SEC * FPS);
  for (let dIdx = 0; dIdx < dialogue.length; dIdx++) {
    const line = dialogue[dIdx];
    if (typeof line.topicIndex === 'number') {
      if (line.topicIndex < 0 || line.topicIndex >= topics.length) {
        errors.push(
          `sections[${sIdx}].dialogue[${dIdx}].topicIndex=${line.topicIndex} is out of bounds (topics.length=${topics.length}).`,
        );
      }
    }
    checkNoCount(`sections[${sIdx}].dialogue[${dIdx}].text`, line.text, false);
    if (/[A-Za-z]{2,}/.test(String(line.text || '')) && !line.ttsText) {
      warnings.push(
        `sections[${sIdx}].dialogue[${dIdx}] contains Latin text without explicit ttsText kana reading.`,
      );
    }
    secFrames += lineFrames(line, dIdx === dialogue.length - 1);
  }
  cursorFrames += secFrames;
}

const totalFrames = cursorFrames + Math.round(TRENDING_TAIL_SEC * FPS);
const totalSec = totalFrames / FPS;

if (totalSec < 110 || totalSec > 180) {
  warnings.push(
    `Estimated total duration is ${totalSec.toFixed(1)}s (target for daily digest is ~150-180s, under 3 minutes).`,
  );
}

const chaptersText = chapters.map((c) => `${formatTimestamp(c.from)} ${c.label}`).join('\n');

const summarySection =
  (props.sections || []).find((s) => s.id === 'summary') || (props.sections || [])[0];
const topicNames = (summarySection?.topics || []).map((t) => t.name).filter(Boolean);
const dateDisplay = props.dateLabel || props.date || '';
const leadSummary =
  topicNames.length > 0
    ? `${dateDisplay}のAI開発トレンドを、潮見巡とトレボが約3分でダイジェスト。${topicNames.join('・')}などを紹介します。`
    : `${dateDisplay}のAI開発トレンドを、潮見巡とトレボが約3分でダイジェスト紹介します。`;

const descLines = [leadSummary, ''];
if (props.reportUrl) {
  descLines.push('▼ 元記事（詳細・出典はこちら）', props.reportUrl, '');
}
descLines.push('▼ 目次（チャプター）', chaptersText, '');
descLines.push('▼ 今日のAI開発トレンド 再生リスト', TRENDING_PLAYLIST_URL, '');
descLines.push(
  '※この動画はAIにより作成しています（台本・画像・音声）。内容に誤りがあった場合、訂正は元記事側で行います。最新情報は元記事をご確認ください。',
);
const descriptionText = `${descLines.join('\n')}\n`;

if (emitChapters) {
  fs.mkdirSync(path.dirname(path.resolve(emitChapters)), {recursive: true});
  fs.writeFileSync(path.resolve(emitChapters), `${chaptersText}\n`, 'utf8');
}
if (emitDescription) {
  fs.mkdirSync(path.dirname(path.resolve(emitDescription)), {recursive: true});
  fs.writeFileSync(path.resolve(emitDescription), descriptionText, 'utf8');
}

for (const w of warnings) console.warn(`[trending-warn] ${w}`);
for (const e of errors) console.error(`[trending-error] ${e}`);

if (printMeta) {
  console.log('\n=== Generated YouTube Chapters ===');
  console.log(chaptersText);
  console.log('\n=== Generated YouTube Description ===');
  console.log(descriptionText.trimEnd());
}

if (errors.length > 0) {
  console.error(
    `[trending-fail] ${path.basename(propsPath)} failed with ${errors.length} error(s), ${warnings.length} warning(s).`,
  );
  process.exit(1);
}

console.log(
  `[trending-ok] ${path.basename(propsPath)} passed (${totalSec.toFixed(1)}s, ${chapters.length} sections, ${warnings.length} warning(s)).`,
);
