import { useEffect, useState } from 'react';

/*
 * Accent colours the visitor can pick (palette button in the header). Each one has a light and a dark version,
 * as Material-style tones: the accent, the text on it, a tonal fill for selected items and the text on that fill.
 * This table is the only source: the CSS rules are generated from it below.
 */

type Tones = { accent: string; text: string; soft: string; softText: string };
export type Accent = { id: string; name: string; light: Tones; dark: Tones };

const tones = (accent: string, text: string, soft: string, softText: string): Tones => ({ accent, text, soft, softText });

export const ACCENTS: Accent[] = [
  {
    id: 'blue', name: 'Blue',
    light: tones('#0b57d0', '#ffffff', '#d3e3fd', '#041e49'),
    dark: tones('#a8c7fa', '#062e6f', 'rgb(168 199 250 / 0.24)', '#d3e3fd'),
  },
  {
    id: 'teal', name: 'Teal',
    light: tones('#006a66', '#ffffff', '#b2f0ec', '#00201f'),
    dark: tones('#80d5d0', '#003735', 'rgb(128 213 208 / 0.18)', '#b2f0ec'),
  },
  {
    id: 'green', name: 'Green',
    light: tones('#146c2e', '#ffffff', '#c4eed0', '#072711'),
    dark: tones('#7fd99a', '#00391b', 'rgb(127 217 154 / 0.18)', '#b5f2c6'),
  },
  {
    id: 'amber', name: 'Amber',
    light: tones('#8a5100', '#ffffff', '#ffddb3', '#2c1600'),
    dark: tones('#ffc46e', '#402800', 'rgb(255 196 110 / 0.18)', '#ffe0b5'),
  },
  {
    id: 'coral', name: 'Coral',
    light: tones('#9c4127', '#ffffff', '#ffdbd0', '#3b0a00'),
    dark: tones('#ffb4a4', '#5f1508', 'rgb(255 180 164 / 0.18)', '#ffdad3'),
  },
  {
    id: 'rose', name: 'Rose',
    light: tones('#984061', '#ffffff', '#ffd9e2', '#3e001d'),
    dark: tones('#ffb0c8', '#5e1133', 'rgb(255 176 200 / 0.2)', '#ffd9e2'),
  },
  {
    id: 'violet', name: 'Violet',
    light: tones('#6750a4', '#ffffff', '#eaddff', '#21005d'),
    dark: tones('#d0bcff', '#381e72', 'rgb(208 188 255 / 0.2)', '#eaddff'),
  },
  {
    id: 'graphite', name: 'Graphite',
    light: tones('#3c4043', '#ffffff', '#e3e3e3', '#1f1f1f'),
    dark: tones('#e3e3e3', '#131314', '#333537', '#f1f3f4'),
  },
];

const KEY = 'tb-accent';

const vars = (t: Tones) => `--accent: ${t.accent}; --accent-text: ${t.text}; --accent-soft: ${t.soft}; --accent-soft-text: ${t.softText};`;

// One rule per accent and theme, injected once, before the first render. Placed after the stylesheet's own
// theme rules, and more specific, so they win.
const style = document.createElement('style');
style.textContent = ACCENTS.map((a) =>
  `:root[data-accent="${a.id}"] { ${vars(a.light)} }\n:root[data-accent="${a.id}"][data-theme="dark"] { ${vars(a.dark)} }`,
).join('\n');
document.head.append(style);

function readAccent() {
  const saved = localStorage.getItem(KEY);
  return ACCENTS.some((a) => a.id === saved) ? saved! : 'blue';
}

document.documentElement.dataset.accent = readAccent();

/** The visitor's accent colour, saved in localStorage. */
export function useAccent() {
  const [accent, setAccent] = useState(readAccent);
  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    localStorage.setItem(KEY, accent);
  }, [accent]);
  return [accent, setAccent] as const;
}
