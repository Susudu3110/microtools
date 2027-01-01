import { parseArgs, fail } from '../util.js';

export function parseColorSpec(input) {
  const s = String(input).trim().toLowerCase();
  let m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{4})$/);
  if (m) {
    const h = m[1];
    return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16) };
  }
  m = s.match(/^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16) };
  m = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/);
  if (m) {
    const c = [1, 2, 3].map((i) => Math.round(Number(m[i])));
    if (c.some((v) => v < 0 || v > 255)) fail('RGB channels must be 0-255');
    return { r: c[0], g: c[1], b: c[2] };
  }
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%?\s*[,\s]\s*([\d.]+)%?/);
  if (m) return hslToRgb(Number(m[1]), Number(m[2]), Number(m[3]));
  fail(`Invalid color: ${input} (use #rgb, #rrggbb, rgb(r,g,b) or hsl(h,s%,l%))`);
}

export function rgbToHex({ r, g, b }) {
  const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function rgbToHsl({ r, g, b }) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) / 6;
    else if (max === G) h = ((B - R) / d + 2) / 6;
    else h = ((R - G) / d + 4) / 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  if (s === 0) { const v = Math.round(l * 255); return { r: v, g: v, b: v }; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return { r: Math.round(hue(h + 1 / 3) * 255), g: Math.round(hue(h) * 255), b: Math.round(hue(h - 1 / 3) * 255) };
}

export function help() {
  return `colorconv — convert colors between hex, RGB and HSL

Usage:
  colorconv <color> [--hex] [--rgb] [--hsl]

Accepts #rgb, #rrggbb, rgb(r,g,b), hsl(h,s%,l%). Without flags it prints all forms.`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const c = parseColorSpec(args._[0]);
  const hex = rgbToHex(c);
  const hsl = rgbToHsl(c);
  const hslStr = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
  if (args.hex) console.log(hex);
  else if (args.rgb) console.log(`rgb(${c.r}, ${c.g}, ${c.b})`);
  else if (args.hsl) console.log(hslStr);
  else {
    console.log(`hex ${hex}`);
    console.log(`rgb rgb(${c.r}, ${c.g}, ${c.b})`);
    console.log(`hsl ${hslStr}`);
  }
}
