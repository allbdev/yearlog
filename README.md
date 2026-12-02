# 📜 Yearlog

**Everyone's posting their music stats for the year. This is that, but for nerds.**

Yearlog turns your git history into a year in review you can share with your people. It counts every repo on your machine: side projects, client work, the private stuff nobody sees on your GitHub profile. GitLab, Bitbucket and self-hosted repos count too.

It's free and open source, and it runs on your machine. No accounts, no tokens, no network calls. Your code and history never leave your computer. Only the card you choose to post does.

## Run it

```bash
git clone <this-repo>
cd yearlog
npm install
npm run yearlog
```

It asks you:

1. **Which year** (defaults to this year in Nov/Dec, last year otherwise)
2. **Which folders hold your repos** (e.g. `~/code, ~/work`) — scanned up to 6 levels deep
3. **Which emails are yours** — every author email found is listed with its commit count; your global `git config` identity is pre-selected
4. **Name** to show on the report
5. **Hide repo names?** in the report

Then it writes `out/yearlog-<year>.html`, prints the link and opens it in your browser.

Requires Node 18+ and git.

## What you get

- Total commits, active days, longest streak, lines added/deleted, busiest day and month
- A year heatmap
- When you code: commits by hour and weekday
- Top languages and top repos
- Achievements (Night Owl, On Fire, Polyglot, Necromancer, Friday Deployer…)
- A share card with a **Download PNG** button. The card only shows totals: no repo names, no code.

## How counting works

- Reads `git log --all --no-merges` for the year in every repo found, across all local branches.
- Commits are **deduplicated by hash**, so a repo cloned twice counts once.
- Times use the **author's own local time** from the commit, so "3am" means 3am for you.
- Lockfiles, `node_modules/`, `dist/`, `build/`, `vendor/`, minified and generated files are left out of line counts (`src/languages.js`).
- Only commits that exist locally count. Pull/fetch your repos first if you want everything.

## Tips

- **Multiple identities?** Pick every email that's yours: work, personal, `@users.noreply.github.com`.
- **Scan is slow?** Point it at your code folders instead of your whole home folder.
- **Missing commits?** Run `git fetch --all` in the repo so `--all` sees remote branches.

## Add an achievement

Achievements live in `src/achievements.js`. Each one is a small object:

```js
{
  id: 'night-owl', emoji: '🦉', title: 'Night Owl',
  test: (s) => (s.nightShare >= 0.1 ? `${pct(s.nightShare)} of your commits landed between midnight and 5am.` : null),
}
```

`test` gets the stats object (see `src/stats.js`) and returns a description when unlocked, `null` otherwise. PRs welcome.

## Project layout

```
src/
  index.js         interactive flow (prompts → scan → collect → render)
  scan.js          finds .git folders
  collect.js       runs git log and parses it
  stats.js         turns commits into numbers
  achievements.js  badge rules
  languages.js     extension → language map, excluded paths
  render.js        self-contained HTML report + share card
```

## License

MIT
