import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, run } from '../util.js';
import { defaultOut } from '../media.js';

const FORMATS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tif', 'tiff']);

export function buildImgConvertArgs({ input, out, quality = 2 }) {
  const ext = path.extname(out).toLowerCase();
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-frames:v', '1'];
  if (ext === '.jpg' || ext === '.jpeg') args.push('-q:v', String(quality));
  else if (ext === '.webp') args.push('-quality', String(Math.max(1, 100 - quality * 10)));
  args.push(out);
  return args;
}

export function help() {
  return `imgconvert — convert images between formats with ffmpeg

Usage:
  imgconvert <image> --format <png|jpg|jpeg|webp|gif|bmp|tif|tiff> [--quality <1-31>] [--out <file>]

Options:
  --quality <n>   JPEG quality 1 (best) to 31 (worst), default 2
  --out <file>    default: <name>.<ext> (or -converted.<ext> if same)

Requires ffmpeg with the desired encoder.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input image.\n\n${help()}`);
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  const format = typeof args.format === 'string' ? args.format.toLowerCase().replace(/^\./, '') : null;
  if (!format || !FORMATS.has(format)) fail(`--format must be one of: ${[...FORMATS].join(', ')}`);
  const quality = numberOption(args.quality, 'quality', 2);
  if (quality < 1 || quality > 31) fail('--quality must be between 1 and 31');
  const extIn = path.extname(input).toLowerCase();
  const targetExt = format === 'jpeg' ? '.jpg' : `.${format}`;
  let out;
  if (typeof args.out === 'string') out = args.out;
  else if (extIn === targetExt || (targetExt === '.jpg' && extIn === '.jpeg')) out = defaultOut(input, '-converted', targetExt);
  else out = defaultOut(input, '', targetExt);
  const ffArgs = buildImgConvertArgs({ input, out, quality });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Converted ${input} → ${out}`);
}
