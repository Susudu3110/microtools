import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, walkFiles, rel, run } from '../util.js';

const CODE_EXTS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte',
  '.py', '.go', '.rb', '.php', '.java', '.kt', '.rs', '.c', '.h', '.cpp', '.hpp',
  '.cs', '.swift', '.sh', '.bash', '.zsh', '.sql', '.css', '.scss', '.html', '.md',
]);
const TODO_RE = /\b(TODO|FIXME|HACK|XXX)\b\s*(?:\(([^)]+)\))?\s*[:\-–]?\s*(.*)$/i;

export function scanTextForTodos(text, fileLabel) {
  const items = [];
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(TODO_RE);
    if (!m) continue;
    let rest = (m[3] || '').trim();
    let owner = (m[2] || '').trim() || null;
    const trailing = rest.match(/\s*\((?:@|owner:\s*)([^)]+)\)\s*$/i);
    if (!owner && trailing) {
      owner = trailing[1].trim();
      rest = rest.slice(0, trailing.index).trim();
    }
    if (rest.endsWith('*/')) rest = rest.slice(0, -2).trim();
    items.push({
      tag: m[1].toUpperCase(),
      owner,
      text: rest.replace(/\s+/g, ' ').trim(),
      file: fileLabel,
      line: i + 1,
    });
  }
  return items;
}

export function scanDirForTodos(dir) {
  const files = walkFiles(dir, { extensions: CODE_EXTS });
  const items = [];
  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    items.push(...scanTextForTodos(text, rel(dir, file)));
  }
  return items;
}

export function toMarkdown(items) {
  if (!items.length) return '_No TODO/FIXME comments found._\n';
  const counts = items.reduce((acc, it) => ((acc[it.tag] = (acc[it.tag] || 0) + 1), acc), {});
  const summary = Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(' · ');
  const lines = [`## TODO report (${items.length})`, '', `_${summary}_`, ''];
  for (const it of items) {
    const text = it.text || '(no description)';
    const owner = it.owner ? ` — owner: ${it.owner}` : '';
    lines.push(`- [ ] **${it.tag}** \`${it.file}:${it.line}\` — ${text}${owner}`);
  }
  return lines.join('\n') + '\n';
}

export function toMarkdownTable(items) {
  if (!items.length) return '| File | Line | Tag | Owner | Note |\n|---|---|---|---|---|\n';
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
  const rows = items.map((it) => `| ${esc(it.file)} | ${it.line} | ${it.tag} | ${esc(it.owner || '')} | ${esc(it.text)} |`);
  return ['| File | Line | Tag | Owner | Note |', '|---|---|---|---|---|', ...rows].join('\n') + '\n';
}

export function issueFor(item) {
  const short = (item.text || 'no description').slice(0, 72);
  return {
    title: `[${item.tag}] ${item.file}:${item.line} — ${short}`,
    body: [
      `Found a **${item.tag}** in \`${item.file}\` line ${item.line}:`,
      '',
      '```',
      item.text || '(no description)',
      '```',
      '',
      item.owner ? `Suggested owner: **${item.owner}**` : '',
      '',
      '_Opened automatically by `todo2issue`._',
    ].join('\n').trim() + '\n',
  };
}

function shellQuote(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

export function help() {
  return `todo2issue — scan for TODO/FIXME comments and optionally file them as GitHub issues

Usage:
  todo2issue [dir] [options]

Options:
  --json               print JSON
  --markdown           print a GitHub-flavoured checklist
  --table              print a markdown table
  --create --repo <owner/repo>   create GitHub issues via the gh CLI
  --label <name>       label to attach to created issues
  --yes                actually create issues (without it, --create only prints commands)
  --limit <n>          cap the number of items considered (default 0 = all)

Scans code and markdown files, skipping node_modules/.git/build folders.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const dir = args._[0] || '.';
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) fail(`Not a directory: ${dir}`);
  let items = scanDirForTodos(dir);
  const limit = Number(args.limit || 0);
  if (limit > 0) items = items.slice(0, limit);

  if (args.create) {
    if (!args.repo || args.repo === true) fail('--create requires --repo <owner/repo>');
    if (args.yes && !args['no-verify-gh']) {
      run('gh', ['--version'], { allowFail: false });
    }
    const only = args.only ? String(args.only).split(',').map((s) => s.trim().toUpperCase()) : null;
    const selected = only ? items.filter((it) => only.includes(it.tag)) : items;
    let created = 0;
    for (const it of selected) {
      const { title, body } = issueFor(it);
      const ghArgs = ['issue', 'create', '--repo', String(args.repo), '--title', title, '--body', body];
      if (typeof args.label === 'string') ghArgs.push('--label', args.label);
      if (!args.yes) {
        console.log(`gh ${ghArgs.map((a) => (a === '--body' ? a : shellQuote(a))).join(' ')}`);
        continue;
      }
      const res = run('gh', ghArgs);
      console.log(res.stdout.trim());
      created++;
    }
    if (!args.yes) console.error(`Dry run: ${selected.length} issue(s) would be created. Add --yes to create them.`);
    else console.error(`Created ${created} issue(s).`);
    return;
  }

  if (args.json) {
    console.log(JSON.stringify(items, null, 2));
  } else if (args.table) {
    process.stdout.write(toMarkdownTable(items));
  } else if (args.markdown) {
    process.stdout.write(toMarkdown(items));
  } else {
    if (!items.length) {
      console.log('No TODO/FIXME comments found.');
      return;
    }
    for (const it of items) {
      const owner = it.owner ? ` (${it.owner})` : '';
      console.log(`${it.file}:${it.line}  ${it.tag}${owner}  ${it.text}`);
    }
    console.log(`\n${items.length} item(s). Use --markdown, --json, --table or --create --repo owner/name.`);
  }
}
