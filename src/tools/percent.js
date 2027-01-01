import { parseArgs, fail, numberOption } from '../util.js';

export function percentOf(percent, value) {
  return (percent / 100) * value;
}

export function percentOfWhole(part, whole) {
  if (whole === 0) fail('Whole cannot be zero');
  return (part / whole) * 100;
}

export function percentChange(oldValue, newValue) {
  if (oldValue === 0) fail('Old value cannot be zero');
  return ((newValue - oldValue) / Math.abs(oldValue)) * 100;
}

function fmt(n) {
  return String(Number(n.toPrecision(10)));
}

export function help() {
  return `percent — percentage, share and percent-change calculators

Usage:
  percent <percent> --of <value>        e.g. percent 15 --of 200   -> 30
  percent <part> <whole>                e.g. percent 25 200         -> 12.5
  percent --change <old> <new>          percent increase/decrease
  Any form accepts --json.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args.of !== undefined) {
    const p = Number(args._[0]);
    const v = Number(args.of);
    if (!Number.isFinite(p) || !Number.isFinite(v)) fail('Provide numeric percent and value');
    const result = percentOf(p, v);
    if (args.json) console.log(JSON.stringify({ percent: p, value: v, result }, null, 2));
    else console.log(`${fmt(p)}% of ${fmt(v)} = ${fmt(result)}`);
  } else if (args.change !== undefined) {
    const oldRaw = typeof args.change === 'string' ? args.change : args._[0];
    const newRaw = typeof args.change === 'string' ? args._[0] : args._[1];
    if (oldRaw === undefined || newRaw === undefined) fail('Provide old and new values after --change');
    const oldValue = Number(oldRaw);
    const newValue = Number(newRaw);
    if (!Number.isFinite(oldValue) || !Number.isFinite(newValue)) fail('Provide numeric old and new values');
    const change = percentChange(oldValue, newValue);
    if (args.json) console.log(JSON.stringify({ old: oldValue, new: newValue, percentChange: change, direction: change >= 0 ? 'increase' : 'decrease' }, null, 2));
    else console.log(`${fmt(Math.abs(change))}% ${change >= 0 ? 'increase' : 'decrease'} (${fmt(oldValue)} → ${fmt(newValue)})`);
  } else {
    if (args._.length < 2) fail('Provide <part> <whole>, or use --of or --change');
    const part = Number(args._[0]);
    const whole = Number(args._[1]);
    if (!Number.isFinite(part) || !Number.isFinite(whole)) fail('Provide numeric part and whole');
    const pct = percentOfWhole(part, whole);
    if (args.json) console.log(JSON.stringify({ part, whole, percent: pct }, null, 2));
    else console.log(`${fmt(part)} is ${fmt(pct)}% of ${fmt(whole)}`);
  }
}
