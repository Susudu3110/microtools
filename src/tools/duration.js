import { parseArgs, fail } from '../util.js';

export function parseDuration(input) {
  const s = String(input).trim();
  if (/^\d+(?:\.\d+)?$/.test(s)) return Number(s);
  if (/^\d+(?::\d{1,2}){1,2}(?:\.\d+)?$/.test(s)) {
    const parts = s.split(':').map(Number);
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  const re = /(\d+(?:\.\d+)?)\s*(ms|s|m|h|d|w)/gi;
  let total = 0;
  let consumed = '';
  let m;
  while ((m = re.exec(s))) {
    consumed += m[0];
    const n = Number(m[1]);
    const unit = m[2].toLowerCase();
    total += n * { ms: 0.001, s: 1, m: 60, h: 3600, d: 86400, w: 604800 }[unit];
  }
  if (!consumed || consumed.replace(/\s+/g, '') !== s.replace(/\s+/g, '')) fail(`Invalid duration: ${input}`);
  return total;
}

export function formatDuration(seconds) {
  let sec = Number(seconds);
  if (!Number.isFinite(sec)) fail('Duration must be a finite number');
  const neg = sec < 0;
  sec = Math.abs(sec);
  const parts = [];
  const d = Math.floor(sec / 86400); if (d) { parts.push(`${d}d`); sec -= d * 86400; }
  const h = Math.floor(sec / 3600); if (h) { parts.push(`${h}h`); sec -= h * 3600; }
  const m = Math.floor(sec / 60); if (m) { parts.push(`${m}m`); sec -= m * 60; }
  const s = +sec.toFixed(3);
  if (s || !parts.length) parts.push(`${s}s`);
  return (neg ? '-' : '') + parts.join(' ');
}

export function help() {
  return `duration — convert human durations to seconds and back

Usage:
  duration <value> [--to seconds|human]

Examples:
  duration 1h30m     # -> 5400
  duration 5400      # -> 1h 30m
  duration 1:02:03   # -> 3723
  duration 2.5m --to human`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const val = args._[0];
  if (!val) fail('Missing duration');
  const hasUnits = /[a-z]/i.test(val) && !/^\d+(?:\.\d+)?$/.test(val);
  const to = args.to || (hasUnits ? 'seconds' : 'human');
  const secs = parseDuration(val);
  if (to === 'seconds') console.log(Number(secs.toFixed(3)));
  else if (to === 'human') console.log(formatDuration(secs));
  else fail('--to must be seconds or human');
}
