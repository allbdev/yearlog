#!/usr/bin/env node
import os from 'node:os';
import path from 'node:path';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { input, checkbox, confirm, number } from '@inquirer/prompts';
import { findRepos } from './scan.js';
import { collectAll, globalIdentity } from './collect.js';
import { computeStats } from './stats.js';
import { unlock } from './achievements.js';
import { renderHtml } from './render.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const expandHome = (p) => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);
const status = (msg) => process.stdout.write(`\r\x1b[2K${msg}`);

function openInBrowser(file) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', file] : [file];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {
    /* printing the link is enough */
  }
}

async function main() {
  console.log('\n  📜  Yearlog: your year in code\n  Everything runs on your machine. Nothing is uploaded.\n');

  const now = new Date();
  const year = await number({
    message: 'Which year?',
    default: now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1,
    min: 2005,
    max: now.getFullYear(),
    required: true,
  });

  const rootsAnswer = await input({
    message: 'Which folders hold your repos? (comma-separated)',
    default: path.join(os.homedir()),
    validate: async (v) => {
      for (const p of v.split(',').map((s) => expandHome(s.trim())).filter(Boolean)) {
        try {
          if (!(await stat(p)).isDirectory()) return `${p} is not a folder`;
        } catch {
          return `${p} does not exist`;
        }
      }
      return true;
    },
  });
  const roots = rootsAnswer.split(',').map((s) => expandHome(s.trim())).filter(Boolean);

  status('🔎 Looking for git repos…');
  const repos = await findRepos(roots, { onProgress: (dirs, found) => status(`🔎 Looking for git repos… ${found} found (${dirs} folders checked)`) });
  status(`🔎 Found ${repos.length} repo${repos.length === 1 ? '' : 's'}.\n`);
  if (!repos.length) {
    console.log('No git repositories found there. Try a different folder.');
    return;
  }

  const repoData = await collectAll(repos, year, { onProgress: (d, t) => status(`📖 Reading history… ${d}/${t}`) });
  status('');

  // Count commits per email so you can pick yours.
  const emailCounts = new Map();
  const emailNames = new Map();
  const seen = new Set();
  for (const { commits } of repoData) {
    for (const c of commits) {
      if (seen.has(c.hash)) continue;
      seen.add(c.hash);
      emailCounts.set(c.email, (emailCounts.get(c.email) || 0) + 1);
      if (!emailNames.has(c.email)) emailNames.set(c.email, c.name);
    }
  }
  if (!emailCounts.size) {
    console.log(`No commits found in ${year}.`);
    return;
  }

  const me = await globalIdentity();
  const isMine = (email) => email === me.email || (me.name && emailNames.get(email)?.toLowerCase() === me.name.toLowerCase());
  const emails = [...emailCounts.entries()].sort((a, b) => (isMine(b[0]) - isMine(a[0])) || b[1] - a[1]);

  const chosen = await checkbox({
    message: 'Which emails are yours? (space to toggle, enter to confirm)',
    pageSize: 15,
    choices: emails.map(([email, count]) => ({
      name: `${email}  ${emailNames.get(email) ? `(${emailNames.get(email)})` : ''}  · ${count} commits`,
      value: email,
      checked: isMine(email),
    })),
    validate: (v) => (v.length ? true : 'Pick at least one email.'),
  });

  const defaultName = me.name || emailNames.get(chosen[0]) || '';
  const name = await input({ message: 'Name to show on your Yearlog:', default: defaultName });
  const redact = await confirm({ message: 'Hide repository names in the report?', default: false });

  // Your commits, deduped by hash (same repo cloned twice counts once).
  const mine = new Set(chosen);
  const unique = new Map();
  for (const { commits } of repoData) for (const c of commits) if (mine.has(c.email) && !unique.has(c.hash)) unique.set(c.hash, c);
  const commits = [...unique.values()];

  const stats = computeStats(commits, repoData, year);
  const achievements = unlock(stats);
  const html = renderHtml({ stats, achievements, name: name.trim(), redact });

  const outDir = path.join(ROOT, 'out');
  await mkdir(outDir, { recursive: true });
  const outFile = path.join(outDir, `yearlog-${year}.html`);
  await writeFile(outFile, html);

  const url = pathToFileURL(outFile).href;
  console.log(`\n  ✨ ${stats.total} commits, ${stats.activeDays} active days, ${achievements.length} achievements.`);
  console.log(`\n  Your Yearlog is ready:\n  ${url}\n`);
  openInBrowser(outFile);
}

main().catch((err) => {
  if (err?.name === 'ExitPromptError') {
    console.log('\nBye 👋');
    return;
  }
  console.error('\n', err);
  process.exit(1);
});
