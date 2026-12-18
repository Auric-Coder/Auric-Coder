import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const dir = path.join(path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json')), 'files');
const cache = new Map();
const load = (w) => { if (!cache.has(w)) cache.set(w, fs.readFileSync(path.join(dir, `jetbrains-mono-latin-${w}-normal.woff2`))); return cache.get(w); };

// Returns @font-face CSS with JetBrains Mono cut down to the characters one card uses.
export async function fontFaceCss(used) {
  let css = '';
  for (const w of [400, 700]) {
    const chars = [...(used[w] || [])].join('');
    if (!chars.trim()) continue;
    const buf = await subsetFont(load(w), ' ' + chars, { targetFormat: 'woff2' });
    css += `@font-face{font-family:JB;font-weight:${w};src:url(data:font/woff2;base64,${Buffer.from(buf).toString('base64')}) format('woff2')}`;
  }
  return css;
}
