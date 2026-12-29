import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLoudnormJson, buildPass1Args, buildPass2Args, audioCodecArgs, normOpts,
} from '../src/tools/loudnorm.js';

const STDERR = `[Parsed_loudnorm_0 @ 0x55] 
{
	"input_i" : "-22.34",
	"input_tp" : "-3.10",
	"input_lra" : "5.20",
	"input_thresh" : "-32.50",
	"output_i" : "-14.02",
	"output_tp" : "-1.00",
	"output_lra" : "5.20",
	"output_thresh" : "-24.10",
	"normalization_type" : "dynamic",
	"target_offset" : "0.02"
}
`;

test('parseLoudnormJson extracts the last valid json block', () => {
  const m = parseLoudnormJson(STDERR);
  assert.equal(m.input_i, '-22.34');
  assert.equal(m.target_offset, '0.02');
  assert.throws(() => parseLoudnormJson('no json here'));
});

test('buildPass1Args uses loudnorm analysis settings', () => {
  const args = buildPass1Args('in.mp4', { target: -14, tp: -1, lra: 11 });
  const af = args[args.indexOf('-af') + 1];
  assert.equal(af, 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json');
  assert.deepEqual(args.slice(-3), ['-f', 'null', '-']);
});

test('buildPass2Args copies video and encodes aac for mp4', () => {
  const m = parseLoudnormJson(STDERR);
  const args = buildPass2Args('in.mp4', 'out.mp4', normOpts(), m);
  const af = args[args.indexOf('-af') + 1];
  assert.match(af, /measured_I=-22\.34/);
  assert.match(af, /measured_TP=-3\.10/);
  assert.match(af, /offset=0\.02/);
  assert.match(af, /linear=true/);
  assert.ok(args.includes('-c:v'));
  assert.equal(args[args.indexOf('-c:v') + 1], 'copy');
  assert.equal(args[args.length - 1], 'out.mp4');
});

test('buildPass2Args outputs wav audio without video codec', () => {
  const m = parseLoudnormJson(STDERR);
  const args = buildPass2Args('in.wav', 'out.wav', normOpts(), m);
  assert.ok(!args.includes('-c:v'));
  assert.equal(args[args.indexOf('-c:a') + 1], 'pcm_s16le');
  assert.equal(audioCodecArgs('.mp3')[0], '-c:a');
  assert.equal(audioCodecArgs('.mp3')[1], 'libmp3lame');
  assert.throws(() => buildPass2Args('in.mp4', 'out.xyz', normOpts(), m));
});
