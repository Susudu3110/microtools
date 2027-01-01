import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, fail, run } from '../util.js';

export function buildConcatList(files) {
  return files.map((f) => `file '${path.resolve(f).replace(/'/g, "'\\''")}'`).join('\n') + '\n';
}

export function buildConcatArgs({ listFile, out }) {
  return ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', out];
}

export function help() {
  return `concat — join media files with the same codecs

Usage:
  concat --out <file> <part1> <part2> [...] [--dry-run]

Options:
  --out <file>   output media file (required)

Uses ffmpeg's concat demuxer with stream copy, so segments must share codecs
and parameters. Use trimclip/resize first if they differ.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const files = args._;
  if (!args.out || typeof args.out !== 'string') fail('Missing --out <file>');
  if (files.length < 2) fail('Provide at least two input files');
  for (const f of files) if (!fs.existsSync(f)) fail(`File not found: ${f}`);
  if (args['dry-run']) {
    console.log(`ffmpeg ${buildConcatArgs({ listFile: '(temp list)', out: args.out }).join(' ')}`);
    console.log(buildConcatList(files).trim());
    return;
  }
  const tmp = path.join(os.tmpdir(), `microtools-concat-${process.pid}.txt`);
  fs.writeFileSync(tmp, buildConcatList(files));
  try {
    run('ffmpeg', buildConcatArgs({ listFile: tmp, out: args.out }));
    console.log(`Concatenated ${files.length} files → ${args.out}`);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
