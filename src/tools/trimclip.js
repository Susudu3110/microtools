import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, parseTime, run } from '../util.js';
import { defaultOut, probeMedia, videoEncodeArgs } from '../media.js';

const AUDIO = { '.mp3': ['-c:a', 'libmp3lame', '-b:a', '192k'], '.wav': ['-c:a', 'pcm_s16le'], '.flac': ['-c:a', 'flac'], '.m4a': ['-c:a', 'aac', '-b:a', '192k'], '.aac': ['-c:a', 'aac', '-b:a', '192k'], '.ogg': ['-c:a', 'libvorbis'], '.opus': ['-c:a', 'libopus'] };

export function buildTrimArgs({ input, out, start = 0, duration, copy = false }) {
  const args = ['-hide_banner', '-loglevel', 'error', '-y'];
  if (start > 0) args.push('-ss', String(start));
  args.push('-i', input, '-t', String(duration));
  const ext = path.extname(out).toLowerCase();
  if (copy) args.push('-c', 'copy');
  else if (AUDIO[ext]) args.push(...AUDIO[ext]);
  else args.push(...videoEncodeArgs(ext, { crf: 20 }));
  args.push(out);
  return args;
}

export function help() {
  return `trimclip — trim audio or video to a start/end range

Usage:
  trimclip <input> --start <t> --end <t> [--copy] [--out <file>]
  trimclip <input> --start <t> --duration <s> [--copy] [--out <file>]

Options:
  --start <t>      start timestamp (default 0)
  --end <t>        end timestamp
  --duration <s>   length in seconds (alternative to --end)
  --copy           stream copy (fast, cuts at keyframes)
  --out <file>     default: <name>-trim<ext>

Re-encodes for frame-accurate cuts unless --copy is given.`;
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
  const start = args.start === undefined ? 0 : parseTime(String(args.start));
  if (start < 0) fail('--start cannot be negative');
  let duration;
  if (args.end !== undefined) {
    const end = parseTime(String(args.end));
    duration = end - start;
  } else if (args.duration !== undefined) {
    duration = parseTime(String(args.duration));
  } else {
    const info = probeMedia(input);
    const total = Number(info.format?.duration);
    if (!Number.isFinite(total)) fail('Could not read media duration; pass --end or --duration');
    duration = total - start;
  }
  if (!(duration > 0)) fail('End/duration must be after start');
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, '-trim');
  const ffArgs = buildTrimArgs({ input, out, start, duration, copy: !!args.copy });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Trimmed ${input} (${start}s + ${Number(duration.toFixed(3))}s) → ${out}`);
}
