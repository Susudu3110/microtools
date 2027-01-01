import path from 'node:path';
import { parseArgs, fail } from '../util.js';

const MIME = {
  txt: 'text/plain', md: 'text/markdown', html: 'text/html', htm: 'text/html', css: 'text/css',
  js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', jsonl: 'application/x-ndjson',
  xml: 'application/xml', csv: 'text/csv', tsv: 'text/tab-separated-values', yaml: 'application/yaml',
  yml: 'application/yaml', toml: 'application/toml', ini: 'text/plain', sh: 'text/x-shellscript',
  py: 'text/x-python', rb: 'text/x-ruby', go: 'text/x-go', rs: 'text/x-rust', c: 'text/x-c',
  h: 'text/x-c', cpp: 'text/x-c++', java: 'text/x-java', ts: 'text/typescript', tsx: 'text/tsx',
  jsx: 'text/jsx', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', bmp: 'image/bmp',
  tif: 'image/tiff', tiff: 'image/tiff', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
  oga: 'audio/ogg', flac: 'audio/flac', m4a: 'audio/mp4', aac: 'audio/aac', opus: 'audio/opus',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mov: 'video/quicktime',
  avi: 'video/x-msvideo', ogv: 'video/ogg', mpd: 'application/dash+xml', m3u8: 'application/vnd.apple.mpegurl',
  pdf: 'application/pdf', zip: 'application/zip', gz: 'application/gzip', tar: 'application/x-tar',
  bz2: 'application/x-bzip2', xz: 'application/x-xz', '7z': 'application/x-7z-compressed',
  rar: 'application/vnd.rar', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  eot: 'application/vnd.ms-fontobject', wasm: 'application/wasm', epub: 'application/epub+zip',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  sql: 'application/sql', graphql: 'application/graphql', env: 'text/plain', lock: 'text/plain',
};

export function lookupMime(name) {
  let ext = String(name).trim().toLowerCase();
  if (/^\.[a-z0-9]+$/.test(ext)) ext = ext.slice(1);
  else if (ext.includes('.') || ext.includes('/')) ext = path.extname(ext).replace(/^\./, '');
  return { ext, mime: MIME[ext] || null };
}

export function help() {
  return `mime — look up the MIME type for a file extension

Usage:
  mime <extension|filename> [...]
  mime --list
`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args.list) {
    for (const [ext, type] of Object.entries(MIME).sort()) console.log(`${ext.padEnd(8)} ${type}`);
    return;
  }
  if (!args._.length) fail('Missing extension or filename');
  let missing = false;
  for (const item of args._) {
    const { ext, mime } = lookupMime(item);
    if (!mime) { console.error(`Unknown extension: ${ext || item}`); missing = true; continue; }
    console.log(`${ext}\t${mime}`);
  }
  if (missing) process.exitCode = 1;
}
