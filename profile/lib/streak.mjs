// Streak maths over the contribution calendar (last 12 months).
export function flatten(calendar) { return calendar.weeks.flatMap((w) => w.days); }

export function computeStreaks(days) {
  let longest = { len: 0, start: null, end: null }, run = null;
  for (const d of days) {
    if (d.count > 0) {
      run = run ? { ...run, len: run.len + 1, end: d.date } : { len: 1, start: d.date, end: d.date };
      if (run.len > longest.len) longest = run;
    } else run = null;
  }
  // current streak: today may still be empty, in which case yesterday keeps it alive
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let current = { len: 0, start: null, end: null };
  while (i >= 0 && days[i].count > 0) {
    current = { len: current.len + 1, start: days[i].date, end: current.end || days[i].date };
    i--;
  }
  return { longest, current };
}

export function levelOf(count, max) {
  if (count <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / Math.max(1, max)) * 4)));
}
