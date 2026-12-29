import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, run } from '../util.js';

export function parseRatio(text) {
  const m = String(text).trim().match(/^(\d+(?:\.\d+)?)\s*[:x/]\s*(\d+(?:\.\d+)?)$/);
  if (!m) fail(`Invalid ratio "${text}". Use W:H, e.g. 9:16, 1:1, 16:9`);
  const w = Number(m[1]);
  const h = Number(m[2]);
  if (!(w > 0) || !(h > 0)) fail(`Invalid ratio "${text}"`);
  return { w, h };
}

export function parseSize(text) {
  const m = String(text).trim().match(/^(\d+)\s*[xX]\s*(\d+)$/);
  if (!m) fail(`Invalid size "${text}". Use WxH, e.g. 1080x1920`);
  return { w: Number(m[1]), h: Number(m[2]) };
}

export function probeVideo(input) {
  const res = run('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', input,
  ]);
  const m = res.stdout.trim().split('\n')[0].match(/^(\d+)x(\d+)/);
  if (!m) fail(`Could not read video dimensions of ${input}`);
  return { width: Number(m[1]), height: Number(m[2]) };
}

const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/** Pure filter math (returns an ffmpeg -vf string). */
export function computeFilter({
  iw, ih, ratioW, ratioH, mode = 'cover', focusX = 0.5, focusY = 0.5, width = 1080, canvas = null,
}) {
  const r = ratioW / ratioH;
  if (mode === 'contain') {
    const cw = canvas ? canvas.w : even(width);
    const ch = canvas ? canvas.h : even(width * (ratioH / ratioW));
    return `scale=${cw}:${ch}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2:color=black`;
  }
  if (mode !== 'cover') fail(`Unknown --fit mode: ${mode} (use cover or contain)`);
  const ir = iw / ih;
  let cw;
  let ch;
  if (ir > r) {
    ch = ih;
    cw = Math.min(iw, even(ih * r));
  } else {
    cw = iw;
    ch = Math.min(ih, even(iw / r));
  }
  cw = Math.max(2, Math.min(iw, cw - (cw % 2)));
  ch = Math.max(2, Math.min(ih, ch - (ch % 2)));
  const x = Math.round(clamp((iw - cw) * focusX, 0, iw - cw));
  const y = Math.round(clamp((ih - ch) * focusY, 0, ih - ch));
  const parts = [`crop=${cw}:${ch}:${x}:${y}`];
  if (width && width > 0) {
    const outH = even(width * (ratioH / ratioW));
    parts.push(`scale=${width}:${outH}:flags=lanczos`);
  }
  return parts.join(',');
}

export function buildCropfitArgs({ input, out, filter }) {
  const ext = path.extname(out).toLowerCase();
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-vf', filter];
  if (['.jpg', '.jpeg'].includes(ext)) args.push('-q:v', '2');
  if (['.mp4', '.mov', '.mkv', '.webm'].includes(ext)) args.push('-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy');
  args.push(out);
  return args;
}

export function help() {
  return `cropfit — crop or pad media to a target aspect ratio (Shorts 9:16, square 1:1, 16:9…)

Usage:
  cropfit <input> --to <W:H> [options]

Options:
  --fit <cover|contain>   cover = crop to fill (default), contain = letterbox
  --focus-x <0..1>        horizontal crop focus (default 0.5; 0 = left, 1 = right)
  --focus-y <0..1>        vertical crop focus (default 0.5; 0 = top, 1 = bottom)
  --width <px>            output width for cover mode (default 1080; 0 keeps crop size)
  --canvas <WxH>          output canvas for contain mode (default: width × ratio)
  --out <file>            output path (default: <name>-<W>x<H><ext>)
  --dry-run               print the ffmpeg command instead of running it

Requires ffmpeg + ffprobe on PATH.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input file.\n\n${help()}`);
  if (!args.to) fail('Missing --to <W:H> (e.g. --to 9:16)');
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  const ratio = parseRatio(args.to);
  const mode = typeof args.fit === 'string' ? args.fit : 'cover';
  const focusX = clamp(numberOption(args['focus-x'], 'focus-x', 0.5), 0, 1);
  const focusY = clamp(numberOption(args['focus-y'], 'focus-y', 0.5), 0, 1);
  const width = numberOption(args.width, 'width', 1080);
  const canvas = args.canvas && args.canvas !== true ? parseSize(args.canvas) : null;
  const { width: iw, height: ih } = probeVideo(input);
  const filter = computeFilter({
    iw, ih, ratioW: ratio.w, ratioH: ratio.h, mode, focusX, focusY, width, canvas,
  });
  const ext = path.extname(input);
  const stem = path.basename(input, ext);
  const out = typeof args.out === 'string' ? args.out : path.join(path.dirname(input), `${stem}-${ratio.w}x${ratio.h}${ext}`);
  const ffArgs = buildCropfitArgs({ input, out, filter });
  if (args['dry-run']) {
    console.log(`ffmpeg ${ffArgs.join(' ')}`);
    return;
  }
  run('ffmpeg', ffArgs);
  console.log(`${input} (${iw}x${ih}) → ${out} [${ratio.w}:${ratio.h}, ${mode}]`);
}
