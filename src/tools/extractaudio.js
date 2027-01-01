import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, run } from '../util.js';
import { defaultOut } from '../media.js';

const FORMATS = {
  mp3: { codec: 'libmp3lame', args: ['-b:a', '192k'] },
  wav: { codec: 'pcm_s16le', args: [] },
  flac: { codec: 'flac', args: [] },
  aac: { codec: 'aac', args: ['-b:a', '192k'] },
  m4a: { codec: 'aac', args: ['-b:a', '192k'] },
  ogg: { codec: 'libvorbis', args: ['-q:a', '5'] },
  opus: { codec: 'libopus', args: ['-b:a', '128k'] },
};

export function buildExtractArgs({ input, out, format = 'mp3', bitrate = null }) {
  const fmt = format.toLowerCase();
  if (!FORMATS[fmt]) fail(`Unsupported format: ${format} (use ${Object.keys(FORMATS).join(', ')})`);
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-vn', '-c:a', FORMATS[fmt].codec];
  if (bitrate && ['mp3', 'aac', 'm4a', 'ogg', 'opus'].includes(fmt)) args.push('-b:a', bitrate);
  else args.push(...FORMATS[fmt].args);
  args.push(out);
  return args;
}

export function help() {
  return `extractaudio — extract the audio track from a video

Usage:
  extractaudio <video> [--format mp3|wav|flac|aac|m4a|ogg|opus] [--bitrate 192k] [--out <file>]

Defaults to mp3. Output file defaults to <name>.<format>.`;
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
  const format = typeof args.format === 'string' ? args.format.toLowerCase() : 'mp3';
  if (!FORMATS[format]) fail(`Unsupported format: ${format} (use ${Object.keys(FORMATS).join(', ')})`);
  const out = typeof args.out === 'string' ? args.out : defaultOut(input, '', `.${format}`);
  const bitrate = typeof args.bitrate === 'string' ? args.bitrate : null;
  const ffArgs = buildExtractArgs({ input, out, format, bitrate });
  if (args['dry-run']) { console.log(`ffmpeg ${ffArgs.join(' ')}`); return; }
  run('ffmpeg', ffArgs);
  console.log(`Extracted audio → ${out}`);
}
