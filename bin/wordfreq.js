#!/usr/bin/env node
import { main } from '../src/tools/wordfreq.js';

main(process.argv.slice(2)).catch((err) => {
  console.error(err.message);
  process.exitCode = err.exitCode || 1;
});
