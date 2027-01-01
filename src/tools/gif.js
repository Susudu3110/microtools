import fs from 'node:fs';
import { parseArgs, fail, numberOption, parseTime, run } from '../util.js';
import { defaultOut } from '../media.js';

export function buildGifFilter({ fps = 12, width = 480 }) {
  return `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;
}

export function buildGifArgs({ input, out, start = 0, duration = 5, fps = 12, width = 480 }) {
  const args = ['-hide_banner', '-loglevel', 'error', '-y'];
  if (start > 0) args.push('-ss', String(start));
  args.push('-t', String(duration), '-i', input, '-vf', buildGifFilter({ fps, width }), '-loop', '0', out);
  return args;
}

export function help() {
  return `gif — convert a clip from a video into an optimized GIF

Usage:
  gif <video> [--start <t>] [--duration <s>] [--fps <n>] [--width <px>] [--out <file>]

Options:
  --start <t>      start time (default 0)
  --duration <s>   clip length in seconds (default 5)
  --fps <n>        frame rate (default 12)
  --width <px>     output width, height auto (default 480)
  --out <file>     default: <name>.gif

Uses ffmpeg palette generation for clean colors.`;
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
  const start = args.start === undefined ? 0 : parseTime(String(args.start));
  const duration = numberOption(args.duration, 'duration', 5);
  const fps = numberOption(args.fps, 'fps', 12);
  const width = numberOption(args.width, 'width', 480);
  if (!(duration > 0) || !(fps > 0) || width < 2) fail('duration/fps/width must be positive');
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, '', '.gif');
  const ffArgs = buildGifArgs({ input, out, start, duration, fps, width });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Wrote ${out}`);
}
