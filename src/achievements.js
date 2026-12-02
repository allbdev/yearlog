/**
 * Every achievement is { id, emoji, title, test(stats) }.
 * `test` returns a short description when unlocked, or null.
 * Want a new one? Add an object to this array and open a PR.
 */
const pct = (n) => `${Math.round(n * 100)}%`;
const n = (x) => x.toLocaleString('en-US');

export const ACHIEVEMENTS = [
  {
    id: 'night-owl', emoji: '🦉', title: 'Night Owl',
    test: (s) => (s.nightShare >= 0.1 ? `${pct(s.nightShare)} of your commits landed between midnight and 5am.` : null),
  },
  {
    id: 'early-bird', emoji: '🐦', title: 'Early Bird',
    test: (s) => (s.morningShare >= 0.15 ? `${pct(s.morningShare)} of your commits happened before 9am.` : null),
  },
  {
    id: 'streak', emoji: '🔥', title: 'On Fire',
    test: (s) => (s.longestStreak.days >= 7 ? `${s.longestStreak.days} days in a row with at least one commit.` : null),
  },
  {
    id: 'consistency', emoji: '📆', title: 'Clockwork',
    test: (s) => (s.activeDays >= 200 ? `You committed on ${s.activeDays} different days.` : null),
  },
  {
    id: 'janitor', emoji: '🧹', title: 'The Janitor',
    test: (s) => (s.deleted > s.added && s.deleted > 1000 ? `Deleted ${n(s.deleted - s.added)} more lines than you added. Less is more.` : null),
  },
  {
    id: 'novelist', emoji: '✍️', title: 'Prolific',
    test: (s) => (s.added >= 50_000 ? `${n(s.added)} lines added. That's a few novels.` : null),
  },
  {
    id: 'polyglot', emoji: '🗣️', title: 'Polyglot',
    test: (s) => {
      const used = s.languages.filter((l) => l.share >= 0.01);
      return used.length >= 5 ? `You wrote meaningful code in ${used.length} languages.` : null;
    },
  },
  {
    id: 'friday-deployer', emoji: '🚀', title: 'Friday Deployer',
    test: (s) => (s.fridayShare >= 0.08 ? `${pct(s.fridayShare)} of your commits were pushed on Friday afternoons. Brave.` : null),
  },
  {
    id: 'weekend-warrior', emoji: '⚔️', title: 'Weekend Warrior',
    test: (s) => (s.weekendShare >= 0.2 ? `${pct(s.weekendShare)} of your commits happened on weekends.` : null),
  },
  {
    id: 'marathon', emoji: '🏃', title: 'Marathon Day',
    test: (s) => (s.busiestDay.count >= 20 ? `${s.busiestDay.count} commits in a single day (${s.busiestDay.date}).` : null),
  },
  {
    id: 'fixer', emoji: '🩹', title: 'The Fixer',
    test: (s) => (s.fixShare >= 0.2 ? `${n(s.fixCount)} commits mention fix, bug, typo or oops.` : null),
  },
  {
    id: 'necromancer', emoji: '🧟', title: 'Necromancer',
    test: (s) => {
      if (!s.revived.length) return null;
      const longest = Math.max(...s.revived.map((r) => r.idleDays));
      return `Brought ${s.revived.length} repo${s.revived.length > 1 ? 's' : ''} back from the dead (longest nap: ${longest} days).`;
    },
  },
  {
    id: 'juggler', emoji: '🤹', title: 'Juggler',
    test: (s) => (s.repos.length >= 10 ? `You committed to ${s.repos.length} different repositories.` : null),
  },
  {
    id: 'storyteller', emoji: '📜', title: 'Storyteller',
    test: (s) => (s.longestMessage.length >= 500 ? `Your longest commit message ran ${n(s.longestMessage.length)} characters.` : null),
  },
  {
    id: 'minimalist', emoji: '🤏', title: 'Few Words',
    test: (s) => (s.total >= 20 && s.avgSubjectLength < 15 ? `Your average commit message is ${s.avgSubjectLength} characters.` : null),
  },
];

export function unlock(stats) {
  const unlocked = ACHIEVEMENTS.map((a) => ({ ...a, description: a.test(stats) })).filter((a) => a.description);
  if (!unlocked.length) {
    unlocked.push({ id: 'starter', emoji: '🌱', title: 'Just Getting Started', description: `${stats.total} commits this year. Next year's Yearlog is yours.` });
  }
  return unlocked;
}
