import { parseArgs, fail } from '../util.js';

export function parseUrlInfo(input) {
  let u;
  try { u = new URL(String(input).trim()); } catch { fail(`Invalid URL: ${input}`); }
  const query = {};
  for (const [k, v] of u.searchParams.entries()) {
    if (k in query) query[k] = Array.isArray(query[k]) ? [...query[k], v] : [query[k], v];
    else query[k] = v;
  }
  return {
    href: u.href,
    protocol: u.protocol.replace(/:$/, ''),
    username: u.username,
    password: u.password,
    host: u.host,
    hostname: u.hostname,
    port: u.port,
    pathname: u.pathname,
    query,
    hash: u.hash,
  };
}

export function help() {
  return `urlinfo — parse a URL into its parts

Usage:
  urlinfo <url> [--json]

Shows protocol, host, port, path, query parameters and fragment.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const url = args._[0];
  if (!url) fail('Missing URL');
  const info = parseUrlInfo(url);
  if (args.json) { console.log(JSON.stringify(info, null, 2)); return; }
  console.log(`scheme   ${info.protocol}`);
  console.log(`host     ${info.host}`);
  console.log(`hostname ${info.hostname}`);
  console.log(`port     ${info.port || '(default)'}`);
  console.log(`path     ${info.pathname}`);
  for (const [k, v] of Object.entries(info.query)) {
    for (const val of Array.isArray(v) ? v : [v]) console.log(`query    ${k} = ${val}`);
  }
  if (info.hash) console.log(`fragment ${info.hash.slice(1)}`);
}
