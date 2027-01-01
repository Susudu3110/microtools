import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildFramegrabArgs } from '../src/tools/framegrab.js';
import { buildGifFilter, buildGifArgs } from '../src/tools/gif.js';
import { buildTrimArgs } from '../src/tools/trimclip.js';
import { buildConcatList, buildConcatArgs } from '../src/tools/concat.js';
import { buildExtractArgs } from '../src/tools/extractaudio.js';
import { buildMuteArgs } from '../src/tools/mute.js';
import { buildResizeFilter, buildResizeArgs } from '../src/tools/resize.js';
import { buildWaveformArgs } from '../src/tools/waveform.js';
import { buildLoopArgs } from '../src/tools/loopclip.js';
import { atempoChain, buildSpeedArgs } from '../src/tools/speed.js';
import { buildBurnSubsArgs } from '../src/tools/burnsubs.js';
import { summarizeProbe } from '../src/media.js';
import { buildImgConvertArgs } from '../src/tools/imgconvert.js';
import { subsToText } from '../src/tools/srt2txt.js';
import { mergeSubtitles } from '../src/tools/srtmerge.js';
import { calcTargetBitrate, estimateSize } from '../src/tools/bitrate.js';
import { parseSubs } from '../src/tools/srtkit.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');
const runBin = (name, args, opts = {}) => spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8', ...opts });
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
const hasSubsFilter = hasFfmpeg && (spawnSync('ffmpeg', ['-hide_banner', '-filters'], { encoding: 'utf8' }).stdout || '').includes(' subtitles ');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'microtools-media-'));
}

test('media command builders produce expected ffmpeg arguments', () => {
  assert.deepEqual(buildFramegrabArgs({ input: 'in.mp4', out: 'f.jpg', time: 1.5 }), [
    '-hide_banner', '-loglevel', 'error', '-y', '-ss', '1.5', '-i', 'in.mp4', '-frames:v', '1', '-q:v', '2', 'f.jpg',
  ]);
  assert.equal(buildGifFilter({ fps: 10, width: 320 }), 'fps=10,scale=320:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse');
  const gifArgs = buildGifArgs({ input: 'in.mp4', out: 'a.gif', start: 2, duration: 3, fps: 10, width: 320 });
  assert.ok(gifArgs.includes('palettegen') || gifArgs.includes('fps=10,scale=320:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse'));
  assert.ok(gifArgs.includes('-ss') && gifArgs.includes('-t'));
  assert.deepEqual(buildTrimArgs({ input: 'in.mp4', out: 'out.wav', start: 1, duration: 2 }), [
    '-hide_banner', '-loglevel', 'error', '-y', '-ss', '1', '-i', 'in.mp4', '-t', '2', '-c:a', 'pcm_s16le', 'out.wav',
  ]);
  assert.ok(buildTrimArgs({ input: 'in.mp4', out: 'out.mp4', start: 0, duration: 1, copy: true }).includes('copy'));
  assert.equal(buildConcatList(['/tmp/a.mp4', "/tmp/it's.mp4"]), "file '/tmp/a.mp4'\nfile '/tmp/it'\\''s.mp4'\n");
  assert.ok(buildConcatArgs({ listFile: 'list.txt', out: 'out.mp4' }).includes('concat'));
  assert.deepEqual(buildMuteArgs({ input: 'in.mp4', out: 'out.mp4' }), [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', 'in.mp4', '-c:v', 'copy', '-an', 'out.mp4',
  ]);
  assert.equal(buildResizeFilter({ width: 640 }), 'scale=640:-2:flags=lanczos');
  assert.equal(buildResizeFilter({ height: 360 }), 'scale=-2:360:flags=lanczos');
  assert.throws(() => buildResizeFilter({}));
  const pngArgs = buildResizeArgs({ input: 'in.png', out: 'out.png', filter: 'scale=10:-2:flags=lanczos' });
  assert.ok(pngArgs.includes('-frames:v') && pngArgs.includes('1'));
  const mp4Args = buildResizeArgs({ input: 'in.mp4', out: 'out.mp4', filter: 'scale=10:-2:flags=lanczos' });
  assert.ok(mp4Args.includes('libx264'));
  assert.throws(() => buildWaveformArgs({ input: 'in.wav', out: 'w.png', color: 'green' }));
  assert.match(buildWaveformArgs({ input: 'in.wav', out: 'w.png', color: 'abc123' }).join(' '), /showwavespic=s=1200x300:colors=#abc123/);
  assert.deepEqual(buildLoopArgs({ input: 'in.mp4', out: 'out.mp4', times: 3 }), [
    '-hide_banner', '-loglevel', 'error', '-y', '-stream_loop', '2', '-i', 'in.mp4', '-c', 'copy', 'out.mp4',
  ]);
  assert.equal(atempoChain(2), 'atempo=2');
  assert.equal(atempoChain(4), 'atempo=2,atempo=2');
  assert.equal(atempoChain(0.25), 'atempo=0.5,atempo=0.5');
  const speedAudio = buildSpeedArgs({ input: 'a.mp3', out: 'out.mp3', factor: 1.5, isVideo: false });
  assert.ok(speedAudio.includes('-vn') && speedAudio.join(' ').includes('atempo=1.5'));
  const speedVideo = buildSpeedArgs({ input: 'in.mp4', out: 'out.mp4', factor: 2, hasAudio: false });
  assert.ok(speedVideo.includes('setpts=PTS/2'));
  assert.ok(!speedVideo.includes('-af'));
  const burn = buildBurnSubsArgs({ input: 'in.mp4', subs: 's.srt', out: 'out.mp4' });
  assert.ok(burn.join(' ').includes('subtitles='));
  assert.ok(burn.includes('copy'));
  assert.equal(buildImgConvertArgs({ input: 'in.png', out: 'out.png' }).some((x) => x === '-quality'), false);
  assert.ok(buildImgConvertArgs({ input: 'in.png', out: 'out.jpg' }).includes('-q:v'));
  assert.ok(buildImgConvertArgs({ input: 'in.png', out: 'out.webp' }).includes('-quality'));
});

test('extractaudio selects codecs and optional bitrate', () => {
  const wav = buildExtractArgs({ input: 'in.mp4', out: 'out.wav', format: 'wav' });
  assert.ok(wav.includes('pcm_s16le') && !wav.includes('-b:a'));
  const mp3 = buildExtractArgs({ input: 'in.mp4', out: 'out.mp3', format: 'mp3' });
  assert.ok(mp3.includes('libmp3lame') && mp3.includes('192k'));
  const custom = buildExtractArgs({ input: 'in.mp4', out: 'out.mp3', format: 'mp3', bitrate: '96k' });
  assert.ok(custom.includes('libmp3lame') && custom.includes('96k'));
  assert.throws(() => buildExtractArgs({ input: 'in.mp4', out: 'out.xyz', format: 'xyz' }));
});

test('summarizeProbe extracts format, video and audio info', () => {
  const raw = {
    format: { format_name: 'mov,mp4', duration: '12.5', size: '2048', bit_rate: '123456' },
    streams: [
      { codec_type: 'video', codec_name: 'h264', width: 1080, height: 1920, r_frame_rate: '30/1', pix_fmt: 'yuv420p' },
      { codec_type: 'audio', codec_name: 'aac', sample_rate: '48000', channels: 2 },
    ],
  };
  assert.deepEqual(summarizeProbe(raw, 'x.mp4'), {
    file: 'x.mp4', format: 'mov,mp4', duration: 12.5, size: 2048, bitRate: 123456,
    video: { codec: 'h264', width: 1080, height: 1920, fps: '30/1', pixelFormat: 'yuv420p' },
    audio: { codec: 'aac', sampleRate: 48000, channels: 2 },
  });
  const noAudio = summarizeProbe({ format: {}, streams: [] }, 'empty');
  assert.equal(noAudio.video, null);
  assert.equal(noAudio.audio, null);
});

test('srt2txt extracts clean text from SRT and VTT', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,500\n<b>Hello</b> world\n\n2\n00:00:03,000 --> 00:00:04,000\nSecond line\n';
  assert.equal(subsToText(srt), 'Hello world\nSecond line');
  assert.equal(subsToText(srt, { inline: true }), 'Hello world Second line');
  assert.equal(subsToText(srt, { inline: true, timestamps: true }), '[0:01] Hello world [0:03] Second line');
  const vtt = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<i>Hi</i>\n';
  assert.equal(subsToText(vtt), 'Hi');
  assert.throws(() => subsToText('no cues'));
});

test('srtmerge shifts second file after first without overlap', () => {
  const a = '1\n00:00:00,000 --> 00:00:01,000\nA1\n\n2\n00:00:01,500 --> 00:00:02,000\nA2\n';
  const b = '1\n00:00:00,000 --> 00:00:00,500\nB1\n';
  const cues = mergeSubtitles([a, b], { gap: 0.5 });
  assert.equal(cues.length, 3);
  assert.equal(cues[2].start, 2.5);
  assert.equal(cues[2].end, 3.0);
  assert.throws(() => mergeSubtitles(['nope']));
});

test('bitrate calculates target video bitrate and estimates file size', () => {
  const r = calcTargetBitrate({ durationSec: 90, targetBytes: 700_000_000, audioKbps: 128 });
  assert.equal(r.totalKbps, 62222.22);
  assert.equal(r.videoKbps, 62094);
  assert.throws(() => calcTargetBitrate({ durationSec: 1, targetBytes: 1000, audioKbps: 128 }));
  assert.throws(() => calcTargetBitrate({ durationSec: 0, targetBytes: 1000 }));
  const size = estimateSize({ durationSec: 100, videoKbps: 1000, audioKbps: 128 });
  assert.equal(size.bytes, 14_100_000);
  assert.match(size.human, /MiB/);
  assert.equal(runBin('bitrate', ['--duration', '90s', '--size', '700MB']).status, 0);
  assert.equal(runBin('bitrate', ['--duration', '2m', '--video', '2500']).status, 0);
});

test('new media tools run end-to-end with ffmpeg', { skip: !hasFfmpeg && 'ffmpeg/ffprobe not installed' }, () => {
  const dir = tempDir();
  try {
    const input = path.join(dir, 'in.mp4');
    const gen = spawnSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'lavfi', '-i', 'testsrc=duration=2:size=160x90:rate=10',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', input,
    ], { encoding: 'utf8' });
    assert.equal(gen.status, 0, gen.stderr);

    const probe = runBin('mediaprobe', [input, '--json']);
    assert.equal(probe.status, 0, probe.stderr);
    const info = JSON.parse(probe.stdout);
    assert.equal(info.video.width, 160);
    assert.equal(info.video.height, 90);
    assert.equal(info.audio.codec, 'aac');
    assert.ok(Math.abs(info.duration - 2) < 0.3);

    const frame = path.join(dir, 'frame.jpg');
    assert.equal(runBin('framegrab', [input, '--time', '0.5', '--out', frame]).status, 0);
    assert.ok(fs.statSync(frame).size > 0);
    const png = path.join(dir, 'frame.png');
    assert.equal(runBin('imgconvert', [frame, '--format', 'png', '--out', png]).status, 0);
    assert.ok(fs.statSync(png).size > 0);

    const gif = path.join(dir, 'out.gif');
    assert.equal(runBin('gif', [input, '--duration', '0.5', '--fps', '5', '--width', '80', '--out', gif]).status, 0);
    assert.ok(fs.statSync(gif).size > 0);

    const wav = path.join(dir, 'audio.wav');
    assert.equal(runBin('extractaudio', [input, '--format', 'wav', '--out', wav]).status, 0);
    assert.ok(fs.statSync(wav).size > 0);

    const muted = path.join(dir, 'muted.mp4');
    assert.equal(runBin('mute', [input, '--out', muted]).status, 0);
    const mutedProbe = JSON.parse(runBin('mediaprobe', [muted, '--json']).stdout);
    assert.equal(mutedProbe.audio, null);

    const clip1 = path.join(dir, 'clip1.mp4');
    const clip2 = path.join(dir, 'clip2.mp4');
    assert.equal(runBin('trimclip', [input, '--start', '0.2', '--duration', '0.6', '--out', clip1]).status, 0);
    assert.equal(runBin('trimclip', [input, '--start', '0.8', '--duration', '0.6', '--out', clip2]).status, 0);
    const joined = path.join(dir, 'joined.mp4');
    assert.equal(runBin('concat', ['--out', joined, clip1, clip2]).status, 0);
    assert.ok(JSON.parse(runBin('mediaprobe', [joined, '--json']).stdout).duration > 0.8);

    const small = path.join(dir, 'small.mp4');
    assert.equal(runBin('resize', [input, '--width', '80', '--out', small]).status, 0);
    assert.equal(JSON.parse(runBin('mediaprobe', [small, '--json']).stdout).video.width, 80);

    const wave = path.join(dir, 'wave.png');
    assert.equal(runBin('waveform', [wav, '--width', '200', '--height', '60', '--out', wave]).status, 0);
    assert.ok(fs.statSync(wave).size > 0);

    const looped = path.join(dir, 'looped.mp4');
    assert.equal(runBin('loopclip', [clip1, '--times', '2', '--out', looped]).status, 0);
    assert.ok(JSON.parse(runBin('mediaprobe', [looped, '--json']).stdout).duration > 1.0);

    const fast = path.join(dir, 'fast.mp4');
    assert.equal(runBin('speed', [clip1, '--factor', '2', '--out', fast]).status, 0);
    const fastDuration = JSON.parse(runBin('mediaprobe', [fast, '--json']).stdout).duration;
    assert.ok(fastDuration > 0.15 && fastDuration < 0.6);

    if (hasSubsFilter) {
      const subs = path.join(dir, 'subs.srt');
      fs.writeFileSync(subs, '1\n00:00:00,000 --> 00:00:01,500\nHello\n');
      const burned = path.join(dir, 'burned.mp4');
      const res = runBin('burnsubs', [input, subs, '--out', burned]);
      assert.equal(res.status, 0, res.stderr);
      assert.ok(fs.statSync(burned).size > 0);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
