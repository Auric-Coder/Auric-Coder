import * as si from 'simple-icons';
import { luminance, mix } from './util.mjs';

// name -> simple-icons export. Anything missing from simple-icons falls back to a drawn line icon.
const SI = {
  Python: 'siPython', PyTorch: 'siPytorch', TensorFlow: 'siTensorflow', Keras: 'siKeras', 'scikit-learn': 'siScikitlearn',
  NumPy: 'siNumpy', Pandas: 'siPandas', LangChain: 'siLangchain', Streamlit: 'siStreamlit', Flask: 'siFlask',
  Java: 'siOpenjdk', 'C++': 'siCplusplus', Linux: 'siLinux', Git: 'siGit', GitHub: 'siGithub', X: 'siX',
  Instagram: 'siInstagram', LeetCode: 'siLeetcode', GeeksforGeeks: 'siGeeksforgeeks', HackerRank: 'siHackerrank', Gmail: 'siGmail', ChromaDB: 'siChromadb', XGBoost: 'siXgboost', LinkedIn: 'siLinkedin',
};

const LINE = {
  Portfolio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  SQL: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  XGBoost: 'M4 20V15M9 20V11M14 20V13M19 20V6M3 21.5h18M15.5 6.2 19 4.2l1.2 3.6',
  LinkedIn: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 10.5V17M8 7.3v.2M12 17v-6.5M12 13.2c0-1.8 1.3-2.7 2.7-2.7S17.5 11.4 17.5 13.2V17',
  Email: 'M3.5 5.5h17v13h-17zM3.8 6.5 12 13l8.2-6.5',
  ChromaDB: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12 4 7.5M12 12v9',
};

// returns { kind:'fill'|'line', d, color }  (color = brand colour tuned for the mode, or null for the text colour)
export function getIcon(name, mode, pal, { brand = true } = {}) {
  const key = SI[name] && si[SI[name]];
  if (key) {
    let color = '#' + key.hex;
    if (!brand) color = pal.accent;
    else if (mode === 'dark' && luminance(color) < 0.2) color = pal.text;
    else if (mode === 'light' && luminance(color) > 0.5) color = mix(color, '#1A1030', 0.4);
    else if (mode === 'light' && luminance(color) < 0.04) color = pal.text;
    return { kind: 'fill', d: key.path, color };
  }
  const d = LINE[name];
  if (!d) throw new Error(`No icon for "${name}": add it to simple-icons mapping or LINE in icons.mjs`);
  return { kind: 'line', d, color: brand ? pal.accent : pal.accent };
}

// SVG markup for an icon of the given pixel size centred on (cx, cy)
export function iconSvg(icon, cx, cy, size) {
  const s = size / 24, x = cx - size / 2, y = cy - size / 2;
  const body = icon.kind === 'fill'
    ? `<path d="${icon.d}" fill="${icon.color}"/>`
    : `<path d="${icon.d}" fill="none" stroke="${icon.color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})">${body}</g>`;
}
