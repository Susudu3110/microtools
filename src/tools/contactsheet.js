import fs from 'node:fs';
import { parseArgs, fail, numberOption, run } from '../util.js';

export function planRows(duration, every, cols, maxRows = 12) {
  const count = Math.max(1, Math.ceil(duration / every));
  return Math.min(maxRows, Math.max(1, Math.ceil(count / cols)));
}

export function buildFilter({ every, cols, rows, width, timestamps = false, font = null }) {
  const parts = [`fps=1/${every}`, `scale=${width}:-2`];
  if (timestamps) {
    const fontOpt = font ? `fontfile='${font.replace(/'/g, "\\'")}':` : '';
    parts.push(`drawtext=${fontOpt}text='%{pts\\:hms}':x=8:y=8:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=3`);
  }
  parts.push(`tile=${cols}x${rows}:padding=4:margin=4`);
  return parts.join(',');
}

export function buildArgs({ input, out, every, cols, rows, width, timestamps = false, font = null }) {
  return [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', input,
    '-vf', buildFilter({ every, cols, rows, width, timestamps, font }),
    '-frames:v', '1',
    '-q:v', '3',
    out,
  ];
}

export function probeDuration(input) {
  const res = run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', input,
  ]);
  const d = Number(res.stdout.trim());
  if (!Number.isFinite(d) || d <= 0) fail(`Could not read duration of ${input}`);
  return d;
}

function findFont() {
  const candidates = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
    '/System/Library/Fonts/Helvetica.ttc',
    'C:/Windows/Fonts/arial.ttf',
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

export function help() {
  return `contactsheet — sample frames from a video into one labelled grid image

Usage:
  contactsheet <video> [options]

Options:
  --out <file>      output image (default: contactsheet.jpg)
  --every <s>       one frame every N seconds (default: 2)
  --cols <n>        grid columns (default: 4)
  --rows <n>        grid rows (default: computed from duration, max 12)
  --width <px>      width of each tile (default: 320)
  --timestamps      burn each frame's timestamp into the tile (needs a font)
  --font <file>     font file for --timestamps (auto-detected if omitted)

Requires ffmpeg + ffprobe on PATH.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input video.\n\n${help()}`);
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  const every = numberOption(args.every, 'every', 2);
  const cols = Math.max(1, Math.floor(numberOption(args.cols, 'cols', 4)));
  const width = Math.max(16, Math.floor(numberOption(args.width, 'width', 320)));
  if (!(every > 0)) fail('--every must be greater than 0');
  const duration = probeDuration(input);
  const rows = args.rows !== undefined && args.rows !== true
    ? Math.max(1, Math.floor(numberOption(args.rows, 'rows')))
    : planRows(duration, every, cols);
  const timestamps = !!args.timestamps;
  let font = null;
  if (timestamps) {
    font = typeof args.font === 'string' ? args.font : findFont();
    if (!font) fail('--timestamps needs a font. Pass --font /path/to/font.ttf');
  }
  const out = typeof args.out === 'string' ? args.out : 'contactsheet.jpg';
  run('ffmpeg', buildArgs({ input, out, every, cols, rows, width, timestamps, font }));
  console.log(`Wrote ${out} (${cols}x${rows} tiles, ${every}s apart, ${duration.toFixed(1)}s video)`);
}
