import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, run } from '../util.js';
import { defaultOut, escapeFilterPath, videoEncodeArgs } from '../media.js';

export function buildBurnSubsArgs({ input, subs, out, fontSize = 24 }) {
  const filter = `subtitles='${escapeFilterPath(path.resolve(subs))}':force_style='Fontsize=${fontSize}'`;
  const ext = path.extname(out).toLowerCase();
  return [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', input,
    '-vf', filter, ...videoEncodeArgs(ext, { crf: 20, audio: false }), '-c:a', 'copy',
    out,
  ];
}

export function help() {
  return `burnsubs — burn an SRT/VTT subtitle file into a video

Usage:
  burnsubs <video> <subtitles.srt> [--font-size <px>] [--out <file>]

Options:
  --font-size <px>   subtitle font size (default 24)
  --out <file>       default: <name>-subbed.mp4

Subtitles are hard-coded into the video frames; audio is copied.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  const subs = args._[1];
  if (!input || !subs) fail(`Missing video or subtitle file.\n\n${help()}`);
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  if (!fs.existsSync(subs)) fail(`File not found: ${subs}`);
  const fontSize = numberOption(args['font-size'], 'font-size', 24);
  if (fontSize < 6) fail('--font-size must be at least 6');
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, '-subbed', '.mp4');
  const ffArgs = buildBurnSubsArgs({ input, subs, out, fontSize });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Burned subtitles ${subs} into ${out}`);
}
