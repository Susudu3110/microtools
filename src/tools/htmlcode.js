import { parseArgs, fail, readInput } from '../util.js';

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™', mdash: '—', ndash: '–', hellip: '…', laquo: '«', raquo: '»' };

export function unescapeHtml(text) {
  return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, ent) => {
    if (ent[0] === '#') {
      const code = ent[1].toLowerCase() === 'x' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      if (Number.isFinite(code) && code >= 0 && code <= 0x10ffff) {
        try { return String.fromCodePoint(code); } catch { return m; }
      }
      return m;
    }
    const v = NAMED[ent.toLowerCase()];
    return v === undefined ? m : v;
  });
}

export function help() {
  return `htmlcode — escape or unescape HTML entities

Usage:
  htmlcode [file|-] [--decode]

Options:
  --decode   convert entities (&amp; &#39; &#x27; etc.) back to characters`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (input === '') fail('No input provided');
  console.log(args.decode ? unescapeHtml(input.replace(/\n$/, '')) : escapeHtml(input.replace(/\n$/, '')));
}
