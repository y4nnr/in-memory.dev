import type { ComponentType } from 'react';
import type { Flow, Shape } from '../components/Diagrams.tsx';
import Counter from './Counter.tsx';
import Leaderboard from './Leaderboard.tsx';
import Cache from './Cache.tsx';
import Seats from './Seats.tsx';
import Users from './Users.tsx';
import Chat from './Chat.tsx';
import Geo from './Geo.tsx';
import Connect4 from './Connect4.tsx';

export type Demo = {
  id: string;
  title: string;
  group: string;
  summary: string;
  types: string[];
  commands: string[];
  /** How the use case is built, step by step. */
  steps: string[];
  /** One typical request, from the browser down to Valkey. Actor 0 is always the browser. */
  flow: Flow;
  /** The keys the demo uses (shown without the per-visitor prefix), each drawn as a diagram. */
  model: { key: string; type: string; shape: Shape; why: string }[];
  /** Extra diagrams that explain how the keys are used together. */
  figures?: { title: string; caption: string; shape: Shape }[];
  source: string; // file name in server/src/demos
  Component: ComponentType;
};

const B = 0, S = 1, V = 2; // actor indexes: Browser, Server, Valkey
const ACTORS = ['Browser', 'Node server', 'Valkey'];
const seatLabel = (i: number) => `${String.fromCharCode(65 + Math.floor(i / 8))}${(i % 8) + 1}`;

export const DEMOS: Demo[] = [
  {
    id: 'counter', title: 'Counter', group: 'Basics', source: 'counter', Component: Counter,
    summary: 'Atomic counters for likes, views or stock levels — no race conditions.',
    types: ['String'], commands: ['GET', 'INCRBY', 'DECRBY', 'SET', 'DEL'],
    steps: [
      'One key holds the number as a String. Valkey stores it compactly and understands it as an integer.',
      'The + and − buttons call INCRBY / DECRBY. Valkey does the read-add-write itself, in one step, so two clicks at the same moment can never overwrite each other.',
      'Reading is a plain GET; a missing key simply means 0. SET overwrites the value and DEL resets it.',
    ],
    flow: {
      actors: ACTORS,
      steps: [
        { from: B, to: S, label: 'POST /api/counter/incr {by: 5}' },
        { from: S, to: V, label: 'INCRBY counter 5' },
        { self: V, label: 'read 42 → add 5 → write 47, in one step' },
        { from: V, to: S, label: '(integer) 47', reply: true },
        { from: S, to: B, label: '{ value: 47 }', reply: true },
        { section: 'Without INCRBY: a race' },
        { note: S, label: 'GET → 42 … another client also reads 42 … SET 43 twice: one click is lost' },
      ],
    },
    model: [
      { key: 'counter', type: 'String', shape: { kind: 'string', value: '47' }, why: 'An integer stored as a string; INCRBY/DECRBY update it atomically.' },
    ],
  },
  {
    id: 'leaderboard', title: 'Leaderboard', group: 'Basics', source: 'leaderboard', Component: Leaderboard,
    summary: 'A ranking that is always sorted, updated in O(log N).',
    types: ['Sorted Set'], commands: ['ZADD', 'ZINCRBY', 'ZREVRANGE', 'ZREM'],
    steps: [
      'Every player is a member of one Sorted Set, with their points as the score.',
      'ZADD inserts or updates a player (members are unique), ZINCRBY adds points atomically, ZREM removes one.',
      'The set is kept ordered on every write (O(log N)), so reading the ranking is just ZREVRANGE … WITHSCORES — no sorting at read time.',
    ],
    flow: {
      actors: ACTORS,
      steps: [
        { from: B, to: S, label: 'POST /api/leaderboard/ada/incr' },
        { from: S, to: V, label: 'ZINCRBY leaderboard 100 ada' },
        { self: V, label: 'ada moves up: 1820 → 1920, O(log N)' },
        { from: V, to: S, label: '"1920"', reply: true },
        { section: 'Then the page reloads the ranking' },
        { from: B, to: S, label: 'GET /api/leaderboard' },
        { from: S, to: V, label: 'ZREVRANGE leaderboard 0 -1 WITHSCORES' },
        { from: V, to: S, label: 'grace 2140 · ada 1920 · margaret 1730 …', reply: true },
        { from: S, to: B, label: '{ entries: [...] } already sorted', reply: true },
      ],
    },
    model: [
      {
        key: 'leaderboard', type: 'Sorted Set',
        shape: { kind: 'zset', entries: [['ada', 1920], ['linus', 1560], ['grace', 2140], ['alan', 990], ['margaret', 1730], ['ken', 1215]], scoreLabel: 'points' },
        why: 'Unique members ordered by score. ZREVRANK gives a rank, ZREVRANGE 0 9 the top 10, both without sorting anything.',
      },
    ],
  },
  {
    id: 'cache', title: 'API cache', group: 'Basics', source: 'cache', Component: Cache,
    summary: 'Cache-aside in front of a slow API, with automatic expiry.',
    types: ['String', 'TTL'], commands: ['GET', 'SET EX', 'TTL', 'DEL'],
    steps: [
      'Cache-aside: the server first looks for the city in Valkey with GET.',
      'On a hit the JSON is returned immediately. On a miss the server calls the Open-Meteo API, then stores the answer with SET … EX 60.',
      'The EX option gives the key a TTL: Valkey deletes it by itself after 60 seconds, so data never gets too stale and no cleanup job is needed.',
      '"Bypass cache" always calls the API and refreshes the entry; "Evict" deletes it with DEL.',
    ],
    flow: {
      actors: ['Browser', 'Node server', 'Valkey', 'Open-Meteo API'],
      steps: [
        { from: 0, to: 1, label: 'GET /api/cache/paris' },
        { from: 1, to: 2, label: 'GET cache:weather:paris' },
        { section: 'Cache hit · ~0.3 ms' },
        { from: 2, to: 1, label: '{"temperature":6.9,…}', reply: true },
        { from: 1, to: 0, label: '{ source: "cache" }', reply: true },
        { section: 'Cache miss · ~100 ms' },
        { from: 2, to: 1, label: '(nil)', reply: true },
        { from: 1, to: 3, label: 'GET /v1/forecast?lat…' },
        { from: 3, to: 1, label: 'weather JSON', reply: true },
        { from: 1, to: 2, label: 'SET cache:weather:paris … EX 60' },
        { from: 1, to: 0, label: '{ source: "api" }', reply: true },
        { section: '60 s later' },
        { self: 2, label: 'key expires: next GET is a miss' },
      ],
    },
    model: [
      {
        key: 'cache:weather:<city>', type: 'String + TTL',
        shape: { kind: 'string', value: '{"temperature":6.9,"humidity":89,"wind":14.2,"code":3}', ttl: 60, json: true },
        why: 'One key per city, holding the API response as JSON. The TTL is the freshness policy: no cleanup job needed.',
      },
    ],
  },
  {
    id: 'seats', title: 'Seats & cart', group: 'E-commerce', source: 'seats', Component: Seats,
    summary: 'Seat map as a bitmap, a cart whose items expire one by one, rules enforced atomically.',
    types: ['Bitmap', 'Hash', 'Functions'], commands: ['SETBIT', 'BITCOUNT', 'HSETEX', 'HTTL', 'FCALL'],
    steps: [
      'Seat state is two Bitmaps: bit n of seats:selected is 1 when seat n is picked, bit n of seats:sold when it is sold. 32 seats fit in 4 bytes.',
      'Clicking a seat runs FCALL seat_toggle, a Valkey Function (Lua running inside the server). It checks sold / in cart / the 4-seat limit and flips the bit in one atomic step, so the rules can’t be bypassed by concurrent clicks.',
      '"Add to cart" (cart_add) moves the selected bits into the cart Hash. Each line is written with HSETEX … EX 120, so every seat has its own expiry and is released on its own (hash field TTL, new in Valkey 9).',
      'Checkout (cart_checkout) sets the matching bits in seats:sold and deletes the cart.',
    ],
    flow: {
      actors: ['Browser', 'Node server', 'Valkey (Function)'],
      steps: [
        { from: B, to: S, label: 'POST /api/seats/3/toggle' },
        { from: S, to: V, label: 'FCALL seat_toggle 3 selected sold cart 3 4' },
        { self: V, label: 'GETBIT sold 3 → 0 · HEXISTS cart seat:3 → 0' },
        { self: V, label: 'BITCOUNT selected + HLEN cart < 4 ?' },
        { self: V, label: 'SETBIT selected 3 1' },
        { from: V, to: S, label: '(integer) 1', reply: true },
        { section: 'Add to cart' },
        { from: S, to: V, label: 'FCALL cart_add 2 selected cart 32 12 120' },
        { self: V, label: 'per bit: HSETEX cart EX 120 FIELDS 1 seat:3 12' },
        { self: V, label: 'DEL selected' },
        { section: 'Seat by seat, 120 s later' },
        { self: V, label: 'field seat:3 expires → seat is free again' },
      ],
    },
    model: [
      {
        key: 'seats:selected', type: 'Bitmap',
        shape: { kind: 'bitmap', bits: '00011000000000000000000000000000', rowLabels: ['row A', 'row B', 'row C', 'row D'], cellLabel: seatLabel },
        why: 'One bit per seat: A4 and A5 are being picked. SETBIT/GETBIT are O(1) and the whole map is 4 bytes.',
      },
      {
        key: 'seats:sold', type: 'Bitmap',
        shape: { kind: 'bitmap', bits: '00000000011001100000000000011000', rowLabels: ['row A', 'row B', 'row C', 'row D'], cellLabel: seatLabel, on: 'muted' },
        why: 'Sold seats, set at checkout. BITCOUNT seats:sold = tickets sold.',
      },
      {
        key: 'cart', type: 'Hash (field TTL)',
        shape: { kind: 'hash', fields: [['seat:12', '12', 34], ['seat:13', '12', 87], ['seat:20', '12', 116]] },
        why: 'One field per seat with its price. Each field expires on its own, so seats are released one by one.',
      },
      {
        key: 'toolbox_seats', type: 'Function library',
        shape: { kind: 'functions', library: 'toolbox_seats', fns: [['seat_toggle', 'check rules, flip one bit'], ['cart_add', 'selected bits → cart fields'], ['cart_checkout', 'cart fields → sold bits']] },
        why: 'Business rules executed atomically next to the data: no other command runs in between.',
      },
    ],
  },
  {
    id: 'users', title: 'Users & sets', group: 'Data modeling', source: 'users', Component: Users,
    summary: 'Objects as Hashes, Sets as indexes, and set algebra to query them.',
    types: ['Hash', 'Set', 'Transaction'], commands: ['HSET', 'SADD', 'SINTER', 'SUNION', 'SDIFF', 'MULTI'],
    steps: [
      'Each user is a Hash: one key per object, one field per attribute — like a row, but schemaless.',
      'Sets act as indexes: users:all, users:premium, users:online and one set per region hold user ids.',
      'Creating a user is one MULTI/EXEC transaction (HSET + several SADD), so the indexes are never half-updated. SADD on users:usernames returns 0 when a name is taken: a free uniqueness check.',
      'Queries are set algebra computed inside Valkey: SINTER (online AND premium), SUNION (either), SDIFF (premium but NOT online).',
      'Listing users fetches all Hashes in one pipelined round trip.',
    ],
    flow: {
      actors: ACTORS,
      steps: [
        { from: B, to: S, label: 'POST /api/users {username: "ada", …}' },
        { from: S, to: V, label: 'SADD users:usernames ada' },
        { from: V, to: S, label: '1 = name was free (0 → 409 taken)', reply: true },
        { from: S, to: V, label: 'MULTI' },
        { from: S, to: V, label: 'HSET user:a1b2 username ada name … region …' },
        { from: S, to: V, label: 'SADD users:all a1b2 (+ premium, region)' },
        { from: S, to: V, label: 'EXEC' },
        { self: V, label: 'all writes applied together' },
        { section: 'Query: online ∩ premium' },
        { from: B, to: S, label: 'GET /api/users/sets\n?a=online&op=inter&b=premium' },
        { from: S, to: V, label: 'SINTER users:online users:premium' },
        { from: V, to: S, label: '{a1b2, 7c3e}', reply: true },
      ],
    },
    model: [
      {
        key: 'user:<id>', type: 'Hash',
        shape: { kind: 'hash', fields: [['username', 'ada'], ['name', 'Ada Lovelace'], ['region', 'europe'], ['premium', '1'], ['createdAt', '1764590000000']] },
        why: 'The user object, one field per attribute. HGET reads one field, HGETALL the whole object.',
      },
      { key: 'users:all', type: 'Set', shape: { kind: 'set', members: ['a1b2', '7c3e', '0f9d', '5e21', 'b4c8', '93aa'] }, why: 'Index of every user id: SMEMBERS lists them, SCARD counts them.' },
      { key: 'users:premium', type: 'Set', shape: { kind: 'set', members: ['a1b2', '7c3e', 'b4c8'] }, why: 'A flag stored as membership. Ready for set algebra.' },
      { key: 'users:online', type: 'Set', shape: { kind: 'set', members: ['a1b2', '7c3e', '0f9d'] }, why: 'Toggled by SADD / SREM when the switch changes.' },
      { key: 'users:region:<region>', type: 'Set', shape: { kind: 'set', members: ['a1b2', '0f9d'] }, why: 'One index per region (here europe).' },
      { key: 'users:usernames', type: 'Set', shape: { kind: 'set', members: ['ada', 'grace', 'alan', 'katherine', 'tu', 'wangari'] }, why: 'Enforces unique usernames: SADD returns 0 for a duplicate.' },
    ],
    figures: [
      {
        title: 'Set algebra: users:online vs users:premium',
        caption: 'The sets hold ids that point to user:<id> hashes (a1b2 = ada, 7c3e = grace, 0f9d = alan, b4c8 = tu). Valkey computes the result server-side, so only the answer travels over the network.',
        shape: { kind: 'venn', a: { name: 'users:online', members: ['alan', 'ada', 'grace'] }, b: { name: 'users:premium', members: ['ada', 'grace', 'tu'] } },
      },
    ],
  },
  {
    id: 'chat', title: 'Chat', group: 'Realtime', source: 'chat', Component: Chat,
    summary: 'Instant messaging with Pub/Sub, pushed to the browser over WebSocket.',
    types: ['Pub/Sub'], commands: ['PUBLISH', 'PSUBSCRIBE'],
    steps: [
      'Sending a message is a single PUBLISH on the chat channel. Valkey pushes it to every connected subscriber immediately.',
      'The Node server holds one PSUBSCRIBE tb:s:*:chat for all visitors and forwards each message to the right browser over a WebSocket.',
      'Pub/Sub keeps nothing: subscribers that are offline miss the message, and there is no history. For durable messaging you would use a Stream instead.',
    ],
    flow: {
      actors: ACTORS,
      steps: [
        { from: S, to: V, label: 'PSUBSCRIBE tb:s:*:chat   (once, at startup)' },
        { section: 'Alice sends a message' },
        { from: B, to: S, label: 'POST /api/chat {from: "Alice", text}' },
        { from: S, to: V, label: 'PUBLISH chat {"from":"Alice",…}' },
        { from: V, to: S, label: '(integer) 1 subscriber reached', reply: true },
        { from: V, to: S, label: 'pmessage chat {…}   (push)', reply: true },
        { from: S, to: B, label: 'WebSocket {type: "chat", …}', reply: true },
        { self: B, label: 'shown in Alice’s and Bob’s windows' },
      ],
    },
    model: [
      {
        key: 'chat', type: 'Pub/Sub channel',
        shape: { kind: 'channel', channel: 'chat', publisher: 'Alice', subscribers: ['Node server', 'other subscriber', '(not connected)'] },
        why: 'A channel, not a key: messages are delivered to current subscribers, never stored.',
      },
    ],
  },
  {
    id: 'geo', title: 'Nearby cars', group: 'Realtime', source: 'geo', Component: Geo,
    summary: 'Find what is around you, nearest first.',
    types: ['Geospatial'], commands: ['GEOADD', 'GEOSEARCH', 'GEOPOS', 'ZREM'],
    steps: [
      'GEOADD stores each car with its longitude/latitude in a geo index.',
      'Clicking the map runs GEOSEARCH FROMLONLAT … BYRADIUS … ASC WITHDIST: every car inside the circle, nearest first, with its distance.',
      'A geo index is a Sorted Set underneath (the score encodes the position as a geohash), so ZRANGE lists the cars and ZREM removes one.',
    ],
    flow: {
      actors: ACTORS,
      steps: [
        { from: B, to: S, label: 'POST /api/geo/cars {name, lng, lat}' },
        { from: S, to: V, label: 'GEOADD cars 2.3376 48.8606 "Car 1 · Louvre"' },
        { self: V, label: 'ZADD cars 3663832793505300 "Car 1 · Louvre"' },
        { section: 'Click on the map' },
        { from: B, to: S, label: 'GET /api/geo/nearby\n?lng=2.34&lat=48.858&radius=2' },
        { from: S, to: V, label: 'GEOSEARCH cars FROMLONLAT 2.34 48.858\nBYRADIUS 2 km ASC WITHDIST' },
        { from: V, to: S, label: '"Car 1 · Louvre" 0.3382\n"Car 2 · Opéra" 1.6609', reply: true },
      ],
    },
    model: [
      {
        key: 'cars', type: 'Geo (Sorted Set)',
        shape: {
          kind: 'geo', center: [2.34, 48.858], radiusKm: 2,
          points: [
            ['Car 1 · Louvre', 2.3376, 48.8606], ['Car 2 · Opéra', 2.3317, 48.8719], ['Car 3 · Montparnasse', 2.3212, 48.8421],
            ['Car 4 · Bastille', 2.3691, 48.8532], ['Car 5 · Montmartre', 2.3431, 48.8867], ['Car 6 · Eiffel Tower', 2.2945, 48.8584],
            ['Car 8 · Bercy', 2.3829, 48.8386],
          ],
          scores: [['Car 4 · Bastille', '3663832785821013'], ['Car 1 · Louvre', '3663832793505300'], ['Car 2 · Opéra', '3663832808601888']],
        },
        why: 'Radius and box searches with distances, in O(log N + M). The real scores come from this Valkey.',
      },
    ],
  },
  {
    id: 'connect4', title: 'Connect 4', group: 'Realtime', source: 'connect4', Component: Connect4,
    summary: 'Game state as a List of moves, with optimistic locking.',
    types: ['List', 'WATCH'], commands: ['RPUSH', 'LRANGE', 'RPOP', 'WATCH', 'MULTI'],
    steps: [
      'The whole game is a List of column numbers, one per move. Red plays even positions, yellow odd ones.',
      'The server rebuilds the board by replaying the list, then checks the last disc for four in a row.',
      'A move is WATCH → LRANGE → validate → MULTI RPUSH EXEC. If the list changed in between (someone else moved), EXEC returns nothing and the server retries: optimistic locking, no lock held.',
      'Undo is RPOP; a new game is DEL.',
    ],
    flow: {
      actors: ACTORS,
      steps: [
        { from: B, to: S, label: 'POST /api/connect4/move {col: 4}' },
        { from: S, to: V, label: 'WATCH connect4:moves' },
        { from: S, to: V, label: 'LRANGE connect4:moves 0 -1' },
        { from: V, to: S, label: '[3, 3, 4, 2, 5]', reply: true },
        { self: S, label: 'replay → column 4 not full, game not over' },
        { from: S, to: V, label: 'MULTI · RPUSH connect4:moves 4 · EXEC' },
        { section: 'Nobody else moved' },
        { from: V, to: S, label: '[6] → move saved', reply: true },
        { section: 'Another move landed after WATCH' },
        { from: V, to: S, label: '(nil) → transaction dropped', reply: true },
        { self: S, label: 'retry from WATCH (up to 5 times)' },
      ],
    },
    model: [
      {
        key: 'connect4:moves', type: 'List',
        shape: { kind: 'list', items: ['3', '3', '4', '2', '5', '4'], colors: ['red', 'yellow', 'red', 'yellow', 'red', 'yellow'] },
        why: 'An append-only move log. Red discs are even indexes, yellow ones odd.',
      },
    ],
    figures: [
      {
        title: 'The board is derived from the List',
        caption: 'Each value is a column; the disc falls on top of the ones already there. Undo = RPOP removes the last one.',
        shape: { kind: 'replay', moves: [3, 3, 4, 2, 5, 4] },
      },
    ],
  },
];

/** Every topic (data type or feature) used by at least one use case, for the topic filters on the use cases page. */
export const ALL_TYPES = [...new Set(DEMOS.flatMap((d) => d.types))];
