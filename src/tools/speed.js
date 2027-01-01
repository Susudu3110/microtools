import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, run } from '../util.js';
import { defaultOut, probeMedia, videoEncodeArgs } from '../media.js';

const VIDEO = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v']);
const AUDIO = { '.mp3': ['-c:a', 'libmp3lame', '-b:a', '192k'], '.wav': ['-c:a', 'pcm_s16le'], '.flac': ['-c:a', 'flac'], '.m4a': ['-c:a', 'aac', '-b:a', '192k'], '.ogg': ['-c:a', 'libvorbis'], '.opus': ['-c:a', 'libopus'] };

export function atempoChain(factor) {
  if (!(factor > 0)) fail('--factor must be greater than 0');
  let f = factor;
  const parts = [];
  while (f > 2) { parts.push('atempo=2'); f /= 2; }
  while (f < 0.5) { parts.push('atempo=0.5'); f /= 0.5; }
  parts.push(`atempo=${Number(f.toFixed(4))}`);
  return parts.join(',');
}

export function buildSpeedArgs({ input, out, factor = 2, hasAudio = true, isVideo = true }) {
  if (!(factor > 0)) fail('--factor must be greater than 0');
  const ext = path.extname(out).toLowerCase();
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input];
  if (isVideo) {
    args.push('-vf', `setpts=PTS/${factor}`);
    if (hasAudio) args.push('-af', atempoChain(factor));
  } else {
    args.push('-vn', '-af', atempoChain(factor));
  }
  if (isVideo) args.push(...videoEncodeArgs(ext, { crf: 20 }));
  else if (AUDIO[ext]) args.push(...AUDIO[ext]);
  else fail(`Unsupported audio output type: ${ext}`);
  args.push(out);
  return args;
}

export function help() {
  return `speed — change the playback speed of audio or video

Usage:
  speed <input> --factor <n> [--out <file>]

Options:
  --factor <n>   speed multiplier (2 = double speed, 0.5 = half speed)
  --out <file>   default: <name>-<factor>x<ext>

Video is re-encoded with setpts; audio uses a chained atempo filter.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input file.\n\n${help()}`);
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  const factor = numberOption(args.factor, 'factor', 1);
  if (!(factor > 0)) fail('--factor must be greater than 0');
  if (factor === 1) fail('--factor 1 changes nothing; pick another value');
  const ext = path.extname(input).toLowerCase();
  const isVideo = VIDEO.has(ext);
  if (!isVideo && !AUDIO[ext]) fail(`Unsupported input type: ${ext || '(none)'}`);
  let hasAudio = true;
  if (isVideo) {
    const info = probeMedia(input);
    hasAudio = (info.streams || []).some((s) => s.codec_type === 'audio');
  }
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, `-${factor}x`);
  const ffArgs = buildSpeedArgs({ input, out, factor, hasAudio, isVideo });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Sped ${input} by ${factor}x → ${out}`);
}
