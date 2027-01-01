import { parseArgs, fail } from '../util.js';

const MONTHS = ['', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function parseField(raw, min, max, names = null) {
  const vals = new Set();
  const tokens = raw.split(',');
  for (const tok of tokens) {
    const [rangePart, stepPart] = tok.split('/');
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1) fail(`Invalid step in cron field: ${tok}`);
    let start, end;
    if (rangePart === '*') { start = min; end = max; }
    else if (rangePart.includes('-')) {
      const [a, b] = rangePart.split('-');
      start = parseVal(a, names); end = parseVal(b, names);
    } else {
      start = parseVal(rangePart, names);
      end = stepPart === undefined ? start : max;
    }
    if (start > end || start < min || end > max) fail(`Value out of range in cron field "${raw}"`);
    for (let v = start; v <= end; v += step) vals.add(v);
  }
  return [...vals].sort((a, b) => a - b);
}

function parseVal(s, names) {
  if (names && /^[a-z]+$/i.test(s)) {
    const i = names.indexOf(s.toLowerCase());
    if (i < 0) fail(`Unknown name in cron field: ${s}`);
    return i;
  }
  if (!/^\d+$/.test(s)) fail(`Invalid cron value: ${s}`);
  return Number(s);
}

function describeMinute(raw, vals) {
  if (raw === '*' || raw === '*/1') return 'every minute';
  if (raw.startsWith('*/')) return `every ${raw.slice(2)} minutes`;
  if (vals.length === 1) return `at minute ${vals[0]}`;
  return `at minutes ${vals.join(', ')}`;
}

function describeHour(raw, vals) {
  if (raw === '*' || raw === '*/1') return 'every hour';
  if (raw.startsWith('*/')) return `every ${raw.slice(2)} hours`;
  if (vals.length === 1) return `at hour ${vals[0]}`;
  return `at hours ${vals.join(', ')}`;
}

function describeSimple(raw, vals, unit, names) {
  if (raw === '*' || raw === '*/1') return `every ${unit}`;
  if (raw.startsWith('*/')) return `every ${raw.slice(2)} ${unit}s`;
  const show = (v) => (names ? `${names[v]} (${v})` : String(v));
  if (vals.length === 1) return `${unit} ${show(vals[0])}`;
  return `${unit}s ${vals.map(show).join(', ')}`;
}

export function explainCron(expr) {
  const parts = String(expr).trim().split(/\s+/);
  if (parts.length !== 5) fail('Cron expression must have 5 fields: minute hour day-of-month month day-of-week');
  const [mi, h, dom, mon, dow] = parts;
  const minutes = parseField(mi, 0, 59);
  const hours = parseField(h, 0, 23);
  const doms = parseField(dom, 1, 31);
  const months = parseField(mon, 1, 12, MONTHS);
  const dows = parseField(dow, 0, 7, DAYS);
  return {
    expression: parts.join(' '),
    minutes,
    hours,
    daysOfMonth: doms,
    months,
    daysOfWeek: [...new Set(dows.map((d) => d % 7))],
    description: [
      describeMinute(mi, minutes),
      describeHour(h, hours),
      describeSimple(dom, doms, 'day-of-month', null),
      describeSimple(mon, months, 'month', MONTHS),
      describeSimple(dow, [...new Set(dows.map((d) => d % 7))], 'day-of-week', DAYS),
    ].join(', '),
  };
}

export function help() {
  return `cron — explain a 5-field cron expression

Usage:
  cron "<minute> <hour> <day-of-month> <month> <day-of-week>" [--json]

Supports *, lists, ranges (1-5), steps (*/15, 1-10/2) and month/day names.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const expr = args._.join(' ');
  if (!expr) fail('Missing cron expression');
  const res = explainCron(expr);
  if (args.json) console.log(JSON.stringify(res, null, 2));
  else console.log(res.description);
}
