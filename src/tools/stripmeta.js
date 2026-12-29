import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, run } from '../util.js';

const VIDEO = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.ts']);
const AUDIO = new Set(['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.opus', '.aac']);
const IMAGE = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.tif', '.bmp']);
const ALL = new Set([...VIDEO, ...AUDIO, ...IMAGE]);

export function outputPathFor(input, { outDir = null, out = null } = {}) {
  const ext = path.extname(input).toLowerCase();
  if (out) return out;
  const base = path.basename(input);
  if (outDir) return path.join(outDir, base);
  const stem = base.slice(0, base.length - ext.length);
  return path.join(path.dirname(input), `${stem}.clean${ext}`);
}

export function buildStripArgs(input, out) {
  const ext = path.extname(input).toLowerCase();
  if (!ALL.has(ext)) fail(`Unsupported file type: ${ext || '(none)'}`);
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-map_metadata', '-1', '-map_chapters', '-1'];
  if (VIDEO.has(ext) || AUDIO.has(ext)) {
    args.push('-c', 'copy');
  } else if (ext === '.jpg' || ext === '.jpeg') {
    args.push('-q:v', '2');
  } else {
    args.push('-frames:v', '1');
  }
  args.push(out);
  return args;
}

export function help() {
  return `stripmeta — remove EXIF / GPS / encoder metadata from images, audio and video

Usage:
  stripmeta <file...> [options]

Options:
  --out <file>      output path (only valid with a single input file)
  --out-dir <dir>   write all results here with their original names
  --dry-run         print what would be run, don't write files

By default writes <name>.clean<ext> next to each input.
Video/audio are remuxed without re-encoding (-c copy); images are re-encoded.
Requires ffmpeg on PATH.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const files = args._;
  if (!files.length) fail(`Missing input file(s).\n\n${help()}`);
  if (args.out && files.length > 1) fail('--out can only be used with one input file');
  if (args['out-dir']) fs.mkdirSync(String(args['out-dir']), { recursive: true });
  for (const input of files) {
    if (!fs.existsSync(input)) fail(`File not found: ${input}`);
    const out = outputPathFor(input, {
      outDir: typeof args['out-dir'] === 'string' ? args['out-dir'] : null,
      out: typeof args.out === 'string' ? args.out : null,
    });
    const ffArgs = buildStripArgs(input, out);
    if (args['dry-run']) {
      console.log(`ffmpeg ${ffArgs.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}`);
      continue;
    }
    const before = fs.statSync(input).size;
    run('ffmpeg', ffArgs);
    const after = fs.statSync(out).size;
    console.log(`${input} → ${out} (${before} → ${after} bytes, metadata stripped)`);
  }
}
