import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption, SKIP_DIRS } from '../util.js';

export function renderTree(dir, { depth = 3, all = false, sizes = false, skipNoise = true } = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(root)) fail(`No such directory: ${dir}`);
  if (!fs.statSync(root).isDirectory()) fail(`Not a directory: ${dir}`);
  const lines = [root];
  let dirs = 0, files = 0;
  function visit(current, prefix, level) {
    if (level > depth) return;
    let entries;
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    const list = entries
      .filter((e) => all || !e.name.startsWith('.'))
      .filter((e) => !(e.isDirectory() && skipNoise && SKIP_DIRS.has(e.name)))
      .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
    list.forEach((e, i) => {
      const last = i === list.length - 1;
      const full = path.join(current, e.name);
      const branch = last ? '└── ' : '├── ';
      if (e.isDirectory()) {
        dirs++;
        lines.push(`${prefix}${branch}${e.name}/`);
        visit(full, prefix + (last ? '    ' : '│   '), level + 1);
      } else if (e.isFile()) {
        files++;
        let suffix = '';
        if (sizes) {
          try { suffix = ` (${fs.statSync(full).size} B)`; } catch { /* ignore */ }
        }
        lines.push(`${prefix}${branch}${e.name}${suffix}`);
      }
    });
  }
  visit(root, '', 1);
  lines.push('', `${dirs} directories, ${files} files`);
  return { text: lines.join('\n'), dirs, files };
}

export function help() {
  return `tree — print a directory tree

Usage:
  tree [dir] [--depth <n>] [--all] [--sizes] [--no-skip]

Options:
  --depth <n>   maximum depth (default 3)
  --all         include hidden files
  --sizes       show file sizes in bytes
  --no-skip     include node_modules, .git, dist, etc.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const dir = args._[0] || '.';
  const depth = numberOption(args.depth, 'depth', 3);
  if (!Number.isInteger(depth) || depth < 0) fail('--depth must be a non-negative integer');
  console.log(renderTree(dir, { depth, all: !!args.all, sizes: !!args.sizes, skipNoise: !args['no-skip'] }).text);
}
