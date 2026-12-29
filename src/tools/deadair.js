import { parseArgs, fail, numberOption, run } from '../util.js';

export function parseSilences(stderr) {
  const silences = [];
  let open = null;
  const re = /silence_(start|end):\s*(-?[0-9.]+)/g;
  let m;
  while ((m = re.exec(String(stderr)))) {
    const kind = m[1];
    const value = Number(m[2]);
    if (!Number.isFinite(value)) continue;
    if (kind === 'start') {
      if (open === null) open = Math.max(0, value);
    } else if (open !== null) {
      const end = Math.max(open, value);
      silences.push({
        start: +open.toFixed(3),
        end: +end.toFixed(3),
        duration: +(end - open).toFixed(3),
      });
      open = null;
    }
  }
  return silences;
}

export function buildDetectArgs(input, { db = -35, min = 0.5 } = {}) {
  return [
    '-hide_banner', '-nostats', '-i', input,
    '-af', `silencedetect=noise=${db}dB:d=${min}`,
    '-f', 'null', '-',
  ];
}

export function silenceremoveFilter({ db = -35, min = 0.5 } = {}) {
  return `silenceremove=start_periods=1:start_duration=${min}:start_threshold=${db}dB:stop_periods=-1:stop_duration=${min}:stop_threshold=${db}dB`;
}

function probeDuration(input) {
  const res = run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', input,
  ]);
  const d = Number(res.stdout.trim());
  return Number.isFinite(d) ? d : 0;
}

export function help() {
  return `deadair — find silent gaps in an audio or video file (and get a filter to squeeze them)

Usage:
  deadair <input> [options]

Options:
  --db <n>       silence threshold in dB (default -35)
  --min <s>      minimum silence duration in seconds (default 0.5)
  --json         machine-readable output
  --filter       print an ffmpeg silenceremove audio filter instead of ranges

Requires ffmpeg + ffprobe on PATH.

Example — remove long pauses from a voiceover:
  deadair voice.wav --db -35 --min 0.6 --json
  ffmpeg -i voice.wav -af "<printed filter>" voice-tight.wav`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input file.\n\n${help()}`);
  const db = numberOption(args.db, 'db', -35);
  const min = numberOption(args.min, 'min', 0.5);
  if (!(min > 0)) fail('--min must be greater than 0');
  if (args.filter) {
    console.log(silenceremoveFilter({ db, min }));
    return;
  }
  const res = run('ffmpeg', buildDetectArgs(input, { db, min }));
  const silences = parseSilences(res.stderr);
  const duration = probeDuration(input);
  const total = silences.reduce((n, s) => n + s.duration, 0);
  const percent = duration > 0 ? (total / duration) * 100 : 0;
  const data = {
    file: input,
    duration: +duration.toFixed(3),
    thresholdDb: db,
    minDuration: min,
    silences,
    totalSilence: +total.toFixed(3),
    percent: +percent.toFixed(1),
  };
  if (args.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  console.log(`${input}: ${silences.length} gap(s), ${total.toFixed(2)}s silent of ${duration.toFixed(2)}s (${percent.toFixed(1)}%)`);
  silences.forEach((s, i) => {
    console.log(`  ${i + 1}. ${s.start.toFixed(2)}s → ${s.end.toFixed(2)}s  (${s.duration.toFixed(2)}s)`);
  });
  if (!silences.length) console.log(`  No silence longer than ${min}s below ${db} dB.`);
}
