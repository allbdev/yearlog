# 📜 Yearlog

**Everyone's posting their music stats for the year. This is that, but for nerds.**

Yearlog turns your git history into a year in review you can share with your people. It counts every repo on your machine: side projects, client work, the private stuff nobody sees on your GitHub profile. GitLab, Bitbucket and self-hosted repos count too.

It's free and open source, and it runs on your machine. No accounts, no tokens, no network calls. Your code and history never leave your computer. Only the card you choose to post does.

## Before you start

You need:

| | Version | Check with | Get it |
|---|---|---|---|
| **Node.js** (comes with npm) | 18 or newer | `node -v` | [nodejs.org](https://nodejs.org) (LTS), or `brew install node`, `nvm install --lts`, `winget install OpenJS.NodeJS.LTS` |
| **Git** | any recent | `git --version` | [git-scm.com](https://git-scm.com/downloads) (preinstalled on most Macs and Linux) |
| **A browser** | any modern one | | The report is a single HTML file |

Works on macOS, Linux and Windows. No GitHub account needed.

## Run it

You don't need to fork anything to use it. Clone and run:

```bash
git clone https://github.com/allbdev/yearlog.git
cd yearlog
npm install
npm run yearlog
```

It asks you:

1. **Which year** (defaults to this year in Nov/Dec, last year otherwise)
2. **Which folders hold your repos** (e.g. `~/code, ~/work`, or `C:\Users\you\code` on Windows), scanned up to 6 levels deep
3. **Which emails are yours**: every author email found is listed with its commit count; your global `git config` identity is pre-selected
4. **Name** to show on the report
5. **Hide repo names?** in the report

Then it writes `out/yearlog-<year>.html` inside the yearlog folder, prints the link and opens it in your browser. Run it again any time; it overwrites that year's file. `out/` is git-ignored, so your report never ends up in a commit.

To get the latest version later: `git pull && npm install`.

## What you get

- Total commits, active days, longest streak, lines added/deleted, busiest day and month
- A year heatmap
- When you code: commits by hour and weekday
- Top languages and top repos
- Achievements (Night Owl, On Fire, Polyglot, Necromancer, Friday Deployer…)
- Share cards in three sizes: **square** 1080×1080 (Instagram post, X, LinkedIn, Threads, Bluesky), **story** 1080×1920 (Instagram/Facebook stories, TikTok) and **wide** 1920×1080. The cards only show totals: no repo names, no code.

## Sharing

The report has a button per network: Instagram post, Instagram story, X, LinkedIn, Threads and Bluesky.

- **On your phone** (open the HTML file there, e.g. AirDrop it or email it to yourself): the button opens the share sheet with the image attached, so you pick the app and post.
- **On a computer**: no network lets a website attach an image to a post through a link. So the button saves the right-sized PNG, copies a ready-made caption and opens the network's post composer. Paste the caption, attach the PNG, post. Instagram has no web composer, so for Instagram you send the PNG to your phone and post from the app.

Nothing is uploaded by Yearlog. Opening a composer only sends the caption text you see, and only when you click.

## How counting works

- Reads `git log --all` for the year in every repo found, across all local branches.
- **Merge commits count**, like on GitHub (merging a PR is work too). They add no lines, and they're left out of message-based stats such as The Fixer.
- Commits are **deduplicated by hash**, so a repo cloned twice counts once.
- Times use the **author's own local time** from the commit, so "3am" means 3am for you.
- Lockfiles, `node_modules/`, `dist/`, `build/`, `vendor/`, minified and generated files are left out of line counts (`src/languages.js`).
- Only commits that exist locally count. Pull/fetch your repos first if you want everything.

## Tips

- **Multiple identities?** Pick every email that's yours: work, personal, `@users.noreply.github.com`.
- **Scan is slow?** Point it at your code folders instead of your whole home folder.
- **Missing commits?** Run `git fetch --all` in the repo so `--all` sees remote branches.
- **`npm install` or `npm run yearlog` fails right away?** Your Node may be older than 18. Check `node -v` and upgrade.
- **Browser didn't open?** Copy the `file://` link it prints into your browser.

## Add an achievement

Achievements live in `src/achievements.js`. Each one is a small object:

```js
{
  id: 'night-owl', emoji: '🦉', title: 'Night Owl',
  test: (s) => (s.nightShare >= 0.1 ? `${pct(s.nightShare)} of your commits landed between midnight and 5am.` : null),
}
```

`test` gets the stats object (see `src/stats.js`) and returns a description when unlocked, `null` otherwise.

## Contributing

PRs welcome: new achievements, languages, card layouts, bug fixes.

1. Fork [allbdev/yearlog](https://github.com/allbdev/yearlog) on GitHub, then clone your fork.
2. Make a branch: `git checkout -b feat/my-achievement`.
3. Run `npm run yearlog` against your own repos to check the report.
4. Open a pull request against `main`.

There is no build step and no test suite yet: plain Node ES modules, one dependency. Using an AI coding agent? Point it at [`AGENTS.md`](AGENTS.md).

## Project layout

```
src/
  index.js         interactive flow (prompts → scan → collect → render)
  scan.js          finds .git folders
  collect.js       runs git log and parses it
  stats.js         turns commits into numbers
  achievements.js  badge rules
  languages.js     extension → language map, excluded paths
  render.js        self-contained HTML report, share cards and share buttons
```

## License

[MIT](LICENSE)
