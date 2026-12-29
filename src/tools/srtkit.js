import fs from 'node:fs';
import {
  parseArgs, fail, numberOption, parseTime, fmtSrt, fmtVtt, readInput,
} from '../util.js';

const TIMING_RE = /^\s*(.+?)\s*-->\s*(\S+)(?:\s+.*)?$/;

export function parseSubs(text) {
  const src = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = src.split(/\n{2,}/);
  const cues = [];
  for (const raw of blocks) {
    const lines = raw.split('\n').map((l) => l.trimEnd());
    while (lines.length && lines[0].trim() === '') lines.shift();
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    if (!lines.length) continue;
    const first = lines[0].trim();
    if (/^WEBVTT\b/i.test(first) || /^NOTE\b/.test(first) || /^STYLE\b/.test(first) || /^REGION\b/.test(first)) continue;
    let ti = lines.findIndex((l) => TIMING_RE.test(l));
    if (ti === -1) continue;
    const m = lines[ti].match(TIMING_RE);
    let start;
    let end;
    try {
      start = parseTime(m[1]);
      end = parseTime(m[2]);
    } catch {
      continue;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    const textLines = lines.slice(ti + 1);
    cues.push({ start, end, text: textLines.join('\n') });
  }
  return cues;
}

export function serializeSrt(cues) {
  return cues
    .map((c, i) => `${i + 1}\n${fmtSrt(c.start)} --> ${fmtSrt(c.end)}\n${c.text}\n`)
    .join('\n');
}

export function serializeVtt(cues) {
  const body = cues
    .map((c, i) => `${i + 1}\n${fmtVtt(c.start)} --> ${fmtVtt(c.end)}\n${c.text}\n`)
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

export function shiftCues(cues, by) {
  return cues.map((c) => ({
    ...c,
    start: Math.max(0, c.start + by),
    end: Math.max(0, c.end + by),
  }));
}

export function retimeCues(cues, factor) {
  if (!(factor > 0)) fail('--factor must be greater than 0');
  return cues.map((c) => ({ ...c, start: c.start * factor, end: c.end * factor }));
}

export function cleanCues(cues) {
  const cleaned = [];
  for (const c of cues) {
    let text = String(c.text)
      .replace(/\{\\[^}]*\}/g, '') // ASS/SSA styling like {\an8}
      .replace(/<\/?[^>]+>/g, '') // HTML-ish tags like <i>, <font ...>
      .split('\n')
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
    if (!text) continue;
    if (!Number.isFinite(c.start) || !Number.isFinite(c.end) || c.end <= c.start) continue;
    cleaned.push({ start: c.start, end: c.end, text });
  }
  cleaned.sort((a, b) => a.start - b.start || a.end - b.end);
  const out = [];
  for (const c of cleaned) {
    if (out.length) {
      const prev = out[out.length - 1];
      if (Math.abs(prev.start - c.start) < 1e-6 && Math.abs(prev.end - c.end) < 1e-6 && prev.text === c.text) continue;
      if (c.start < prev.end) {
        if (c.start <= prev.start + 1e-6) continue; // fully shadowed
        prev.end = c.start; // trim overlap
      }
    }
    out.push({ ...c });
  }
  return out;
}

export function cueStats(cues) {
  if (!cues.length) {
    return { cues: 0, start: 0, end: 0, duration: 0, totalChars: 0, charsPerSecond: 0, avgCue: 0, longestCue: 0, readingWarning: false };
  }
  const start = cues[0].start;
  const end = Math.max(...cues.map((c) => c.end));
  const totalChars = cues.reduce((n, c) => n + c.text.replace(/\s+/g, ' ').trim().length, 0);
  const durations = cues.map((c) => Math.max(0, c.end - c.start));
  const totalCueTime = durations.reduce((a, b) => a + b, 0);
  const cps = totalCueTime > 0 ? totalChars / totalCueTime : 0;
  return {
    cues: cues.length,
    start: +start.toFixed(3),
    end: +end.toFixed(3),
    duration: +(end - start).toFixed(3),
    totalChars,
    charsPerSecond: +cps.toFixed(2),
    avgCue: +(totalCueTime / cues.length).toFixed(2),
    longestCue: +Math.max(...durations).toFixed(2),
    readingWarning: cps > 20,
  };
}

export function help() {
  return `srtkit — subtitle toolkit for SRT/VTT files

Usage:
  srtkit shift <file|-> --by <seconds>     shift every cue (negative values allowed)
  srtkit retime <file|-> --factor <n>      speed/slow timings by a factor
  srtkit clean <file|->                    strip styling, tidy spacing, fix overlaps
  srtkit to-vtt <file|->                   convert SRT to WebVTT
  srtkit to-srt <file|->                   convert VTT to SRT
  srtkit stats <file|-> [--json]           duration, chars/sec reading speed, longest cue

Options:
  --out <file>     write to a file instead of stdout
  --in-place       overwrite the input file (not valid with stdin)
  --json           machine-readable stats
`;
}

export async function main(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(rest);
  const file = args._[0];
  if (!file) fail(`Missing input file.\n\n${help()}`);
  const cues = parseSubs(await readInput(file));
  let out;
  let summary = '';
  let stats = null;
  switch (cmd) {
    case 'shift': {
      if (args.by === undefined) fail('srtkit shift needs --by <seconds>');
      const by = parseTime(args.by);
      out = serializeSrt(shiftCues(cues, by));
      summary = `Shifted ${cues.length} cues by ${by}s`;
      break;
    }
    case 'retime': {
      const factor = numberOption(args.factor, 'factor');
      out = serializeSrt(retimeCues(cues, factor));
      summary = `Retimed ${cues.length} cues by factor ${factor}`;
      break;
    }
    case 'clean': {
      const cleaned = cleanCues(cues);
      out = serializeSrt(cleaned);
      summary = `Cleaned ${cues.length} cues → ${cleaned.length}`;
      break;
    }
    case 'to-vtt': {
      out = serializeVtt(cleanCues(cues));
      summary = `Converted ${cues.length} cues to WebVTT`;
      break;
    }
    case 'to-srt': {
      out = serializeSrt(cleanCues(cues));
      summary = `Converted ${cues.length} cues to SRT`;
      break;
    }
    case 'stats': {
      stats = cueStats(cues);
      if (args.json) {
        out = JSON.stringify(stats, null, 2) + '\n';
      } else {
        const lines = [
          `Cues:               ${stats.cues}`,
          `Duration:           ${fmtSrt(stats.duration)}`,
          `Characters:         ${stats.totalChars}`,
          `Reading speed:      ${stats.charsPerSecond} chars/sec${stats.readingWarning ? '  (high — consider splitting cues)' : ''}`,
          `Average cue:        ${stats.avgCue}s`,
          `Longest cue:        ${stats.longestCue}s`,
        ];
        out = lines.join('\n') + '\n';
      }
      break;
    }
    default:
      fail(`Unknown command: ${cmd}\n\n${help()}`);
  }
  if (args['in-place'] && file !== '-') {
    fs.writeFileSync(file, out);
    if (summary) console.error(`${summary}; wrote ${file}`);
  } else if (args.out) {
    fs.writeFileSync(args.out, out);
    if (summary) console.error(`${summary}; wrote ${args.out}`);
  } else {
    process.stdout.write(out);
    if (summary) console.error(summary);
  }
}
