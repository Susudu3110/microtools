import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, SKIP_DIRS } from '../util.js';

export function humanBytes(n) {
  if (n < 1024) return `${n} B`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB'];
  let v = n;
  let i = -1;
  do { v /= 1024; i++; } while (v >= 1024 && i < units.length - 1);
  return `${v.toFixed(v >= 10 ? 1 : 2)} ${units[i]}`;
}

function collect(dir, minSize, results) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) collect(full, minSize, results);
    } else if (e.isFile()) {
      try {
        const st = fs.statSync(full);
        if (st.size >= minSize) results.push({ path: full, size: st.size });
      } catch { /* ignore */ }
    }
  }
}

export function findBigFiles(dir, { count = 10, minSize = 0 } = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(root)) fail(`No such directory: ${dir}`);
  const results = [];
  collect(root, minSize, results);
  results.sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
  return results.slice(0, count);
}

export function help() {
  return `findbig — find the largest files under a directory

Usage:
  findbig [dir] [--count <n>] [--min <bytes>] [--json]

Options:
  --count <n>    number of files to show (default 10)
  --min <bytes>  ignore files smaller than this

Skips .git, node_modules and other common noise directories.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const rows = findBigFiles(args._[0] || '.', {
    count: numberOption(args.count, 'count', 10),
    minSize: numberOption(args.min, 'min', 0),
  });
  if (args.json) { console.log(JSON.stringify(rows, null, 2)); return; }
  for (const r of rows) console.log(`${humanBytes(r.size).padStart(10)}  ${r.path}`);
}
