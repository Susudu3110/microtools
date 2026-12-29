import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin');
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;

function runBin(name, args, opts = {}) {
  return spawnSync(process.execPath, [path.join(BIN, `${name}.js`), ...args], { encoding: 'utf8', ...opts });
}

test('media pipeline works end-to-end with real ffmpeg files', { skip: !hasFfmpeg && 'ffmpeg/ffprobe not installed' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'microtools-int-'));
  try {
    const input = path.join(dir, 'in.mp4');
    const gen = spawnSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'lavfi', '-i', 'testsrc=duration=6:size=320x180:rate=10',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', input,
    ], { encoding: 'utf8' });
    assert.equal(gen.status, 0, gen.stderr);

    // cropfit → 9:16 at 180 wide => 180x320
    const cropOut = path.join(dir, 'vertical.mp4');
    let res = runBin('cropfit', [input, '--to', '9:16', '--width', '180', '--out', cropOut]);
    assert.equal(res.status, 0, res.stderr);
    const probe = spawnSync('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', cropOut,
    ], { encoding: 'utf8' });
    assert.equal(probe.stdout.trim(), '180x320');

    // contactsheet
    const sheet = path.join(dir, 'sheet.jpg');
    res = runBin('contactsheet', [input, '--out', sheet, '--every', '1', '--cols', '3', '--rows', '2', '--width', '160']);
    assert.equal(res.status, 0, res.stderr);
    assert.ok(fs.statSync(sheet).size > 1000);

    // loudnorm --check --json (tone is loud, but it must produce numbers)
    res = runBin('loudnorm', [input, '--check', '--json']);
    assert.equal(res.status, 0, res.stderr);
    const metrics = JSON.parse(res.stdout);
    assert.ok(Number.isFinite(Number(metrics.input_i)));

    // stripmeta
    const clean = path.join(dir, 'clean.mp4');
    res = runBin('stripmeta', [input, '--out', clean]);
    assert.equal(res.status, 0, res.stderr);
    assert.ok(fs.existsSync(clean));

    // deadair --json
    res = runBin('deadair', [input, '--json']);
    assert.equal(res.status, 0, res.stderr);
    const silence = JSON.parse(res.stdout);
    assert.ok(Array.isArray(silence.silences));

    // safezone
    const svg = path.join(dir, 'overlay.svg');
    res = runBin('safezone', ['--preset', 'shorts', '--out', svg]);
    assert.equal(res.status, 0, res.stderr);
    assert.match(fs.readFileSync(svg, 'utf8'), /SAFE AREA/);

    // srtkit + chapters
    const cues = ['1', '00:00:00,000 --> 00:00:04,000', 'Welcome to the video', ''];
    for (let i = 1; i <= 6; i++) {
      const a = i * 20;
      const fmt = (s) => `00:0${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')},000`;
      cues.push(`${i + 1}`, `${fmt(a)} --> ${fmt(a + 4)}`, `Topic number ${i} here`, '');
    }
    const srt = path.join(dir, 'captions.srt');
    fs.writeFileSync(srt, cues.join('\n'));
    res = runBin('srtkit', ['stats', srt, '--json']);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(JSON.parse(res.stdout).cues, 7);
    res = runBin('chapters', [srt, '--every', '40', '--format', 'json']);
    assert.equal(res.status, 0, res.stderr);
    const ch = JSON.parse(res.stdout);
    assert.ok(ch.length >= 3);
    assert.equal(ch[0].time, '0:00');

    // words2caps
    const words = [
      { word: 'Hello', start: 0, end: 0.4 },
      { word: 'there', start: 0.45, end: 0.9 },
      { word: 'general', start: 2.0, end: 2.4 },
    ];
    const wf = path.join(dir, 'words.json');
    fs.writeFileSync(wf, JSON.stringify(words));
    res = runBin('words2caps', [wf, '--format', 'srt']);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /Hello there\n/);
    assert.match(res.stdout, /general/);

    // envdoc --check and --write
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src', 'app.js'), 'const k = process.env.MY_SECRET;\n');
    fs.writeFileSync(path.join(dir, '.env.example'), 'OTHER=\n');
    res = runBin('envdoc', [dir, '--check']);
    assert.equal(res.status, 1);
    assert.match(res.stdout, /MY_SECRET/);
    res = runBin('envdoc', [dir, '--write']);
    assert.equal(res.status, 0, res.stderr);
    res = runBin('envdoc', [dir, '--check']);
    assert.equal(res.status, 0, res.stderr);

    // todo2issue
    fs.writeFileSync(path.join(dir, 'src', 'app.js'), '// TODO(alice): add tests\nconst k = process.env.MY_SECRET;\n');
    res = runBin('todo2issue', [dir, '--markdown']);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /add tests/);

    // contrast failing threshold should exit 2
    res = runBin('contrast', ['#cccccc', '#ffffff']);
    assert.equal(res.status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
