import { parseArgs, fail } from '../util.js';

function ipToInt(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) fail(`Invalid IPv4 address: ${ip}`);
  return ((Number(parts[0]) << 24) | (Number(parts[1]) << 16) | (Number(parts[2]) << 8) | Number(parts[3])) >>> 0;
}

function intToIp(n) {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

export function ipcalc(input) {
  const [ip, prefixRaw = '32'] = String(input).trim().split('/');
  if (!/^\d{1,2}$/.test(prefixRaw)) fail(`Invalid prefix length: ${prefixRaw}`);
  const prefix = Number(prefixRaw);
  if (prefix < 0 || prefix > 32) fail('Prefix must be between 0 and 32');
  const addr = ipToInt(ip);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (addr & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? total : Math.max(0, total - 2);
  const firstHost = prefix >= 31 ? network : network + 1;
  const lastHost = prefix >= 31 ? broadcast : broadcast - 1;
  return {
    address: intToIp(addr),
    prefix,
    netmask: intToIp(mask),
    wildcard: intToIp(~mask >>> 0),
    network: intToIp(network),
    broadcast: intToIp(broadcast),
    firstHost: intToIp(firstHost),
    lastHost: intToIp(lastHost),
    totalAddresses: total,
    usableHosts: usable,
    cidr: `${intToIp(network)}/${prefix}`,
  };
}

export function help() {
  return `ipcalc — IPv4 CIDR network calculator

Usage:
  ipcalc <ip[/prefix]> [--json]

Example:
  ipcalc 192.168.1.10/24`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail('Missing IP or CIDR');
  const r = ipcalc(input);
  if (args.json) { console.log(JSON.stringify(r, null, 2)); return; }
  console.log(`Address      ${r.address}/${r.prefix}`);
  console.log(`Network      ${r.network}/${r.prefix}`);
  console.log(`Netmask      ${r.netmask}`);
  console.log(`Wildcard     ${r.wildcard}`);
  console.log(`Broadcast    ${r.broadcast}`);
  console.log(`Host range   ${r.firstHost} - ${r.lastHost}`);
  console.log(`Hosts        ${r.usableHosts} usable / ${r.totalAddresses} total`);
}
