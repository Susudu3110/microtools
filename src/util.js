import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/** Parse long options (--key value / --key=value / --flag) and positionals.
 *  Negative numbers such as -1.5 are treated as positionals/values, not flags. */
export function parseArgs(argv) {
  const args = { _: [] };
  const isFlag = (s) => typeof s === 'string' && s.startsWith('-') && s !== '-' && !/^-\d/.test(s);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      args._.push(...argv.slice(i + 1));
      break;
    }
    if (isFlag(a)) {
      if (a.startsWith('--')) {
        const eq = a.indexOf('=');
        if (eq > 0) {
          args[a.slice(2, eq)] = a.slice(eq + 1);
          continue;
        }
        const key = a.slice(2);
        const next = argv[i + 1];
        if (next === undefined || isFlag(next)) {
          args[key] = true;
        } else {
          args[key] = next;
          i++;
        }
      } else {
        args[a.slice(1)] = true;
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

export function fail(msg, code = 1) {
  const err = new Error(msg);
  err.exitCode = code;
  throw err;
}

export function numberOption(value, name, fallback) {
  if (value === undefined || value === true) {
    if (fallback === undefined) fail(`Missing value for --${name}`);
    return fallback;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) fail(`--${name} must be a number, got: ${value}`);
  return n;
}

/** Parse [HH:]MM:SS[.,mmm] or bare seconds into seconds. */
export function parseTime(input) {
  if (typeof input === 'number') return input;
  const s = String(input).trim();
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = s.match(/^(?:(\d+):)?(?:(\d{1,2}):)?(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!m) fail(`Invalid timestamp: ${input}`);
  const [, a, b, c, frac] = m;
  let h = 0;
  let mi = 0;
  let sec = 0;
  if (a !== undefined && b !== undefined) {
    h = Number(a);
    mi = Number(b);
    sec = Number(c);
  } else if (a !== undefined) {
    mi = Number(a);
    sec = Number(c);
  } else {
    sec = Number(c);
  }
  const ms = frac ? Number(frac.padEnd(3, '0')) / 1000 : 0;
  return h * 3600 + mi * 60 + sec + ms;
}

function splitMs(t) {
  const total = Math.max(0, Math.round(t * 1000));
  const ms = total % 1000;
  const s = Math.floor(total / 1000);
  return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, ms };
}

const pad = (n, w = 2) => String(n).padStart(w, '0');

export function fmtSrt(t) {
  const { h, m, s, ms } = splitMs(t);
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

export function fmtVtt(t) {
  const { h, m, s, ms } = splitMs(t);
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`;
}

/** Compact clock, e.g. 0:07 or 1:02:03. */
export function fmtClock(t) {
  const total = Math.max(0, Math.floor(t));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

export async function readInput(file) {
  if (!file || file === '-') return readStdin();
  return fs.readFileSync(file, 'utf8');
}

/** Read stdin for '-'/nothing, else read a file when it exists or treat the arg as literal text. */
export async function readTextOrFile(arg) {
  if (!arg || arg === '-') return readStdin();
  if (fs.existsSync(arg) && fs.statSync(arg).isFile()) return fs.readFileSync(arg, 'utf8');
  return String(arg);
}

/** Write text to stdout, ensuring a single trailing newline without doubling it. */
export function writeText(text) {
  const s = String(text);
  process.stdout.write(s.endsWith('\n') ? s : `${s}\n`);
}

export const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'out', 'coverage', '.next', '.nuxt',
  'vendor', '.venv', 'venv', '__pycache__', '.idea', '.vscode', '.cache', 'target',
]);

export const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff', '.mp4', '.mov',
  '.avi', '.mkv', '.webm', '.mp3', '.wav', '.flac', '.ogg', '.zip', '.gz', '.tar',
  '.pdf', '.woff', '.woff2', '.ttf', '.otf', '.eot', '.so', '.dll', '.dylib', '.exe',
  '.wasm', '.onnx', '.bin', '.pyc', '.class', '.jar',
]);

/** Recursively list text-ish files under dir, skipping common noise directories. */
export function walkFiles(dir, { extensions = null, maxSize = 1024 * 1024, extraSkip = [] } = {}) {
  const skip = new Set([...SKIP_DIRS, ...extraSkip]);
  const results = [];
  const seen = new Set();
  function visit(current) {
    let real;
    try {
      real = fs.realpathSync(current);
    } catch {
      return;
    }
    if (seen.has(real)) return;
    seen.add(real);
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) visit(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (BINARY_EXTS.has(ext)) continue;
        if (extensions && !extensions.has(ext)) continue;
        try {
          if (fs.statSync(full).size > maxSize) continue;
        } catch {
          continue;
        }
        results.push(full);
      } else if (entry.isSymbolicLink()) {
        try {
          if (fs.statSync(full).isDirectory()) visit(full);
        } catch {
          /* dangling link */
        }
      }
    }
  }
  visit(dir);
  return results.sort();
}

export function rel(dir, file) {
  return path.relative(dir, file) || path.basename(file);
}

/** Run a binary synchronously, capturing output; throws on non-zero unless allowFail. */
export function run(cmd, args, { allowFail = false, input = undefined } = {}) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024 });
  if (res.error) {
    if (res.error.code === 'ENOENT') fail(`Required program not found: ${cmd}. Install it and make sure it's on PATH.`);
    fail(res.error.message);
  }
  if (res.status !== 0 && !allowFail) {
    const detail = (res.stderr || res.stdout || '').trim().split('\n').slice(-6).join('\n');
    fail(`${cmd} failed (exit ${res.status}):\n${detail}`);
  }
  return res;
}

export function which(cmd) {
  const res = spawnSync(cmd, ['-version'], { encoding: 'utf8' });
  return !res.error && res.status === 0;
}
