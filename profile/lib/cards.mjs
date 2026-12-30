import { Card } from './card.mjs';
import { photoShades } from './theme.mjs';
import { textToGrid } from './pixelfont.mjs';
import { getIcon, iconSvg } from './icons.mjs';
import { rng, truncate, wrapText, fmtNum, fmtRange, fmtDate, monthName, clamp, r1 } from './util.mjs';
import { flatten, computeStreaks } from './streak.mjs';
import { activityRows, activityDate, activityDescription } from './activity.mjs';

const SAMPLE = 'Sample data';
const CW = 0.6; // JetBrains Mono advance width / font-size

// ---------------------------------------------------------------- 1. header
export async function header({ cfg, mode, pal, photo }) {
  const W = 1280, H = 420;
  const c = new Card({ file: 'header', width: W, height: H, mode, pal, T: 12, title: `${cfg.shortName} - ${cfg.role}`, desc: `Pixel portrait and name of ${cfg.shortName}. ${cfg.role}. ${cfg.location}.` });
  c.extraCss = photoShades(pal).map((s, i) => `.s${i}{fill:${s}}`).join('');
  const rand = rng(11);

  // portrait: 40x40 rounded squares, 7 accent shades, background = empty squares
  const P = cfg.photoGrid || 40, pitch = 340 / P, sq = pitch * 0.85, x0 = 40, y0 = 40;
  let empties = '', lit = '';
  for (let r = 0; r < P; r++) for (let col = 0; col < P; col++) {
    const cell = photo[r * P + col], x = x0 + col * pitch, y = y0 + r * pitch;
    if (!cell.on) { empties += c.rect(x, y, sq, sq, { cls: 'l0', rx: 1.4 }); continue; }
    const idx = mode === 'dark' ? Math.round(cell.l * 6) : Math.round((1 - cell.l) * 6);
    const delay = ((r + col) / (2 * (P - 1))) * 2.3 + rand() * 0.12;
    lit += c.rect(x, y, sq, sq, { cls: `${c.anim.cls('pop', delay)} s${idx}`, rx: 1.4 });
  }
  c.add(empties).add(lit);

  // name: 5x7 pixel font on a contribution-style grid
  const g = textToGrid(cfg.shortName);
  const C = Math.max(45, g.cols + 4), R = 9, gx = 420, gw = W - gx - 40, gp = Math.floor((gw / C) * 10) / 10, gs = gp - 3.2;
  const blockH = R * gp + 44 + 22 + 14 + 16, gy = 40 + (340 - blockH) / 2;
  const start = Math.floor((C - g.cols) / 2), litSet = new Map(g.cells.map(([cc, rr]) => [`${cc + start},${rr + 1}`, cc]));
  const weights = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2];
  let bg = '', name = '', sweep = '';
  for (let r = 0; r < R; r++) for (let col = 0; col < C; col++) {
    const x = gx + col * gp, y = gy + r * gp;
    bg += c.rect(x, y, gs, gs, { cls: `l${weights[Math.floor(rand() * weights.length)]}`, rx: 2.4 });
    const k = `${col},${r}`;
    if (litSet.has(k)) {
      const rel = litSet.get(k) / g.cols;
      name += c.rect(x, y, gs, gs, { cls: `${c.anim.cls('pop', 0.5 + rel * 2.2)} l3`, rx: 2.4 });
      const t = 4.2 + rel * 2.4;
      sweep += c.rect(x, y, gs, gs, { cls: `${c.anim.sweep([t, t + 3.6], 0.65)} l4`, rx: 2.4 });
    }
  }
  c.add(bg).add(name).add(sweep);

  const ty = gy + R * gp + 52;
  c.add(c.text(gx, ty, cfg.role, { size: 22, weight: 700 }));
  c.add(c.rect(gx, ty + 22, 11, 11, { fill: pal.accent, rx: 2.5 }));
  c.add(c.text(gx + 22, ty + 32, cfg.location, { size: 16, fill: pal.sub }));
  return c;
}

// ---------------------------------------------------------------- 2b. activity (git log --graph)
export async function activity({ data, mode, pal }) {
  const rows = activityRows(data), W = 1280, n = rows.length, top = 112, rowH = 56;
  const H = top + Math.max(0, n - 1) * rowH + 62;
  const c = new Card({ file: 'activity', width: W, height: H, mode, pal, T: 12, title: 'Activity: recent public commits', desc: activityDescription(data) });
  c.heading('activity', 'git log --graph', 'Public commits');
  if (!n) {
    c.add(c.text(44, top + 6, activityDescription(data), { size: 16, fill: pal.sub }));
    return c;
  }
  const gx = 70, y0 = top, y1 = top + (n - 1) * rowH;
  if (n > 1) c.add(c.rect(gx - 1.5, y0, 3, y1 - y0, { cls: c.anim.grow(0.3, 0.45 * n), fill: pal.accent }));
  rows.forEach((entry, i) => {
    const y = top + i * rowH, d = 0.3 + i * 0.45, head = i === 0;
    const node = head
      ? `<circle class="${c.anim.cls('pop', d)}" cx="${gx}" cy="${y}" r="8" fill="${pal.card}" stroke="${pal.accent}" stroke-width="3"/>`
      : `<circle class="${c.anim.cls('pop', d)}" cx="${gx}" cy="${y}" r="8" fill="${pal.accent}"/>`;
    let row = c.text(110, y + 6, entry.sha.slice(0, 7), { size: 16, fill: pal.sub });
    const mx = 110 + 7 * 16 * CW + 16;
    const maxRepo = Math.floor((W - 44 - 150 - mx) / (16 * CW));
    row += c.text(mx, y + 6, truncate(entry.repo, maxRepo), { size: 16, fill: pal.accent, weight: 700 });
    row += c.text(W - 44, y + 6, activityDate(entry), { size: 14, fill: pal.sub, anchor: 'end' });
    const maxMessage = Math.floor((W - 44 - mx) / (16 * CW));
    row += c.text(mx, y + 28, truncate(entry.message, maxMessage), { size: 16 });
    c.add(node).add(`<g class="${c.anim.cls('fade', d)}">${row}</g>`);
  });
  return c;
}

// ---------------------------------------------------------------- 3. stack
export async function stack({ cfg, mode, pal }) {
  const W = 1280, perRow = 8, gap = 16, tw = (W - 88 - gap * (perRow - 1)) / perRow, th = 116;
  const rows = Math.ceil(cfg.stack.length / perRow), H = 88 + rows * th + (rows - 1) * gap + 44;
  const c = new Card({ file: 'stack', width: W, height: H, mode, pal, T: 12, title: 'Tech stack', desc: cfg.stack.join(', ') });
  c.heading('stack', 'ls ~/stack | wc -l', String(cfg.stack.length));
  cfg.stack.forEach((name, i) => {
    const col = i % perRow, row = Math.floor(i / perRow), x = 44 + col * (tw + gap), y = 88 + row * (th + gap);
    const icon = getIcon(name, mode, pal);
    const inner = c.rect(x, y, tw, th, { fill: pal.tile, stroke: pal.border, rx: 12 }) + iconSvg(icon, x + tw / 2, y + 44, 42) +
      c.text(x + tw / 2, y + 96, name, { size: 15, weight: 700, anchor: 'middle' });
    c.add(`<g class="${c.anim.cls('flip', 0.2 + i * 0.13)}">${inner}</g>`);
  });
  return c;
}

// ---------------------------------------------------------------- 4. stats (towers on a log scale)
export async function stats({ data, cfg, mode, pal }) {
  const W = 630, H = 368;
  const c = new Card({ file: 'stats', width: W, height: H, mode, pal, T: 12, title: 'GitHub stats', desc: `Commits ${data.commits}, pull requests ${data.prs}, issues ${data.issues}, stars ${data.stars}, repositories ${data.repos}.` });
  c.heading('stats', 'git shortlog -sn', data.sample ? SAMPLE : '');
  const items = [['commits', data.commits], ['PRs', data.prs], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const max = Math.max(1, ...items.map((i) => i[1])), pitch = (W - 88) / 5, base = 304, bh = 15, bg = 5, bw = 58;
  c.add(c.rect(44, base + 6, W - 88, 2, { fill: pal.border }));
  items.forEach(([label, v], ci) => {
    const cx = 44 + pitch * ci + pitch / 2;
    const n = v <= 0 ? 0 : clamp(Math.round(1 + (9 * Math.log(v + 1)) / Math.log(max + 1)), 1, 10);
    for (let i = 0; i < n; i++) {
      const level = n === 1 ? 3 : 1 + Math.round((i / (n - 1)) * 3), y = base - bh - i * (bh + bg);
      c.add(c.rect(cx - bw / 2, y, bw, bh, { cls: `${c.anim.cls('drop', ci * 0.2 + i * 0.09)} l${level}`, rx: 3 }));
    }
    const topY = base - bh - Math.max(0, n - 1) * (bh + bg);
    c.add(c.text(cx, topY - 14, fmtNum(v), { size: 22, weight: 700, anchor: 'middle', cls: c.anim.cls('fade', ci * 0.2 + n * 0.09 + 0.15) }));
    c.add(c.text(cx, base + 32, label, { size: 14, fill: pal.sub, anchor: 'middle' }));
  });
  return c;
}

// ---------------------------------------------------------------- 5. languages (10x10 = 100%)
export async function languages({ data, mode, pal }) {
  const W = 630, H = 368;
  const c = new Card({ file: 'languages', width: W, height: H, mode, pal, T: 12, title: 'Top languages', desc: 'Share of code by language, one square per percent.' });
  c.heading('languages', 'linguist', data.sample ? SAMPLE : '');
  const langs = [...data.languages].sort((a, b) => b.size - a.size), total = langs.reduce((s, l) => s + l.size, 0) || 1;
  const top = langs.slice(0, 5), restSize = langs.slice(5).reduce((s, l) => s + l.size, 0);
  const cats = top.map((l) => ({ name: l.name, size: l.size }));
  if (restSize > 0) cats.push({ name: 'Other', size: restSize });
  cats.forEach((k) => (k.share = (k.size / total) * 100));
  // largest-remainder rounding so the grid always adds up to exactly 100 squares
  cats.forEach((k) => (k.n = Math.floor(k.share)));
  let left = 100 - cats.reduce((s, k) => s + k.n, 0);
  [...cats].sort((a, b) => (b.share - Math.floor(b.share)) - (a.share - Math.floor(a.share))).slice(0, left).forEach((k) => k.n++);
  const paint = [{ cls: 'l4' }, { cls: 'l3' }, { cls: 'l2' }, { fill: pal.extra.indigo }, { fill: pal.extra.blue }, { cls: 'l1' }];
  cats.forEach((k, i) => (k.paint = k.name === 'Other' ? paint[5] : paint[i]));
  const gx = 44, gy = 88, p = 25, s = 21;
  let i = 0;
  for (const k of cats) for (let j = 0; j < k.n; j++, i++) {
    const r = Math.floor(i / 10), col = i % 10, pc = k.paint;
    c.add(c.rect(gx + col * p, gy + r * p, s, s, { cls: `${c.anim.cls('pop', i * 0.025)}${pc.cls ? ' ' + pc.cls : ''}`, fill: pc.fill, rx: 3.5 }));
  }
  cats.forEach((k, idx) => {
    const y = 108 + idx * 36, pc = k.paint;
    c.add(`<g class="${c.anim.cls('fade', 0.6 + idx * 0.25)}">` + c.rect(318, y - 13, 16, 16, { cls: pc.cls, fill: pc.fill, rx: 3.5 }) +
      c.text(346, y, truncate(k.name, 17), { size: 15 }) + c.text(W - 44, y, k.share.toFixed(1) + '%', { size: 15, weight: 700, anchor: 'end' }) + '</g>');
  });
  return c;
}

// ---------------------------------------------------------------- 6. streak
export async function streak({ data, mode, pal }) {
  const W = 1280, H = 344;
  const weeks = data.calendar.weeks, days = flatten(data.calendar), st = computeStreaks(days);
  const c = new Card({ file: 'streak', width: W, height: H, mode, pal, T: 13, title: 'Contribution streak', desc: `${data.calendar.total} contributions in the last year. Current streak ${st.current.len} days. Longest streak ${st.longest.len} days.` });
  c.heading('streak', 'git log --since="1 year ago"', data.sample ? SAMPLE : '');
  const N = weeks.length, x0 = 44, y0 = 112, pitch = Math.floor((880 / N) * 10) / 10, sq = pitch - 3.4;
  const pos = new Map();
  let lastMonth = -1, lastLabelCol = -9;
  weeks.forEach((w, wi) => {
    const m = Number(w.days[0].date.slice(5, 7)) - 1;
    if (m !== lastMonth && wi - lastLabelCol >= 3) { c.add(c.text(x0 + wi * pitch, y0 - 12, monthName(m), { size: 12, fill: pal.sub })); lastLabelCol = wi; }
    lastMonth = m;
    w.days.forEach((d, di) => {
      const row = d.weekday ?? di, x = x0 + wi * pitch, y = y0 + row * pitch;
      pos.set(d.date, [x, y]);
      c.add(c.rect(x, y, sq, sq, { cls: `${c.anim.cls('pop', (wi / N) * 2.3 + row * 0.03)} l${d.level}`, rx: 2.6 }));
    });
  });
  // longest streak lights up one day at a time
  if (st.longest.len > 0) {
    const run = days.filter((d) => d.date >= st.longest.start && d.date <= st.longest.end), step = Math.min(0.16, 3.6 / run.length);
    run.forEach((d, i) => {
      const [x, y] = pos.get(d.date);
      c.add(c.rect(x - 1, y - 1, sq + 2, sq + 2, { cls: c.anim.cls('pop', 4.2 + i * step), fill: pal.levels[4], stroke: pal.text, sw: 1.3, rx: 3 }));
    });
  }
  // legend + note
  const ly = y0 + 7 * pitch + 30, lx = x0 + N * pitch;
  c.add(c.text(x0, ly + 4, `longest streak: ${fmtRange(st.longest.start, st.longest.end)}`, { size: 13, fill: pal.accent }));
  const legW = 29 + 8 + 5 * 17 + 6 + 29, xs = lx - legW;
  c.add(c.text(xs, ly + 4, 'less', { size: 12, fill: pal.sub }));
  for (let i = 0; i < 5; i++) c.add(c.rect(xs + 37 + i * 17, ly - 8, 13, 13, { cls: `l${i}`, rx: 2.6 }));
  c.add(c.text(xs + 37 + 5 * 17 + 6, ly + 4, 'more', { size: 12, fill: pal.sub }));

  // totals
  const px = 1000;
  c.add(c.rect(px - 28, 84, 1.5, H - 128, { fill: pal.border }));
  const blocks = [
    ['total contributions', fmtNum(data.calendar.total), 'last 12 months'],
    ['current streak', `${st.current.len} ${st.current.len === 1 ? 'day' : 'days'}`, fmtRange(st.current.start, st.current.end)],
    ['longest streak', `${st.longest.len} ${st.longest.len === 1 ? 'day' : 'days'}`, fmtRange(st.longest.start, st.longest.end)],
  ];
  blocks.forEach(([label, big, sub], i) => {
    const y = 98 + i * 84;
    c.add(`<g class="${c.anim.cls('fade', 0.5 + i * 0.35)}">` + c.text(px, y, label, { size: 13, fill: pal.sub }) +
      c.text(px, y + 36, big, { size: 32, weight: 700, fill: i === 0 ? pal.text : pal.accent }) + c.text(px, y + 58, sub, { size: 13, fill: pal.sub }) + '</g>');
  });
  return c;
}

// ---------------------------------------------------------------- 7. projects
export async function headingCard({ file, title, command, right = '', mode, pal }) {
  const c = new Card({ file, width: 1280, height: 88, mode, pal, T: 12, title, desc: `${title} section` });
  c.heading(title, command, right);
  return c;
}

export async function project({ p, index, mode, pal }) {
  const W = 630, H = 214;
  const c = new Card({ file: `project-${index + 1}`, width: W, height: H, mode, pal, T: 12, title: `${p.name}: ${p.description}`, desc: `${p.name} (${p.language}). ${p.description} Tags: ${p.tags.join(', ')}.` });
  const d0 = 0.15 + index * 0.1;
  c.add(c.rect(44, 40, 14, 14, { fill: pal.accent, rx: 3 }));
  c.add(`<g class="${c.anim.cls('fade', d0)}">` + c.text(68, 53, truncate(p.name, 34), { size: 21, weight: 700 }));
  const lines = wrapText(p.description, 56).slice(0, 3);
  lines.forEach((l, i) => c.add(c.text(44, 98 + i * 23, l, { size: 15 })));
  c.add('</g>');
  // little contribution-style cluster, top right
  const rand = rng(100 + index);
  for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++)
    c.add(c.rect(W - 44 - 4 * 15 + col * 15, 36 + r * 15, 11.5, 11.5, { cls: `${c.anim.cls('pop', d0 + 0.2 + (r + col) * 0.12)} l${1 + Math.floor(rand() * 4)}`, rx: 2.4 }));
  // language + tags
  const by = H - 34;
  let x = 44;
  c.add(c.rect(x, by - 11, 12, 12, { fill: pal.accent, rx: 3 }));
  c.add(c.text(x + 20, by, p.language, { size: 14, fill: pal.sub }));
  x += 20 + p.language.length * 14 * CW + 24;
  p.tags.slice(0, 3).forEach((t, i) => {
    const w = t.length * 13 * CW + 24;
    c.add(`<g class="${c.anim.cls('fade', d0 + 0.4 + i * 0.15)}">` + c.rect(x, by - 19, w, 28, { fill: pal.tile, stroke: pal.border, rx: 14 }) + c.text(x + w / 2, by, t, { size: 13, anchor: 'middle' }) + '</g>');
    x += w + 8;
  });
  return c;
}

// ---------------------------------------------------------------- 8. links
export async function link({ l, index, mode, pal }) {
  const W = 300, H = 96;
  const c = new Card({ file: `link-${l.id}`, width: W, height: H, mode, pal, T: 12, title: `${l.label}: ${l.handle}`, desc: `Link to ${l.label} (${l.handle})` });
  const icon = getIcon(l.icon, mode, pal, { brand: false });
  c.add(`<g class="${c.anim.cls('pop', 0.15 + index * 0.12)}">` + c.rect(22, 20, 56, 56, { fill: pal.tile, stroke: pal.border, rx: 14 }) + iconSvg(icon, 50, 48, 28) + '</g>');
  c.add(`<g class="${c.anim.cls('fade', 0.35 + index * 0.12)}">` + c.text(96, 47, l.label, { size: 22, weight: 700 }) + c.text(96, 70, truncate(l.handle, 27), { size: 12, fill: pal.sub }) + '</g>');
  return c;
}

// ---------------------------------------------------------------- 9. footer
export async function footer({ mode, pal }) {
  const W = 1280, H = 168;
  const c = new Card({ file: 'footer', width: W, height: H, mode, pal, T: 12, title: 'git push origin main. Everything up-to-date.', desc: 'Footer: a push that finishes with Everything up-to-date.' });
  const cmd = c.typed(44, 56, [['$ ', pal.accent], ['git push origin main', pal.text]], { size: 20, weight: 700, start: 0.2, step: 0.06 });
  c.add(cmd.svg);
  c.add(`<g class="${c.anim.cls('vis', 0.2 + cmd.count * 0.06)}">` + c.rect(44 + cmd.count * 12 + 3, 40, 11, 19, { cls: 'blink', fill: pal.accent }) + '</g>');
  const N = 48, pitch = (W - 88) / N, sq = pitch - 4;
  for (let i = 0; i < N; i++) {
    const x = 44 + i * pitch, y = 80, lvl = i / (N - 1) < 0.34 ? 2 : i / (N - 1) < 0.7 ? 3 : 4;
    c.add(c.rect(x, y, sq, 22, { cls: 'l0', rx: 4 }));
    c.add(c.rect(x, y, sq, 22, { cls: `${c.anim.cls('pop', 1.8 + i * 0.065)} l${lvl}`, rx: 4 }));
  }
  c.add(`<g class="${c.anim.cls('fade', 5.2)}">` + c.rect(44, 125, 12, 12, { fill: pal.accent, rx: 3 }) + c.text(68, 137, 'Everything up-to-date', { size: 20, weight: 700 }) + '</g>');
  return c;
}

// ---------------------------------------------------------------- about (bio)
export async function about({ cfg, mode, pal }) {
  const W = 1280, lines = wrapText(cfg.bio, 100), top = 104, lh = 30;
  const H = top + (lines.length - 1) * lh + 40 + 28 + 44 + 36;
  const c = new Card({ file: 'about', width: W, height: H, mode, pal, T: 12, title: `About ${cfg.shortName}`, desc: `${cfg.bio} Open to ${cfg.openTo}.` });
  c.heading('about', 'cat about.md');
  const rand = rng(77);
  for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++)
    c.add(c.rect(W - 44 - 4 * 15 + col * 15, 36 + r * 15, 11.5, 11.5, { cls: `${c.anim.cls('pop', 0.3 + (r + col) * 0.12)} l${1 + Math.floor(rand() * 4)}`, rx: 2.4 }));
  lines.forEach((l, i) => c.add(c.text(44, top + i * lh, l, { size: 18, cls: c.anim.cls('fade', 0.2 + i * 0.22) })));
  let y = top + (lines.length - 1) * lh + 44, x = 44;
  cfg.facts.forEach((t, i) => {
    const w = t.length * 14 * CW + 28;
    c.add(`<g class="${c.anim.cls('fade', 1.0 + i * 0.15)}">` + c.rect(x, y - 21, w, 32, { fill: pal.tile, stroke: pal.border, rx: 16 }) + c.text(x + w / 2, y, t, { size: 14, anchor: 'middle' }) + '</g>');
    x += w + 10;
  });
  y += 46;
  c.add(`<g class="${c.anim.cls('fade', 1.5)}">` + c.rect(44, y - 12, 12, 12, { fill: pal.accent, rx: 3 }) + c.text(68, y, 'open to', { size: 16, weight: 700 }) +
    c.text(68 + 7 * 16 * CW + 14, y, cfg.openTo, { size: 16, fill: pal.sub }) + '</g>');
  return c;
}

// ---------------------------------------------------------------- expertise (proficiency meters)
export async function expertise({ cfg, mode, pal }) {
  const W = 1280, rowH = 46, top = 100, n = cfg.expertise.length, H = top + n * rowH + 30;
  const c = new Card({ file: 'expertise', width: W, height: H, mode, pal, T: 12, title: 'AI/ML expertise', desc: cfg.expertise.map((e) => `${e.domain}: ${e.level} out of 5. ${e.details}`).join(' ') });
  c.heading('expertise', 'cat skills.md');
  cfg.expertise.forEach((e, i) => {
    const y = top + i * rowH, d = 0.2 + i * 0.2;
    c.add(`<g class="${c.anim.cls('fade', d)}">` + c.text(44, y + 6, e.domain, { size: 16, weight: 700 }) + c.text(470, y + 6, truncate(e.details, 86), { size: 15, fill: pal.sub }) + '</g>');
    for (let k = 0; k < 5; k++)
      c.add(c.rect(300 + k * 30, y - 12, 22, 22, { cls: k < e.level ? `${c.anim.cls('pop', d + 0.15 + k * 0.1)} l3` : 'l0', rx: 4 }));
    if (i < n - 1) c.add(c.rect(44, y + 23, W - 88, 1, { fill: pal.border }));
  });
  return c;
}

// ---------------------------------------------------------------- contributions (last 31 days, drawn from your own data)
export async function contributions({ data, mode, pal }) {
  const W = 1280, H = 316, days = flatten(data.calendar).slice(-31), n = days.length;
  const total = days.reduce((a, d) => a + d.count, 0), max = Math.max(1, ...days.map((d) => d.count));
  const c = new Card({ file: 'contributions', width: W, height: H, mode, pal, T: 13, title: 'Contribution activity, last 31 days', desc: `${total} contributions in the last ${n} days, busiest day ${max}.` });
  c.heading('contributions', 'last 31 days', data.sample ? SAMPLE : '');
  c.add(c.text(44, 82, `${fmtNum(total)} contributions, busiest day ${max}`, { size: 14, fill: pal.sub }));
  const x0 = 100, x1 = W - 52, y0 = 118, y1 = 252, px = (i) => x0 + (i / Math.max(1, n - 1)) * (x1 - x0), py = (v) => y1 - (v / max) * (y1 - y0);
  [0, 0.5, 1].forEach((f) => {
    const y = y1 - f * (y1 - y0);
    c.add(c.rect(x0, y, x1 - x0, 1, { fill: pal.border }));
    c.add(c.text(x0 - 14, y + 4, String(Math.round(f * max)), { size: 12, fill: pal.sub, anchor: 'end' }));
  });
  for (let i = 0; i < n; i += 5) c.add(c.text(px(i), y1 + 26, fmtDate(days[i].date), { size: 12, fill: pal.sub, anchor: 'middle' }));
  const pts = days.map((d, i) => `${r1(px(i))},${r1(py(d.count))}`);
  c.add(`<path class="${c.anim.cls('fade', 1.4)}" d="M${r1(x0)},${y1} L${pts.join(' L')} L${r1(x1)},${y1} Z" fill="${pal.accent}" fill-opacity=".14"/>`);
  c.add(`<path class="${c.anim.draw(0.3, 2.4)}" pathLength="1" d="M${pts.join(' L')}" fill="none" stroke="${pal.accent}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`);
  days.forEach((d, i) => c.add(c.rect(px(i) - 5, py(d.count) - 5, 10, 10, { cls: `${c.anim.cls('pop', 0.3 + (i / Math.max(1, n - 1)) * 2.4)} l${Math.max(2, d.level)}`, rx: 2.2, stroke: pal.card, sw: 1.5 })));
  const peak = days.findIndex((d) => d.count === max);
  if (max > 0) c.add(c.text(px(peak), py(max) - 16, String(max), { size: 14, weight: 700, anchor: 'middle', cls: c.anim.cls('fade', 2.9) }));
  return c;
}

// ---------------------------------------------------------------- achievements
export async function achievements({ cfg, mode, pal }) {
  const W = 1280, rowH = 66, top = 94, n = cfg.achievements.length, H = top + n * rowH + 8;
  const c = new Card({ file: 'achievements', width: W, height: H, mode, pal, T: 12, title: 'Achievements', desc: cfg.achievements.map((a) => `${a.title}: ${a.details}`).join(' ') });
  c.heading('achievements', 'git tag --list');
  cfg.achievements.forEach((a, i) => {
    const y = top + i * rowH, d = 0.2 + i * 0.3;
    for (let k = 0; k < 4; k++) c.add(c.rect(44 + (k % 2) * 17, y - 10 + Math.floor(k / 2) * 17, 13, 13, { cls: `${c.anim.cls('pop', d + k * 0.1)} l${k === 3 ? 4 : 3}`, rx: 3 }));
    c.add(`<g class="${c.anim.cls('fade', d + 0.2)}">` + c.text(100, y + 4, a.title, { size: 19, weight: 700 }) + c.text(100, y + 30, a.details, { size: 15, fill: pal.sub }) + '</g>');
  });
  return c;
}

// ---------------------------------------------------------------- focus (what I'm on right now)
export async function focus({ cfg, mode, pal }) {
  const W = 1280, keys = Object.keys(cfg.focus), colW = (W - 88) / keys.length, top = 104;
  const col = (items) => items.map((t) => wrapText(t, 27));
  const heights = keys.map((k) => col(cfg.focus[k]).reduce((a, ls) => a + ls.length * 23 + 12, 0));
  const H = top + 30 + Math.max(...heights) + 24;
  const c = new Card({ file: 'focus', width: W, height: H, mode, pal, T: 12, title: 'Current focus', desc: keys.map((k) => `${k}: ${cfg.focus[k].join(', ')}`).join('. ') });
  c.heading('focus', 'cat now.yml');
  keys.forEach((k, ci) => {
    const x = 44 + ci * colW, d = 0.2 + ci * 0.25;
    let y = top + 30, inner = c.text(x, top, k.replace('_', ' ') + ':', { size: 17, weight: 700, fill: pal.accent });
    col(cfg.focus[k]).forEach((ls) => {
      ls.forEach((l, li) => { inner += (li === 0 ? c.text(x, y, '-', { size: 15, fill: pal.sub }) : '') + c.text(x + 18, y, l, { size: 15 }); y += 23; });
      y += 12;
    });
    c.add(`<g class="${c.anim.cls('fade', d)}">${inner}</g>`);
  });
  return c;
}
