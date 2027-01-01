import fs from 'node:fs';
import { parseArgs, fail } from '../util.js';

const TEMPLATES = {
  node: '# Node\nnode_modules/\nnpm-debug.log*\nyarn-debug.log*\nyarn-error.log*\n.pnpm-debug.log*\ncoverage/\n.nyc_output/\n.env\n.env.local\n.env.*.local\n',
  python: '# Python\n__pycache__/\n*.py[cod]\n*.egg-info/\n.venv/\nvenv/\nenv/\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\nbuild/\ndist/\n.env\n',
  go: '# Go\n/bin/\n*.exe\n*.test\n*.out\ncoverage.out\nvendor/\n',
  rust: '# Rust\n/target/\n**/*.rs.bk\nCargo.lock\n',
  java: '# Java\n*.class\n*.jar\n*.war\ntarget/\nbuild/\n.gradle/\n.idea/\n*.iml\n',
  c: '# C/C++\n*.o\n*.obj\n*.so\n*.a\n*.exe\na.out\nbuild/\ncmake-build-*/\n',
  macos: '# macOS\n.DS_Store\n.AppleDouble\n.LSOverride\n._*\n.Spotlight-V100\n.Trashes\n',
  linux: '# Linux\n*~\n.fuse_hidden*\n.directory\n.Trash-*\n',
  windows: '# Windows\nThumbs.db\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/\n*.lnk\n',
  vscode: '# VS Code\n.vscode/\n*.code-workspace\n',
  jetbrains: '# JetBrains\n.idea/\n*.iml\n*.ipr\n*.iws\n',
  env: '# Local environment\n.env\n.env.local\n.env.*.local\n!.env.example\n',
  docker: '# Docker\n.dockerignore\ndocker-compose.override.yml\n',
};

export const GITIGNORE_TEMPLATES = Object.keys(TEMPLATES);

export function renderGitignore(names) {
  const unknown = names.filter((n) => !TEMPLATES[n.toLowerCase()]);
  if (unknown.length) fail(`Unknown template(s): ${unknown.join(', ')} (available: ${GITIGNORE_TEMPLATES.join(', ')})`);
  return names.map((n) => TEMPLATES[n.toLowerCase()].trimEnd()).join('\n\n') + '\n';
}

export function help() {
  return `gitignore — generate .gitignore files for common stacks

Usage:
  gitignore <template...> [--out <file>]
  gitignore --list

Templates: ${GITIGNORE_TEMPLATES.join(', ')}

Example:
  gitignore node python env --out .gitignore`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args.list) { console.log(GITIGNORE_TEMPLATES.join('\n')); return; }
  if (!args._.length) fail('Provide at least one template');
  const text = renderGitignore(args._);
  if (args.out) { fs.writeFileSync(args.out, text); console.log(`Wrote ${args.out}`); }
  else process.stdout.write(text);
}
