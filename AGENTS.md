# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Cursor, Copilot and others) working with Yearlog, either helping someone run it or changing its code. Humans: see [README.md](README.md).

## What this is

A local CLI that reads `git log` from every repo under the folders you give it and writes one self-contained HTML report (`out/yearlog-<year>.html`) with stats, achievements and share cards. Plain Node ES modules, Node 18+, one runtime dependency (`@inquirer/prompts`). No build step, no server, no network calls.

## Helping someone run it

1. Check the prerequisites: `node -v` (18 or newer) and `git --version`. If Node is missing or old, point them at https://nodejs.org (LTS) or their package manager. Don't install system software without asking.
2. Clone if needed: `git clone https://github.com/allbdev/yearlog.git && cd yearlog && npm install`. They do not need a fork to use it.
3. `npm run yearlog` is **interactive** (arrow keys, space to toggle emails). Most agent shells can't drive it. Ask the person to run it in their own terminal (in Claude Code: `! npm run yearlog`), and help them with the answers beforehand:
   - **Year**: defaults to the current year in Nov/Dec, otherwise last year.
   - **Folders**: their code folders (e.g. `~/code, ~/work`), not the whole home folder, or the scan is slow.
   - **Emails**: every address they've committed with (work, personal, `@users.noreply.github.com`). `git config --global user.email` is pre-selected.
4. Missing commits usually means the repos weren't fetched: `git fetch --all` in them, then rerun.

## Privacy rules (do not break these)

- The report contains repo names, commit counts and activity times from private and work repos. **Never upload, paste, commit or send `out/` or its contents anywhere** unless the person explicitly asks. `out/` is git-ignored; keep it that way.
- Don't add network calls, telemetry, analytics, remote fonts, CDNs or external images to the CLI or the report. The report must work offline from a `file://` URL.
- Share cards show totals only: no repo names, file paths, commit messages or code. Keep it that way when changing `shareCard()`.
- Share buttons may open a network's composer with the caption text, only on click. They never upload the image themselves.

## Code map

| File | Role |
|---|---|
| `src/index.js` | Interactive flow: prompts → scan → collect → stats → render → write file → open browser |
| `src/scan.js` | Walks folders for `.git` entries (depth 6, skips `node_modules`, `vendor`, dotfolders…) |
| `src/collect.js` | One `git log --all --numstat` per repo (merges kept and flagged `merge: true`), parsed in memory |
| `src/stats.js` | Commits → the `stats` object every other module reads |
| `src/achievements.js` | Badge rules: `{ id, emoji, title, test(stats) → string \| null }` |
| `src/languages.js` | Extension → language map, paths excluded from line counts |
| `src/render.js` | The whole HTML report as one template string: CSS, heatmap, charts, share cards (`FORMATS`, `shareCard()`), share button script |

## Conventions

- ES modules, no TypeScript, no bundler. Don't add dependencies without a strong reason; the report itself must stay dependency-free (inline CSS and JS only).
- Escape every user- or git-derived string with `esc()` before it goes into HTML or SVG.
- Dates and hours use the author's own local time from the commit (`%aI`), not the machine's timezone.
- Commits are deduplicated by hash. Keep that when touching collection or stats.
- Palette: fuchsia on dark grey. CSS variables live in `:root` in `render.js`; the SVG cards use the same hex values.
- Inline `<style>` inside an SVG applies to the whole page. Anything specific to one card (gradient ids) goes in an inline `style`/attribute, not in the SVG's `<style>`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/), e.g. `feat(report): …`, `fix(stats): …`.

## Checking a change

There is no test suite. To check report changes without the interactive flow, render with fake stats:

```js
// scratch.mjs: run with `node scratch.mjs`, then open the file in a browser
import { mkdirSync, writeFileSync } from 'node:fs';
import { renderHtml } from './src/render.js';

const byDay = { '2026-03-02': 4, '2026-03-03': 12, '2026-11-26': 39 };
const stats = {
  year: 2026, total: 2973, activeDays: 160, byDay,
  byMonth: Array(12).fill(10), byHour: Array(24).fill(5), byWeekday: [5, 40, 50, 45, 38, 30, 8],
  added: 1327863, deleted: 307854,
  languages: [{ name: 'TypeScript', lines: 900, share: 0.6 }],
  repos: [{ name: 'api', count: 900 }],
  longestStreak: { days: 28, start: '2026-03-13', end: '2026-04-09' },
  busiestDay: { date: '2026-11-26', count: 239 }, busiestMonth: 10, peakHour: 15,
};
const achievements = [{ emoji: '🔥', title: 'On Fire', description: '28 days in a row.' }];
mkdirSync('out', { recursive: true });
writeFileSync('out/scratch.html', renderHtml({ stats, achievements, name: 'Ada Lovelace', redact: false }));
```

Try long names, huge numbers and zero-commit edge cases, and check all three card formats (square, story, wide) and the PNG export. Delete the scratch file when done; don't commit it.
