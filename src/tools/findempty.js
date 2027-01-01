import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, SKIP_DIRS } from '../util.js';

export function findEmpty(dir, { skipNoise = true } = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(root)) fail(`No such directory: ${dir}`);
  const files = [];
  const dirs = [];
  function visit(current) {
    let entries;
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    let visible = 0;
    for (const e of entries) {
      const full = path.join(current, e.name);
      if (e.isDirectory()) {
        if (skipNoise && SKIP_DIRS.has(e.name)) continue;
        visible++;
        visit(full);
      } else if (e.isFile()) {
        visible++;
        try { if (fs.statSync(full).size === 0) files.push(full); } catch { /* ignore */ }
      }
    }
    if (visible === 0 && current !== root) dirs.push(current);
  }
  visit(root);
  return { files, dirs };
}

export function help() {
  return `findempty — find empty files and directories

Usage:
  findempty [dir] [--json] [--no-skip]

Options:
  --no-skip   include .git, node_modules and other noise directories`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const res = findEmpty(args._[0] || '.', { skipNoise: !args['no-skip'] });
  if (args.json) { console.log(JSON.stringify(res, null, 2)); return; }
  for (const f of res.files) console.log(`file  ${f}`);
  for (const d of res.dirs) console.log(`dir   ${d}`);
  console.log(`${res.files.length} empty files, ${res.dirs.length} empty directories`);
}
