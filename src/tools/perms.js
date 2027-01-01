import { parseArgs, fail } from '../util.js';

export function explainMode(input) {
  const s = String(input).trim();
  let mode;
  if (/^[0-7]{3,4}$/.test(s)) {
    const digits = s.padStart(4, '0').split('').map(Number);
    mode = { special: digits[0], owner: digits[1], group: digits[2], other: digits[3] };
  } else if (/^[r-][w-][x-][r-][w-][x-][r-][w-][x-]$/.test(s)) {
    const tri = (t) => (t[0] === 'r' ? 4 : 0) + (t[1] === 'w' ? 2 : 0) + (t[2] === 'x' ? 1 : 0);
    mode = { special: 0, owner: tri(s.slice(0, 3)), group: tri(s.slice(3, 6)), other: tri(s.slice(6, 9)) };
  } else fail(`Invalid mode: ${input} (use octal like 755/0644 or symbolic rwxr-xr-x)`);
  const chars = [];
  for (const n of [mode.owner, mode.group, mode.other]) {
    chars.push(n & 4 ? 'r' : '-', n & 2 ? 'w' : '-', n & 1 ? 'x' : '-');
  }
  if (mode.special & 4) chars[2] = chars[2] === 'x' ? 's' : 'S';
  if (mode.special & 2) chars[5] = chars[5] === 'x' ? 's' : 'S';
  if (mode.special & 1) chars[8] = chars[8] === 'x' ? 't' : 'T';
  const symbolic = chars.join('');
  const octal = `${mode.special}${mode.owner}${mode.group}${mode.other}`;
  const labels = {
    owner: symbolic.slice(0, 3), group: symbolic.slice(3, 6), other: symbolic.slice(6, 9),
    suid: !!(mode.special & 4), sgid: !!(mode.special & 2), sticky: !!(mode.special & 1),
  };
  return { octal: mode.special ? octal : octal.slice(1), symbolic, labels };
}

export function help() {
  return `perms — explain chmod permission modes

Usage:
  perms <mode> [--json]

Accepts octal (755, 0644, 4755) or symbolic (rwxr-xr-x) modes.

Example:
  perms 755   # owner rwx, group r-x, others r-x
`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const r = explainMode(args._[0]);
  if (args.json) { console.log(JSON.stringify(r, null, 2)); return; }
  console.log(`${r.octal} (${r.symbolic})`);
  console.log(`  owner  ${r.labels.owner}`);
  console.log(`  group  ${r.labels.group}`);
  console.log(`  others ${r.labels.other}`);
  if (r.labels.suid) console.log('  suid set (run as owner)');
  if (r.labels.sgid) console.log('  sgid set (run as group)');
  if (r.labels.sticky) console.log('  sticky bit set (only owner can delete in dir)');
}
