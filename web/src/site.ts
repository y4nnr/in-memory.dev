/** The site's names: change them here and they change everywhere (header, page titles, footer). */
export const SITE_NAME = 'The In-Memory Cookbook';
/** Used where space is tight: phone header and browser tab titles. */
/** LF Projects' trademark policy: Valkey may describe what the site is for, but not be part of its name. */
export const TAGLINE = 'Recipes and stories';

export const SECTIONS = [
  { path: '/use-cases', title: 'Use cases', blurb: 'Small, focused demos: one pattern each, running live on Valkey.' },
  { path: '/case-studies', title: 'Case studies', blurb: 'Complete applications where many patterns work together.' },
  { path: '/articles', title: 'Articles', blurb: 'Explainers, deep dives and comparisons, with live examples.' },
] as const;

export function setTitle(...parts: string[]) {
  document.title = [...parts, SITE_NAME].join(' · ');
}
