import { parseArgs, fail, readInput } from '../util.js';

export function splitWords(input) {
  return String(input)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
}

export function convertCase(input, style) {
  const w = splitWords(input);
  if (!w.length) return '';
  const lower = w.map((x) => x.toLowerCase());
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
  switch (style) {
    case 'camel': return lower[0] + lower.slice(1).map(cap).join('');
    case 'pascal': return lower.map(cap).join('');
    case 'snake': return lower.join('_');
    case 'kebab': return lower.join('-');
    case 'dot': return lower.join('.');
    case 'const': return lower.join('_').toUpperCase();
    case 'title': return w.map(cap).join(' ');
    case 'sentence': return cap(lower.join(' '));
    default: fail(`Unknown style: ${style} (use camel, pascal, snake, kebab, dot, const, title, sentence)`);
  }
}

export const STYLES = ['camel', 'pascal', 'snake', 'kebab', 'dot', 'const', 'title', 'sentence'];

export function help() {
  return `textcase — convert text between naming styles

Usage:
  textcase <style> [text|file|-]

Styles: ${STYLES.join(', ')}

Examples:
  echo "hello world" | textcase snake
  textcase camel "user profile id"
  textcase kebab "HTTPServerConfig"`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const style = args._[0];
  if (!style) fail(`Missing style\n\n${help()}`);
  const rest = args._.slice(1);
  let input;
  if (rest.length) {
    input = rest.join(' ');
  } else {
    input = await readInput('-');
  }
  if (!input.trim()) fail('No text provided');
  for (const line of input.replace(/\n$/, '').split('\n')) {
    console.log(convertCase(line, style));
  }
}
