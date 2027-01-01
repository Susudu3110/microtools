import fs from 'node:fs';
import { parseArgs, fail, numberOption, run } from '../util.js';
import { defaultOut } from '../media.js';

export function buildLoopArgs({ input, out, times = 2 }) {
  return ['-hide_banner', '-loglevel', 'error', '-y', '-stream_loop', String(times - 1), '-i', input, '-c', 'copy', out];
}

export function help() {
  return `loopclip — repeat a video or audio clip N times

Usage:
  loopclip <input> --times <n> [--out <file>]

Uses ffmpeg -stream_loop with stream copy (no re-encoding).
Default output: <name>-x<times><ext>.`;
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
  const times = numberOption(args.times, 'times', 2);
  if (!Number.isInteger(times) || times < 1) fail('--times must be an integer >= 1');
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, `-x${times}`);
  const ffArgs = buildLoopArgs({ input, out, times });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Looped ${times}x → ${out}`);
}
