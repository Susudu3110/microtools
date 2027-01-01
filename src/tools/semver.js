import { parseArgs, fail } from '../util.js';

export function parseSemver(input) {
  const m = String(input).trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/);
  if (!m) fail(`Invalid semantic version: ${input}`);
  return {
    major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.') : [],
    build: m[5] || '',
  };
}

function cmpPre(a, b) {
  if (!a.length && !b.length) return 0;
  if (!a.length) return 1;
  if (!b.length) return -1;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (i >= a.length) return -1;
    if (i >= b.length) return 1;
    const x = a[i], y = b[i];
    if (x === y) continue;
    const xn = /^\d+$/.test(x), yn = /^\d+$/.test(y);
    if (xn && yn) return Number(x) < Number(y) ? -1 : 1;
    if (xn) return -1;
    if (yn) return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

export function compareSemver(a, b) {
  const x = typeof a === 'string' ? parseSemver(a) : a;
  const y = typeof b === 'string' ? parseSemver(b) : b;
  for (const k of ['major', 'minor', 'patch']) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
  return cmpPre(x.prerelease, y.prerelease);
}

export function bumpSemver(input, kind) {
  const v = parseSemver(input);
  if (kind === 'major') return `${v.major + 1}.0.0`;
  if (kind === 'minor') return `${v.major}.${v.minor + 1}.0`;
  if (kind === 'patch') return `${v.major}.${v.minor}.${v.patch + 1}`;
  fail('Bump kind must be major, minor or patch');
}

export function help() {
  return `semver — parse, compare and bump semantic versions

Usage:
  semver validate <version>
  semver compare <a> <b>        prints -1, 0 or 1
  semver bump <version> <major|minor|patch>
  semver parse <version> --json

Prerelease precedence follows semver.org (1.0.0-alpha < 1.0.0).`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const [cmd, a, b] = args._;
  if (cmd === 'validate') {
    if (!a) fail('Missing version');
    parseSemver(a);
    console.log(`${a} is valid`);
  } else if (cmd === 'compare') {
    if (!a || !b) fail('Provide two versions');
    console.log(String(compareSemver(a, b)));
  } else if (cmd === 'bump') {
    if (!a || !b) fail('Provide a version and bump kind');
    console.log(bumpSemver(a, b));
  } else if (cmd === 'parse') {
    if (!a) fail('Missing version');
    console.log(JSON.stringify(parseSemver(a), null, 2));
  } else {
    fail(`Unknown subcommand: ${cmd}\n\n${help()}`);
  }
}
