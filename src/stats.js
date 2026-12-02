import { languageOf, isExcluded } from './languages.js';

const DAY = 86_400_000;
const localDay = (iso) => iso.slice(0, 10); // author's local date
const localHour = (iso) => Number(iso.slice(11, 13));
const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
const FIX_RE = /\b(fix|fixes|fixed|bug|hotfix|oops|typo|wip)\b/i;

/**
 * @param commits  your commits (already filtered by email and deduped)
 * @param repoData [{ repo, commits (all authors), lastBefore }]
 */
export function computeStats(commits, repoData, year) {
  const byDay = new Map();
  const byMonth = Array(12).fill(0);
  const byHour = Array(24).fill(0);
  const byWeekday = Array(7).fill(0);
  const langLines = new Map();
  const repoCommits = new Map();
  let added = 0;
  let deleted = 0;
  let fixCount = 0;
  let fridayAfternoon = 0;
  let msgLengthSum = 0;
  let longestMessage = { length: 0, text: '' };
  let merges = 0;

  for (const c of commits) {
    const day = localDay(c.date);
    byDay.set(day, (byDay.get(day) || 0) + 1);
    byMonth[Number(day.slice(5, 7)) - 1]++;
    const hour = localHour(c.date);
    byHour[hour]++;
    const wd = weekday(day);
    byWeekday[wd]++;
    if (wd === 5 && hour >= 15) fridayAfternoon++;
    repoCommits.set(c.repoName, (repoCommits.get(c.repoName) || 0) + 1);

    // Merge messages are generated ("Merge pull request #12…"), so they stay out of message stats.
    if (c.merge) {
      merges++;
    } else {
      const subject = c.message.split('\n')[0];
      if (FIX_RE.test(subject)) fixCount++;
      msgLengthSum += subject.length;
      if (c.message.length > longestMessage.length) longestMessage = { length: c.message.length, text: subject };
    }

    for (const f of c.files) {
      if (isExcluded(f.path)) continue;
      added += f.added;
      deleted += f.deleted;
      const lang = languageOf(f.path);
      if (lang) langLines.set(lang, (langLines.get(lang) || 0) + f.added + f.deleted);
    }
  }

  // Longest streak of consecutive days
  const days = [...byDay.keys()].sort();
  let longestStreak = { days: 0, start: null, end: null };
  let run = 0;
  let runStart = null;
  for (let i = 0; i < days.length; i++) {
    const contiguous = i > 0 && Date.parse(days[i]) - Date.parse(days[i - 1]) === DAY;
    run = contiguous ? run + 1 : 1;
    if (!contiguous) runStart = days[i];
    if (run > longestStreak.days) longestStreak = { days: run, start: runStart, end: days[i] };
  }

  const busiestDay = [...byDay.entries()].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
  const busiestMonth = byMonth.indexOf(Math.max(...byMonth));
  const totalLangLines = [...langLines.values()].reduce((a, b) => a + b, 0) || 1;
  const languages = [...langLines.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, lines]) => ({ name, lines, share: lines / totalLangLines }));
  const repos = [...repoCommits.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));

  // Necromancer: you committed to a repo nobody had touched for 180+ days.
  const yours = new Set(commits.map((c) => c.hash));
  const revived = [];
  for (const { commits: all, lastBefore } of repoData) {
    const sorted = [...all].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    let prev = lastBefore ? Date.parse(lastBefore) : null;
    for (const c of sorted) {
      const t = Date.parse(c.date);
      if (yours.has(c.hash) && prev && t - prev >= 180 * DAY) {
        revived.push({ repo: c.repoName, idleDays: Math.round((t - prev) / DAY) });
        break;
      }
      prev = t;
    }
  }

  const total = commits.length;
  const share = (n) => (total ? n / total : 0);
  const authored = total - merges;

  return {
    year,
    total,
    merges,
    activeDays: byDay.size,
    byDay: Object.fromEntries(byDay),
    byMonth,
    byHour,
    byWeekday,
    added,
    deleted,
    languages,
    repos,
    longestStreak,
    busiestDay: { date: busiestDay[0], count: busiestDay[1] },
    busiestMonth,
    nightShare: share(byHour.slice(0, 5).reduce((a, b) => a + b, 0)),
    morningShare: share(byHour.slice(5, 9).reduce((a, b) => a + b, 0)),
    weekendShare: share(byWeekday[0] + byWeekday[6]),
    fridayShare: share(fridayAfternoon),
    fixShare: authored ? fixCount / authored : 0,
    fixCount,
    avgSubjectLength: authored ? Math.round(msgLengthSum / authored) : 0,
    longestMessage,
    revived,
    peakHour: byHour.indexOf(Math.max(...byHour)),
  };
}
