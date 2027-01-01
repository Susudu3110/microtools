import fs from 'node:fs';
import { parseArgs, fail } from '../util.js';

export function renderEditorconfig({ indent = '2', eol = 'lf', charset = 'utf-8', finalNewline = true, trailing = true } = {}) {
  const indentStyle = indent === 'tab' ? 'tab' : 'space';
  const indentSize = indent === 'tab' ? 'tab' : String(indent);
  return `root = true

[*]
charset = ${charset}
end_of_line = ${eol}
indent_style = ${indentStyle}
indent_size = ${indentSize}
insert_final_newline = ${finalNewline}
trim_trailing_whitespace = ${trailing}

[*.md]
trim_trailing_whitespace = false
`;
}

export function help() {
  return `editorconfig — generate a sensible .editorconfig file

Usage:
  editorconfig [--indent 2|tab] [--eol lf|crlf] [--out <file>]

Writes to stdout unless --out is given.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const indent = args.indent === undefined ? '2' : String(args.indent);
  if (!['2', '4', 'tab'].includes(indent)) fail('--indent must be 2, 4 or tab');
  const eol = args.eol === undefined ? 'lf' : String(args.eol);
  if (!['lf', 'crlf'].includes(eol)) fail('--eol must be lf or crlf');
  const text = renderEditorconfig({ indent, eol });
  if (args.out) { fs.writeFileSync(args.out, text); console.log(`Wrote ${args.out}`); }
  else process.stdout.write(text);
}
