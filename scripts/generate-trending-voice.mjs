#!/usr/bin/env node
/**
 * Generate per-line TTS audio for a TrendingDailyVideo props file (Muse side).
 *
 * Usage:
 *   node scripts/generate-trending-voice.mjs --props public/trending-YYYY-MM-DD-props.json [--speed 112]
 *
 * Reads each dialogue line's ttsText (kana readings; falls back to text),
 * synthesizes it with the Muse TTS CLI using the character's ttsVoice,
 * writes MP3s under public/staged/trending-<date>/ (gitignored), measures
 * each duration with ffprobe, and writes audioFile/durationSec back into
 * the props file so subtitles and speaker highlights sync to real audio.
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const propsPath = path.resolve(
  repoRoot,
  opt('--props', 'prototypes/trending-daily/trending-2026-12-30-props.json'),
);
const speed = opt('--speed', '112');
const ttsBin = opt('--tts', '/opt/hatch/bin/tts');
const normalize = !args.includes('--no-normalize');
const targetLufs = opt('--target-lufs', '-14');

const props = JSON.parse(fs.readFileSync(propsPath, 'utf8'));
const stagedRel = `staged/trending-${props.date}`;
const stagedDir = path.join(repoRoot, 'public', stagedRel);
fs.mkdirSync(stagedDir, {recursive: true});

const probeSeconds = (file) => {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
    {encoding: 'utf8'},
  );
  const sec = Number.parseFloat(res.stdout);
  if (!Number.isFinite(sec) || sec <= 0) {
    throw new Error(`ffprobe failed for ${file}: ${res.stderr}`);
  }
  return Number(sec.toFixed(3));
};

let index = 0;
let totalSec = 0;
for (const section of props.sections) {
  for (const line of section.dialogue) {
    index += 1;
    const name = `line-${String(index).padStart(3, '0')}.mp3`;
    const outFile = path.join(stagedDir, name);
    const voice = props.characters[line.speaker]?.ttsVoice;
    if (!voice) throw new Error(`Missing ttsVoice for speaker ${line.speaker}`);
    const text = line.ttsText ?? line.text;
    const res = spawnSync(
      ttsBin,
      [
        'speak',
        '--voice',
        voice,
        '--language',
        'ja',
        '--speed',
        speed,
        '--output',
        outFile,
        '--text-stdin',
      ],
      {input: text, encoding: 'utf8'},
    );
    if (res.status !== 0) {
      throw new Error(`TTS failed at line ${index}: ${res.stderr || res.stdout}`);
    }
    if (normalize) {
      const normTmp = `${outFile}.norm.mp3`;
      const af = [
        'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB',
        'areverse',
        'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB',
        'areverse',
        `loudnorm=I=${targetLufs}:TP=-1.5:LRA=11`,
      ].join(',');
      const normRes = spawnSync(
        'ffmpeg',
        ['-y', '-v', 'error', '-i', outFile, '-af', af, '-ar', '44100', '-b:a', '192k', normTmp],
        {encoding: 'utf8'},
      );
      if (normRes.status === 0 && fs.existsSync(normTmp)) {
        fs.renameSync(normTmp, outFile);
      } else {
        if (fs.existsSync(normTmp)) fs.unlinkSync(normTmp);
        console.warn(
          `[warn] ffmpeg loudnorm skipped for ${name}: ${normRes.stderr || 'unknown error'}`,
        );
      }
    }
    line.audioFile = `${stagedRel}/${name}`;
    line.durationSec = probeSeconds(outFile);
    totalSec += line.durationSec;
    console.log(`[${index}] ${line.speaker} ${line.durationSec}s ${line.text.slice(0, 24)}...`);
  }
}

fs.writeFileSync(propsPath, `${JSON.stringify(props, null, 2)}\n`);
console.log(`Done: ${index} lines, ${totalSec.toFixed(1)}s of speech -> ${propsPath}`);
