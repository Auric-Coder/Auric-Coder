import { ramp } from './util.mjs';

// Violet palette rebuilt from the original red scheme: 5 contribution levels (empty -> full)
export const PAL = {
  light: {
    card: '#F8F5FF', border: '#DDD3F3', text: '#1A1030', sub: '#6B5F8A', tile: '#F1ECFC',
    levels: ['#ECE4FA', '#D2C0F7', '#A78BFA', '#6D28D9', '#3B0F8C'],
    accent: '#6D28D9', extra: { indigo: '#4F46E5', blue: '#2563EB' },
  },
  dark: {
    card: '#0F0B1E', border: '#2A2150', text: '#F3EEFF', sub: '#A79BC9', tile: '#16102B',
    levels: ['#211A40', '#44289B', '#7C3AED', '#A78BFA', '#DDD6FE'],
    accent: '#A78BFA', extra: { indigo: '#818CF8', blue: '#60A5FA' },
  },
};

// 7 shades of the accent for the pixel portrait (dim -> bright in dark mode, light -> deep in light mode)
export const photoShades = (pal) => Array.from({ length: 7 }, (_, i) => ramp(pal.levels.slice(1), i / 6));
