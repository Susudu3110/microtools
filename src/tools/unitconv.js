import { parseArgs, fail } from '../util.js';

const CATEGORIES = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  mass: { mg: 1e-6, g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 },
  data: { b: 1, byte: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3, tib: 1024 ** 4 },
  time: { ms: 0.001, s: 1, sec: 1, min: 60, h: 3600, hr: 3600, d: 86400, day: 86400 },
  temperature: { c: 'c', f: 'f', k: 'k', celsius: 'c', fahrenheit: 'f', kelvin: 'k' },
};
const ALIASES = { meter: 'm', meters: 'm', metre: 'm', metres: 'm', kilometer: 'km', kilometers: 'km', kilometre: 'km', kilometres: 'km', inch: 'in', inches: 'in', foot: 'ft', feet: 'ft', yard: 'yd', yards: 'yd', mile: 'mi', miles: 'mi', gram: 'g', grams: 'g', kilogram: 'kg', kilograms: 'kg', ounce: 'oz', ounces: 'oz', pound: 'lb', pounds: 'lb', second: 's', seconds: 's', minute: 'min', minutes: 'min', hour: 'h', hours: 'h', hours_: 'h', day: 'd', days: 'd', celsius_: 'c' };

function norm(u) {
  const k = String(u).trim().toLowerCase();
  return ALIASES[k] || k;
}

function categoryOf(unit) {
  for (const [cat, units] of Object.entries(CATEGORIES)) if (unit in units) return cat;
  return null;
}

function tempToC(v, u) {
  if (u === 'c') return v;
  if (u === 'f') return (v - 32) * 5 / 9;
  if (u === 'k') return v - 273.15;
  fail(`Unknown temperature unit: ${u}`);
}

function tempFromC(c, u) {
  if (u === 'c') return c;
  if (u === 'f') return c * 9 / 5 + 32;
  if (u === 'k') return c + 273.15;
  fail(`Unknown temperature unit: ${u}`);
}

export function convertUnit(value, fromRaw, toRaw) {
  const from = norm(fromRaw);
  const to = norm(toRaw);
  const cf = categoryOf(from);
  const ct = categoryOf(to);
  if (!cf) fail(`Unknown unit: ${fromRaw}`);
  if (!ct) fail(`Unknown unit: ${toRaw}`);
  if (cf !== ct) fail(`Cannot convert ${from} (${cf}) to ${to} (${ct})`);
  if (cf === 'temperature') return tempFromC(tempToC(value, CATEGORIES.temperature[from] || from), CATEGORIES.temperature[to] || to);
  const table = CATEGORIES[cf];
  return (value * table[from]) / table[to];
}

export function convertAll(value, fromRaw) {
  const from = norm(fromRaw);
  const cat = categoryOf(from);
  if (!cat) fail(`Unknown unit: ${fromRaw}`);
  if (cat === 'temperature') {
    return ['c', 'f', 'k'].map((u) => ({ unit: u, value: convertUnit(value, from, u) }));
  }
  const table = CATEGORIES[cat];
  return Object.keys(table).filter((u) => !['byte', 'sec', 'hr', 'day'].includes(u)).map((u) => ({ unit: u, value: convertUnit(value, from, u) }));
}

function fmt(n) {
  if (!Number.isFinite(n)) return String(n);
  return String(Number(n.toPrecision(10)));
}

export function help() {
  return `unitconv — convert lengths, weights, temperatures, data sizes and time

Usage:
  unitconv <value> <from> [--to <unit>] [--json]

Without --to, prints every unit in the same category.

Examples:
  unitconv 10 km --to mi
  unitconv 100 f --to c
  unitconv 2 GiB --to MB
  unitconv 90 min --to h`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args._.length < 2) fail('Provide a value and a source unit');
  const value = Number(args._[0]);
  if (!Number.isFinite(value)) fail(`Invalid value: ${args._[0]}`);
  const from = args._[1];
  if (typeof args.to === 'string') {
    const res = convertUnit(value, from, args.to);
    if (args.json) console.log(JSON.stringify({ value, from: norm(from), to: norm(args.to), result: res }, null, 2));
    else console.log(`${fmt(value)} ${norm(from)} = ${fmt(res)} ${norm(args.to)}`);
  } else {
    const rows = convertAll(value, from);
    if (args.json) console.log(JSON.stringify({ value, from: norm(from), conversions: rows }, null, 2));
    else for (const r of rows) console.log(`${fmt(value)} ${norm(from)} = ${fmt(r.value)} ${r.unit}`);
  }
}
