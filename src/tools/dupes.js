import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseArgs, fail, numberOption, SKIP_DIRS } from '../util.js';

export function findDuplicates(dir, { minSize = 1, skipNoise = true } = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(root)) fail(`No such directory: ${dir}`);
  const bySize = new Map();
  function visit(current) {
    let entries;
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(current, e.name);
      if (e.isDirectory()) {
        if (!(skipNoise && SKIP_DIRS.has(e.name))) visit(full);
      } else if (e.isFile()) {
        try {
          const st = fs.statSync(full);
          if (st.size < minSize) continue;
          if (!bySize.has(st.size)) bySize.set(st.size, []);
          bySize.get(st.size).push(full);
        } catch { /* ignore */ }
      }
    }
  }
  visit(root);
  const groups = [];
  for (const [size, files] of bySize) {
    if (files.length < 2) continue;
    const byHash = new Map();
    for (const f of files) {
      let hash;
      try { hash = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch { continue; }
      if (!byHash.has(hash)) byHash.set(hash, []);
      byHash.get(hash).push(f);
    }
    for (const [hash, same] of byHash) {
      if (same.length > 1) groups.push({ hash, size, files: same.sort(), wasted: size * (same.length - 1) });
    }
  }
  groups.sort((a, b) => b.wasted - a.wasted);
  return groups;
}

export function help() {
  return `dupes — find duplicate files by content hash

Usage:
  dupes [dir] [--min <bytes>] [--json] [--no-skip]

Groups files by size then SHA-256. Reports reclaimable space per group.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const groups = findDuplicates(args._[0] || '.', {
    minSize: numberOption(args.min, 'min', 1),
    skipNoise: !args['no-skip'],
  });
  if (args.json) { console.log(JSON.stringify(groups, null, 2)); return; }
  if (!groups.length) { console.log('No duplicate files found'); return; }
  let wasted = 0;
  for (const g of groups) {
    console.log(`${g.files.length} copies, ${g.size} bytes each (${g.wasted} wasted)`);
    for (const f of g.files) console.log(`  ${f}`);
    wasted += g.wasted;
  }
  console.log(`Total reclaimable: ${wasted} bytes`);
}
