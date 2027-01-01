import { parseArgs, fail, numberOption, readInput } from '../util.js';

export function markdownStats(text, { wpm = 200 } = {}) {
  const src = String(text).replace(/\r\n/g, '\n');
  const withoutCode = src.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  const plain = withoutCode
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]{1,3}/g, '');
  const words = (plain.trim().match(/\S+/g) || []).length;
  const chars = [...plain.replace(/\s+/g, ' ').trim()].length;
  const headings = (src.match(/^#{1,6}\s+/gm) || []).length;
  const images = (src.match(/!\[[^\]]*\]\([^)]*\)/g) || []).length;
  const links = (src.replace(/!\[[^\]]*\]\([^)]*\)/g, '').match(/\[[^\]]*\]\([^)]*\)/g) || []).length;
  const codeBlocks = (src.match(/```/g) || []).length >> 1;
  const readSeconds = Math.round((words / wpm) * 60);
  return { words, chars, headings, links, images, codeBlocks, readSeconds };
}

export function help() {
  return `mdcount — count words, links and reading time in Markdown

Usage:
  mdcount [file|-] [--wpm <n>] [--json]

Markdown syntax and code blocks are excluded from the word count.`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input.trim()) fail('No Markdown input provided');
  const s = markdownStats(input, { wpm: numberOption(args.wpm, 'wpm', 200) });
  if (args.json) { console.log(JSON.stringify(s, null, 2)); return; }
  console.log(`words      ${s.words}`);
  console.log(`chars      ${s.chars}`);
  console.log(`headings   ${s.headings}`);
  console.log(`links      ${s.links} (${s.images} images)`);
  console.log(`code blocks ${s.codeBlocks}`);
  console.log(`read time  ${s.readSeconds}s`);
}
