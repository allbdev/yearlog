import { readdir } from 'node:fs/promises';
import path from 'node:path';

// Folders that are never worth walking into.
const SKIP = new Set([
  'node_modules', 'vendor', 'Pods', 'target', 'dist', 'build',
  'Library', 'AppData', 'Applications', 'System', 'Volumes',
  'go', 'venv', '__pycache__',
]);

/**
 * Walks the given roots and returns every folder that contains a `.git` entry.
 */
export async function findRepos(roots, { maxDepth = 6, onProgress } = {}) {
  const repos = new Set();
  let visited = 0;

  async function walk(dir, depth) {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return; // no permission, broken link, etc.
    }
    visited++;
    if (onProgress && visited % 200 === 0) onProgress(visited, repos.size);

    if (entries.some((e) => e.name === '.git')) repos.add(dir);

    for (const e of entries) {
      if (!e.isDirectory() || e.isSymbolicLink()) continue;
      if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
      await walk(path.join(dir, e.name), depth + 1);
    }
  }

  for (const root of roots) await walk(path.resolve(root), 0);
  return [...repos].sort();
}
