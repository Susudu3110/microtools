#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { TOOLS, VERSION } from '../src/manifest.js';

const binDir = path.dirname(fileURLToPath(import.meta.url));

function printHelp() {
  console.log('microtools — tiny zero-dependency CLI tools for video creators and developers\n');
  console.log('Usage: microtools <tool> [args...]   (or run any tool name directly)\n');
  console.log(`Tools (${TOOLS.length}):`);
  for (const [name, desc] of TOOLS) {
    console.log(`  ${name.padEnd(14)} ${desc}`);
  }
  console.log('\nRun `microtools <tool> --help` for options.');
  console.log('Media tools need ffmpeg/ffprobe on PATH; everything else is pure Node.js (>=18).');
}

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h' || cmd === '--version') {
  if (cmd === '--version') {
    console.log(`microtools ${VERSION}`);
  } else {
    printHelp();
  }
} else if (cmd === 'list') {
  for (const [name, desc] of TOOLS) console.log(`${name}\t${desc}`);
} else {
  const match = TOOLS.find(([name]) => name === cmd);
  if (!match) {
    console.error(`Unknown tool: ${cmd}\n`);
    printHelp();
    process.exit(1);
  }
  const res = spawnSync(process.execPath, [path.join(binDir, `${cmd}.js`), ...rest], { stdio: 'inherit' });
  process.exit(res.status ?? 1);
}
