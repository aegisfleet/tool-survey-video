#!/usr/bin/env node
/**
 * Pre-render validator for tool-survey-video props JSON.
 * Catches schema mismatches (missing arrays, wrong element types) and
 * slide-focus vs. dialogue-content contradictions before rendering starts.
 *
 * Usage:
 *   node scripts/validate-props.mjs sample/props-imozuru.json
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
]);

const PROS_CUE_RE = /強み|メリット|良い点|おすすめ|魅力|強固|抜群/;
const CONS_CUE_RE =
  /注意点|弱み|デメリット|制限|制約|限定的|良いことばかりじゃない|気をつけ|未実装|重くなりがち/;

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

  return {errors, warnings};
}

// CLI entrypoint
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: node scripts/validate-props.mjs <props.json>');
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
