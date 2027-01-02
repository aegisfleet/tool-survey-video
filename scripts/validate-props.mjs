#!/usr/bin/env node
/**
 * Pre-render validator for tool-survey-video props JSON.
 * Catches schema mismatches (missing arrays, wrong element types) and
 * slide-focus vs. dialogue-content contradictions before rendering starts.
 *
 * Usage:
 *   node scripts/validate-props.mjs public/<slug>-props.json
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const VALID_FOCUS_TARGETS = new Set([
  'both',
  'left',
  'right',
  'pros',
  'cons',
  'pain',
  'solution',
  'prerequisites',
  'commands',
  'feature-0',
  'feature-1',
  'feature-2',
  'features-0-1',
  'architecture',
  'code',
  'frameseek',
  'diffreview',
  'remotedesktop',
  'mesh3d',
  'audio3d',
  'arch3d',
  'radar3d',
  'cloth3d',
  'compare3d',
  'uispotlight',
  'videoshowcase',
]);

export const VALID_DIAGRAM_TONES = new Set(['accent', 'emerald', 'sky', 'indigo', 'rose']);

export const VALID_THEME_PRESETS = new Set([
  'studio-amber',
  'studio-cyan',
  'code-emerald',
  'creative-violet',
  'astryx-indigo',
  'rust-orange',
  'sec-crimson',
]);

// UI UX Pro Max-inspired WCAG 2.1 AA contrast audit for built-in theme presets
const THEME_CONTRAST_PALETTES = {
  'studio-amber': {bg: '#0F1624', card: '#172133', elevated: '#1F2C44', accentText: '#FDE047'},
  'studio-cyan': {bg: '#0A1726', card: '#132236', elevated: '#1A304A', accentText: '#7DD3FC'},
  'code-emerald': {bg: '#0A191E', card: '#12252A', elevated: '#18343B', accentText: '#6EE7B7'},
  'creative-violet': {bg: '#140E24', card: '#1D1533', elevated: '#281E47', accentText: '#D8B4FE'},
  'astryx-indigo': {bg: '#0B1328', card: '#141E38', elevated: '#1C2B4F', accentText: '#93C5FD'},
  'rust-orange': {bg: '#16110D', card: '#221A14', elevated: '#2E2219', accentText: '#FDBA74'},
};

function hexToRelLuminance(hex) {
  const clean = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(clean.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

export function contrastRatio(hex1, hex2) {
  const l1 = hexToRelLuminance(hex1);
  const l2 = hexToRelLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// Short English words (2-4 letters) surrounded by Japanese often misread by neural TTS (e.g. "Den" -> "ボルト")
const SHORT_EN_BRAND_RE =
  /(?:^|[぀-ヿ一-鿿\s「『（(])([A-Z][a-z]{1,3})(?=[぀-ヿ一-鿿\s」』）)、。！!？?]|$)/g;
const SAFE_SHORT_EN_WORDS = new Set([
  'Mac',
  'Win',
  'Web',
  'App',
  'Git',
  'Pro',
  'Max',
  'Bot',
  'Dev',
  'Run',
]);

const NON_3D_CATEGORY_ALLOW_RE =
  /3D|CG|メッシュ|レンダリング|CAD|ゲーム|空間|シェーダ|Blender|Unity|Unreal/i;

export const VALID_SE_KINDS = new Set([
  'pageFlip',
  'good',
  'bad',
  'whoosh',
  'swoosh',
  'riser',
  'chime',
  'shimmer',
  'impact',
  'outro',
  'resolve',
  'pop',
  'tick',
  'type',
  'sparkle',
  'alert',
]);

const PROS_CUE_RE = /強み|メリット|良い点|おすすめ|魅力|強固|抜群/;
const CONS_CUE_RE =
  /注意点|弱み|デメリット|制限|制約|限定的|良いことばかりじゃない|気をつけ|未実装|重くなりがち/;

// Leading Japanese backchannels / direct replies that sound abrupt if the preceding line was skipped in Shorts
const SHORTS_ORPHAN_REPLY_RE =
  /^(?:はい[。、！!]|ええ[。、！!]|そうなんです|その通り|まさに[。、]|もちろん[。、]|いいえ[。、]|たしかに[。、]|なるほど[。、]|とても簡単|すごく簡単|そこで|そのため|だからこそ|なので)/;
const ANSWER_ONLY_OPENING_RE =
  /^(?:すごく簡単|とても簡単|めちゃくちゃ簡単|実は簡単|いいえ[。、！!]|はい[。、！!])/;
const QUESTION_CUE_RE =
  /[？?]|(?:ですか|ますか|でしょうか|かな|どうなっ|どうやっ|なぜ|なんで|教えて)[。！!]*$/;
const INTRO_TOOL_PITCH_RE = /(?:を紹介|をご紹介|について解説|を解説|を取り上げ|というツール)/;
const NETWORK_REMOTE_TOOL_RE =
  /(?:リモート|遠隔|画面共有|VPN|SSH|セルフホスト|プロキシ|トンネル|Tailscale|WebRTC)/i;
const SECURITY_AUTH_CUE_RE =
  /(?:認証|ACL|トークン|パスワード|暗号化|TLS|HTTPS|権限|公開.*厳禁|ポート開放|セキュリティ)/i;
const VIDEO_TOOL_CUE_RE = /(?:動画|映像|ビデオ|アニメ|Remotion|FFmpeg|字幕|編集)/i;
const LOCAL_AI_GPU_CUE_RE = /(?:CUDA|VRAM|GPU)/i;
const CPU_OR_GPU_REQUIREMENT_RE = /(?:CPU|MPS|Apple Silicon|GPU必須|Mac)/i;
const SPEEDUP_RATIO_CUE_RE = /\d+(?:\.\d+)?\s*倍/;
const CONCRETE_LATENCY_RE = /(?:\d+(?:\.\d+)?\s*(?:ms|ミリ秒|秒)|RTF)/i;
const QUICKSTART_JARGON_RE = /(?:最新HEAD|ピン留め|モンキーパッチ|コミットハッシュ|上流パッケージ)/;
const SHORTS_BOUNDARY_AGREE_RE = /^(?:たしかに[。、]|その通り)/;
const MUTABLE_SCORE_RE = /(?:総合|評価)\s*\d{1,3}\s*点|スコア\s*[:：]?\s*\d{1,3}/;
const OSS_NO_CARD_RE = /(?:クレジットカード|クレカ|カード登録|クレジット登録).{0,6}不要/;

// Japanese numerals & native counters frequently misread by neural TTS (e.g. "4万" -> "しまん", "7万" -> "しちまん", "9万" -> "くまん", "400超" -> "よんひゃくちょう", "8つ" -> "エッジ")
const TTS_MISREAD_NUMERAL_RE =
  /(?:^|[^0-9０-９])([479４７９四七九][万千百人年月日時回倍個枚本件]|[12１２一二]日|[12１２一二]人|[1-9１-９一二三四五六七八九]つ|[0-9０-９一二三四五六七八九十百千万億]+超)/g;
// Unexpanded Latin tokens inside ttsText/shortsTtsText risk English-to-Japanese mispronunciation (e.g. "OpenShorts" -> "オープンショット")
const TTS_UNEXPANDED_LATIN_RE = /\b[A-Za-z]{2,}\b/g;
// Hiragana native counters fused directly with kango nouns can slur leading morae in neural TTS (e.g. "ふたり対談" -> "うと、対談")
const TTS_HIRAGANA_KANGO_SLUR_RE = /(ふたり|ひとり)(対談|会話|開発|運用|作業|体制|暮らし|旅)/g;
// Compound kanji frequently misread by neural TTS (e.g. "同型番" -> "どうけいばん" instead of "おなじかたばん")
const TTS_MISREAD_COMPOUND_RE = /(同型番)/g;
// Phone-call style non-sequitur answer to a Yes/No question (e.g. Q: "...できるんですか？" A: "はい、OpenShortsです。")
const QA_NAME_ONLY_REPLY_RE = /^はい[。、！!]\s*[A-Za-z0-9ぁ-んァ-ヶ一-龥ー]{2,20}です[。！!]/;

const checkStringArray = (errors, arr, fieldPath, {required = true, minLen = 0} = {}) => {
  if (arr === undefined || arr === null) {
    if (required) errors.push(`${fieldPath} is required and must be an array of strings.`);
    return;
  }
  if (!Array.isArray(arr)) {
    errors.push(`${fieldPath} must be an array of strings (got ${typeof arr}).`);
    return;
  }
  if (arr.length < minLen) {
    errors.push(`${fieldPath} must contain at least ${minLen} item(s).`);
  }
  arr.forEach((item, idx) => {
    if (typeof item !== 'string') {
      errors.push(`${fieldPath}[${idx}] must be a string (got ${typeof item}).`);
    }
  });
};

export function validateProps(props) {
  const errors = [];
  const warnings = [];

  if (!props || typeof props !== 'object') {
    return {errors: ['Props root must be a JSON object.'], warnings};
  }

  const scenes = props.scenes;
  if (!scenes || typeof scenes !== 'object') {
    return {errors: ['props.scenes is required.'], warnings};
  }

  // WCAG 2.1 AA contrast check for the selected (or default) theme preset
  const activePreset = props.meta?.themePreset ?? 'studio-amber';
  const pal = THEME_CONTRAST_PALETTES[activePreset];
  if (pal) {
    for (const [fgName, fgHex] of [
      ['textPrimary', '#F8FAFC'],
      ['textSecondary', '#CBD5E1'],
      ['accentText', pal.accentText],
    ]) {
      for (const [bgName, bgHex] of [
        ['bgTint', pal.bg],
        ['surfaceCard', pal.card],
        ['surfaceElevated', pal.elevated],
      ]) {
        const ratio = contrastRatio(fgHex, bgHex);
        if (ratio < 4.5) {
          errors.push(
            `Theme "${activePreset}" fails WCAG 2.1 AA contrast (${ratio.toFixed(2)}:1 < 4.5:1) for ${fgName} (${fgHex}) on ${bgName} (${bgHex}).`,
          );
        }
      }
    }
  }

  // Long badge/chip overflow guard (UI UX Pro Max UX guideline)
  if (Array.isArray(props.meta?.badges)) {
    props.meta.badges.forEach((b, bi) => {
      if (typeof b === 'string' && b.length > 18) {
        warnings.push(
          `meta.badges[${bi}] ("${b}") is ${b.length} chars (recommended <= 18 chars to avoid pill wrapping/overflow).`,
        );
      }
    });
  }

  if (typeof props.meta?.toolReading !== 'string' || props.meta.toolReading.trim().length === 0) {
    errors.push(
      'meta.toolReading is required (prevents empty "()" next to tool name in HookSlide).',
    );
  }
  if (
    typeof props.meta?.startingPrice !== 'string' ||
    props.meta.startingPrice.trim().length === 0
  ) {
    errors.push('meta.startingPrice is required (prevents "OSS · undefined" in top-right header).');
  }
  if (props.meta?.themePreset !== undefined && !VALID_THEME_PRESETS.has(props.meta.themePreset)) {
    errors.push(
      `meta.themePreset ("${props.meta.themePreset}") is invalid. Allowed: ${[...VALID_THEME_PRESETS].join(', ')}`,
    );
  }

  if (
    scenes.features?.meshPipeline3D &&
    typeof props.meta?.category === 'string' &&
    !NON_3D_CATEGORY_ALLOW_RE.test(props.meta.category)
  ) {
    warnings.push(
      `scenes.features.meshPipeline3D is set for non-3D category "${props.meta.category}". Prefer uiSpotlight (real app screenshot) or layeredArchitecture to avoid misleading 3D visuals.`,
    );
  }

  const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
  const hasPublicDir = fs.existsSync(publicDir);

  if (typeof props.audio?.bgm !== 'string' || props.audio.bgm.trim().length === 0) {
    errors.push(
      'props.audio.bgm is required (e.g. "media/bgm-cyber-tech.mp3"). Omitting BGM causes silent gaps during post-render audio review.',
    );
  } else if (hasPublicDir && !/^https?:\/\//i.test(props.audio.bgm)) {
    const bgmRel = props.audio.bgm.replace(/^\/+/, '');
    if (!fs.existsSync(path.join(publicDir, bgmRel))) {
      errors.push(
        `props.audio.bgm ("${props.audio.bgm}") does not exist under public/ (expected public/${bgmRel}).`,
      );
    }
  }

  if (props.audio?.se !== undefined) {
    if (!props.audio.se || typeof props.audio.se !== 'object' || Array.isArray(props.audio.se)) {
      errors.push('props.audio.se must be an object mapping SE keys to public/ paths.');
    } else if (hasPublicDir) {
      for (const [seKey, sePath] of Object.entries(props.audio.se)) {
        if (typeof sePath !== 'string' || sePath.trim().length === 0) continue;
        if (/^https?:\/\//i.test(sePath)) continue;
        const seRel = sePath.replace(/^\/+/, '');
        if (!fs.existsSync(path.join(publicDir, seRel))) {
          errors.push(
            `props.audio.se.${seKey} ("${sePath}") does not exist under public/ (built-in SE files live in public/media/se/, or omit props.audio.se to use defaults).`,
          );
        }
      }
    }
  }

  // Required scene string arrays
  checkStringArray(errors, scenes.hook?.highlights, 'scenes.hook.highlights');
  if (scenes.hook?.kpis !== undefined) {
    if (!Array.isArray(scenes.hook.kpis)) {
      errors.push('scenes.hook.kpis must be an array.');
    } else {
      scenes.hook.kpis.forEach((kpi, idx) => {
        if (!kpi || typeof kpi !== 'object') {
          errors.push(`scenes.hook.kpis[${idx}] must be an object.`);
          return;
        }
        if (typeof kpi.value !== 'number' || !Number.isFinite(kpi.value)) {
          errors.push(
            `scenes.hook.kpis[${idx}].value must be a finite number (use prefix/suffix for units; got ${JSON.stringify(kpi.value)}).`,
          );
        }
        if (kpi.tone !== undefined && !VALID_DIAGRAM_TONES.has(kpi.tone)) {
          errors.push(
            `scenes.hook.kpis[${idx}].tone ("${kpi.tone}") is invalid. Allowed: ${[...VALID_DIAGRAM_TONES].join(', ')}`,
          );
        }
      });
    }
  }
  checkStringArray(errors, scenes.problem?.painPoints, 'scenes.problem.painPoints');
  checkStringArray(errors, scenes.problem?.solutionSteps, 'scenes.problem.solutionSteps');
  checkStringArray(errors, scenes.quickstart?.prerequisites, 'scenes.quickstart.prerequisites');
  checkStringArray(errors, scenes.quickstart?.commands, 'scenes.quickstart.commands');
  checkStringArray(errors, scenes.evaluation?.pros, 'scenes.evaluation.pros');
  checkStringArray(errors, scenes.evaluation?.cons, 'scenes.evaluation.cons');
  checkStringArray(errors, scenes.evaluation?.relatedTools, 'scenes.evaluation.relatedTools', {
    required: false,
  });

  // Required render strings (prevent runtime crashes in Remotion slides)
  if (
    typeof scenes.features?.architectureNote !== 'string' ||
    scenes.features.architectureNote.trim().length === 0
  ) {
    errors.push('scenes.features.architectureNote is required and must be a non-empty string.');
  }

  // Validate uiSpotlight schema (prevents Remotion crash on undefined spec.src, e.g. imagePath typo)
  if (scenes.features?.uiSpotlight !== undefined) {
    const us = scenes.features.uiSpotlight;
    if (!us || typeof us !== 'object') {
      errors.push('scenes.features.uiSpotlight must be an object.');
    } else {
      if (typeof us.src !== 'string' || us.src.trim().length === 0) {
        const hint =
          typeof us.imagePath === 'string' ? ' (found "imagePath" — rename it to "src")' : '';
        errors.push(
          `scenes.features.uiSpotlight.src is required and must be a non-empty string${hint}.`,
        );
      }
      if (us.spotlights !== undefined && !Array.isArray(us.spotlights)) {
        errors.push('scenes.features.uiSpotlight.spotlights must be an array.');
      }
    }
  }

  // Validate videoShowcase schema and public/ clip existence
  if (scenes.features?.videoShowcase !== undefined) {
    const vs = scenes.features.videoShowcase;
    if (!vs || typeof vs !== 'object' || !Array.isArray(vs.clips) || vs.clips.length === 0) {
      errors.push('scenes.features.videoShowcase.clips must be a non-empty array.');
    } else {
      vs.clips.forEach((clip, ci) => {
        const cp = `scenes.features.videoShowcase.clips[${ci}]`;
        if (typeof clip?.src !== 'string' || clip.src.trim().length === 0) {
          errors.push(`${cp}.src is required and must be a non-empty string.`);
        } else if (hasPublicDir && !/^https?:\/\//i.test(clip.src)) {
          const rel = clip.src.replace(/^\/+/, '');
          if (!fs.existsSync(path.join(publicDir, rel))) {
            errors.push(
              `${cp}.src ("${clip.src}") does not exist under public/ (expected public/${rel}).`,
            );
          }
        }
        if (
          typeof clip?.durationSec !== 'number' ||
          !Number.isFinite(clip.durationSec) ||
          clip.durationSec <= 0
        ) {
          errors.push(`${cp}.durationSec must be a positive number.`);
        }
      });
    }
  }

  // Catch DialogueLine "expression" typo (Remotion reads "emotion", not "expression")
  for (const sk of [
    'intro',
    'hook',
    'problem',
    'features',
    'quickstart',
    'evaluation',
    'closing',
  ]) {
    const dlg = scenes[sk]?.dialogue;
    if (!Array.isArray(dlg)) continue;
    dlg.forEach((line, idx) => {
      if (line && typeof line === 'object' && 'expression' in line && !('emotion' in line)) {
        errors.push(
          `scenes.${sk}.dialogue[${idx}] uses unknown key "expression" — rename to "emotion" so character expressions render.`,
        );
      }
    });
  }
  for (const titledScene of ['problem', 'features', 'quickstart', 'evaluation', 'closing']) {
    if (
      typeof scenes[titledScene]?.title !== 'string' ||
      scenes[titledScene].title.trim().length === 0
    ) {
      errors.push(`scenes.${titledScene}.title is required and must be a non-empty string.`);
    }
  }
  if (typeof scenes.hook?.headline !== 'string' || scenes.hook.headline.trim().length === 0) {
    errors.push('scenes.hook.headline is required and must be a non-empty string.');
  }
  if (typeof scenes.closing?.summary !== 'string' || scenes.closing.summary.trim().length === 0) {
    errors.push('scenes.closing.summary is required and must be a non-empty string.');
  }
  if (scenes.evaluation?.comparison?.highlightByLine !== undefined) {
    const hbl = scenes.evaluation.comparison.highlightByLine;
    if (!Array.isArray(hbl) || !hbl.every((row) => Array.isArray(row))) {
      errors.push(
        'scenes.evaluation.comparison.highlightByLine must be an array of number arrays (number[][]).',
      );
    }
  }
  if (Array.isArray(scenes.evaluation?.comparison?.rows)) {
    const validRatings = new Set(['excellent', 'good', 'fair', 'poor']);
    scenes.evaluation.comparison.rows.forEach((row, ri) => {
      if (!Array.isArray(row?.values)) {
        errors.push(`scenes.evaluation.comparison.rows[${ri}].values must be an array.`);
        return;
      }
      row.values.forEach((cell, ci) => {
        if (!cell || typeof cell !== 'object' || !validRatings.has(cell.rating)) {
          errors.push(
            `scenes.evaluation.comparison.rows[${ri}].values[${ci}].rating (${JSON.stringify(cell?.rating ?? cell)}) must be one of: excellent, good, fair, poor.`,
          );
        }
      });
    });
  }
  if (
    scenes.features?.layeredArchitecture?.stepsByLine !== undefined &&
    !Array.isArray(scenes.features.layeredArchitecture.stepsByLine)
  ) {
    errors.push(
      'scenes.features.layeredArchitecture.stepsByLine must be an array of {lineIndex?, nodes, label?, callout?} objects.',
    );
  }

  // Features items check
  if (!Array.isArray(scenes.features?.items)) {
    errors.push('scenes.features.items must be an array of {title, summary} objects.');
  } else {
    scenes.features.items.forEach((item, idx) => {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.title !== 'string' ||
        typeof item.summary !== 'string'
      ) {
        errors.push(`scenes.features.items[${idx}] must have string title and summary.`);
      }
    });
  }

  // Validate dialogue lines across all scenes
  const dialogueScenes = [
    'intro',
    'hook',
    'problem',
    'features',
    'quickstart',
    'evaluation',
    'closing',
  ];
  for (const sceneKey of dialogueScenes) {
    const dialogue = scenes[sceneKey]?.dialogue;
    if (!Array.isArray(dialogue)) continue;

    dialogue.forEach((line, idx) => {
      const p = `scenes.${sceneKey}.dialogue[${idx}]`;
      if (!line || typeof line !== 'object') {
        errors.push(`${p} must be an object.`);
        return;
      }
      if (line.speaker !== 'lead' && line.speaker !== 'junior') {
        errors.push(`${p}.speaker must be "lead" or "junior".`);
      }
      if (typeof line.text !== 'string' || line.text.trim().length === 0) {
        errors.push(`${p}.text must be a non-empty string.`);
      }
      if (line.cutIn !== undefined) {
        if (!line.cutIn || typeof line.cutIn !== 'object' || typeof line.cutIn.text !== 'string') {
          errors.push(`${p}.cutIn must be an object with a string "text" property.`);
        }
      }
      if (line.stamp !== undefined) {
        if (
          !line.stamp ||
          typeof line.stamp !== 'object' ||
          typeof line.stamp.bigText !== 'string'
        ) {
          errors.push(`${p}.stamp must be an object with a string "bigText" property.`);
        } else if (
          line.stamp.tone !== undefined &&
          !['accent', 'ok', 'warning'].includes(line.stamp.tone)
        ) {
          errors.push(
            `${p}.stamp.tone ("${line.stamp.tone}") is invalid. Allowed: accent, ok, warning`,
          );
        }
      }
      if (line.cutIn !== undefined && line.cutIn && typeof line.cutIn === 'object') {
        if (
          line.cutIn.tone !== undefined &&
          !['accent', 'ok', 'warning', 'surprise'].includes(line.cutIn.tone)
        ) {
          errors.push(
            `${p}.cutIn.tone ("${line.cutIn.tone}") is invalid. Allowed: accent, ok, warning, surprise`,
          );
        }
      }
      if (line.focus !== undefined && !VALID_FOCUS_TARGETS.has(line.focus)) {
        errors.push(
          `${p}.focus ("${line.focus}") is invalid. Allowed: ${[...VALID_FOCUS_TARGETS].join(', ')}`,
        );
      }
      if (line.se !== undefined) {
        if (!VALID_SE_KINDS.has(line.se)) {
          errors.push(
            `${p}.se ("${line.se}") is invalid. Allowed: ${[...VALID_SE_KINDS].join(', ')}`,
          );
        } else if (line.se === 'outro') {
          errors.push(
            `${p}.se is "outro", which is reserved exclusively for EndingOutroSlide. Using "outro" in "${sceneKey}" causes the ending sound to play twice in a row; use "resolve" or "shimmer" instead.`,
          );
        }
      }
      if (
        line.audioFile &&
        (typeof line.durationSec !== 'number' ||
          !Number.isFinite(line.durationSec) ||
          line.durationSec <= 0)
      ) {
        errors.push(`${p} sets audioFile without a valid positive durationSec.`);
      }
      for (const [field, txt] of [
        ['text', line.text],
        ['shortsText', line.shortsText],
      ]) {
        if (typeof txt !== 'string') continue;
        const shortEn = [...txt.matchAll(SHORT_EN_BRAND_RE)]
          .map((m) => m[1])
          .filter((w) => !SAFE_SHORT_EN_WORDS.has(w));
        if (shortEn.length > 0) {
          warnings.push(
            `${p}.text contains short English word(s) [${[...new Set(shortEn)].join(', ')}] — pass explicit katakana to TTS and listen to verify pronunciation.`,
          );
        }
        const toElision = txt.match(/[ァ-ヴー]+トって/g);
        if (toElision) {
          warnings.push(
            `${p}.${field} contains katakana+"トって" (${[...new Set(toElision)].join(', ')}) which neural TTS often elides (e.g. "ヨーグルトって" -> "ヨーグルって"). Rewrite as "〜は" or "〜という" in TTS/subtitle.`,
          );
        }
        if (/3D(?:で)?比較/.test(txt)) {
          warnings.push(
            `${p}.${field} mentions "3D比較" in narration — avoid meta-referencing 3D rendering when the screen shows comparison cards; use "比較" instead.`,
          );
        }
        const matches = [...txt.matchAll(TTS_MISREAD_NUMERAL_RE)].map((m) => m[1]);
        if (matches.length > 0) {
          const unique = [...new Set(matches)].join(', ');
          warnings.push(
            `${p}.${field} contains Japanese numeral(s) prone to TTS misreading (${unique}; e.g. "4万" -> "しまん", "8つ" -> "エッジ"). Keep digits in subtitles, but spell them in hiragana in the TTS script (e.g. "よんまん", "やっつ") and verify by listening.`,
          );
        }
      }
      for (const [ttsField, ttsTxt] of [
        ['ttsText', line.ttsText],
        ['shortsTtsText', line.shortsTtsText],
      ]) {
        if (typeof ttsTxt !== 'string') continue;
        const rawLatin = [...ttsTxt.matchAll(TTS_UNEXPANDED_LATIN_RE)].map((m) => m[0]);
        if (rawLatin.length > 0) {
          warnings.push(
            `${p}.${ttsField} contains unexpanded Latin token(s) [${[...new Set(rawLatin)].join(', ')}] — spell out as katakana in ${ttsField} to prevent TTS mispronunciation.`,
          );
        }
        const ttsNumMatches = [...ttsTxt.matchAll(TTS_MISREAD_NUMERAL_RE)].map((m) => m[1]);
        if (ttsNumMatches.length > 0) {
          warnings.push(
            `${p}.${ttsField} still contains misread-prone numeral(s) (${[...new Set(ttsNumMatches)].join(', ')}) — expand to hiragana in ${ttsField}.`,
          );
        }
        const slurMatches = [...ttsTxt.matchAll(TTS_HIRAGANA_KANGO_SLUR_RE)].map((m) => m[0]);
        if (slurMatches.length > 0) {
          const suggestions = [...new Set(slurMatches)].map((s) =>
            s.replace(/^(ふたり|ひとり)/, '$1の'),
          );
          warnings.push(
            `${p}.${ttsField} contains hiragana+kango compound (${[...new Set(slurMatches)].join(', ')}) that can slur in neural TTS — insert "の" (e.g. ${suggestions.join(', ')}) and verify by listening.`,
          );
        }
        const compoundMatches = [...ttsTxt.matchAll(TTS_MISREAD_COMPOUND_RE)].map((m) => m[1]);
        if (compoundMatches.length > 0) {
          warnings.push(
            `${p}.${ttsField} contains kanji compound(s) prone to TTS misreading (${[...new Set(compoundMatches)].join(', ')}; e.g. "同型番" -> "どうけいばん"). Rewrite in plain Japanese (e.g. "同じ型番") in TTS text.`,
          );
        }
      }
      if (
        idx > 0 &&
        typeof line.text === 'string' &&
        QA_NAME_ONLY_REPLY_RE.test(line.text.trim())
      ) {
        const prev = dialogue[idx - 1];
        if (prev && typeof prev.text === 'string' && QUESTION_CUE_RE.test(prev.text.trim())) {
          warnings.push(
            `${p}.text ("${line.text.slice(0, 32)}...") answers a question with a bare "はい、〜です。" introduction — answer the preceding question directly before introducing the tool name.`,
          );
        }
      }
    });
  }

  // Semantic focus guard on evaluation slide (prevents highlighting Cons while explaining Pros, or vice versa)
  const evalDialogue = scenes.evaluation?.dialogue;
  if (Array.isArray(evalDialogue) && evalDialogue.length > 0) {
    let missingFocusCount = 0;
    evalDialogue.forEach((line, idx) => {
      const p = `scenes.evaluation.dialogue[${idx}]`;
      const text = typeof line?.text === 'string' ? line.text : '';
      const hasProsCue = PROS_CUE_RE.test(text);
      const hasConsCue = CONS_CUE_RE.test(text);

      if (!line?.focus) {
        missingFocusCount += 1;
        return;
      }

      const isConsFocus = line.focus === 'cons' || line.focus === 'right';
      const isProsFocus = line.focus === 'pros' || line.focus === 'left';

      if (isConsFocus && hasProsCue && !hasConsCue) {
        errors.push(
          `${p} sets focus="${line.focus}" (right/Caveats) but text talks about Pros: "${text.slice(0, 42)}..."`,
        );
      }
      if (isProsFocus && hasConsCue && !hasProsCue) {
        errors.push(
          `${p} sets focus="${line.focus}" (left/Pros) but text talks about Cons/Caveats: "${text.slice(0, 42)}..."`,
        );
      }
    });

    if (missingFocusCount > 0 && evalDialogue.length >= 2) {
      warnings.push(
        `scenes.evaluation.dialogue has ${missingFocusCount} line(s) without explicit "focus" ("pros" | "cons" | "both"). Explicit focus is recommended to guarantee left/right card alignment.`,
      );
    }
  }

  // Opener momentum & timing guard (prevents slow hooks or late 「ちょっと待って！」 interrupts)
  const opener = scenes.opener;
  if (opener && typeof opener === 'object') {
    if (typeof opener.interruptText !== 'string' || opener.interruptText.trim().length === 0) {
      errors.push('scenes.opener.interruptText is required and must be a non-empty string.');
    }
    if (typeof opener.okConclusion !== 'string' || opener.okConclusion.trim().length === 0) {
      errors.push('scenes.opener.okConclusion is required and must be a non-empty string.');
    }
    if (typeof opener.ngQuestion === 'string' && opener.ngQuestion.length > 34) {
      warnings.push(
        `scenes.opener.ngQuestion is ${opener.ngQuestion.length} chars (recommended <= 34 chars so it fits cleanly in 2 lines and reads briskly).`,
      );
    }
    if (typeof opener.okSubtext === 'string' && opener.okSubtext.length > 20) {
      warnings.push(
        `scenes.opener.okSubtext is ${opener.okSubtext.length} chars (recommended <= 20 chars so it fits cleanly on 1 line without a 1-char orphan wrap).`,
      );
    }
    if (typeof opener.ngQuestion === 'string' && /[、，]/.test(opener.ngQuestion)) {
      warnings.push(
        `scenes.opener.ngQuestion contains an internal comma ("${opener.ngQuestion}"). Use comma-free phrasing so Takahashi's opener stays crisp (<= 5.5s) and normalize-voice.mjs does not snap audioSwitchRatio to a mid-sentence pause.`,
      );
    }
    if (opener.audioFile) {
      if (opener.audioSwitchRatio === undefined) {
        warnings.push(
          'scenes.opener sets audioFile without explicit audioSwitchRatio. Set audioSwitchRatio to the exact moment Misaki interrupts with 「ちょっと待って！」.',
        );
      }
      if (typeof opener.durationSec === 'number' && Number.isFinite(opener.durationSec)) {
        if (opener.durationSec > 16) {
          errors.push(
            `scenes.opener.durationSec is ${opener.durationSec}s (max 16s; target 9–13s so the opening hook keeps high momentum).`,
          );
        }
        const switchRatio =
          typeof opener.audioSwitchRatio === 'number' ? opener.audioSwitchRatio : 0.46;
        const switchSec = opener.durationSec * switchRatio;
        if (switchSec > 6.5) {
          errors.push(
            `scenes.opener switches to 「ちょっと待って！」 at ${switchSec.toFixed(1)}s (max 6.5s; keep Shota's NG line around 2.5–5.5s for punchy pacing).`,
          );
        }
      }
    }
  }

  // Shorts conversational coherence guard (intro is skipped and shortsExclude lines are dropped)
  const shortsScenes = ['hook', 'problem', 'features', 'quickstart', 'evaluation', 'closing'];
  for (const sceneKey of shortsScenes) {
    const dialogue = scenes[sceneKey]?.dialogue;
    if (!Array.isArray(dialogue)) continue;

    let seenKeptInScene = false;
    let prevWasExcluded = false;

    dialogue.forEach((line, idx) => {
      if (!line || typeof line !== 'object') return;
      const p = `scenes.${sceneKey}.dialogue[${idx}]`;

      if (
        line.shortsText !== undefined &&
        (typeof line.shortsText !== 'string' || !line.shortsText.trim())
      ) {
        errors.push(`${p}.shortsText must be a non-empty string when specified.`);
      }
      if (
        line.audioFile &&
        Boolean(line.shortsText) !== Boolean(line.shortsAudioFile) &&
        !line.shortsExclude
      ) {
        errors.push(
          `${p} must specify both shortsText and shortsAudioFile together when overriding Shorts dialogue.`,
        );
      }
      if (
        !line.shortsExclude &&
        line.audioFile &&
        line.shortsAudioFile &&
        line.shortsText &&
        line.shortsText.trim() !== String(line.text ?? '').trim() &&
        line.shortsAudioFile === line.audioFile
      ) {
        errors.push(
          `${p}.shortsAudioFile must point to a dedicated Shorts WAV (not the same path as audioFile) when shortsText differs from text.`,
        );
      }

      if (line.shortsExclude) {
        prevWasExcluded = true;
        return;
      }

      const shortsText = (line.shortsText ?? line.text ?? '').trim();

      if (sceneKey === 'hook' && !seenKeptInScene && SHORTS_ORPHAN_REPLY_RE.test(shortsText)) {
        errors.push(
          `${p} starts Shorts hook with a reply cue ("${shortsText.slice(0, 18)}...") even though scenes.intro is skipped in Shorts. Remove the leading backchannel or set shortsText + shortsAudioFile.`,
        );
      } else if (prevWasExcluded && SHORTS_ORPHAN_REPLY_RE.test(shortsText)) {
        errors.push(
          `${p} starts with a reply cue ("${shortsText.slice(0, 18)}...") right after a shortsExclude line. Keep the preceding question in Shorts or set shortsText + shortsAudioFile for a clean transition.`,
        );
      } else if (
        !seenKeptInScene &&
        sceneKey !== 'hook' &&
        sceneKey !== 'closing' &&
        SHORTS_BOUNDARY_AGREE_RE.test(shortsText)
      ) {
        errors.push(
          `${p} starts Shorts scene "${sceneKey}" with an abrupt agreement ("${shortsText.slice(0, 18)}..."). Use a natural topic bridge or set shortsText + shortsAudioFile.`,
        );
      }

      seenKeptInScene = true;
      prevWasExcluded = false;
    });
  }

  // Diagram node tone guard (prevents undefined TONE_PALETTE runtime crashes)
  for (const [diagPath, diag] of [
    ['scenes.problem.flowDiagram', scenes.problem?.flowDiagram],
    ['scenes.features.architectureDiagram', scenes.features?.architectureDiagram],
  ]) {
    if (diag && Array.isArray(diag.nodes)) {
      diag.nodes.forEach((node, idx) => {
        if (node?.tone !== undefined && !VALID_DIAGRAM_TONES.has(node.tone)) {
          errors.push(
            `${diagPath}.nodes[${idx}].tone ("${node.tone}") is invalid. Allowed: ${[...VALID_DIAGRAM_TONES].join(', ')}`,
          );
        }
      });
    }
  }

  // Layered architecture diagram guard
  const layered = scenes.features?.layeredArchitecture;
  if (layered && typeof layered === 'object') {
    if (typeof layered.title === 'string' && layered.title.length > 18) {
      warnings.push(
        `scenes.features.layeredArchitecture.title ("${layered.title}") is ${layered.title.length} chars (recommended <= 18 chars so compact Shorts headers do not overlap the right-side phase callout pill).`,
      );
    }
    if (typeof layered.groupBox?.label === 'string' && layered.groupBox.label.length > 30) {
      warnings.push(
        `scenes.features.layeredArchitecture.groupBox.label ("${layered.groupBox.label}") is ${layered.groupBox.label.length} chars (recommended <= 30 chars so it does not collide with center edge pills in 9:16 Shorts).`,
      );
    }
    const nodeIds = new Set();
    if (!Array.isArray(layered.layers) || layered.layers.length === 0) {
      errors.push('scenes.features.layeredArchitecture.layers must be a non-empty array.');
    } else {
      layered.layers.forEach((layer, li) => {
        if (typeof layer?.id !== 'string' || layer.id.trim().length === 0) {
          errors.push(
            `scenes.features.layeredArchitecture.layers[${li}].id is required and must be a non-empty string.`,
          );
        }
        if (typeof layer?.label === 'string' && layer.label.length > 12) {
          warnings.push(
            `scenes.features.layeredArchitecture.layers[${li}].label ("${layer.label}") is ${layer.label.length} chars (recommended <= 12 chars so the left layer badge does not clip into the first node box).`,
          );
        }
        if (layer?.tone !== undefined && !VALID_DIAGRAM_TONES.has(layer.tone)) {
          errors.push(
            `scenes.features.layeredArchitecture.layers[${li}].tone ("${layer.tone}") is invalid.`,
          );
        }
        if (!Array.isArray(layer?.nodes) || layer.nodes.length === 0) {
          errors.push(`scenes.features.layeredArchitecture.layers[${li}].nodes must be non-empty.`);
          return;
        }
        layer.nodes.forEach((node, ni) => {
          if (!node?.id) {
            errors.push(
              `scenes.features.layeredArchitecture.layers[${li}].nodes[${ni}] is missing id.`,
            );
          } else if (nodeIds.has(node.id)) {
            errors.push(`Duplicate node id "${node.id}" in scenes.features.layeredArchitecture.`);
          } else {
            nodeIds.add(node.id);
          }
          if (node?.tone !== undefined && !VALID_DIAGRAM_TONES.has(node.tone)) {
            errors.push(
              `scenes.features.layeredArchitecture.layers[${li}].nodes[${ni}].tone ("${node.tone}") is invalid.`,
            );
          }
          if (node?.sub && !node?.sublabel) {
            errors.push(
              `scenes.features.layeredArchitecture.layers[${li}].nodes[${ni}] uses "sub" instead of "sublabel" — subtitles will not render unless renamed to "sublabel".`,
            );
          }
        });
      });
    }
    if (!Array.isArray(layered.edges)) {
      errors.push('scenes.features.layeredArchitecture.edges is required and must be an array.');
    } else {
      layered.edges.forEach((edge, ei) => {
        if (!nodeIds.has(edge?.from)) {
          errors.push(
            `scenes.features.layeredArchitecture.edges[${ei}].from ("${edge?.from}") does not match any node id.`,
          );
        }
        if (!nodeIds.has(edge?.to)) {
          errors.push(
            `scenes.features.layeredArchitecture.edges[${ei}].to ("${edge?.to}") does not match any node id.`,
          );
        }
        if (edge?.tone !== undefined && !VALID_DIAGRAM_TONES.has(edge.tone)) {
          errors.push(
            `scenes.features.layeredArchitecture.edges[${ei}].tone ("${edge.tone}") is invalid.`,
          );
        }
      });
    }
    if (Array.isArray(layered.stepsByLine)) {
      layered.stepsByLine.forEach((step, si) => {
        if (Array.isArray(step?.nodes)) {
          for (const nid of step.nodes) {
            if (!nodeIds.has(nid)) {
              errors.push(
                `scenes.features.layeredArchitecture.stepsByLine[${si}].nodes references unknown node "${nid}".`,
              );
            }
          }
        }
        if (Array.isArray(step?.shortsNodes)) {
          for (const nid of step.shortsNodes) {
            if (!nodeIds.has(nid)) {
              errors.push(
                `scenes.features.layeredArchitecture.stepsByLine[${si}].shortsNodes references unknown node "${nid}".`,
              );
            }
          }
        }
        const callout = step?.callout ?? step?.label;
        if (typeof callout === 'string' && callout.length > 18) {
          warnings.push(
            `scenes.features.layeredArchitecture.stepsByLine[${si}].callout is ${callout.length} chars ("${callout}"). Recommended <= 18 chars so compact 9:16 Shorts callout pills stay crisp without shrinking or clipping.`,
          );
        }
      });
    }
  }

  // Canonical TTS style consistency guard (prevents speaker energy / tension drift across clips)
  const chars = props.characters;
  if (!chars || typeof chars !== 'object') {
    errors.push('props.characters is required.');
  } else {
    for (const charKey of ['lead', 'junior']) {
      const ch = chars[charKey];
      if (!ch || typeof ch !== 'object') {
        errors.push(`characters.${charKey} is required.`);
      } else {
        if (typeof ch.avatar !== 'string' || ch.avatar.trim().length === 0) {
          errors.push(
            `characters.${charKey}.avatar is required (e.g. "characters/${charKey === 'lead' ? 'boss.png' : 'junior.png'}"). Omitting avatar crashes staticFile() at frame 0.`,
          );
        }
        for (const profileField of ['reading', 'age', 'roleLabel', 'bio', 'focusNote']) {
          const val = ch[profileField];
          if (typeof val !== 'string' || val.trim().length === 0) {
            errors.push(
              `characters.${charKey}.${profileField} is required (non-empty string). Omitting it leaves the CharacterIntroCard blank on the 16:9 intro slide.`,
            );
          }
        }
      }
    }
    const styleChecks = [
      {
        key: 'lead',
        expectedVoice: 'Leda',
        requiredTokens: ['energetic', 'upbeat', 'high energy'],
      },
      {
        key: 'junior',
        expectedVoice: 'Puck',
        requiredTokens: ['energetic', 'upbeat', 'high energy'],
      },
    ];
    for (const sc of styleChecks) {
      const ch = chars[sc.key];
      if (!ch || typeof ch !== 'object') continue;
      if (ch.ttsVoice && ch.ttsVoice !== sc.expectedVoice) {
        warnings.push(
          `characters.${sc.key}.ttsVoice is "${ch.ttsVoice}" (standard channel voice is "${sc.expectedVoice}").`,
        );
      }
      if (typeof ch.ttsStyle === 'string' && ch.ttsStyle.trim().length > 0) {
        const lower = ch.ttsStyle.toLowerCase();
        const missing = sc.requiredTokens.filter((tok) => !lower.includes(tok));
        if (missing.length > 0) {
          errors.push(
            `characters.${sc.key}.ttsStyle is missing canonical energy keywords (${missing.join(', ')}). Use the canonical high-energy style string to avoid vocal tension regressions.`,
          );
        }
      }
    }
  }

  // Thumbnail wrapping guard
  const thumb = props.thumbnail;
  if (thumb && typeof thumb === 'object') {
    if (typeof thumb.headline === 'string' && thumb.headline.length > 14) {
      warnings.push(
        `thumbnail.headline is ${thumb.headline.length} chars (recommended <= 14 chars to avoid awkward line wrapping).`,
      );
    }
    if (typeof thumb.kicker === 'string' && thumb.kicker.length > 18) {
      warnings.push(
        `thumbnail.kicker is ${thumb.kicker.length} chars (recommended <= 18 chars to avoid awkward wrapping).`,
      );
    }
  }

  // Headline / opener / thumbnail benchmark-evidence guard
  const BENCHMARK_RATIO_RE =
    /(?:約?\s*1\s*\/\s*[2-9]\d*|\d+(?:\.\d+)?\s*(?:倍|x\b)|[5-9]\d\s*%\s*(?:削減|カット|短縮))/i;
  const headlineTargets = [
    ['scenes.opener.metricShock.headline', scenes.opener?.metricShock?.headline],
    ['scenes.opener.okConclusion', scenes.opener?.okConclusion],
    ['scenes.hook.headline', scenes.hook?.headline],
    ['thumbnail.kicker', props.thumbnail?.kicker],
  ];
  for (const [fieldPath, text] of headlineTargets) {
    if (typeof text === 'string' && BENCHMARK_RATIO_RE.test(text)) {
      warnings.push(
        `${fieldPath} ("${text}") leads with a benchmark ratio/reduction claim. Verify that independent third-party empirical data backs this figure; if only vendor first-party benchmarks exist, re-anchor the opener/hook/thumbnail around verifiable architecture, workflow, or cost benefits and cite official benchmarks as reference values in mid-video scenes.`,
      );
    }
  }

  // Adjacent-line Q&A coherence guard (catches partial-edit drift where a direct answer remains after a rewritten statement)
  for (const sceneKey of dialogueScenes) {
    const dialogue = scenes[sceneKey]?.dialogue;
    if (!Array.isArray(dialogue)) continue;
    for (let idx = 1; idx < dialogue.length; idx++) {
      const prevText =
        typeof dialogue[idx - 1]?.text === 'string' ? dialogue[idx - 1].text.trim() : '';
      const curText = typeof dialogue[idx]?.text === 'string' ? dialogue[idx].text.trim() : '';
      if (ANSWER_ONLY_OPENING_RE.test(curText) && !QUESTION_CUE_RE.test(prevText)) {
        warnings.push(
          `scenes.${sceneKey}.dialogue[${idx}] starts with a direct answer ("${curText.slice(0, 18)}...") even though dialogue[${idx - 1}] is not a question ("${prevText.slice(-24)}"). Re-read the full scene after partial dialogue edits to confirm natural flow.`,
        );
      }
    }
  }

  // Intro speaker role guard (mentor introduces the tool; junior asks questions / reacts)
  const introFirst = scenes.intro?.dialogue?.[0];
  if (introFirst && introFirst.speaker === 'junior' && typeof introFirst.text === 'string') {
    const t = introFirst.text.trim();
    if (INTRO_TOOL_PITCH_RE.test(t) && !QUESTION_CUE_RE.test(t)) {
      warnings.push(
        `scenes.intro.dialogue[0] has junior introducing the tool ("${t.slice(0, 28)}..."). Have the mentor ("lead") introduce the tool, or have junior open with a question/reaction.`,
      );
    }
  }

  // Security & authentication coverage guard for remote / network / self-hosted tools
  const toolSummaryText = [
    props.meta?.category,
    props.meta?.tagline,
    scenes.hook?.headline,
    scenes.hook?.subheadline,
  ]
    .filter((v) => typeof v === 'string')
    .join(' ');
  if (NETWORK_REMOTE_TOOL_RE.test(toolSummaryText)) {
    const securityBody = [
      ...(scenes.quickstart?.prerequisites ?? []),
      ...(scenes.quickstart?.commands ?? []),
      ...(scenes.quickstart?.dialogue ?? []).map((d) => d?.text ?? ''),
      ...(scenes.evaluation?.pros ?? []),
      ...(scenes.evaluation?.cons ?? []),
      ...(scenes.evaluation?.dialogue ?? []).map((d) => d?.text ?? ''),
    ].join(' ');
    if (!SECURITY_AUTH_CUE_RE.test(securityBody)) {
      warnings.push(
        'This appears to be a remote/network/self-hosted tool, but scenes.quickstart / scenes.evaluation does not mention authentication, host permissions/approval, or external-access boundaries (LAN / VPN / public internet). Verify SECURITY.md or official docs and explain how host access is controlled.',
      );
    }
  }

  // Non-video tool default CodePreviewCard guard (prevents unrelated video-editor timeline UI)
  if (
    scenes.features?.codePreview &&
    scenes.features.codePreview.previewKind !== 'terminal' &&
    !VIDEO_TOOL_CUE_RE.test(toolSummaryText)
  ) {
    warnings.push(
      'scenes.features.codePreview omits previewKind="terminal" on a non-video tool, which renders the default video-editor timeline UI (FRAME 0000 / TSX / GPU / BGM). Set previewKind: "terminal" or use a domain-specific SVG component.',
    );
  }

  // Local AI hardware requirement guard (clarify GPU-mandatory vs CPU/Mac support)
  const qsEvalText = [
    ...(scenes.quickstart?.prerequisites ?? []),
    ...(scenes.quickstart?.dialogue ?? []).map((d) => d?.text ?? ''),
    ...(scenes.evaluation?.pros ?? []),
    ...(scenes.evaluation?.cons ?? []),
    ...(scenes.evaluation?.dialogue ?? []).map((d) => d?.text ?? ''),
  ].join(' ');
  if (LOCAL_AI_GPU_CUE_RE.test(qsEvalText) && !CPU_OR_GPU_REQUIREMENT_RE.test(qsEvalText)) {
    warnings.push(
      'scenes.quickstart / scenes.evaluation mentions GPU/CUDA/VRAM without clarifying whether GPU is mandatory or CPU / Apple Silicon (MPS) also works. State CPU/Mac support explicitly.',
    );
  }

  // Concrete generation-time guard (pair relative speedup multipliers with actual wall-clock latency)
  const evalText = [
    ...(scenes.evaluation?.pros ?? []),
    ...(scenes.evaluation?.dialogue ?? []).map((d) => d?.text ?? ''),
  ].join(' ');
  if (SPEEDUP_RATIO_CUE_RE.test(evalText) && !CONCRETE_LATENCY_RE.test(evalText)) {
    warnings.push(
      'scenes.evaluation cites a relative speedup multiplier (e.g. "○倍") without concrete generation time or latency (ms / 秒 / RTF). Include actual measured time and hardware condition alongside the multiplier.',
    );
  }

  // Quickstart dialogue jargon guard (avoid unexplained Git/runtime jargon; cite official README procedure plainly)
  const qsDialogue = scenes.quickstart?.dialogue;
  if (Array.isArray(qsDialogue)) {
    qsDialogue.forEach((line, idx) => {
      if (typeof line?.text !== 'string') return;
      const m = line.text.match(QUICKSTART_JARGON_RE);
      if (m) {
        warnings.push(
          `scenes.quickstart.dialogue[${idx}] uses developer jargon ("${m[0]}"). Rephrase in plain viewer-friendly Japanese (e.g. "公式READMEの案内どおり、動作確認済みの特定バージョンを指定して入れる").`,
        );
      }
    });
  }

  // Non-survey / special-edition relatedLinks guard (prevent duplicate or mislabeled YouTube description links)
  const meta = props?.meta ?? {};
  if (Array.isArray(meta.relatedLinks)) {
    meta.relatedLinks.forEach((item, idx) => {
      if (
        !item ||
        typeof item.label !== 'string' ||
        !item.label.trim() ||
        typeof item.url !== 'string' ||
        !item.url.trim()
      ) {
        errors.push(`meta.relatedLinks[${idx}] must specify non-empty "label" and "url" strings.`);
      }
    });
  } else if (meta.reportUrl) {
    const sameUrl = Boolean(meta.officialSite && meta.reportUrl === meta.officialSite);
    const isSurveyReport = /tool-survey-report/i.test(meta.reportUrl);
    if (sameUrl || !isSurveyReport) {
      warnings.push(
        'meta.reportUrl is identical to meta.officialSite or is not a tool-survey-report URL. Set meta.relatedLinks ([{label, url}, ...]) so YouTube description links use accurate labels without duplicate URLs.',
      );
    }
  }

  // Prevent silent Shorts fallback when every dialogue line in a Shorts chapter is marked shortsExclude
  const requiredShortsDialogueScenes = ['hook', 'problem', 'features', 'evaluation', 'closing'];
  for (const sceneKey of requiredShortsDialogueScenes) {
    const dialogue = scenes[sceneKey]?.dialogue;
    if (!Array.isArray(dialogue) || dialogue.length === 0) continue;
    const kept = dialogue.filter((line) => !line?.shortsExclude);
    if (kept.length === 0) {
      errors.push(
        `scenes.${sceneKey}.dialogue excludes all ${dialogue.length} line(s) from Shorts (shortsExclude: true), which causes a silent fallback scene in ToolShortsVideo. Keep at least 1 narrated line for Shorts.`,
      );
    }
  }

  // Validate layeredArchitecture.edges is an array when layeredArchitecture is provided
  if (scenes.features?.layeredArchitecture !== undefined) {
    const la = scenes.features.layeredArchitecture;
    if (la && typeof la === 'object' && la.edges !== undefined && !Array.isArray(la.edges)) {
      errors.push('scenes.features.layeredArchitecture.edges must be an array when provided.');
    }
  }

  // Mutable tool score guard: never embed report scores in videos (scores change on future re-surveys)
  // OSS "no credit card required" guard: skip obvious credit-card filler for OSS tools
  const textFieldsToCheck = [
    ['scenes.hook.headline', scenes.hook?.headline],
    ['scenes.evaluation.title', scenes.evaluation?.title],
    ['scenes.closing.summary', scenes.closing?.summary],
    ...(scenes.hook?.highlights ?? []).map((t, i) => [`scenes.hook.highlights[${i}]`, t]),
    ...(scenes.quickstart?.prerequisites ?? []).map((t, i) => [
      `scenes.quickstart.prerequisites[${i}]`,
      t,
    ]),
    ...(scenes.evaluation?.pros ?? []).map((t, i) => [`scenes.evaluation.pros[${i}]`, t]),
    ...(scenes.evaluation?.cons ?? []).map((t, i) => [`scenes.evaluation.cons[${i}]`, t]),
  ];
  for (const sceneKey of dialogueScenes) {
    const dialogue = scenes[sceneKey]?.dialogue;
    if (!Array.isArray(dialogue)) continue;
    dialogue.forEach((line, idx) => {
      if (typeof line?.text === 'string') {
        textFieldsToCheck.push([`scenes.${sceneKey}.dialogue[${idx}].text`, line.text]);
      }
      if (typeof line?.stamp?.bigText === 'string') {
        textFieldsToCheck.push([
          `scenes.${sceneKey}.dialogue[${idx}].stamp.bigText`,
          line.stamp.bigText,
        ]);
      }
      if (typeof line?.cutIn?.text === 'string') {
        textFieldsToCheck.push([`scenes.${sceneKey}.dialogue[${idx}].cutIn.text`, line.cutIn.text]);
      }
    });
  }
  for (const [fieldPath, val] of textFieldsToCheck) {
    if (typeof val !== 'string') continue;
    const scoreMatch = val.match(MUTABLE_SCORE_RE);
    if (scoreMatch) {
      errors.push(
        `${fieldPath} contains a mutable tool score ("${scoreMatch[0]}"). Do not include survey scores in videos since scores change on future re-surveys.`,
      );
    }
    if (props.meta?.isOss) {
      const cardMatch = val.match(OSS_NO_CARD_RE);
      if (cardMatch) {
        errors.push(
          `${fieldPath} emphasizes "${cardMatch[0]}" on an OSS tool. Omit credit-card-not-required filler for OSS and highlight real license/setup/cost caveats instead.`,
        );
      }
    }
  }

  // Dialogue line length & visual tempo pacing guard (prevents dense 3-4 line captions & static lulls)
  for (const sk of [
    'intro',
    'hook',
    'problem',
    'features',
    'quickstart',
    'evaluation',
    'closing',
  ]) {
    const dlg = props.scenes?.[sk]?.dialogue;
    if (!Array.isArray(dlg)) continue;
    dlg.forEach((line, idx) => {
      if (typeof line?.text === 'string' && line.text.trim().length > 100) {
        warnings.push(
          `scenes.${sk}.dialogue[${idx}].text is ${line.text.trim().length} chars (> 100 chars). Split long monologues into 50-75 char exchanges (<= 2 caption lines) to keep visual tempo lively and reduce static lulls.`,
        );
      }
      if (typeof line?.shortsText === 'string' && line.shortsText.trim().length > 85) {
        warnings.push(
          `scenes.${sk}.dialogue[${idx}].shortsText is ${line.shortsText.trim().length} chars (> 85 chars). Keep 9:16 portrait captions concise (<= 3 lines) to avoid dense text blocks.`,
        );
      }
    });
  }

  // 9:16 Shorts 3-minute (180s) duration cap guard (shift-left before Colab render)
  const openerDur = Number(props.scenes?.opener?.durationSec ?? 0);
  if (Number.isFinite(openerDur) && openerDur > 0) {
    let shortsBodySpeechSec = 0;
    let hasShortsDurations = false;
    for (const sk of ['hook', 'problem', 'features', 'quickstart', 'evaluation', 'closing']) {
      const dlg = props.scenes?.[sk]?.dialogue;
      if (!Array.isArray(dlg)) continue;
      for (const line of dlg) {
        if (!line || line.shortsExclude) continue;
        const d = Number(line.shortsDurationSec ?? line.durationSec ?? 0);
        if (Number.isFinite(d) && d > 0) {
          shortsBodySpeechSec += d;
          hasShortsDurations = true;
        }
      }
    }
    if (hasShortsDurations) {
      // render.mjs applies 1.10x tempo to Shorts body audio; add ~10s buffer for transitions/ending
      const estimatedShortsSec = openerDur + shortsBodySpeechSec / 1.1 + 10;
      if (estimatedShortsSec > 175) {
        errors.push(
          `Estimated 9:16 Shorts duration is ${estimatedShortsSec.toFixed(1)}s (exceeds 175s safe ceiling for YouTube Shorts 3-minute/180s limit). Mark non-essential lines with shortsExclude: true or add concise shortsText + shortsAudioFile.`,
        );
      } else if (estimatedShortsSec > 160) {
        warnings.push(
          `Estimated 9:16 Shorts duration is ${estimatedShortsSec.toFixed(1)}s (approaching YouTube Shorts 180s limit). Consider trimming with shortsExclude: true.`,
        );
      }
    }
  }

  // 9:16 Shorts consecutive same-speaker monologue guard (catches excessive junior-line exclusion)
  let shortsRunSpeaker = null;
  let shortsRunCount = 0;
  let shortsRunStart = '';
  let shortsRunEnd = '';
  const flushShortsRun = () => {
    if (shortsRunSpeaker && shortsRunCount >= 3) {
      warnings.push(
        `9:16 Shorts has ${shortsRunCount} consecutive "${shortsRunSpeaker}" lines (${shortsRunStart} -> ${shortsRunEnd}) after applying shortsExclude. Keep short junior reactions or alternate speakers in Shorts to avoid long single-speaker monologues.`,
      );
    }
  };
  for (const sk of ['hook', 'problem', 'features', 'quickstart', 'evaluation', 'closing']) {
    const dlg = props.scenes?.[sk]?.dialogue;
    if (!Array.isArray(dlg)) continue;
    dlg.forEach((line, idx) => {
      if (!line || line.shortsExclude) return;
      const sp = line.speaker;
      if (sp !== 'lead' && sp !== 'junior') return;
      const loc = `${sk}[${idx}]`;
      if (sp === shortsRunSpeaker) {
        shortsRunCount += 1;
        shortsRunEnd = loc;
      } else {
        flushShortsRun();
        shortsRunSpeaker = sp;
        shortsRunCount = 1;
        shortsRunStart = loc;
        shortsRunEnd = loc;
      }
    });
  }
  flushShortsRun();

  return {errors, warnings};
}

// CLI entrypoint
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const args = process.argv.slice(2);
  let target = '';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--props' && args[i + 1]) {
      target = args[++i];
    } else if (!args[i].startsWith('-') && !target) {
      target = args[i];
    }
  }
  if (!target) {
    console.error('Usage: node scripts/validate-props.mjs [--props] <props.json>');
    process.exit(1);
  }
  const abs = path.resolve(target);
  const props = JSON.parse(fs.readFileSync(abs, 'utf8'));
  const {errors, warnings} = validateProps(props);
  for (const w of warnings) console.warn(`[props-warn] ${w}`);
  if (errors.length > 0) {
    for (const e of errors) console.error(`[props-error] ${e}`);
    process.exit(1);
  }
  console.log(`[props-ok] ${path.basename(abs)} passed validation.`);
}
