import { parseArgs, fail, readInput } from '../util.js';

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cur += '\\|'; i++; }
    else if (s[i] === '|') { cells.push(cur.trim()); cur = ''; }
    else cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

const isSep = (cells) => cells.length > 0 && cells.every((c) => /^:?-{1,}:?$/.test(c));

export function formatMarkdownTables(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    if (!lines[i].trim().startsWith('|')) { out.push(lines[i]); i++; continue; }
    const block = [];
    while (i < lines.length && lines[i].trim().startsWith('|')) { block.push(splitRow(lines[i])); i++; }
    if (block.length < 2 || !isSep(block[1])) {
      for (const r of block) out.push('| ' + r.join(' | ') + ' |');
      continue;
    }
    const cols = Math.max(...block.map((r) => r.length));
    const rows = block.map((r) => Array.from({ length: cols }, (_, c) => r[c] ?? ''));
    const sepRow = rows[1];
    const aligns = sepRow.map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : 'none'));
    const widths = Array.from({ length: cols }, (_, c) => Math.max(3, ...rows.filter((_, ri) => ri !== 1).map((r) => r[c].length)));
    widths.forEach((w, c) => { if (aligns[c] !== 'none') widths[c] = Math.max(w, 3); });
    const padCell = (s, c) => {
      const w = widths[c];
      if (aligns[c] === 'right') return s.padStart(w);
      if (aligns[c] === 'center') {
        const left = Math.floor((w - s.length) / 2);
        return ' '.repeat(left) + s + ' '.repeat(w - s.length - left);
      }
      return s.padEnd(w);
    };
    rows.forEach((r, ri) => {
      if (ri === 1) {
        const cells = widths.map((w, c) => {
          if (aligns[c] === 'center') return ':' + '-'.repeat(Math.max(1, w - 2)) + ':';
          if (aligns[c] === 'right') return '-'.repeat(Math.max(1, w - 1)) + ':';
          if (aligns[c] === 'left') return ':' + '-'.repeat(Math.max(1, w - 1));
          return '-'.repeat(w);
        });
        out.push(`| ${cells.join(' | ')} |`);
      } else {
        out.push(`| ${r.map((cell, c) => padCell(cell, c)).join(' | ')} |`);
      }
    });
  }
  return out.join('\n');
}

export function help() {
  return `mdtable — align and format Markdown tables

Usage:
  mdtable [file|-]

Pads every cell so the pipes line up in source, preserving left/center/right
alignment markers in the separator row. Reads stdin when no file is given.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No input provided');
  console.log(formatMarkdownTables(input));
}
