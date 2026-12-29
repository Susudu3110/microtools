import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, fail, walkFiles, rel } from '../util.js';

const CODE_EXTS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte',
  '.py', '.go', '.rb', '.php', '.java', '.kt', '.rs', '.sh', '.bash', '.zsh',
]);

const PY_BUILTINS = new Set(['__file__', '__name__']);
const SHELL_SKIP = new Set([
  'PATH', 'HOME', 'PWD', 'OLDPWD', 'IFS', 'SHELL', 'USER', 'LOGNAME', 'HOSTNAME',
  'TERM', 'LANG', 'LC_ALL', 'TMPDIR', 'RANDOM', 'LINENO', 'UID', 'EUID', 'PPID',
  'SHELLOPTS', 'BASH_SOURCE', 'FUNCNAME', 'GITHUB_ENV', 'GITHUB_OUTPUT', 'GITHUB_PATH',
]);
const IMPORT_META_SKIP = new Set(['MODE', 'DEV', 'PROD', 'SSR', 'BASE_URL']);

const PATTERNS = [
  { re: /\bprocess\.env(?:\.([A-Za-z_][A-Za-z0-9_]*)|\[\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*\])/g },
  { re: /\bimport\.meta\.env\.([A-Za-z_][A-Za-z0-9_]*)/g, skip: IMPORT_META_SKIP },
  { re: /\bBun\.env\.([A-Za-z_][A-Za-z0-9_]*)/g },
  { re: /(?:os\.environ(?:\.get)?\s*[\[(]\s*|os\.getenv\s*\(\s*)['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g, skip: PY_BUILTINS },
  { re: /\bos\.(?:Getenv|LookupEnv)\(\s*"([A-Za-z_][A-Za-z0-9_]*)"/g },
  { re: /\bENV(?:\.fetch)?(?:\[|\()\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g },
  { re: /\benv::var\(\s*"([A-Za-z_][A-Za-z0-9_]*)"/g },
  { re: /(?:getenv|\$_ENV\[)\s*\(?\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g },
];

const SHELL_RE = /\$\{([A-Z][A-Z0-9_]*)\}|\$([A-Z][A-Z0-9_]{2,})\b/g;

/** Scan one file's contents; returns Map<name, Set<loc>>. */
export function scanText(text, fileLabel, ext = '') {
  const found = new Map();
  const add = (name, lineNo) => {
    if (!name) return;
    if (!found.has(name)) found.set(name, new Set());
    found.get(name).add(lineNo);
  };
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const { re, skip } of PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(line))) {
        const name = m[1] || m[2];
        if (name && !(skip && skip.has(name))) add(name, i + 1);
      }
    }
    if (['.sh', '.bash', '.zsh'].includes(ext)) {
      SHELL_RE.lastIndex = 0;
      let m;
      while ((m = SHELL_RE.exec(line))) {
        const name = m[1] || m[2];
        if (name && !SHELL_SKIP.has(name)) add(name, i + 1);
      }
    }
  }
  const out = new Map();
  for (const [name, lineSet] of found) {
    out.set(name, [...lineSet].map((n) => `${fileLabel}:${n}`));
  }
  return out;
}

export function scanDir(dir) {
  const files = walkFiles(dir, { extensions: CODE_EXTS });
  const used = new Map();
  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const ext = path.extname(file).toLowerCase();
    const res = scanText(text, rel(dir, file), ext);
    for (const [name, locs] of res) {
      if (!used.has(name)) used.set(name, new Set());
      for (const l of locs) used.get(name).add(l);
    }
  }
  return used;
}

export function parseEnvExample(text) {
  const entries = new Map();
  let comment = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      comment = [];
      continue;
    }
    if (line.startsWith('#')) {
      comment.push(line.replace(/^#\s?/, ''));
      continue;
    }
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (m) {
      entries.set(m[1], { value: m[2], comment: comment.join(' ').trim() });
    }
    comment = [];
  }
  return entries;
}

export function compareEnv(used, documented, exclude = []) {
  const ex = new Set(exclude);
  const missing = [...used.keys()].filter((k) => !documented.has(k) && !ex.has(k)).sort();
  const unused = [...documented.keys()].filter((k) => !used.has(k) && !ex.has(k)).sort();
  return { missing, unused };
}

export function mergeEnvExample(existingText, names, used) {
  const existing = parseEnvExample(existingText);
  const toAdd = names.filter((n) => !existing.has(n));
  if (!toAdd.length) return existingText;
  let out = String(existingText || '');
  if (out && !out.endsWith('\n')) out += '\n';
  if (out.trim()) out += '\n';
  for (const name of toAdd) {
    const locs = used.get(name) ? [...used.get(name)].slice(0, 3) : [];
    out += `# Used in: ${locs.join(', ')}\n${name}=\n\n`;
  }
  return out.replace(/\n+$/, '\n');
}

export function help() {
  return `envdoc — find undocumented / unused environment variables

Usage:
  envdoc [dir] [options]

Options:
  --env <file>      env template file (default: <dir>/.env.example)
  --exclude <a,b>   comma-separated variable names to ignore
  --write           append missing keys to the env file (with "Used in:" comments)
  --check           exit 1 if any used variable is undocumented (CI-friendly)
  --json            machine-readable output

Detects process.env / import.meta.env / Bun.env (JS/TS), os.environ & os.getenv (Python),
os.Getenv (Go), ENV[...] (Ruby), env::var (Rust), getenv/$_ENV (PHP), and $VAR in shell scripts.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const dir = args._[0] || '.';
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) fail(`Not a directory: ${dir}`);
  const envPath = typeof args.env === 'string' ? args.env : path.join(dir, '.env.example');
  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const documented = parseEnvExample(existing);
  const used = scanDir(dir);
  const exclude = typeof args.exclude === 'string' ? args.exclude.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const { missing, unused } = compareEnv(used, documented, exclude);

  if (args.write && missing.length) {
    fs.writeFileSync(envPath, mergeEnvExample(existing, missing, used));
    if (!args.json) console.error(`Updated ${rel(process.cwd(), envPath)}: added ${missing.length} key(s)`);
  }

  if (args.json) {
    console.log(JSON.stringify({
      envFile: envPath,
      missing,
      unused,
      used: Object.fromEntries([...used].sort().map(([k, v]) => [k, [...v]])),
    }, null, 2));
  } else {
    if (!missing.length) console.log('✔ No undocumented environment variables.');
    else {
      console.log(`Used but undocumented (${missing.length}):`);
      for (const k of missing) console.log(`  ${k}  ← ${[...used.get(k)].slice(0, 3).join(', ')}`);
    }
    if (unused.length) {
      console.log(`\nDocumented but not found in code (${unused.length}):`);
      for (const k of unused) console.log(`  ${k}`);
    }
    if (missing.length && !args.write) console.log(`\nRun with --write to add them to ${envPath}`);
  }
  if (args.check && missing.length) process.exitCode = 1;
}
