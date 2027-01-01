# microtools

**100 tiny, zero-dependency CLI tools for video creators, developers and everyday terminal work.** One install, no bloat, no telemetry, no config files.

Built for the "I just need to do this one thing right now" moments: shift subtitles, turn word timings into captions, make a contact sheet, hit -14 LUFS, strip EXIF, crop to 9:16, sync `.env.example`, turn TODOs into issues, check color contrast, find dead air, draw platform safe zones, convert JSON/CSV, clean text, generate docs, inspect files, and much more.

```bash
curl -fsSL https://raw.githubusercontent.com/Susudu3110/microtools/main/install.sh | sh
microtools list                   # see all 100 tools
microtools srtkit --help          # per-tool help
```

Or on macOS with Homebrew:

```bash
brew install Susudu3110/tap/microtools
```

Every tool is plain Node.js (>= 18) with no runtime dependencies. No package manager required — you can also clone the repo and run `node bin/<tool>.js` directly.

## Tools

Run any tool with `--help` for the full option list. Tools marked **ffmpeg** need `ffmpeg`/`ffprobe` on your PATH; everything else works with Node alone.

### Video & audio (25)

| Tool | What it does | Needs |
|---|---|---|
| [`srtkit`](#srtkit) | Shift, retime, clean, convert and measure SRT/VTT subtitles | — |
| [`words2caps`](#words2caps) | Turn word-level timings into readable caption lines | — |
| [`contactsheet`](#contactsheet) | Build a labelled contact sheet from any video | ffmpeg |
| [`loudnorm`](#loudnorm) | Measure and normalize audio loudness to -14 LUFS | ffmpeg |
| [`stripmeta`](#stripmeta) | Remove EXIF/GPS/encoder metadata from media files | ffmpeg |
| [`cropfit`](#cropfit) | Crop or pad media to 9:16, 1:1, 16:9 or any ratio | ffmpeg |
| [`deadair`](#deadair) | Detect silent gaps and output an ffmpeg filter | ffmpeg |
| [`safezone`](#safezone) | Generate SVG safe-zone overlays for Shorts, TikTok and Reels | — |
| [`chapters`](#chapters) | Generate YouTube chapters from subtitles or word timings | — |
| `framegrab` | Extract a single frame from a video at a timestamp | ffmpeg |
| `gif` | Convert a clip from a video into an optimized GIF | ffmpeg |
| `trimclip` | Trim audio or video to a start/end range or duration | ffmpeg |
| `concat` | Join media files with the same codecs | ffmpeg |
| `extractaudio` | Extract the audio track from a video | ffmpeg |
| `mute` | Remove the audio track from a video without re-encoding | ffmpeg |
| `resize` | Scale a video or image while keeping aspect ratio | ffmpeg |
| `waveform` | Render an audio waveform PNG from a media file | ffmpeg |
| `loopclip` | Repeat a video or audio clip N times | ffmpeg |
| `speed` | Change the playback speed of audio or video | ffmpeg |
| `burnsubs` | Burn an SRT/VTT subtitle file into a video | ffmpeg |
| `mediaprobe` | Show duration, resolution, codecs and bitrate | ffprobe |
| `imgconvert` | Convert images between formats with ffmpeg | ffmpeg |
| `srt2txt` | Extract plain text from SRT or VTT subtitles | — |
| `srtmerge` | Concatenate subtitle files onto one timeline | — |
| `bitrate` | Calculate video bitrate for a target size or estimate file size | — |

### Data & encoding (23)

| Tool | What it does | Needs |
|---|---|---|
| `jsonfmt` | Format or minify JSON and report parse errors | — |
| `jsonget` | Read a value from JSON with a path like `users[0].name` | — |
| `jsonkeys` | List or summarize keys in a JSON document | — |
| `json2csv` | Convert a JSON array of objects to CSV | — |
| `csv2json` | Convert CSV rows to JSON objects or arrays | — |
| `csv2md` | Render CSV data as a Markdown table | — |
| `jsonl` | Inspect, filter, format and convert JSON Lines | — |
| `jsonmerge` | Deep-merge JSON files, later values win | — |
| `jsondiff` | Show added, removed and changed paths between JSON files | — |
| `csvstats` | Summarize numeric columns, empties and unique values in CSV | — |
| `b64` | Base64 encode or decode files, text or stdin | — |
| `urlcode` | Percent-encode or decode URL text | — |
| `htmlcode` | Escape or unescape HTML entities | — |
| `hexcode` | Convert text to hexadecimal bytes and back | — |
| `numbase` | Convert integers between binary, octal, decimal and hex | — |
| `roman` | Convert between Roman numerals and numbers | — |
| `tstamp` | Parse and convert timestamps and dates | — |
| `duration` | Convert human durations to seconds and back | — |
| `colorconv` | Convert colors between hex, RGB and HSL | — |
| `crc32` | Compute CRC-32 checksums of files or stdin | — |
| `hashsum` | Hash files or stdin with sha256/sha1/md5/sha512 | — |
| `numwords` | Convert an integer into English words | — |
| `charinfo` | Inspect Unicode code points, UTF-8 bytes and entities | — |

### Text (16)

| Tool | What it does | Needs |
|---|---|---|
| `slug` | Turn text into URL-safe slugs | — |
| `textcase` | Convert text between camel, snake, kebab, title and other cases | — |
| `trimtext` | Trim whitespace, trailing spaces or blank lines | — |
| `dedupe` | Remove duplicate lines while keeping the first occurrence | — |
| `sortlines` | Sort lines alphabetically, numerically or by length | — |
| `wrap` | Wrap long lines to a maximum width | — |
| `unwrap` | Join wrapped lines into paragraphs | — |
| `indent` | Indent or dedent lines of text | — |
| `tabs` | Convert spaces to tabs or tabs to spaces | — |
| `stripansi` | Strip ANSI color and cursor escape codes from text | — |
| `lorem` | Generate lorem ipsum placeholder words and paragraphs | — |
| `wordfreq` | Count word frequencies in text | — |
| `wordcount` | Count words, lines, characters and reading time | — |
| `reverse` | Reverse lines, characters or words | — |
| `findemails` | Extract email addresses from text or files | — |
| `findurls` | Extract URLs from text or files | — |

### Web & development (12)

| Tool | What it does | Needs |
|---|---|---|
| `urlinfo` | Parse a URL into scheme, host, path, query and fragment | — |
| `ipcalc` | IPv4 CIDR network calculator | — |
| `httpstatus` | Explain an HTTP status code | — |
| `mime` | Look up the MIME type for a file extension | — |
| `semver` | Validate, compare, parse and bump semantic versions | — |
| `regex-test` | Test a regular expression against text | — |
| `regex-escape` | Escape regex metacharacters in text | — |
| `cron` | Explain a 5-field cron expression | — |
| `passgen` | Generate random passwords securely | — |
| `uuidgen` | Generate random UUID v4 values | — |
| `shuffle` | Randomly shuffle lines or pick a few | — |
| `commitlint` | Validate Conventional Commit messages | — |

### Docs & repository (10)

| Tool | What it does | Needs |
|---|---|---|
| [`envdoc`](#envdoc) | Find undocumented/unused env vars and sync `.env.example` | — |
| [`todo2issue`](#todo2issue) | Scan TODO/FIXME comments and file them as GitHub issues | — (`gh` for `--create`) |
| `mdtoc` | Generate a Markdown table of contents from headings | — |
| `mdlink` | List or check links in Markdown | — |
| `mdtable` | Align and format Markdown tables | — |
| `mdcount` | Count words, links and reading time in Markdown | — |
| `license` | Print a standard open-source license text | — |
| `gitignore` | Generate `.gitignore` files for common stacks | — |
| `editorconfig` | Generate a sensible `.editorconfig` file | — |
| `changelog` | Generate a Markdown changelog from git commits | — |

### Files & system (7)

| Tool | What it does | Needs |
|---|---|---|
| `tree` | Print a directory tree | — |
| `findbig` | Find the largest files under a directory | — |
| `findempty` | Find empty files and directories | — |
| `countfiles` | Count files by extension | — |
| `dupes` | Find duplicate files by content hash | — |
| `perms` | Explain chmod permission modes | — |
| `bytes` | Parse and humanize byte sizes | — |

### Utilities (7)

| Tool | What it does | Needs |
|---|---|---|
| [`contrast`](#contrast) | WCAG color-contrast checker with nearest-passing suggestions | — |
| `unitconv` | Convert lengths, weights, temperatures, data sizes and time | — |
| `percent` | Percentage, share and percent-change calculators | — |
| `tz` | Show a moment across IANA time zones | — |
| `luhn` | Validate numbers and generate Luhn check digits | — |
| `table` | Render JSON or CSV data as an ASCII table | — |
| `serve` | Minimal static file HTTP server | — |

### Quick examples

```bash
# video & audio
mediaprobe clip.mp4 --json
framegrab clip.mp4 --time 3.5 --out thumb.jpg
gif clip.mp4 --duration 4 --fps 12 --width 480 --out preview.gif
trimclip clip.mp4 --start 5 --duration 10 --out cut.mp4
concat --out joined.mp4 part1.mp4 part2.mp4
extractaudio clip.mp4 --format mp3 --out audio.mp3
mute clip.mp4 --out muted.mp4
resize clip.mp4 --width 720 --out small.mp4
waveform audio.wav --out wave.png
speed clip.mp4 --factor 1.5 --out fast.mp4
burnsubs clip.mp4 subs.srt --out captioned.mp4
bitrate --duration 5m --size 700MB

# data & encoding
jsonfmt data.json --minify --sort-keys
jsonget "users[0].email" < data.json
csv2json data.csv --typed
json2csv data.json
csv2md data.csv
curl -s api.example.com/items | jsonl --to-array
echo "hello" | b64
echo "hello" | hashsum
echo "hello" | crc32

# text
slug "Hello, World!"
textcase snake "helloWorld"
notes.txt | trimtext --trailing
sortlines file.txt --numeric --reverse
findemails README.md
findurls page.html

# web & dev
urlinfo "https://example.com/a?x=1#top"
ipcalc 192.168.1.10/24
cron "*/15 9-17 * * mon-fri"
passgen --length 24
uuidgen --count 3
semver bump 1.2.3 minor
commitlint < commit-msg.txt

# docs & repository
mdtoc < README.md
mdlink README.md --check
license mit --holder "Jane Doe"
gitignore node python > .gitignore
editorconfig --indent 2 > .editorconfig
changelog . --version v1.2.0

# files & utilities
tree . --depth 2
findbig ~/Downloads --count 10
dupes ~/Pictures
perms 4755
bytes 1.5GiB
unitconv 10 km --to mi
percent --change 100 125
tz --at 2027-01-01T12:00:00Z --to UTC,Asia/Kolkata
luhn --generate 7992739871
table < data.json
serve ./public --port 8080
```

## srtkit

Subtitle maintenance without opening an editor.

```bash
srtkit shift subs.srt --by 1.5              # delay all cues by 1.5 s (negative shifts too)
srtkit retime subs.srt --factor 1.05        # stretch timings by 5%
srtkit clean subs.srt --in-place            # strip <i>/{\an8}, tidy spaces, fix overlaps
srtkit to-vtt subs.srt > subs.vtt
srtkit stats subs.srt --json                # duration, chars/sec reading speed, longest cue
```

`clean` drops empty and inverted cues, removes duplicates, trims overlaps, and renumbers. Everything reads from a file or `-` (stdin).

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
# one-liner installer (installs all 101 commands into ~/.local/bin)
curl -fsSL https://raw.githubusercontent.com/Susudu3110/microtools/main/install.sh | sh

# custom prefix or version
PREFIX=/usr/local VERSION=v0.2.1 sh install.sh

# Homebrew (macOS)
brew install Susudu3110/tap/microtools

# from source, no install
git clone https://github.com/Susudu3110/microtools.git
cd microtools
node bin/srtkit.js --help

# direct release tarball
curl -fsSL https://github.com/Susudu3110/microtools/releases/download/v0.2.1/microtools-cli-0.2.1.tar.gz | tar -xz
```

## Development

```bash
node --test tests/*.test.js   # 138 tests, zero dependencies; ffmpeg tests auto-skip without ffmpeg
```

The codebase is small on purpose: `src/util.js` (arg parsing, timestamps, file walking, process runner), `src/csv.js` + `src/media.js` (shared helpers), one file per tool in `src/tools/`, thin wrappers in `bin/`, a single source of truth for the tool list in `src/manifest.js`, and grouped test files in `tests/`. See [CONTRIBUTING.md](CONTRIBUTING.md) for good first issues and PR expectations.

## License

[MIT](LICENSE) © Susudu3110
