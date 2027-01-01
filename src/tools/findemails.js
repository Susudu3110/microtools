import { parseArgs, fail, readInput } from '../util.js';

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function findEmails(text, { unique = true, sort = false } = {}) {
  let found = String(text).match(EMAIL) || [];
  if (unique) found = [...new Set(found.map((e) => e.toLowerCase()))];
  if (sort) found.sort();
  return found;
}

export function help() {
  return `findemails — extract email addresses from text

Usage:
  findemails [file|-] [--all] [--sort] [--json]

Options:
  --all    keep duplicates and original casing
  --sort   sort alphabetically
  --json   machine-readable output`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help' || (!argv.length && process.stdin.isTTY)) {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = await readInput(args._[0] || '-');
  if (!input) fail('No input provided');
  const emails = findEmails(input, { unique: !args.all, sort: !!args.sort });
  if (args.json) console.log(JSON.stringify(emails, null, 2));
  else if (emails.length) console.log(emails.join('\n'));
}
