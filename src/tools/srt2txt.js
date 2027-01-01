import { parseArgs, fail, fmtClock, readInput } from '../util.js';
import { parseSubs } from './srtkit.js';

export function subsToText(text, { inline = false, timestamps = false } = {}) {
  const cues = parseSubs(text);
  if (!cues.length) fail('No subtitle cues found');
  const clean = (t) => t.replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '').replace(/\s+/g, ' ').trim();
  if (inline) {
    return cues.map((c) => (timestamps ? `[${fmtClock(c.start)}] ` : '') + clean(c.text)).join(' ');
  }
  return cues.map((c) => (timestamps ? `[${fmtClock(c.start)}] ` : '') + clean(c.text)).join('\n');
}

export function help() {
  return `srt2txt — extract plain text from SRT or VTT subtitles

Usage:
  srt2txt [file|-] [--inline] [--timestamps]

Options:
  --inline      join all cues into one paragraph
  --timestamps  prefix each cue with [m:ss]`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No subtitle input provided');
  console.log(subsToText(input, { inline: !!args.inline, timestamps: !!args.timestamps }));
}
