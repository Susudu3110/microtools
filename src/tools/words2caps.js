import fs from 'node:fs';
import { parseArgs, fail, numberOption, fmtSrt, fmtVtt, readInput } from '../util.js';

function extractWords(data) {
  if (Array.isArray(data)) {
    if (data.length && data[0] && Array.isArray(data[0].words)) {
      return data.flatMap((seg) => seg.words);
    }
    return data;
  }
  if (data && Array.isArray(data.words)) return data.words;
  if (data && Array.isArray(data.segments)) {
    return data.segments.flatMap((seg) => (Array.isArray(seg.words) ? seg.words : []));
  }
  fail('Unrecognised words JSON. Expected an array of {word|text, start, end}, {words:[...]}, or Whisper-style {segments:[{words:[...]}]}.');
}

export function normalizeWords(data) {
  const out = [];
  for (const w of extractWords(data)) {
    if (!w || typeof w !== 'object') continue;
    const text = String(w.word ?? w.text ?? '').trim();
    if (!text) continue;
    const start = Number(w.start);
    const end = Number(w.end ?? w.start);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    out.push({ word: text, start, end: Math.max(start, end) });
  }
  out.sort((a, b) => a.start - b.start);
  return out;
}

/** Group word timings into readable caption lines. */
export function chunkWords(words, opts = {}) {
  const maxChars = opts.maxChars ?? 32;
  const maxDur = opts.maxDur ?? 2.5;
  const gap = opts.gap ?? 0.6;
  const sentence = opts.sentence ?? false;
  const lines = [];
  let cur = null;
  const flush = () => {
    if (!cur) return;
    lines.push({
      text: cur.parts.join(' '),
      start: +cur.start.toFixed(3),
      end: +cur.end.toFixed(3),
    });
    cur = null;
  };
  for (const w of words) {
    if (!cur) {
      cur = { parts: [w.word], start: w.start, end: w.end };
    } else {
      const nextText = cur.parts.join(' ') + ' ' + w.word;
      const wouldBeDur = w.end - cur.start;
      const isGap = w.start - cur.end > gap;
      const breakBefore = nextText.length > maxChars || wouldBeDur > maxDur || isGap;
      if (breakBefore) {
        flush();
        cur = { parts: [w.word], start: w.start, end: w.end };
      } else {
        cur.parts.push(w.word);
        cur.end = Math.max(cur.end, w.end);
      }
    }
    if (sentence && /[.!?…]["')\]]?$/.test(w.word)) flush();
  }
  flush();
  return lines;
}

function formatLines(lines, format) {
  switch (format) {
    case 'json':
      return JSON.stringify(lines, null, 2) + '\n';
    case 'srt':
      return lines
        .map((l, i) => `${i + 1}\n${fmtSrt(l.start)} --> ${fmtSrt(l.end)}\n${l.text}\n`)
        .join('\n');
    case 'vtt':
      return (
        'WEBVTT\n\n' +
        lines
          .map((l, i) => `${i + 1}\n${fmtVtt(l.start)} --> ${fmtVtt(l.end)}\n${l.text}\n`)
          .join('\n')
      );
    case 'text':
      return lines.map((l) => l.text).join('\n') + '\n';
    default:
      fail(`Unknown --format: ${format} (use json, srt, vtt or text)`);
  }
}

export function help() {
  return `words2caps — turn word-level timings into readable caption lines

Usage:
  words2caps <words.json|-> [options]

Input: array of {word|text, start, end}, {words:[...]}, or Whisper {segments:[{words:[...]}]}

Options:
  --max-chars <n>   characters per caption line (default 32)
  --max-dur <s>     maximum seconds per caption line (default 2.5)
  --gap <s>         split when a pause between words exceeds this (default 0.6)
  --sentence        also break after sentence-ending punctuation
  --format <fmt>    json (default), srt, vtt, text
  --out <file>      write to a file instead of stdout
`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const file = args._[0];
  if (!file) fail(`Missing input file.\n\n${help()}`);
  const maxChars = numberOption(args['max-chars'], 'max-chars', 32);
  const maxDur = numberOption(args['max-dur'], 'max-dur', 2.5);
  const gap = numberOption(args.gap, 'gap', 0.6);
  const format = args.format || 'json';
  let data;
  try {
    data = JSON.parse(await readInput(file));
  } catch (e) {
    if (e.exitCode) throw e;
    fail(`Could not parse JSON: ${e.message}`);
  }
  const words = normalizeWords(data);
  if (!words.length) fail('No timed words found in input.');
  const lines = chunkWords(words, { maxChars, maxDur, gap, sentence: !!args.sentence });
  const out = formatLines(lines, format);
  if (args.out) {
    fs.writeFileSync(args.out, out);
    console.error(`${words.length} words → ${lines.length} caption lines; wrote ${args.out}`);
  } else {
    process.stdout.write(out);
    console.error(`${words.length} words → ${lines.length} caption lines`);
  }
}
