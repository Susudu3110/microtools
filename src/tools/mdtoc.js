import { parseArgs, fail, numberOption, readInput } from '../util.js';

function stripInline(s) {
  return s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

export function githubSlug(text) {
  return stripInline(String(text)).toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function parseMarkdownHeadings(text) {
  const heads = [];
  let fence = false;
  String(text).replace(/\r\n/g, '\n').split('\n').forEach((line) => {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return; }
    if (fence) return;
    const m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (m) heads.push({ level: m[1].length, text: stripInline(m[2]), raw: m[2] });
  });
  return heads;
}

export function buildToc(text, { min = 1, max = 3 } = {}) {
  const heads = parseMarkdownHeadings(text);
  const seen = new Map();
  const out = [];
  for (const h of heads) {
    if (h.level < min || h.level > max) continue;
    let slug = githubSlug(h.text);
    const count = seen.get(slug) || 0;
    seen.set(slug, count + 1);
    if (count) slug = `${slug}-${count}`;
    out.push(`${'  '.repeat(h.level - min)}- [${h.text}](#${slug})`);
  }
  return out.join('\n');
}

export function help() {
  return `mdtoc — generate a Markdown table of contents from headings

Usage:
  mdtoc [file|-] [--min <level>] [--max <level>]

Options:
  --min <n>   minimum heading level (default 1)
  --max <n>   maximum heading level (default 3)

Anchors follow GitHub's slug rules (including duplicate suffixes).`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No Markdown input provided');
  const min = numberOption(args.min, 'min', 1);
  const max = numberOption(args.max, 'max', 3);
  if (min < 1 || max > 6 || min > max) fail('Use heading levels between 1 and 6 with min <= max');
  const toc = buildToc(input, { min, max });
  if (!toc) fail('No headings found', 2);
  console.log(toc);
}
