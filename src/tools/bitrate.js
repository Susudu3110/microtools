import { parseArgs, fail, numberOption } from '../util.js';
import { parseDuration } from './duration.js';
import { parseBytes, formatBytes } from './bytes.js';

export function calcTargetBitrate({ durationSec, targetBytes, audioKbps = 128 }) {
  if (!(durationSec > 0)) fail('Duration must be greater than 0');
  if (!(targetBytes > 0)) fail('Target size must be greater than 0');
  const totalKbps = (targetBytes * 8) / durationSec / 1000;
  const videoKbps = totalKbps - audioKbps;
  if (!(videoKbps > 0)) fail(`Audio bitrate (${audioKbps} kbps) exceeds total available bitrate (${totalKbps.toFixed(1)} kbps)`);
  return { totalKbps: +totalKbps.toFixed(2), videoKbps: Math.floor(videoKbps), audioKbps };
}

export function estimateSize({ durationSec, videoKbps, audioKbps = 128 }) {
  if (!(durationSec > 0)) fail('Duration must be greater than 0');
  if (!(videoKbps > 0)) fail('Video bitrate must be greater than 0');
  const bytes = ((videoKbps + audioKbps) * 1000 / 8) * durationSec;
  return { bytes: Math.round(bytes), human: formatBytes(Math.round(bytes)) };
}

export function help() {
  return `bitrate — calculate video bitrate for a target size, or estimate file size

Usage:
  bitrate --duration <d> --size <size> [--audio <kbps>] [--json]
  bitrate --duration <d> --video <kbps> [--audio <kbps>] [--json]

Examples:
  bitrate --duration 90s --size 700MB --audio 128
  bitrate --duration 2m --video 2500 --audio 160

Sizes accept KB/MB/GB (1000-based) or KiB/MiB/GiB (1024-based).`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args.duration === undefined) fail('Missing --duration');
  const durationSec = typeof args.duration === 'number' && Number.isFinite(args.duration)
    ? args.duration
    : parseDuration(String(args.duration));
  const audioKbps = numberOption(args.audio, 'audio', 128);
  if (audioKbps < 0) fail('--audio cannot be negative');
  if (args.size !== undefined) {
    const targetBytes = /^\d+$/.test(String(args.size)) ? Number(args.size) : parseBytes(String(args.size));
    const res = calcTargetBitrate({ durationSec, targetBytes, audioKbps });
    if (args.json) console.log(JSON.stringify({ ...res, durationSec, targetBytes }, null, 2));
    else {
      console.log(`Duration        ${durationSec}s`);
      console.log(`Target size     ${formatBytes(targetBytes)} (${targetBytes} bytes)`);
      console.log(`Total bitrate   ${res.totalKbps} kbps`);
      console.log(`Audio bitrate   ${res.audioKbps} kbps`);
      console.log(`Video bitrate   ${res.videoKbps} kbps`);
    }
  } else if (args.video !== undefined) {
    const videoKbps = numberOption(args.video, 'video', 2500);
    const res = estimateSize({ durationSec, videoKbps, audioKbps });
    if (args.json) console.log(JSON.stringify({ ...res, durationSec, videoKbps, audioKbps }, null, 2));
    else {
      console.log(`Duration        ${durationSec}s`);
      console.log(`Video bitrate   ${videoKbps} kbps`);
      console.log(`Audio bitrate   ${audioKbps} kbps`);
      console.log(`Estimated size  ${res.human} (${res.bytes} bytes)`);
    }
  } else {
    fail('Provide --size <size> to calculate video bitrate, or --video <kbps> to estimate size');
  }
}
