import { parseArgs, fail, numberOption } from '../util.js';

export function validateZone(zone) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(new Date()); } catch { fail(`Unknown time zone: ${zone}`); }
  return zone;
}

export function formatInZone(date, zoneRaw) {
  const zone = validateZone(zoneRaw);
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23', timeZoneName: 'short',
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]));
  const local = `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
  return { zone, local, abbr: parts.timeZoneName || '', isoUtc: date.toISOString() };
}

export function parseWhen(value) {
  if (value === undefined) return new Date();
  const s = String(value).trim();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return new Date(Math.abs(n) >= 1e11 ? n : n * 1000);
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) fail(`Invalid date/time: ${value}`);
  return d;
}

export function help() {
  return `tz — show a moment across time zones

Usage:
  tz [--at <iso|unix>] --to <Zone>[,<Zone>...] [--json]

Examples:
  tz --at 2027-01-01T12:00:00Z --to UTC,America/New_York,Europe/Berlin,Asia/Kolkata
  tz --to America/Los_Angeles

Uses the IANA time zone database bundled with Node.js (Intl).`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (!args.to || typeof args.to !== 'string') fail('Provide --to <zone>[,<zone>...]');
  const date = parseWhen(args.at);
  const zones = args.to.split(',').map((z) => z.trim()).filter(Boolean);
  if (!zones.length) fail('Provide at least one time zone');
  const results = zones.map((z) => formatInZone(date, z));
  if (args.json) { console.log(JSON.stringify(results, null, 2)); return; }
  for (const r of results) console.log(`${r.zone.padEnd(22)} ${r.local} ${r.abbr}`);
}
