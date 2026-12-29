# Recipes

Short, copy-paste workflows that chain `microtools` commands together. If you cloned the repo without installing globally, prefix each command with `node bin/<tool>.js` instead of `<tool>`.

## 1. Whisper words JSON → captions → YouTube chapters → upload checklist

Turn word-level timings into readable captions, generate YouTube-compliant chapters, and check the remaining upload steps.

```bash
# 1. Group word timings into readable SRT captions (tries bundled example)
words2caps examples/words.json \
  --format srt \
  --max-chars 32 \
  --max-dur 2.5 \
  --gap 0.6 \
  --sentence \
  --out captions.srt

# 2. Generate YouTube chapters from an SRT/VTT (uses bundled 112s sample)
#    Note: examples/words.json is only 4.5s, so use a longer transcript for chapters.
chapters examples/captions.srt --every 30 --strict --out chapters.txt

# 3. Also export a clean VTT copy for platforms that prefer WebVTT
srtkit to-vtt captions.srt > captions.vtt
```

Upload checklist:
- [ ] Review `captions.srt` (or `captions.vtt`) for names, jargon, and punctuation
- [ ] Run `srtkit stats captions.srt` to verify duration and reading speed
- [ ] Paste `chapters.txt` into the YouTube description (starts at `0:00`, at least 3 chapters, each >= 10s)
- [ ] Confirm loudness before upload with `loudnorm final.mp4 --check` (target around `-14` LUFS)

## 2. Raw camera clip → strip metadata → crop to 9:16 → normalize → contact sheet QC

Prep a raw clip for Shorts, TikTok, or Reels (requires `ffmpeg` and `ffprobe` on `PATH`).

```bash
# 1. Remove GPS, camera, and encoder metadata without re-encoding video/audio
stripmeta raw.mp4 --out clean.mp4

# 2. Reframe to 9:16 (keep faces near the upper third)
cropfit clean.mp4 --to 9:16 --focus-y 0.25 --width 1080 --out vertical.mp4

# 3. Normalize loudness to -14 LUFS (two-pass EBU R128)
loudnorm vertical.mp4 --target -14 --tp -1 --out ready.mp4

# 4. Build a visual QC grid (1 frame every 2 seconds, 4 columns)
contactsheet ready.mp4 --every 2 --cols 4 --width 320 --out qc-sheet.jpg
```

Tip: add `--dry-run` to `stripmeta` or `cropfit` first to inspect the exact `ffmpeg` command before running it.

## 3. Voiceover → detect dead air → tighter voice track

Find long pauses in a narration track and tighten them using the generated `ffmpeg` filter (requires `ffmpeg` and `ffprobe` on `PATH`).

```bash
# 1. Inspect silent gaps longer than 0.6s below -35 dB
deadair voice.wav --db -35 --min 0.6

# 2. Grab the matching silenceremove filter and apply it
FILTER="$(deadair voice.wav --db -35 --min 0.6 --filter)"
ffmpeg -i voice.wav -af "$FILTER" voice-tight.wav

# 3. Optional: normalize the tightened voiceover to -14 LUFS
loudnorm voice-tight.wav --target -14 --tp -1 --out voice-final.wav
```

## 4. Repo housekeeping in CI: `envdoc --check` + `todo2issue --markdown`

Fail CI when a new environment variable is missing from `.env.example`, and publish a Markdown checklist of open `TODO`/`FIXME` comments to the job summary.

```yaml
name: Housekeeping

on:
  pull_request:
  push:
    branches: [main]

jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Check .env.example is in sync
        run: npx microtools-cli envdoc . --check

      - name: Write TODO/FIXME report to job summary
        if: always()
        run: npx microtools-cli todo2issue . --markdown >> "$GITHUB_STEP_SUMMARY"
```

Run both locally before pushing:

```bash
envdoc . --check
todo2issue . --markdown
```
