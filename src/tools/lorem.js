import { parseArgs, fail, numberOption } from '../util.js';

const WORDS = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum').split(' ');

export function lorem({ paragraphs = 1, sentences = 0, words = 0, seed = 1 } = {}) {
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const word = () => WORDS[Math.floor(rand() * WORDS.length)];
  const sentence = () => {
    const n = 8 + Math.floor(rand() * 9);
    const parts = Array.from({ length: n }, word);
    const s = parts.join(' ');
    return s.charAt(0).toUpperCase() + s.slice(1) + '.';
  };
  if (words > 0) {
    const w = Array.from({ length: words }, () => word());
    w[0] = w[0].charAt(0).toUpperCase() + w[0].slice(1);
    return w.join(' ') + '.';
  }
  if (sentences > 0) {
    return Array.from({ length: sentences }, sentence).join(' ');
  }
  return Array.from({ length: paragraphs }, () => Array.from({ length: 4 }, sentence).join(' ')).join('\n\n');
}

export function help() {
  return `lorem — generate lorem ipsum placeholder text

Usage:
  lorem [--paragraphs <n> | --sentences <n> | --words <n>] [--seed <n>]

Options:
  --paragraphs <n>   number of paragraphs (default 1)
  --sentences <n>    number of sentences instead of paragraphs
  --words <n>        exactly n words
  --seed <n>         deterministic random seed (default 1)`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const p = numberOption(args.paragraphs, 'paragraphs', 1);
  const s = numberOption(args.sentences, 'sentences', 0);
  const w = numberOption(args.words, 'words', 0);
  if ([p, s, w].some((n) => n < 0 || !Number.isInteger(n))) fail('Counts must be non-negative integers');
  if (s && w) fail('Use only one of --sentences or --words');
  const seed = numberOption(args.seed, 'seed', 1);
  console.log(lorem(w ? { words: w, seed } : s ? { sentences: s, seed } : { paragraphs: p, seed }));
}
