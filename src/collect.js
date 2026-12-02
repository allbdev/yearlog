import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';

const run = promisify(execFile);
const RS = '\x1e';
const US = '\x1f';
const MAX_BUFFER = 1024 * 1024 * 512;

async function git(repo, args) {
  const { stdout } = await run('git', ['-C', repo, ...args], { maxBuffer: MAX_BUFFER });
  return stdout;
}

// "src/{old => new}/file.js" or "old.js => new.js" -> the new path
function normalizePath(p) {
  return p
    .replace(/\{[^{}]*? => ([^{}]*?)\}/g, '$1')
    .replace(/^.* => /, '')
    .replace(/\/{2,}/g, '/');
}

/**
 * Reads every commit (all authors, all branches) for the year from one repo.
 * Merge commits are kept and flagged: they count as commits, like on GitHub, but carry no line stats.
 * Author filtering happens later, in memory, so we only call git once per repo.
 */
export async function collectRepo(repo, year) {
  const out = await git(repo, [
    'log', '--all', '--numstat',
    `--since=${year - 1}-12-31T00:00:00`,
    `--until=${year + 1}-01-02T00:00:00`,
    '--format=%x1e%H%x1f%P%x1f%ae%x1f%an%x1f%aI%x1f%B%x1f',
  ]).catch(() => '');

  const commits = [];
  for (const rec of out.split(RS)) {
    if (!rec.trim()) continue;
    const parts = rec.split(US);
    if (parts.length < 7) continue;
    const [hash, parents, email, name, date, message, numstat] = parts;
    // Use the author's own local date so "3am" means 3am for them.
    if (!date.startsWith(String(year))) continue;

    const files = [];
    for (const line of numstat.split('\n')) {
      const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
      if (!m) continue;
      files.push({
        added: m[1] === '-' ? 0 : Number(m[1]),
        deleted: m[2] === '-' ? 0 : Number(m[2]),
        path: normalizePath(m[3]),
      });
    }

    commits.push({
      hash,
      merge: parents.trim().split(' ').length > 1,
      email: email.trim().toLowerCase(),
      name: name.trim(),
      date,
      message: message.trim(),
      files,
      repo,
      repoName: path.basename(repo),
    });
  }

  // Last commit before the year started (any author) — used for "Necromancer".
  const lastBefore = (await git(repo, ['log', '--all', '-1', '--format=%aI', `--before=${year}-01-01T00:00:00`]).catch(() => '')).trim() || null;

  return { repo, commits, lastBefore };
}

/** Runs collectRepo over many repos with limited concurrency. */
export async function collectAll(repos, year, { concurrency = 8, onProgress } = {}) {
  const results = [];
  let i = 0;
  let done = 0;
  async function worker() {
    while (i < repos.length) {
      const repo = repos[i++];
      results.push(await collectRepo(repo, year));
      onProgress?.(++done, repos.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, repos.length) }, worker));
  return results;
}

/** Your git identity, used to pre-select emails. */
export async function globalIdentity() {
  const get = async (key) => {
    try {
      const { stdout } = await run('git', ['config', '--global', key]);
      return stdout.trim();
    } catch {
      return '';
    }
  };
  return { email: (await get('user.email')).toLowerCase(), name: await get('user.name') };
}
