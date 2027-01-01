# Contributing to microtools

Thanks for helping! This project is intentionally small, dependency-free, and easy to extend. Every tool is one file in `src/tools/`, a thin wrapper in `bin/`, and tests in `tests/`.

## Quick setup

```bash
git clone https://github.com/<you>/microtools.git
cd microtools
npm test           # no npm install needed — zero dependencies
```

Optional: install ffmpeg/ffprobe to run the media integration test. Without them, that test skips automatically.

## Good first issues

- **Add a new tool** — copy the shape of an existing one: pure helper functions + `export async function main(argv)` + help text + unit tests + a bin wrapper + README entry. The issue tracker has a template.
- **More `words2caps` input formats** — e.g. YouTube VTT `<00:00:01.000><c>` timings or LRC files.
- **`srtkit` extras** — e.g. split long cues, merge tiny cues, or export `.ass`.
- **`envdoc` language coverage** — e.g. Java `System.getenv`, Kotlin, Swift, Rust `std::env::var` variants, GitHub Actions `${{ env.* }}`.
- **`todo2issue` duplicate detection** — check existing issues with `gh issue list --search` before creating a new one.
- **Docs & examples** — short recipes, GIFs, or a `--help` polish pass.
- **Cross-platform testing** — Windows path handling in `src/util.js` and the ffmpeg wrappers.

If you want to build something bigger (a new tool or a breaking CLI change), open an issue first so we can agree on the shape.

## Coding conventions

- **Zero runtime dependencies.** Use Node's built-ins (`node:fs`, `node:child_process`, etc.). If a feature really needs ffmpeg, keep the argument-building in a pure exported function so it can be unit-tested.
- **Pure logic separate from I/O.** Export helpers like `parseSubs`, `chunkWords`, `computeFilter`, `buildArgs` and test them directly. `main(argv)` should stay a thin orchestration layer.
- **Errors are messages, not stacks.** Use `fail('...')` from `src/util.js`; bin wrappers print `err.message` and set the exit code.
- **Informational output goes to stderr** when stdout is the data (so pipes like `srtkit clean a.srt > b.srt` stay clean).
- **Help text is required.** Every tool needs a `--help` that fits on one screen and shows real examples.
- **Tests for every behaviour change.** Run `npm test`; all tests must pass on Node 18+.
- **No personal data, secrets, or hardcoded absolute paths.** Tools should work on any machine.

## Adding a tool — checklist

1. `src/tools/<name>.js` — exported helpers + `main(argv)` + `help()`
2. `bin/<name>.js` — shebang + `import { main }` + error handler (copy any existing bin)
3. Add `[name, 'One-line description']` to the right category in `src/manifest.js` (this drives the dispatcher, tests, and install script)
4. Add `"<name>": "bin/<name>.js"` to `"bin"` in `package.json`
5. Add tests for the helpers and CLI (add to the matching `tests/batch-*.test.js` or a new test file)
6. Add a tool-table row and an example to `README.md`

## Pull requests

- Keep one PR per tool or fix.
- Include a test that fails before your change and passes after.
- Note any new platform or ffmpeg requirement in the PR description.
- By contributing you agree your work is licensed under the MIT License.
