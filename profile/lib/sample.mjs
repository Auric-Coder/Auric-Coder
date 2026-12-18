import { rng } from './util.mjs';
import { levelOf } from './streak.mjs';

// Placeholder data used only when profile/data/github.json does not exist. Cards using it say "Sample data".
export function sampleData(login) {
  const rand = rng(20240607);
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today); start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // back to Sunday
  const days = [];
  for (let d = new Date(start); d <= today; d.setUTCDate(d.getUTCDate() + 1)) {
    const age = (today - d) / 86400000, wd = d.getUTCDay();
    let n = 0;
    const burst = age > 20 && age < 41; // one clear streak
    if (burst) n = 1 + Math.floor(rand() * 7);
    else if (rand() < (wd === 0 || wd === 6 ? 0.22 : 0.5) * (age < 120 ? 1.3 : 0.8)) n = 1 + Math.floor(rand() * rand() * 12);
    days.push({ date: d.toISOString().slice(0, 10), count: n });
  }
  const max = Math.max(...days.map((x) => x.count));
  days.forEach((x) => (x.level = levelOf(x.count, max)));
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push({ days: days.slice(i, i + 7) });
  return {
    sample: true, login, followers: 0, following: 0,
    commits: 640, prs: 18, issues: 6, stars: 24, repos: 14,
    languages: [
      { name: 'Python', color: '#3572A5', size: 780 }, { name: 'Jupyter Notebook', color: '#DA5B0B', size: 120 },
      { name: 'HTML', color: '#E34C26', size: 50 }, { name: 'Java', color: '#B07219', size: 30 }, { name: 'C++', color: '#f34b7d', size: 20 },
    ],
    calendar: { total: days.reduce((a, b) => a + b.count, 0), weeks },
  };
}
