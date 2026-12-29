import path from 'node:path';
import { parseArgs, fail, numberOption, run } from '../util.js';

export function parseLoudnormJson(stderr) {
  const blocks = String(stderr).match(/\{[\s\S]*?\}/g) || [];
  for (let i = blocks.length - 1; i >= 0; i--) {
    if (!blocks[i].includes('input_i')) continue;
    try {
      const data = JSON.parse(blocks[i]);
      if (data && data.input_i !== undefined) return data;
    } catch {
      /* keep looking */
    }
  }
  fail('Could not find loudnorm JSON in ffmpeg output. Is your ffmpeg built with loudnorm?');
}

export function normOpts(opts = {}) {
  return {
    target: opts.target ?? -14,
    tp: opts.tp ?? -1,
    lra: opts.lra ?? 11,
  };
}

export function buildPass1Args(input, opts = {}) {
  const { target, tp, lra } = normOpts(opts);
  return [
    '-hide_banner', '-i', input,
    '-af', `loudnorm=I=${target}:TP=${tp}:LRA=${lra}:print_format=json`,
    '-f', 'null', '-',
  ];
}

export function audioCodecArgs(ext) {
  const e = String(ext).toLowerCase();
  if (e === '.wav') return ['-c:a', 'pcm_s16le'];
  if (e === '.mp3') return ['-c:a', 'libmp3lame', '-b:a', '192k'];
  if (e === '.flac') return ['-c:a', 'flac'];
  if (e === '.ogg' || e === '.opus') return ['-c:a', 'libopus', '-b:a', '160k'];
  return ['-c:a', 'aac', '-b:a', '192k'];
}

const AUDIO_EXT = new Set(['.wav', '.mp3', '.flac', '.m4a', '.aac', '.ogg', '.opus']);
const VIDEO_EXT = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi']);

export function buildPass2Args(input, out, opts, measured) {
  const { target, tp, lra } = normOpts(opts);
  const filter =
    `loudnorm=I=${target}:TP=${tp}:LRA=${lra}` +
    `:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}` +
    `:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}` +
    `:linear=true:print_format=summary`;
  const outExt = path.extname(out).toLowerCase();
  const inExt = path.extname(input).toLowerCase();
  if (AUDIO_EXT.has(outExt) && AUDIO_EXT.has(inExt)) {
    return ['-hide_banner', '-y', '-i', input, '-af', filter, ...audioCodecArgs(outExt), out];
  }
  const args = ['-hide_banner', '-y', '-i', input, '-af', filter, '-c:v', 'copy'];
  if (outExt === '.webm') {
    args.push('-c:a', 'libopus', '-b:a', '160k');
  } else {
    args.push('-c:a', 'aac', '-b:a', '192k');
  }
  if (!VIDEO_EXT.has(outExt) && !AUDIO_EXT.has(outExt)) fail(`Unsupported output extension: ${outExt || '(none)'}`);
  args.push(out);
  return args;
}

function analyze(input, opts) {
  const res = run('ffmpeg', buildPass1Args(input, opts), { allowFail: false });
  return parseLoudnormJson(res.stderr);
}

export function help() {
  return `loudnorm — measure and normalize loudness (loudnorm two-pass, zero deps)

Usage:
  loudnorm <input> --check [options]       measure only and show the numbers
  loudnorm <input> --out <file> [options]  measure, then write a normalized copy

Options:
  --target <LUFS>   integrated loudness target (default -14, common for social video)
  --tp <dBTP>       true-peak ceiling (default -1)
  --lra <LU>        loudness range target (default 11)
  --out <file>      output file (.mp4/.mov/.mkv keeps video, or .wav/.mp3/.flac audio)
  --json            with --check, print raw numbers as JSON

Requires ffmpeg on PATH.`;
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  const input = args._[0];
  if (!input) fail(`Missing input file.\n\n${help()}`);
  const opts = normOpts({
    target: numberOption(args.target, 'target', -14),
    tp: numberOption(args.tp, 'tp', -1),
    lra: numberOption(args.lra, 'lra', 11),
  });
  const measured = analyze(input, opts);
  if (!args.out || args.check) {
    if (args.json) {
      console.log(JSON.stringify({ ...measured, target: opts.target }, null, 2));
      return;
    }
    const delta = opts.target - Number(measured.input_i);
    console.log(`Input integrated:  ${measured.input_i} LUFS`);
    console.log(`Input true peak:   ${measured.input_tp} dBTP`);
    console.log(`Input LRA:         ${measured.input_lra} LU`);
    console.log(`Target:            ${opts.target} LUFS (${delta >= 0 ? '+' : ''}${delta.toFixed(1)} dB to target)`);
    if (!args.out) console.log('\nPass --out <file> to write a normalized copy.');
    return;
  }
  const out = String(args.out);
  run('ffmpeg', buildPass2Args(input, out, opts, measured));
  console.log(`Wrote ${out} normalized toward ${opts.target} LUFS (was ${measured.input_i} LUFS)`);
}
