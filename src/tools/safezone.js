import fs from 'node:fs';
import { parseArgs, fail, numberOption } from '../util.js';

export const PRESETS = {
  shorts: { width: 1080, height: 1920, top: 120, bottom: 320, right: 150, left: 0 },
  tiktok: { width: 1080, height: 1920, top: 130, bottom: 500, right: 160, left: 0 },
  reels: { width: 1080, height: 1920, top: 150, bottom: 420, right: 140, left: 0 },
};

export function makeSpec(presetName, overrides = {}) {
  const base = PRESETS[presetName];
  if (!base) fail(`Unknown preset: ${presetName} (use ${Object.keys(PRESETS).join(', ')})`);
  const spec = { ...base, ...overrides };
  if (overrides.size) {
    const { w, h } = overrides.size;
    spec.width = w;
    spec.height = h;
  }
  delete spec.size;
  for (const key of ['width', 'height', 'top', 'bottom', 'right', 'left']) {
    if (!Number.isFinite(spec[key]) || spec[key] < 0) fail(`Invalid ${key}: ${spec[key]}`);
  }
  if (spec.width - spec.left - spec.right <= 0) fail('Horizontal insets exceed width');
  if (spec.height - spec.top - spec.bottom <= 0) fail('Vertical insets exceed height');
  return spec;
}

const r = (n) => Math.round(n * 100) / 100;

export function buildSvg(spec, { presetName = 'custom', title = null } = {}) {
  const { width: W, height: H, top, bottom, right, left } = spec;
  const sw = W - left - right;
  const sh = H - top - bottom;
  const fs1 = Math.max(16, Math.round(W * 0.034));
  const fs2 = Math.max(12, Math.round(W * 0.024));
  const label = title || `${presetName.toUpperCase()} safe zone — ${W}×${H}`;
  const zones = [
    ['TOP UI', left, 0, sw, top],
    ['BOTTOM UI (captions / buttons)', left, H - bottom, sw, bottom],
    ['RIGHT UI', W - right, top, right, sh],
  ];
  if (left > 0) zones.push(['LEFT UI', 0, top, left, sh]);
  const zoneEls = zones
    .filter(([, , , zw, zh]) => zw > 0 && zh > 0)
    .map(([name, x, y, zw, zh]) => {
      const cx = r(x + zw / 2);
      const cy = r(y + zh / 2);
      return `  <rect x="${x}" y="${y}" width="${zw}" height="${zh}" fill="#ff3b30" fill-opacity="0.20"/>\n` +
        `  <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" font-family="Arial, Helvetica, sans-serif" font-size="${fs2}" font-weight="700" fill="#ff6b61">${name}</text>`;
    })
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="4" stroke-dasharray="18 14"/>
${zoneEls}
  <rect x="${left}" y="${top}" width="${sw}" height="${sh}" fill="none" stroke="#22c55e" stroke-width="8" stroke-dasharray="26 16"/>
  <text x="${r(left + 28)}" y="${r(top + 28 + fs1)}" font-family="Arial, Helvetica, sans-serif" font-size="${fs1}" font-weight="700" fill="#22c55e">SAFE AREA ${sw}×${sh}</text>
  <text x="${r(left + 28)}" y="${r(top + 28 + fs1 * 2.2)}" font-family="Arial, Helvetica, sans-serif" font-size="${fs2}" fill="#22c55e">${label}</text>
</svg>
`;
}

export function help() {
  return `safezone — generate a transparent SVG overlay showing platform UI safe zones

Usage:
  safezone [options]

Options:
  --preset <name>   shorts (default), tiktok, or reels
  --size <WxH>      override canvas size for custom preset (e.g. 1080x1920)
  --top <px>        override top UI inset
  --bottom <px>     override bottom UI inset
  --right <px>      override right UI inset
  --left <px>       override left UI inset
  --out <file>      output SVG path (default: safezone-<preset>.svg)
  --list            print preset insets as JSON
  --json            print the computed spec as JSON (no SVG)

Place the SVG over a thumbnail/frame in Figma, Canva, Photoshop, or ffmpeg to keep
captions and key visuals inside the area platforms don't cover with buttons.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args.list) {
    console.log(JSON.stringify(PRESETS, null, 2));
    return;
  }
  const presetName = typeof args.preset === 'string' ? args.preset : 'shorts';
  let size = null;
  if (typeof args.size === 'string') {
    const m = args.size.match(/^(\d+)\s*[xX]\s*(\d+)$/);
    if (!m) fail(`Invalid --size "${args.size}" (use WxH, e.g. 1080x1920)`);
    size = { w: Number(m[1]), h: Number(m[2]) };
  }
  const overrides = { size };
  for (const key of ['top', 'bottom', 'right', 'left']) {
    if (args[key] !== undefined) overrides[key] = numberOption(args[key], key);
  }
  const spec = makeSpec(presetName, overrides);
  if (args.json) {
    console.log(JSON.stringify({ preset: presetName, ...spec, safe: { width: spec.width - spec.left - spec.right, height: spec.height - spec.top - spec.bottom } }, null, 2));
    return;
  }
  const svg = buildSvg(spec, { presetName });
  const out = typeof args.out === 'string' ? args.out : `safezone-${presetName}.svg`;
  fs.writeFileSync(out, svg);
  console.log(`Wrote ${out} — safe area ${spec.width - spec.left - spec.right}×${spec.height - spec.top - spec.bottom} inside ${spec.width}×${spec.height}`);
}
