import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, SKIP_DIRS } from '../util.js';

export function countFiles(dir, { skipNoise = true } = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(root)) fail(`No such directory: ${dir}`);
  const counts = new Map();
  let total = 0;
  let bytes = 0;
  function visit(current) {
    let entries;
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(current, e.name);
      if (e.isDirectory()) {
        if (!(skipNoise && SKIP_DIRS.has(e.name))) visit(full);
      } else if (e.isFile()) {
        let ext = path.extname(e.name).toLowerCase();
        if (!ext) ext = '(no extension)';
        counts.set(ext, (counts.get(ext) || 0) + 1);
        total++;
        try { bytes += fs.statSync(full).size; } catch { /* ignore */ }
      }
    }
  }
  visit(root);
  const rows = [...counts.entries()].map(([ext, count]) => ({ ext, count }))
    .sort((a, b) => b.count - a.count || a.ext.localeCompare(b.ext));
  return { total, bytes, types: rows };
}

export function help() {
  return `countfiles — count files by extension

Usage:
  countfiles [dir] [--top <n>] [--json] [--no-skip]

Options:
  --top <n>   show only the n most common extensions
  --no-skip    include .git, node_modules and other noise directories`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const res = countFiles(args._[0] || '.', { skipNoise: !args['no-skip'] });
  const top = numberOption(args.top, 'top', 0);
  const rows = top > 0 ? res.types.slice(0, top) : res.types;
  if (args.json) { console.log(JSON.stringify({ ...res, types: rows }, null, 2)); return; }
  for (const r of rows) console.log(`${String(r.count).padStart(7)}  ${r.ext}`);
  console.log(`${res.total} files total`);
}
