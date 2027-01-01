import { parseArgs, fail, readInput } from '../util.js';

export function parseRegexSpec(pattern, flags = '') {
  if (/^\/(.*)\/([a-z]*)$/s.test(pattern)) {
    const m = pattern.match(/^\/(.*)\/([a-z]*)$/s);
    return { source: m[1], flags: m[2] || flags || '' };
  }
  return { source: pattern, flags: flags || '' };
}

export function matchAll(source, flags, text) {
  let re;
  try { re = new RegExp(source, flags.includes('g') ? flags : flags + 'g'); }
  catch (e) { fail(`Invalid regex: ${e.message}`); }
  const matches = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    matches.push({ index: m.index, match: m[0], groups: m.slice(1), named: m.groups || null });
    if (m[0] === '') re.lastIndex++;
    if (!re.global) break;
  }
  return matches;
}

export function help() {
  return `regex-test — test a regular expression against text

Usage:
  regex-test <pattern> [file|-] [--flags <imsuy>] [--json] [--quiet]

Patterns can be plain or /slash/ with flags. Reads stdin when no file is given.
Exits 0 when at least one match is found, 1 when no match, 2 on invalid regex.

Options:
  --flags <f>   regex flags (default g)
  --json        machine-readable matches
  --quiet       no output, only exit status`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const pattern = args._[0];
  if (!pattern) fail('Missing regex pattern');
  const spec = parseRegexSpec(pattern, typeof args.flags === 'string' ? args.flags : '');
  const input = await readInput(args._[1] || '-');
  if (input === '') fail('No input provided');
  let matches;
  try { matches = matchAll(spec.source, spec.flags, input); } catch (e) { fail(e.message, 2); }
  if (!matches.length) {
    if (!args.quiet) console.log('No match');
    process.exitCode = 1;
    return;
  }
  if (args.quiet) return;
  if (args.json) { console.log(JSON.stringify(matches, null, 2)); return; }
  for (const m of matches) {
    console.log(`${m.index}: ${m.match}`);
    m.groups.forEach((g, i) => console.log(`  $${i + 1} ${g === undefined ? '(unmatched)' : g}`));
    if (m.named) for (const [k, v] of Object.entries(m.named)) console.log(`  ${k} ${v}`);
  }
}
