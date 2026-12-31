#!/usr/bin/env node
/**
 * Japanese YouTube Package Linter (Title × Thumbnail Pair + Chapters Guard)
 *
 * Inspired by youtube-agent-skill (title.py & chapters.py) and localized for
 * Japanese tech explainer channels (@pochitools):
 *   - 16:9 title <= 60 chars, full-width "｜" separator, front-22-char mobile hook check
 *   - 9:16 Shorts title <= 50 chars, full-width "｜" separator, exact "#Shorts" tag
 *   - Title vs. thumbnail copy complementarity (Japanese kanji/katakana/alnum token overlap)
 *   - Banned patterns: variable score leaks (e.g. "81点"), "クレカ不要" on MIT/Apache/BSD OSS
 *   - Optional --props chapter rules: 00:00 start, >= 3 chapters, each >= 10s
 */

import fs from 'node:fs';
import path from 'node:path';

const OVERVIEW_TITLE_MAX = 60;
const SHORTS_TITLE_MAX = 50;
const MOBILE_FRONT_WINDOW = 22;
const THUMB_TEXT_MAX_CHARS = 32;

const FILLER_OPENERS = [/^今回は/, /^ついに/, /^【速報】/, /^【衝撃】/, /^【必見】/, /^お知らせ/];

const VAGUE_BUZZWORDS = ['神ツール', '最強', 'ヤバい', 'やばい', '完全版', '究極', '革命'];

const STOP_TOKENS = new Set([
  '解説',
  '紹介',
  '徹底',
  '検証',
  '完全',
  '無料',
  'ツール',
  'shorts',
  'Shorts',
  '動画',
  '方法',
  '活用',
  'まとめ',
  'YouTube',
  'AI',
]);

function parseArgs(argv) {
  const opts = {
    title: '',
    shortsTitle: '',
    thumbText: '',
    shortsThumbText: '',
    propsPath: '',
    json: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--title') opts.title = argv[++i] ?? '';
    else if (a === '--shorts-title') opts.shortsTitle = argv[++i] ?? '';
    else if (a === '--thumb-text') opts.thumbText = argv[++i] ?? '';
    else if (a === '--shorts-thumb-text') opts.shortsThumbText = argv[++i] ?? '';
    else if (a === '--props') opts.propsPath = argv[++i] ?? '';
    else if (a === '--json') opts.json = true;
  }
  return opts;
}

/**
 * Extract meaningful Japanese & ASCII content tokens without external morphological analyzers.
 */
function extractTokens(text) {
  if (!text) return [];
  const matches = text.match(
    /[\u4e00-\u9fff]{2,}|[\u30a0-\u30ffー]{2,}|[A-Za-z0-9][A-Za-z0-9._+-]*/g,
  );
  if (!matches) return [];
  const tokens = [];
  for (const m of matches) {
    const norm = m.toLowerCase();
    if (norm.length < 2) continue;
    if (STOP_TOKENS.has(m) || STOP_TOKENS.has(norm)) continue;
    tokens.push(norm);
  }
  return [...new Set(tokens)];
}

function checkTitleCommon(label, title, maxLen, isShorts, errors, warnings, isOss) {
  if (!title) return;
  const len = [...title].length;
  if (len > maxLen) {
    errors.push(`${label}: ${len} chars exceeds max ${maxLen} ("${title}")`);
  }
  if (!title.includes('｜')) {
    errors.push(`${label}: missing full-width separator "｜"`);
  }
  if (isShorts && !title.includes('#Shorts')) {
    errors.push(`${label}: missing exact "#Shorts" tag (capital S required)`);
  }
  if (/\d{1,3}点/.test(title)) {
    errors.push(`${label}: contains variable report score pattern (e.g. "81点") — prohibited`);
  }
  if (isOss && /クレカ不要|クレジットカード不要/.test(title)) {
    errors.push(`${label}: contains "クレカ不要" for an OSS tool — prohibited`);
  }

  const front = [...title].slice(0, MOBILE_FRONT_WINDOW).join('');
  for (const re of FILLER_OPENERS) {
    if (re.test(front)) {
      warnings.push(
        `${label}: front-${MOBILE_FRONT_WINDOW} mobile hook starts with filler (${re}) — lead with concrete value instead`,
      );
      break;
    }
  }

  const hasNumber = /\d/.test(title);
  for (const bw of VAGUE_BUZZWORDS) {
    if (title.includes(bw) && !hasNumber) {
      warnings.push(`${label}: uses vague buzzword "${bw}" without a concrete number/spec anchor`);
    }
  }
}

function checkThumbPair(label, title, thumbText, errors, warnings) {
  if (!thumbText) return;
  const compactThumb = thumbText.replace(/\s+/g, '');
  const charCount = [...compactThumb].length;
  if (charCount > THUMB_TEXT_MAX_CHARS) {
    warnings.push(
      `${label} thumbnail text is ${charCount} chars (> ${THUMB_TEXT_MAX_CHARS}) — risk of cluttered mobile legibility`,
    );
  }
  if (/\d{1,3}点/.test(thumbText)) {
    errors.push(`${label} thumbnail text contains variable score pattern (e.g. "81点")`);
  }

  if (!title) return;
  // Strip tool name suffix after "｜" so naming the tool in both is not penalized
  const titleHead = title.split('｜')[0] ?? title;
  const titleTokens = extractTokens(titleHead);
  const thumbTokens = extractTokens(thumbText);
  if (thumbTokens.length === 0 || titleTokens.length === 0) return;

  const overlap = thumbTokens.filter((t) => titleTokens.includes(t));
  const overlapRatio = overlap.length / thumbTokens.length;
  if (overlap.length >= 3 && overlapRatio >= 0.6) {
    warnings.push(
      `${label} title & thumbnail overlap heavily (${overlap.length}/${thumbTokens.length} tokens: ${overlap.join(', ')}) — complement rather than repeat the title`,
    );
  }
}

function checkPropsChapters(propsPath, errors, warnings) {
  const raw = fs.readFileSync(path.resolve(propsPath), 'utf8');
  const props = JSON.parse(raw);
  const isOss = /MIT|Apache|BSD|GPL/i.test(
    `${props.license ?? ''} ${props.pricing ?? ''} ${JSON.stringify(props.scenes?.hook ?? '')}`,
  );

  // Check opener for banned patterns
  const opener = props.scenes?.opener;
  if (opener) {
    const openerStr = `${opener.ngQuestion ?? ''} ${opener.okConclusion ?? ''} ${opener.okSubtext ?? ''}`;
    if (/\d{1,3}点/.test(openerStr)) {
      errors.push('props.scenes.opener contains variable report score pattern');
    }
    if (isOss && /クレカ不要/.test(openerStr)) {
      errors.push('props.scenes.opener contains "クレカ不要" for an OSS tool');
    }
  }

  // Estimate YouTube chapter timing rules (00:00 start, >= 3 chapters, each >= 10s)
  const sceneOrder = [
    'intro',
    'hook',
    'problem',
    'features',
    'quickstart',
    'evaluation',
    'closing',
  ];
  const chapters = [];
  let cursor = Number(opener?.totalDurationSec ?? 10);
  chapters.push({id: 'opener', startSec: 0, durSec: cursor});
  for (const id of sceneOrder) {
    const lines = props.scenes?.[id]?.dialogue;
    if (!Array.isArray(lines) || lines.length === 0) continue;
    const dur = lines.reduce((sum, l) => sum + Number(l.durationSec ?? 6), 0);
    chapters.push({id, startSec: cursor, durSec: dur});
    cursor += dur;
  }

  if (chapters.length < 3) {
    errors.push(`YouTube chapters: only ${chapters.length} chapters (< 3 minimum)`);
  }
  if (chapters[0]?.startSec !== 0) {
    errors.push('YouTube chapters: first chapter must start at 00:00');
  }
  for (const ch of chapters) {
    if (ch.durSec < 10) {
      warnings.push(
        `YouTube chapters: scene "${ch.id}" is ${ch.durSec.toFixed(1)}s (< 10s YouTube chapter minimum; merge with neighbor in description)`,
      );
    }
  }
  return {isOss, chapterCount: chapters.length, totalDurationSec: Math.round(cursor)};
}

function main() {
  const opts = parseArgs(process.argv);
  if (!opts.title && !opts.shortsTitle && !opts.propsPath) {
    console.error(
      'Usage: node scripts/review-package.mjs --title "..." --shorts-title "..." [--thumb-text "..."] [--shorts-thumb-text "..."] [--props public/<slug>-props.json] [--json]',
    );
    process.exit(2);
  }

  const errors = [];
  const warnings = [];
  let propsMeta = null;

  if (opts.propsPath) {
    propsMeta = checkPropsChapters(opts.propsPath, errors, warnings);
  }

  const isOss = propsMeta?.isOss ?? false;
  checkTitleCommon('16:9 Title', opts.title, OVERVIEW_TITLE_MAX, false, errors, warnings, isOss);
  checkTitleCommon(
    '9:16 Shorts Title',
    opts.shortsTitle,
    SHORTS_TITLE_MAX,
    true,
    errors,
    warnings,
    isOss,
  );
  checkThumbPair('16:9', opts.title, opts.thumbText, errors, warnings);
  checkThumbPair('9:16', opts.shortsTitle, opts.shortsThumbText, errors, warnings);

  const verdict = errors.length === 0 ? 'PASS' : 'FAIL';
  const result = {
    verdict,
    overviewTitleLen: [...opts.title].length,
    shortsTitleLen: [...opts.shortsTitle].length,
    propsMeta,
    errors,
    warnings,
  };

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`[review-package] Verdict: ${verdict}`);
    if (opts.title)
      console.log(`  16:9 Title (${result.overviewTitleLen}/${OVERVIEW_TITLE_MAX}): ${opts.title}`);
    if (opts.shortsTitle)
      console.log(
        `  9:16 Title (${result.shortsTitleLen}/${SHORTS_TITLE_MAX}): ${opts.shortsTitle}`,
      );
    if (propsMeta) {
      console.log(
        `  Chapters: ${propsMeta.chapterCount} scenes, est. total ${propsMeta.totalDurationSec}s`,
      );
    }
    for (const e of errors) console.log(`  [ERROR] ${e}`);
    for (const w of warnings) console.log(`  [WARN]  ${w}`);
  }

  process.exit(errors.length === 0 ? 0 : 1);
}

main();
