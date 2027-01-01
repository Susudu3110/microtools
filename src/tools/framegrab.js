import fs from 'node:fs';
import { parseArgs, fail, numberOption, parseTime, run } from '../util.js';
import { defaultOut } from '../media.js';

export function buildFramegrabArgs({ input, out, time = 0 }) {
  return ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(time), '-i', input, '-frames:v', '1', '-q:v', '2', out];
}

export function help() {
  return `framegrab — extract a single frame from a video at a timestamp

Usage:
  framegrab <video> [--time <seconds|MM:SS>] [--out <file>]

Options:
  --time <t>   timestamp to grab (default 0)
  --out <f>    output image (default: <name>-<time>.jpg)

Requires ffmpeg on PATH.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input video.\n\n${help()}`);
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  const t = args.time === undefined ? 0 : parseTime(String(args.time));
  if (t < 0) fail('--time cannot be negative');
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, `-${Math.round(t * 1000) / 1000}`, '.jpg');
  if (args['dry-run']) { console.log(`ffmpeg ${buildFramegrabArgs({ input, out, time: t }).join(' ')}`); return; }
  run('ffmpeg', buildFramegrabArgs({ input, out, time: t }));
  console.log(`Wrote ${out}`);
}
