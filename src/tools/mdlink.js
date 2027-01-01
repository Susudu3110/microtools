import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, readInput } from '../util.js';

export function extractMarkdownLinks(text) {
  const links = [];
  const re = /(!?)\[([^\]]*)\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+["'(][^)]*)?\)/g;
  let m;
  while ((m = re.exec(String(text)))) {
    let target = m[3];
    if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1);
    links.push({ image: m[1] === '!', text: m[2], target });
  }
  return links;
}

export function isLocalLink(target) {
  return !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target);
}

export function checkLinks(text, baseDir) {
  return extractMarkdownLinks(text).filter((l) => isLocalLink(l.target)).map((l) => {
    const clean = decodeURIComponent(l.target.split('#')[0].split('?')[0]);
    const full = path.resolve(baseDir, clean);
    return { ...l, resolved: full, exists: clean === '' || fs.existsSync(full) };
  });
}

export function help() {
  return `mdlink — list or check links in Markdown

Usage:
  mdlink <file.md> [--check] [--json]

Options:
  --check   verify local links and images exist (relative to the file)
  --json    machine-readable output

External http(s), mailto and #anchor links are skipped when checking.
Exits 1 when --check finds broken local links.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const file = args._[0];
  if (!file || file === '-') fail('Provide a Markdown file path');
  const text = await readInput(file);
  if (args.check) {
    const results = checkLinks(text, path.dirname(path.resolve(file)));
    const broken = results.filter((r) => !r.exists);
    if (args.json) console.log(JSON.stringify({ checked: results.length, broken }, null, 2));
    else {
      console.log(`Checked ${results.length} local links, ${broken.length} broken`);
      for (const b of broken) console.log(`BROKEN ${b.target} (from "${b.text}")`);
    }
    if (broken.length) process.exitCode = 1;
  } else {
    const links = extractMarkdownLinks(text);
    if (args.json) console.log(JSON.stringify(links, null, 2));
    else for (const l of links) console.log(`${l.image ? 'image' : 'link'}\t${l.target}\t${l.text}`);
  }
}
