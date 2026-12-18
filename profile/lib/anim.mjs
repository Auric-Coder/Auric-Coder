// CSS-only looping animation. Every card runs one cycle of T seconds:
//   build (staggered, rippling) -> hold (finished card) -> clear (together) -> short pause -> build again.
// Keyframes are bucketed per delay (40 ms steps) so thousands of squares share a few dozen rules.
const pct = (x) => +x.toFixed(2);
const HOLD_END = 90; // % of the cycle where the clear starts
const CLEAR_END = 94;

const STATES = {
  pop:  { hid: 'opacity:0;transform:scale(.2)',           mid: 'opacity:1;transform:scale(1.18)',        full: 'opacity:1;transform:scale(1)' },
  drop: { hid: 'opacity:0;transform:translateY(-28px)',   mid: 'opacity:1;transform:translateY(3px)',    full: 'opacity:1;transform:translateY(0)' },
  flip: { hid: 'opacity:0;transform:scaleY(0)',           mid: 'opacity:1;transform:scaleY(1.06)',       full: 'opacity:1;transform:scaleY(1)' },
  fade: { hid: 'opacity:0;transform:translateY(9px)',     mid: 'opacity:1;transform:translateY(-1px)',   full: 'opacity:1;transform:translateY(0)' },
  vis:  { hid: 'opacity:0',                               mid: 'opacity:1',                              full: 'opacity:1' },
};

export class Anim {
  constructor(T = 12) { this.T = T; this.rules = new Map(); }

  // class name for a "build" animation that starts `delay` seconds into the cycle
  cls(kind, delay = 0) {
    const step = Math.round(delay / 0.04);
    const name = `${kind}${step}`;
    if (!this.rules.has(name)) this.rules.set(name, this.#build(kind, step * 0.04, name));
    return name;
  }

  // a line that grows from the top (scaleY 0 -> 1) between start and start+dur
  grow(start, dur) {
    const name = `grow${Math.round(start * 25)}x${Math.round(dur * 25)}`;
    if (!this.rules.has(name)) {
      const T = this.T, a = pct((start / T) * 100), b = pct(((start + dur) / T) * 100);
      this.rules.set(name,
        `@keyframes ${name}{0%,${a}%{opacity:1;transform:scaleY(0)}${b}%,${HOLD_END}%{opacity:1;transform:scaleY(1)}${CLEAR_END}%,100%{opacity:0;transform:scaleY(1)}}` +
        `.${name}{animation:${name} ${T}s ease-out infinite;transform-box:fill-box;transform-origin:50% 0}`);
    }
    return name;
  }

  // a path (needs pathLength="1") that draws itself between start and start+dur
  draw(start, dur) {
    const name = `draw${Math.round(start * 25)}x${Math.round(dur * 25)}`;
    if (!this.rules.has(name)) {
      const T = this.T, a = pct((start / T) * 100), b = pct(((start + dur) / T) * 100);
      this.rules.set(name,
        `@keyframes ${name}{0%,${a}%{stroke-dashoffset:1;opacity:1}${b}%,${HOLD_END}%{stroke-dashoffset:0;opacity:1}${CLEAR_END}%,100%{stroke-dashoffset:0;opacity:0}}` +
        `.${name}{stroke-dasharray:1;stroke-dashoffset:0;animation:${name} ${T}s ease-out infinite}`);
    }
    return name;
  }

  // brief glow that passes by at the given times (seconds); half-width w
  sweep(centers, w = 0.7) {
    const name = `sw${centers.map((c) => Math.round(c * 25)).join('_')}x${Math.round(w * 25)}`;
    if (!this.rules.has(name)) {
      const T = this.T; let kf = '0%{opacity:0}';
      for (const c of centers) {
        kf += `${pct(((c - w) / T) * 100)}%{opacity:0}${pct((c / T) * 100)}%{opacity:.95}${pct(((c + w) / T) * 100)}%{opacity:0}`;
      }
      this.rules.set(name, `@keyframes ${name}{${kf}100%{opacity:0}}.${name}{opacity:0;animation:${name} ${T}s linear infinite}`);
    }
    return name;
  }

  #build(kind, d, name) {
    const T = this.T, st = STATES[kind];
    const s = pct((d / T) * 100), up = pct(s + (0.32 / T) * 100), up2 = pct(s + (0.52 / T) * 100);
    const kf = `@keyframes ${name}{0%,${s}%{${st.hid}}${up}%{${st.mid}}${up2}%,${HOLD_END}%{${st.full}}${CLEAR_END}%,100%{${st.hid}}}`;
    return `${kf}.${name}{animation:${name} ${T}s ease-out infinite;transform-box:fill-box;transform-origin:center}`;
  }

  css() {
    return [...this.rules.values()].join('') +
      '@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}.blink{animation:blink 1.1s steps(1) infinite}' +
      '@media (prefers-reduced-motion:reduce){[class]{animation:none!important}}';
  }
}
