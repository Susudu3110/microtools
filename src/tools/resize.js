import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, run } from '../util.js';
import { defaultOut, videoEncodeArgs } from '../media.js';

const VIDEO = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v']);
const IMAGE = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff']);

export function buildResizeFilter({ width, height }) {
  if (!width && !height) fail('Provide --width, --height or --size');
  return `scale=${width || -2}:${height || -2}:flags=lanczos`;
}

export function buildResizeArgs({ input, out, filter }) {
  const ext = path.extname(out).toLowerCase();
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-vf', filter];
  if (VIDEO.has(ext)) args.push(...videoEncodeArgs(ext, { crf: 20 }));
  else if (ext === '.jpg' || ext === '.jpeg') args.push('-q:v', '2');
  else if (ext === '.webp') args.push('-quality', '85');
  else args.push('-frames:v', '1');
  args.push(out);
  return args;
}

export function help() {
  return `resize — scale a video or image

Usage:
  resize <input> [--width <px>] [--height <px>] [--size <WxH>] [--out <file>]

Options:
  --width <px>    target width (height scales to keep aspect ratio)
  --height <px>   target height (width scales to keep aspect ratio)
  --size <WxH>    exact target dimensions
  --out <file>    default: <name>-<W>x<H><ext>

Images and videos are supported (images need ffmpeg).`;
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
  const ext = path.extname(input).toLowerCase();
  if (!VIDEO.has(ext) && !IMAGE.has(ext)) fail(`Unsupported file type: ${ext || '(none)'}`);
  let width = null;
  let height = null;
  if (typeof args.size === 'string') {
    const m = args.size.match(/^(\d+)x(\d+)$/i);
    if (!m) fail('--size must look like 1280x720');
    width = Number(m[1]);
    height = Number(m[2]);
  } else {
    if (args.width !== undefined) width = numberOption(args.width, 'width', 0);
    if (args.height !== undefined) height = numberOption(args.height, 'height', 0);
    if (width !== null && width <= 0) fail('--width must be positive');
    if (height !== null && height <= 0) fail('--height must be positive');
  }
  if (!width && !height) fail('Provide --width, --height or --size');
  const label = `${width || 'auto'}x${height || 'auto'}`;
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, `-${label}`);
  const filter = buildResizeFilter({ width, height });
  const ffArgs = buildResizeArgs({ input, out, filter });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Resized ${input} → ${out} (${label})`);
}
