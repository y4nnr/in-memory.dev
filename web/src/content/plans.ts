/*
 * Planned content for the sections that are not built yet. Each entry is listed with a status badge,
 * so the site structure is visible today and fills in as case studies and articles ship.
 */

export type Status = 'live' | 'in-design' | 'planned';

export type CaseStudy = {
  id: string;
  title: string;
  status: Status;
  summary: string;
  /** The parts of the application, each showing one or more Valkey patterns. */
  parts: { name: string; valkey: string }[];
};

export const CASE_STUDIES: CaseStudy[] = [
  {
    id: 'stadium',
    title: 'A day at the stadium',
    status: 'in-design',
    summary:
      'Game day, from gates opening to the final whistle. Click around an illustrated stadium to see the system behind each part of it, running live.',
    parts: [
      { name: 'Ticket booths and gates', valkey: 'Streams waiting room, Bitmaps, Functions, rate limiting, HyperLogLog' },
      { name: 'Food stands', valkey: 'Streams + consumer groups, counters, Sorted Sets' },
      { name: 'Big screen stats', valkey: 'Streams, Hashes, Sorted Sets, Pub/Sub' },
      { name: 'Press box', valkey: 'Pub/Sub fan-out, cache-aside' },
      { name: 'Weather station', valkey: 'Streams as time series, windowed averages, alerts' },
      { name: 'TV feed', valkey: 'Segment caching, sessions, live viewer counts' },
      { name: 'Parking and rideshare', valkey: 'Geospatial search' },
    ],
  },
  {
    id: 'ecommerce',
    title: 'An online store with Valkey',
    status: 'planned',
    summary: 'A complete shop with Valkey as the only backend: catalog, search, cart, stock, checkout, orders and recommendations.',
    parts: [
      { name: 'Catalog and search', valkey: 'Hashes / JSON, full-text and vector search' },
      { name: 'Cart and sessions', valkey: 'Hashes with field TTL' },
      { name: 'Stock and checkout', valkey: 'Functions, transactions' },
      { name: 'Orders pipeline', valkey: 'Streams + consumer groups' },
      { name: 'Recommendations and best sellers', valkey: 'Sets, Sorted Sets' },
      { name: 'Flash sales', valkey: 'Rate limiting, queues' },
    ],
  },
];

export type ArticlePlan = { id: string; title: string; status: Status; summary: string; tags: string[] };

export const ARTICLES: ArticlePlan[] = [
  { id: 'data-types', title: 'Choosing the right data type', status: 'planned', summary: 'A practical guide from "I need to store X" to the Valkey structure that fits.', tags: ['Data types'] },
  { id: 'pubsub-or-streams', title: 'Pub/Sub or Streams?', status: 'planned', summary: 'Fire-and-forget versus durable messaging, and how to pick.', tags: ['Pub/Sub', 'Streams'] },
  { id: 'hash-field-ttl', title: 'Expiring hash fields in Valkey 9', status: 'planned', summary: 'HSETEX and HTTL: per-field TTLs and the patterns they unlock.', tags: ['Hash', 'TTL'] },
  { id: 'functions', title: 'Atomic business rules with Functions', status: 'planned', summary: 'Moving logic next to the data, and when not to.', tags: ['Functions'] },
];

export const STATUS_LABEL: Record<Status, string> = { live: 'Live', 'in-design': 'In design', planned: 'Planned' };
