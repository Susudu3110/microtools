import fs from 'node:fs';
import { parseArgs, fail, numberOption, run } from '../util.js';
import { defaultOut } from '../media.js';

export function buildWaveformArgs({ input, out, width = 1200, height = 300, color = '#1db954' }) {
  if (!/^#?[0-9a-fA-F]{6}$/.test(color)) fail('--color must be a 6-digit hex color');
  const c = color.startsWith('#') ? color : `#${color}`;
  const filter = `aformat=channel_layouts=mono,showwavespic=s=${width}x${height}:colors=${c}`;
  return ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-filter_complex', filter, '-frames:v', '1', out];
}

export function help() {
  return `waveform — render an audio waveform PNG from a media file

Usage:
  waveform <audio-or-video> [--width <px>] [--height <px>] [--color <#rrggbb>] [--out <file>]

Defaults: 1200x300, color #1db954, output <name>-waveform.png.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input media.\n\n${help()}`);
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  const width = numberOption(args.width, 'width', 1200);
  const height = numberOption(args.height, 'height', 300);
  if (width < 16 || height < 16) fail('width/height must be at least 16');
  const color = typeof args.color === 'string' ? args.color : '#1db954';
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, '-waveform', '.png');
  const ffArgs = buildWaveformArgs({ input, out, width, height, color });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Wrote ${out}`);
}
