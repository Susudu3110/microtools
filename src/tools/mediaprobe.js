import fs from 'node:fs';
import { parseArgs, fail } from '../util.js';
import { probeMedia, summarizeProbe } from '../media.js';

export function help() {
  return `mediaprobe — show duration, resolution, codecs and bitrate

Usage:
  mediaprobe <file> [--json]

Works for video, audio and image files using ffprobe.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing media file.\n\n${help()}`);
  if (!fs.existsSync(input)) fail(`File not found: ${input}`);
  const info = summarizeProbe(probeMedia(input), input);
  if (args.json) { console.log(JSON.stringify(info, null, 2)); return; }
  console.log(`file     ${info.file}`);
  console.log(`format   ${info.format || 'unknown'}`);
  if (info.duration !== null) console.log(`duration ${info.duration.toFixed(3)}s`);
  if (info.size !== null) console.log(`size     ${info.size} bytes`);
  if (info.bitRate !== null) console.log(`bitrate  ${Math.round(info.bitRate / 1000)} kb/s`);
  if (info.video) console.log(`video    ${info.video.codec} ${info.video.width}x${info.video.height} @ ${info.video.fps || '?'} fps (${info.video.pixelFormat || '?'})`);
  if (info.audio) console.log(`audio    ${info.audio.codec} ${info.audio.sampleRate || '?'} Hz, ${info.audio.channels || '?'} ch`);
}
