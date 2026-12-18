import { esc, r1 } from './util.mjs';
import { Anim } from './anim.mjs';
import { fontFaceCss } from './font.mjs';

export class Card {
  constructor({ file, width, height, mode, pal, T = 12, title, desc }) {
    Object.assign(this, { file, width, height, mode, pal, title, desc });
    this.anim = new Anim(T);
    this.parts = [];
    this.used = { 400: new Set(), 700: new Set() };
  }

  add(s) { this.parts.push(s); return this; }

  // text element; registers the characters so the embedded font only carries what this card needs
  text(x, y, str, { size = 16, weight = 400, fill = this.pal.text, anchor = 'start', cls = '', opacity = null } = {}) {
    str = String(str);
    for (const ch of str) this.used[weight].add(ch);
    const a = anchor === 'start' ? '' : ` text-anchor="${anchor}"`;
    const o = opacity == null ? '' : ` fill-opacity="${opacity}"`;
    return `<text${cls ? ` class="${cls}"` : ''} x="${r1(x)}" y="${r1(y)}" font-size="${size}"${weight === 700 ? ' font-weight="700"' : ''} fill="${fill}"${o}${a}>${esc(str)}</text>`;
  }

  // text split into one <tspan> per character (for typing effects)
  typed(x, y, parts, { size = 20, weight = 400, start = 0.2, step = 0.06 } = {}) {
    let i = 0, out = '';
    for (const [str, fill] of parts) {
      for (const ch of str) {
        this.used[weight].add(ch);
        out += `<tspan class="${this.anim.cls('vis', start + i * step)}" fill="${fill}">${esc(ch)}</tspan>`; i++;
      }
    }
    return { svg: `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" xml:space="preserve"${weight === 700 ? ' font-weight="700"' : ''}>${out}</text>`, count: i };
  }

  rect(x, y, w, h, { cls = '', fill = null, rx = 0, stroke = null, sw = 1, extra = '' } = {}) {
    return `<rect${cls ? ` class="${cls}"` : ''} x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${rx}"` : ''}${fill ? ` fill="${fill}"` : ''}${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${extra}/>`;
  }

  // "■ title  command" row shared by all cards, optional right-hand note
  heading(title, command, right = '') {
    const { pal } = this;
    this.add(this.rect(44, 38, 14, 14, { fill: pal.accent, rx: 3 }));
    this.add(this.text(68, 51, title, { size: 18, weight: 700 }));
    const tx = 68 + title.length * 10.8 + 14;
    this.add(this.text(tx, 51, command, { size: 14, fill: pal.sub }));
    if (right) this.add(this.text(this.width - 44, 51, right, { size: 13, fill: pal.sub, anchor: 'end' }));
  }

  async svg() {
    const { width: W, height: H, pal } = this;
    const levelCss = pal.levels.map((c, i) => `.l${i}{fill:${c}}`).join('');
    const css = (await fontFaceCss(this.used)) +
      `text,tspan{font-family:JB,'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-variant-ligatures:none}` +
      levelCss + (this.extraCss || '') + this.anim.css();
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">` +
      `<title id="t">${esc(this.title)}</title><desc id="d">${esc(this.desc || this.title)}</desc>` +
      `<style>${css}</style>` +
      `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16" fill="${pal.card}" stroke="${pal.border}"/>` +
      this.parts.join('') + `</svg>`;
  }
}
