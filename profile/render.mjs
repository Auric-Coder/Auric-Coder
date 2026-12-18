#!/usr/bin/env node
// Draws every card twice (light + dark) into profile/cards/, then writes README.md and a local preview page.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { PAL } from './lib/theme.mjs';
import { sampleData } from './lib/sample.mjs';
import { levelOf } from './lib/streak.mjs';
import * as cards from './lib/cards.mjs';
import { clamp } from './lib/util.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cfg = JSON.parse(await fs.readFile(path.join(here, 'config.json'), 'utf8'));
cfg.name = cfg.shortName;

// ---- data: fetched file if present, otherwise clearly-labelled sample data
let data;
try {
  data = JSON.parse(await fs.readFile(path.join(here, 'data', 'github.json'), 'utf8'));
  for (const w of data.calendar.weeks) for (const d of w.days) if (d.level == null) d.level = levelOf(d.count, 1);
  console.log(`Using fetched GitHub data from ${data.fetchedAt}`);
} catch {
  data = sampleData(cfg.username);
  console.log('No profile/data/github.json: using sample data (cards will say "Sample data").');
}

// ---- photo -> 40x40 grid of { on, l } (on = person, l = brightness 0..1)
async function readPhoto() {
  const G = cfg.photoGrid || 40;
  const file = path.join(root, cfg.photo);
  const lum = await sharp(file).flatten({ background: '#808080' }).greyscale().clahe({ width: 6, height: 6, maxSlope: 3 }).resize(G, G, { kernel: 'lanczos3' }).raw().toBuffer();
  const alpha = await sharp(file).ensureAlpha().extractChannel('alpha').resize(G, G, { kernel: 'lanczos3' }).raw().toBuffer();
  const cells = Array.from({ length: G * G }, (_, i) => ({ on: alpha[i] > 110, l: lum[i] / 255 }));
  const ls = cells.filter((c) => c.on).map((c) => c.l).sort((a, b) => a - b);
  const lo = ls[Math.floor(ls.length * 0.03)], hi = ls[Math.floor(ls.length * 0.97)];
  cells.forEach((c) => { c.l = clamp((c.l - lo) / (hi - lo || 1), 0, 1) ** 0.9; }); // stretch contrast so the face reads
  return cells;
}
const photo = await readPhoto();

// ---- render
const outDir = path.join(here, 'cards');
await fs.rm(outDir, { recursive: true, force: true });
await fs.mkdir(outDir, { recursive: true });
const written = [];
for (const mode of ['light', 'dark']) {
  const pal = PAL[mode], base = { cfg, data, mode, pal, photo };
  const jobs = [
    cards.header(base), cards.about(base), cards.activity(base), cards.stack(base), cards.expertise(base),
    cards.stats(base), cards.languages(base), cards.streak(base), cards.contributions(base),
    cards.headingCard({ ...base, file: 'projects-heading', title: 'projects', command: 'ls ~/projects | wc -l', right: String(cfg.projects.length) }),
    ...cfg.projects.map((p, index) => cards.project({ ...base, p, index })),
    cards.achievements(base),
    cards.headingCard({ ...base, file: 'profiles-heading', title: 'coding profiles', command: 'competitive programming' }),
    ...cfg.profiles.map((l, index) => cards.link({ ...base, l, index })),
    cards.focus(base),
    ...cfg.links.map((l, index) => cards.link({ ...base, l, index })), cards.footer(base),
  ];
  for (const card of await Promise.all(jobs)) {
    const svg = await card.svg();
    const file = `${card.file}-${mode}.svg`;
    await fs.writeFile(path.join(outDir, file), svg);
    written.push({ file, bytes: Buffer.byteLength(svg) });
  }
}
console.log(`Wrote ${written.length} SVGs to profile/cards/ (${(written.reduce((a, b) => a + b.bytes, 0) / 1024).toFixed(0)} KB total)`);

// ---- README.md
const pic = (name, alt, width) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" alt="${alt.replace(/"/g, '&quot;')}" width="${width}"></picture>`;
const linked = (url, inner) => `<a href="${url}">${inner}</a>`;
const activityAlt = `Recent activity: ${cfg.about.map((a) => `${a.when}, ${a.message}`).join('; ')}`;
const row = (items) => `<p align="center">${items.join(' ')}</p>`;
const linkRow = (list) => [row(list.map((l) => linked(l.url, pic(`link-${l.id}`, `${l.label}: ${l.handle}`, '23%')))), ''];
const projectCards = cfg.projects.map((p, i) => linked(p.link, pic(`project-${i + 1}`, `${p.name}: ${p.description}`, '49%')));
const projectRows = Array.from({ length: Math.ceil(projectCards.length / 2) }, (_, r) => [row(projectCards.slice(r * 2, r * 2 + 2)), '']).flat();
const md = [
  `<div align="center">`, pic('header', `${cfg.shortName}: ${cfg.role}. ${cfg.location}.`, '100%'), `</div>`, '',
  pic('about', `About ${cfg.shortName}: ${cfg.bio}`, '100%'), '',
  pic('activity', activityAlt, '100%'), '',
  pic('stack', `Tech stack: ${cfg.stack.join(', ')}`, '100%'), '',
  pic('expertise', `AI/ML expertise: ${cfg.expertise.map((e) => `${e.domain} ${e.level} out of 5`).join(', ')}`, '100%'), '',
  row([pic('stats', 'GitHub stats: commits, pull requests, issues, stars and repositories', '49%'), pic('languages', 'Top languages by share of code', '49%')]), '',
  pic('streak', 'Contribution calendar for the last year with total, current and longest streak', '100%'), '',
  pic('contributions', 'Line chart of daily contributions over the last 31 days', '100%'), '',
  ...(cfg.snake ? [`<p align="center"><img src="${cfg.snake}" alt="Snake eating the contribution graph" width="100%"></p>`, ''] : []),
  pic('projects-heading', 'Projects', '100%'), '',
  ...projectRows,
  pic('achievements', `Achievements: ${cfg.achievements.map((a) => a.title).join('; ')}`, '100%'), '',
  pic('profiles-heading', 'Coding profiles', '100%'), '',
  ...linkRow(cfg.profiles),
  pic('focus', `Current focus: ${Object.entries(cfg.focus).map(([k, v]) => `${k}: ${v.join(', ')}`).join('. ')}`, '100%'), '',
  ...linkRow(cfg.links),
  pic('footer', 'git push origin main. Everything up-to-date.', '100%'), '',
].join('\n');
await fs.writeFile(path.join(root, 'README.md'), md);

// ---- local preview page (open profile/preview.html in a browser)
const order = ['header', 'about', 'activity', 'stack', 'expertise', ['stats', 'languages'], 'streak', 'contributions', 'projects-heading', ['project-1', 'project-2'], ['project-3', 'project-4'], 'achievements', 'profiles-heading', cfg.profiles.map((l) => `link-${l.id}`), 'focus', cfg.links.map((l) => `link-${l.id}`), 'footer'];
const tile = (n, w) => `<img data-card="${n}" style="width:${w}" alt="${n}">`;
const rowsHtml = order.map((o) => (Array.isArray(o) ? `<div class="row">${o.map((n) => tile(n, o.length === 2 ? '49%' : '23%')).join('')}</div>` : tile(o, '100%'))).join('\n');
const preview = `<!doctype html><meta charset="utf-8"><title>Profile cards preview</title>
<style>body{margin:0;font:14px system-ui;transition:background .2s}.bar{position:sticky;top:0;padding:10px 16px;display:flex;gap:8px;align-items:center;background:inherit;border-bottom:1px solid #8884;z-index:2}
button{font:inherit;padding:4px 12px;border-radius:6px;border:1px solid #8886;background:transparent;color:inherit;cursor:pointer}button.on{background:#8b5cf6;color:#fff;border-color:#8b5cf6}
.page{width:830px;max-width:100%;margin:20px auto;display:flex;flex-direction:column;gap:12px}.row{display:flex;justify-content:space-between}img{display:block}</style>
<div class="bar"><b>Preview at README width (830px)</b><button data-m="light">Light</button><button data-m="dark">Dark</button></div>
<div class="page">${rowsHtml}</div>
<script>
const set=m=>{document.body.style.background=m==='dark'?'#0d1117':'#ffffff';document.body.style.color=m==='dark'?'#e6edf3':'#1f2328';
document.querySelectorAll('img[data-card]').forEach(i=>i.src='cards/'+i.dataset.card+'-'+m+'.svg');
document.querySelectorAll('button[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m))};
document.querySelectorAll('button[data-m]').forEach(b=>b.onclick=()=>set(b.dataset.m));
set(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
</script>`;
await fs.writeFile(path.join(here, 'preview.html'), preview);
console.log('Wrote README.md and profile/preview.html');
