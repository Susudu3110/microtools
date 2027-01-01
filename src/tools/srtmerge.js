import fs from 'node:fs';
import { parseArgs, fail, numberOption } from '../util.js';
import { parseSubs, serializeSrt } from './srtkit.js';

export function mergeSubtitles(texts, { gap = 0.2 } = {}) {
  const all = [];
  let offset = 0;
  for (const text of texts) {
    const cues = parseSubs(text);
    if (!cues.length) fail('One of the subtitle files has no cues');
    for (const c of cues) all.push({ ...c, start: c.start + offset, end: c.end + offset });
    const last = cues.reduce((m, c) => Math.max(m, c.end), 0);
    offset += last + gap;
  }
  return all;
}

export function help() {
  return `srtmerge — concatenate subtitle files onto one timeline

Usage:
  srtmerge <part1.srt> <part2.srt> [...] [--gap <seconds>] [--out <file>]

Each file is shifted to start after the previous file's last cue plus --gap
(default 0.2s). Accepts SRT and WebVTT inputs; output is SRT.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (!args._.length) fail('Provide at least one subtitle file');
  const gap = numberOption(args.gap, 'gap', 0.2);
  if (gap < 0) fail('--gap cannot be negative');
  const texts = args._.map((f) => {
    if (!fs.existsSync(f)) fail(`File not found: ${f}`);
    return fs.readFileSync(f, 'utf8');
  });
  const cues = mergeSubtitles(texts, { gap });
  const out = serializeSrt(cues);
  if (typeof args.out === 'string') {
    fs.writeFileSync(args.out, out);
    console.log(`Wrote ${args.out} (${cues.length} cues)`);
  } else process.stdout.write(out);
}
