# microtools

**12 tiny, zero-dependency CLI tools for video creators and developers.** One install, no bloat, no telemetry, no config files.

Built for the "I just need to do this one thing right now" moments: shift subtitles, turn word timings into captions, make a contact sheet, hit -14 LUFS, strip EXIF, crop to 9:16, sync `.env.example`, turn TODOs into issues, check color contrast, find dead air, draw platform safe zones, and generate YouTube chapters.

```bash
curl -fsSL https://raw.githubusercontent.com/Susudu3110/microtools/main/install.sh | sh
microtools list                   # see all tools
microtools srtkit --help          # per-tool help
```

Or on macOS with Homebrew:

```bash
brew install Susudu3110/tap/microtools
```

Every tool is plain Node.js (>= 18) with no runtime dependencies. No package manager required — you can also clone the repo and run `node bin/<tool>.js` directly.

## Tools

| Tool | What it does | Needs |
|---|---|---|
| [`srtkit`](#srtkit) | Shift, retime, split, clean, convert, and measure SRT/VTT subtitles | — |
| [`words2caps`](#words2caps) | Turn word-level timings (Whisper, Kokoro, etc.) into readable caption lines | — |
| [`contactsheet`](#contactsheet) | Build a labelled contact sheet from any video | ffmpeg |
| [`loudnorm`](#loudnorm) | Measure and normalize loudness to -14 LUFS (two-pass) | ffmpeg |
| [`stripmeta`](#stripmeta) | Remove EXIF/GPS/encoder metadata from images, audio, video | ffmpeg |
| [`cropfit`](#cropfit) | Crop or letterbox to 9:16, 1:1, 16:9, or any ratio | ffmpeg |
| [`envdoc`](#envdoc) | Find undocumented/unused env vars and sync `.env.example` | — |
| [`todo2issue`](#todo2issue) | Scan TODO/FIXME comments → report or GitHub issues | — (gh for `--create`) |
| [`contrast`](#contrast) | WCAG contrast checker with nearest-passing-color suggestions | — |
| [`deadair`](#deadair) | Detect silences and get an ffmpeg filter to squeeze them | ffmpeg |
| [`safezone`](#safezone) | Generate SVG overlays for Shorts/TikTok/Reels UI safe zones | — |
| [`chapters`](#chapters) | Generate valid YouTube chapters from SRT/VTT/word timings | — |

Run any tool with `--help` for the full option list.

## srtkit

Subtitle maintenance without opening an editor.

```bash
srtkit shift subs.srt --by 1.5              # delay all cues by 1.5 s (negative shifts too)
srtkit retime subs.srt --factor 1.05        # stretch timings by 5%
srtkit clean subs.srt --in-place            # strip <i>/{\an8}, tidy spaces, fix overlaps
srtkit split subs.srt --max-chars 42 --max-dur 3 > short.srt
srtkit to-vtt subs.srt > subs.vtt
srtkit stats subs.srt --json                # duration, chars/sec reading speed, longest cue
```

`clean` drops empty and inverted cues, removes duplicates, trims overlaps, and renumbers. Everything reads from a file or `-` (stdin).

`split` accepts either limit or both. It breaks plain text at spaces or line breaks and writes SRT. Each part gets a share of the original time proportional to its non-whitespace character count. For example, `go home` over three seconds becomes one second for `go` and two for `home` with `--max-chars 4`.

Words are never cut in half, so a single word can exceed a limit. If there aren't enough milliseconds for all the parts, the original cue stays intact. For styled subtitles, run `clean` first to remove tags.

## words2caps

Groups word timings into caption lines that actually fit a screen.

```bash
words2caps words.json --format srt --out captions.srt --max-chars 32 --max-dur 2.5 --gap 0.6
```

Accepts an array of `{word|text, start, end}`, `{words:[...]}`, or Whisper-style `{segments:[{words:[...]}]}`. Breaks lines on character count, duration, pauses, and optionally sentence punctuation (`--sentence`). Formats: `json`, `srt`, `vtt`, `text`.

## contactsheet

One image that shows the whole edit — perfect for quick visual QC.

```bash
contactsheet video.mp4 --every 2 --cols 4 --width 320 --out sheet.jpg
contactsheet video.mp4 --every 1 --cols 5 --timestamps   # burn timestamps (needs a font)
```

Rows are computed from video duration (capped at 12). Use `--rows`, `--font`, `--every`, `--cols`, `--width` to tune the grid.

## loudnorm

Two-pass EBU R128 loudness normalization around ffmpeg's `loudnorm`. Social platforms target roughly -14 LUFS.

```bash
loudnorm video.mp4 --check                 # just show LUFS, true peak, LRA
loudnorm video.mp4 --check --json
loudnorm video.mp4 --out video.final.mp4 --target -14 --tp -1
loudnorm voice.wav --out voice.final.wav   # audio-only outputs supported
```

Video is copied (`-c:v copy`), audio is re-encoded; `.wav`, `.mp3`, `.flac`, `.ogg/.opus` outputs use the right codec automatically.

## stripmeta

Privacy first: remove GPS, camera, author, and encoder metadata before publishing.

```bash
stripmeta photo.jpg                        # → photo.clean.jpg
stripmeta *.jpg --out-dir clean/
stripmeta clip.mp4 --out clip.clean.mp4    # remuxed, no re-encode
stripmeta photo.jpg --dry-run
```

Supports common image (`jpg`, `png`, `webp`, `tiff`, `bmp`), audio (`mp3`, `wav`, `flac`, `m4a`, `ogg`, `opus`, `aac`) and video (`mp4`, `mov`, `mkv`, `webm`, `avi`, `m4v`) formats.

## cropfit

Reframe anything for the platform it's going to.

```bash
cropfit clip.mp4 --to 9:16 --width 1080              # center crop for Shorts/TikTok
cropfit clip.mp4 --to 9:16 --focus-y 0.25            # keep faces near the top of the crop
cropfit thumb.png --to 1:1 --width 1080
cropfit wide.mp4 --to 9:16 --fit contain --canvas 1080x1920   # letterbox instead of crop
```

`--focus-x` / `--focus-y` (0–1) control which part survives the crop. Cover mode outputs exact target dimensions; `--dry-run` prints the ffmpeg command.

## envdoc

Never ship a `.env.example` that's missing the one variable everyone needs.

```bash
envdoc .                                   # report undocumented and unused variables
envdoc . --write                           # append missing keys with "Used in:" comments
envdoc . --check                           # exit 1 if anything is undocumented (CI)
envdoc . --exclude CI,VITE_* --json
```

Understands `process.env` / `import.meta.env` / `Bun.env` (JS/TS), `os.environ` / `os.getenv` (Python), `os.Getenv` (Go), `ENV[...]` (Ruby), `env::var` (Rust), `getenv` / `$_ENV` (PHP), and `$VAR` in shell scripts. Skips `node_modules`, `.git`, `dist`, `build`, and friends.

## todo2issue

Turn the backlog hidden in your comments into something visible.

```bash
todo2issue .                               # plain list: path:line TAG (owner) text
todo2issue . --markdown                    # GitHub checklist with counts
todo2issue . --table                       # markdown table
todo2issue . --json
todo2issue . --create --repo me/proj --label todo        # dry-run: prints gh commands
todo2issue . --create --repo me/proj --label todo --yes  # actually creates issues via gh
```

Recognizes `TODO`, `FIXME`, `HACK`, `XXX`, plus inline owners (`TODO(alice): …` or trailing `(owner: bob)`), and limits with `--limit N`.

## contrast

Check text colors against WCAG thresholds and get a passing color instead of guessing.

```bash
contrast "#777777" "#ffffff"
contrast "#fff" "#1e293b" --fix              # suggest nearest passing foreground
contrast --pair "#fff,#000" --pair "#999,#fff" --json
```

Reports AA/AAA for normal text, large text, and UI components. Exits `2` when normal-text AA fails, so it can gate a CI check.

## deadair

Find silent gaps in a voiceover or video, then tighten the edit.

```bash
deadair voice.wav --db -35 --min 0.5
deadair voice.wav --json
deadair voice.wav --db -35 --min 0.6 --filter
# → silenceremove=...  (paste into: ffmpeg -i in.wav -af "<filter>" out.wav)
```

Reports each gap with start, end, and duration, plus total and percentage of the file that is silent.

## safezone

An SVG overlay showing where platform UI covers your video, so captions and key visuals stay visible.

```bash
safezone --preset shorts                     # → safezone-shorts.svg
safezone --preset tiktok --out tiktok.svg
safezone --preset reels --json               # print insets/canvas numbers
safezone --size 1080x1920 --top 120 --bottom 400 --right 160 --out custom.svg
```

Presets (`shorts`, `tiktok`, `reels`) define top/bottom/right UI insets on a 1080×1920 canvas; the green dashed rectangle is the area that stays clear. Drop the SVG over your frame in Figma, Canva, Photoshop, or ffmpeg.

## chapters

YouTube chapters that follow the platform's rules, generated from your subtitles.

```bash
chapters captions.srt --every 60
chapters captions.srt --count 5 --intro "Cold open"
chapters captions.srt --labels "Intro,The setup,The twist,What it means,Outro" --format markdown
chapters words.json --every 45 --format json
```

Rules enforced: first chapter at `0:00`, at least 3 chapters, every chapter ≥ 10 seconds (`--min`). Boundaries snap to real cue starts. Chapter titles come from the first words of the cue at each boundary (or your `--labels`). `--strict` exits `1` if any rule is violated.

## Install options

```bash
# one-liner installer (installs all 13 commands into ~/.local/bin)
curl -fsSL https://raw.githubusercontent.com/Susudu3110/microtools/main/install.sh | sh

# custom prefix or version
PREFIX=/usr/local VERSION=v0.1.0 sh install.sh

# Homebrew (macOS)
brew install Susudu3110/tap/microtools

# from source, no install
git clone https://github.com/Susudu3110/microtools.git
cd microtools
node bin/srtkit.js --help

# direct release tarball
curl -fsSL https://github.com/Susudu3110/microtools/releases/download/v0.1.0/microtools-cli-0.1.0.tar.gz | tar -xz
```

## Development

```bash
node --test tests/*.test.js   # 58 tests, zero dependencies; ffmpeg test auto-skips without ffmpeg
```

The codebase is small on purpose: `src/util.js` (arg parsing, timestamps, file walking, process runner), one file per tool in `src/tools/`, thin wrappers in `bin/`, and a matching test file in `tests/`. See [CONTRIBUTING.md](CONTRIBUTING.md) for good first issues and PR expectations.

## License

[MIT](LICENSE) © Susudu3110
