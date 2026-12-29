import fs from 'node:fs';
import { parseArgs, fail, numberOption, fmtClock, readInput } from '../util.js';
import { parseSubs, cleanCues } from './srtkit.js';
import { normalizeWords } from './words2caps.js';

function loadCues(text, file) {
  if (/\.json$/i.test(file || '')) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      fail(`Could not parse JSON: ${e.message}`);
    }
    return normalizeWords(data).map((w) => ({ start: w.start, end: w.end, text: w.word }));
  }
  return cleanCues(parseSubs(text));
}

function cleanTitle(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^A-Za-z0-9]+/, '')
    .trim();
}

function titleAt(cues, idx) {
  const words = cleanTitle(cues[idx]?.text || '').split(' ').filter(Boolean);
  let out = words.slice(0, 6).join(' ');
  if (out.length > 42) out = out.slice(0, 42).replace(/\s+\S*$/, '');
  return out.replace(/[.,;:!?…]+$/g, '').trim() || `Part ${idx + 1}`;
}

export function buildChapters(cues, opts = {}) {
  if (!cues.length) return [];
  const duration = Math.max(...cues.map((c) => c.end));
  const min = opts.min ?? 10;
  const every = opts.every ?? 60;
  const count = opts.count ?? 0;
  const intro = opts.intro ?? 'Intro';
  const labels = Array.isArray(opts.labels) ? opts.labels : null;
  if (!(min > 0)) fail('--min must be greater than 0');

  const targets = [];
  if (count > 0) {
    for (let i = 1; i < count; i++) targets.push((i * duration) / count);
  } else {
    if (!(every > 0)) fail('--every must be greater than 0');
    for (let t = every; t < duration - min + 1e-9; t += every) targets.push(t);
  }

  const picks = [{ time: 0, idx: 0 }];
  for (const target of targets) {
    const idx = cues.findIndex((c) => c.start >= target - 0.02);
    if (idx === -1) continue;
    const cue = cues[idx];
    const last = picks[picks.length - 1].time;
    if (cue.start - last < min - 1e-9) continue;
    if (duration - cue.start < min - 1e-9) continue;
    picks.push({ time: cue.start, idx });
  }

  return picks.map((p, i) => ({
    start: +p.time.toFixed(3),
    time: fmtClock(p.time),
    title: (labels && labels[i]) ? labels[i] : (i === 0 ? intro : titleAt(cues, p.idx)),
  }));
}

export function validateChapters(chapters, duration, min = 10) {
  const problems = [];
  if (chapters.length < 3) problems.push(`YouTube requires at least 3 chapters (got ${chapters.length})`);
  if (chapters.length && Math.abs(chapters[0].start) > 1e-6) problems.push('First chapter must start at 0:00');
  for (let i = 1; i < chapters.length; i++) {
    if (chapters[i].start - chapters[i - 1].start < min - 1e-6) {
      problems.push(`"${chapters[i - 1].title}" is shorter than ${min}s`);
    }
  }
  if (duration - chapters[chapters.length - 1].start < min - 1e-6) {
    problems.push(`Last chapter "${chapters[chapters.length - 1].title}" is shorter than ${min}s`);
  }
  return problems;
}

export function formatChapters(chapters, format = 'youtube') {
  if (format === 'json') return JSON.stringify(chapters, null, 2) + '\n';
  if (format === 'markdown') return chapters.map((c) => `- \`${c.time}\` ${c.title}`).join('\n') + '\n';
  return chapters.map((c) => `${c.time} ${c.title}`).join('\n') + '\n';
}

export function help() {
  return `chapters — generate YouTube chapters from an SRT, VTT or words JSON file

Usage:
  chapters <file.srt|.vtt|.json|-> [options]

Rules enforced (YouTube's):
  • first chapter at 0:00
  • at least 3 chapters
  • every chapter is at least 10 seconds long

Options:
  --every <s>        target spacing between chapters (default 60)
  --count <n>        instead of --every, aim for n evenly spaced chapters
  --min <s>          minimum chapter length (default 10)
  --intro <title>    title for the first chapter (default "Intro")
  --labels <a,b,c>   explicit titles, applied in order
  --format <fmt>     youtube (default), markdown, json
  --out <file>       write to file instead of stdout
  --strict           exit 1 if any YouTube rule isn't satisfied

Chapter titles are taken from the first words of the subtitle at each boundary —
edit them freely before pasting into your description.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const file = args._[0];
  if (!file) fail(`Missing input file.\n\n${help()}`);
  const text = await readInput(file);
  const cues = loadCues(text, file);
  if (!cues.length) fail(`No timed cues found in ${file}`);
  const count = args.count !== undefined ? numberOption(args.count, 'count', 0) : 0;
  const every = numberOption(args.every, 'every', 60);
  const min = numberOption(args.min, 'min', 10);
  const labels = typeof args.labels === 'string' ? args.labels.split(',').map((s) => s.trim()).filter(Boolean) : null;
  const intro = typeof args.intro === 'string' ? args.intro : 'Intro';
  const chapters = buildChapters(cues, { count, every, min, intro, labels });
  const duration = Math.max(...cues.map((c) => c.end));
  const problems = validateChapters(chapters, duration, min);
  const format = typeof args.format === 'string' ? args.format : 'youtube';
  const out = formatChapters(chapters, format);
  if (typeof args.out === 'string') {
    fs.writeFileSync(args.out, out);
    console.error(`Wrote ${chapters.length} chapter(s) to ${args.out}`);
  } else {
    process.stdout.write(out);
  }
  if (problems.length) {
    for (const p of problems) console.error(`Warning: ${p}`);
    if (args.strict) process.exitCode = 1;
  }
}
