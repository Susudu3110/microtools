import path from 'node:path';
import { fail, run } from './util.js';

export function probeMedia(input) {
  const res = run('ffprobe', [
    '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', input,
  ]);
  try { return JSON.parse(res.stdout); } catch { fail(`Could not probe media: ${input}`); }
}

export function summarizeProbe(data, file) {
  const fmt = data.format || {};
  const video = (data.streams || []).find((s) => s.codec_type === 'video');
  const audio = (data.streams || []).find((s) => s.codec_type === 'audio');
  const out = {
    file,
    format: fmt.format_name || null,
    duration: fmt.duration !== undefined ? Number(fmt.duration) : null,
    size: fmt.size !== undefined ? Number(fmt.size) : null,
    bitRate: fmt.bit_rate !== undefined ? Number(fmt.bit_rate) : null,
    video: video ? {
      codec: video.codec_name,
      width: video.width,
      height: video.height,
      fps: video.r_frame_rate || null,
      pixelFormat: video.pix_fmt || null,
    } : null,
    audio: audio ? {
      codec: audio.codec_name,
      sampleRate: audio.sample_rate ? Number(audio.sample_rate) : null,
      channels: audio.channels,
    } : null,
  };
  return out;
}

export function escapeFilterPath(p) {
  return String(p).replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'").replace(/\[/g, '\\[').replace(/\]/g, '\\]').replace(/,/g, '\\,');
}

export function defaultOut(input, suffix, ext = null) {
  const e = ext || path.extname(input);
  const stem = path.basename(input, path.extname(input));
  return path.join(path.dirname(input), `${stem}${suffix}${e}`);
}

export function videoEncodeArgs(ext, { crf = 20, preset = 'veryfast', audio = true } = {}) {
  if (['.webm'].includes(ext)) return ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(crf + 10), ...(audio ? ['-c:a', 'libopus'] : [])];
  return ['-c:v', 'libx264', '-crf', String(crf), '-preset', preset, '-pix_fmt', 'yuv420p', ...(audio ? ['-c:a', 'aac', '-b:a', '160k'] : [])];
}
