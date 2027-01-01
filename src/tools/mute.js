import fs from 'node:fs';
import { parseArgs, fail, run } from '../util.js';
import { defaultOut } from '../media.js';

export function buildMuteArgs({ input, out }) {
  return ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-c:v', 'copy', '-an', out];
}

export function help() {
  return `mute — remove the audio track from a video without re-encoding

Usage:
  mute <video> [--out <file>]

Output defaults to <name>-muted<ext>. Video is stream-copied.`;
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
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, '-muted');
  const ffArgs = buildMuteArgs({ input, out });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Wrote ${out}`);
}
