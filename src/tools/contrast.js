import { parseArgs, fail, numberOption } from '../util.js';

export function parseColor(input) {
  const s = String(input).trim().toLowerCase();
  let m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{4})$/);
  if (m) {
    const h = m[1];
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
    };
  }
  m = s.match(/^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/);
  if (m) {
    const h = m[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }
  m = s.match(/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/);
  if (m) {
    const c = [1, 2, 3].map((i) => Math.max(0, Math.min(255, Math.round(Number(m[i])))));
    return { r: c[0], g: c[1], b: c[2] };
  }
  fail(`Invalid color: ${input} (use #rgb, #rrggbb, #rrggbbaa or rgb(r,g,b))`);
}

export function toHex({ r, g, b }) {
  const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function relativeLuminance({ r, g, b }) {
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(fg, bg) {
  const a = parseColor(fg);
  const b = parseColor(bg);
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function rate(ratio) {
  return {
    ratio: +ratio.toFixed(2),
    normalAA: ratio >= 4.5,
    normalAAA: ratio >= 7,
    largeAA: ratio >= 3,
    largeAAA: ratio >= 4.5,
    uiAA: ratio >= 3,
  };
}

/** Nearest color along the fg→black or fg→white line that reaches target ratio against bg. */
export function suggest(fg, bg, target = 4.5) {
  const f = parseColor(fg);
  const b = parseColor(bg);
  const targets = [
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 255, b: 255 },
  ];
  let best = null;
  for (const t of targets) {
    for (let i = 0; i <= 100; i++) {
      const k = i / 100;
      const cand = {
        r: f.r + (t.r - f.r) * k,
        g: f.g + (t.g - f.g) * k,
        b: f.b + (t.b - f.b) * k,
      };
      const ratio = contrastRatio(toHex(cand), toHex(b));
      if (ratio >= target) {
        if (!best || k < best.k) best = { k, color: toHex(cand), ratio };
        break;
      }
    }
  }
  return best ? { ...best, ratio: +best.ratio.toFixed(2) } : null;
}

export function help() {
  return `contrast — check WCAG color contrast between foreground and background colors

Usage:
  contrast <fg> <bg> [options]
  contrast --pair <fg,bg> [--pair <fg,bg> ...]
  contrast --pairs "#fff,#000; #777,#fff"      (semicolon or newline separated)

Options:
  --fix              suggest the nearest passing foreground color
  --target <ratio>   ratio to reach with --fix (default 4.5)
  --json             machine-readable output

Colors accept #rgb, #rrggbb, #rrggbbaa, rgb(r,g,b).`;
}

function reportLine(fg, bg, fix, target) {
  const ratio = contrastRatio(fg, bg);
  const r = rate(ratio);
  const pass = (b) => (b ? 'PASS' : 'FAIL');
  const lines = [
    `${fg} on ${bg}: ${r.ratio}:1`,
    `  Normal text  AA ${pass(r.normalAA)} (4.5)   AAA ${pass(r.normalAAA)} (7)`,
    `  Large text   AA ${pass(r.largeAA)} (3)     AAA ${pass(r.largeAAA)} (4.5)`,
    `  UI / icons   AA ${pass(r.uiAA)} (3)`,
  ];
  if (fix) {
    const s = suggest(fg, bg, target);
    lines.push(s
      ? `  Nearest color reaching ${target}:1 → ${s.color} (${s.ratio}:1)`
      : `  No foreground on the black/white line reaches ${target}:1 against ${bg}`);
  }
  return { fg, bg, ratio: r.ratio, pass: { normalAA: r.normalAA, normalAAA: r.normalAAA, largeAA: r.largeAA, largeAAA: r.largeAAA }, suggestion: fix ? suggest(fg, bg, target) : undefined, text: lines.join('\n') };
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  let pairs = [];
  if (args.pair || args.pairs) {
    const raw = [args.pair, args.pairs].filter((x) => typeof x === 'string').join(';');
    pairs = raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((chunk) => {
      const parts = chunk.split(/[,\s]+/).filter(Boolean);
      if (parts.length !== 2) fail(`Bad --pair value: ${chunk} (use "fg,bg")`);
      return parts;
    });
  } else if (args._.length >= 2) {
    pairs = [[args._[0], args._[1]]];
  } else {
    fail(`Provide a foreground and background color, or --pair "fg,bg".\n\n${help()}`);
  }
  const target = numberOption(args.target, 'target', 4.5);
  const results = pairs.map(([fg, bg]) => reportLine(fg, bg, !!args.fix, target));
  if (args.json) {
    console.log(JSON.stringify(results.map(({ text, ...rest }) => rest), null, 2));
    return;
  }
  for (const r of results) {
    console.log(r.text);
    console.log('');
  }
  if (results.some((r) => !r.pass.normalAA)) process.exitCode = 2;
}
