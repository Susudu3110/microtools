import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, numberOption } from '../util.js';
import { lookupMime } from './mime.js';

export function safeResolve(root, urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { fail('Invalid URL encoding'); }
  const clean = decoded.split('?')[0].split('#')[0];
  const target = path.resolve(root, `.${clean}`);
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  return target;
}

export function help() {
  return `serve — minimal static file HTTP server

Usage:
  serve [dir] [--port <n>] [--host 127.0.0.1] [--cors] [--spa]

Options:
  --port <n>   port to listen on (default 8080; 0 picks a free port)
  --host <ip>  bind address (default 127.0.0.1)
  --cors       allow cross-origin requests (*)
  --spa        serve index.html for unknown paths (single-page apps)`;
}

export async function main(argv) {
  if (argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const root = path.resolve(typeof args._[0] === 'string' ? args._[0] : '.');
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) fail(`Not a directory: ${root}`);
  const port = numberOption(args.port, 'port', 8080);
  if (!Number.isInteger(port) || port < 0 || port > 65535) fail('--port must be between 0 and 65535');
  const host = typeof args.host === 'string' ? args.host : '127.0.0.1';
  const server = http.createServer((req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD' });
        res.end('Method Not Allowed');
        return;
      }
      let target = safeResolve(root, (req.url || '/').split('?')[0]);
      if (!target) { res.writeHead(403); res.end('Forbidden'); return; }
      let stat = fs.existsSync(target) ? fs.statSync(target) : null;
      if (stat && stat.isDirectory()) {
        target = path.join(target, 'index.html');
        stat = fs.existsSync(target) ? fs.statSync(target) : null;
      }
      if (!stat && args.spa) {
        target = path.join(root, 'index.html');
        stat = fs.existsSync(target) ? fs.statSync(target) : null;
      }
      if (!stat || !stat.isFile()) { res.writeHead(404); res.end('Not Found'); return; }
      const headers = {
        'Content-Type': lookupMime(target).mime || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'no-cache',
      };
      if (args.cors) headers['Access-Control-Allow-Origin'] = '*';
      res.writeHead(200, headers);
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(target).pipe(res);
    } catch (e) {
      res.writeHead(500);
      res.end('Internal Server Error');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  const actual = server.address().port;
  console.log(`Serving ${root} at http://${host}:${actual}`);
  await new Promise((resolve) => {
    const stop = () => server.close(resolve);
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}
