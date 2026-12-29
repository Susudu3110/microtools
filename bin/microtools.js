#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const TOOLS = [
  ['srtkit', 'Shift, retime, clean, convert and measure SRT/VTT subtitles'],
  ['words2caps', 'Turn word-level timings (Whisper etc.) into readable caption lines'],
  ['contactsheet', 'Build a labelled contact sheet from any video (ffmpeg)'],
  ['loudnorm', 'Measure and normalize audio loudness to -14 LUFS (two-pass ffmpeg)'],
  ['stripmeta', 'Remove EXIF/GPS/encoder metadata from images, audio and video'],
  ['cropfit', 'Crop or pad media to 9:16, 1:1, 16:9 or any ratio'],
  ['envdoc', 'Find undocumented/unused env vars and sync .env.example'],
  ['todo2issue', 'Scan TODO/FIXME comments and file them as GitHub issues'],
  ['contrast', 'WCAG color-contrast checker with nearest-passing-color suggestions'],
  ['deadair', 'Detect silent gaps in audio/video and output an ffmpeg filter'],
  ['safezone', 'Generate SVG safe-zone overlays for Shorts, TikTok and Reels'],
  ['chapters', 'Generate YouTube chapters from subtitles or word timings'],
];

const binDir = path.dirname(fileURLToPath(import.meta.url));

function printHelp() {
  console.log('microtools — tiny zero-dependency CLI tools for video creators and developers\n');
  console.log('Usage: microtools <tool> [args...]   (or run any tool name directly)\n');
  console.log('Tools:');
  for (const [name, desc] of TOOLS) {
    console.log(`  ${name.padEnd(14)} ${desc}`);
  }
  console.log('\nRun `microtools <tool> --help` for options.');
  console.log('Media tools need ffmpeg/ffprobe on PATH; everything else is pure Node.js (>=18).');
}

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h' || cmd === '--version') {
  if (cmd === '--version') {
    console.log('microtools 0.1.0');
  } else {
    printHelp();
  }
} else if (cmd === 'list') {
  for (const [name, desc] of TOOLS) console.log(`${name}\t${desc}`);
} else {
  const match = TOOLS.find(([name]) => name === cmd);
  if (!match) {
    console.error(`Unknown tool: ${cmd}\n`);
    printHelp();
    process.exit(1);
  }
  const res = spawnSync(process.execPath, [path.join(binDir, `${cmd}.js`), ...rest], { stdio: 'inherit' });
  process.exit(res.status ?? 1);
}
