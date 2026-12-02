// Connect 4 — the game is a List of moves (column numbers). The board is rebuilt from it.
// A move uses WATCH + MULTI/EXEC (optimistic locking): if another move lands first, EXEC
// aborts and we retry with the fresh state — no locks, no double moves.
import type { FastifyInstance } from 'fastify';
import { db, httpError, key } from '../valkey.ts';

export const COLS = 7;
export const ROWS = 6;
type Player = 'red' | 'yellow';

/** Replays moves into a board[col][row] (row 0 = bottom) and finds the winner. */
export function replay(moves: number[]) {
  const board: (Player | null)[][] = Array.from({ length: COLS }, () => Array(ROWS).fill(null));
  let winner: Player | null = null;
  let line: [number, number][] = [];
  moves.forEach((col, i) => {
    const player: Player = i % 2 === 0 ? 'red' : 'yellow';
    const row = board[col].indexOf(null);
    board[col][row] = player;
    if (!winner) {
      const found = winningLine(board, col, row, player);
      if (found) [winner, line] = [player, found];
    }
  });
  const next: Player = moves.length % 2 === 0 ? 'red' : 'yellow';
  const draw = !winner && moves.length === COLS * ROWS;
  return { board, next, winner, line, draw };
}

function winningLine(board: (Player | null)[][], col: number, row: number, p: Player) {
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const cells: [number, number][] = [[col, row]];
    for (const dir of [1, -1]) {
      let c = col + dc * dir;
      let r = row + dr * dir;
      while (c >= 0 && c < COLS && r >= 0 && r < ROWS && board[c][r] === p) {
        cells.push([c, r]);
        c += dc * dir;
        r += dr * dir;
      }
    }
    if (cells.length >= 4) return cells;
  }
  return null;
}

export default async function connect4(app: FastifyInstance) {
  const movesKey = (sid: string) => key(sid, 'connect4:moves');
  const load = async (k: string) => (await db.lrange(k, 0, -1)).map(Number);

  app.get('/', async (req) => {
    const moves = await load(movesKey(req.sid));
    return { moves, ...replay(moves) };
  });

  app.post('/move', {
    schema: { body: { type: 'object', required: ['col'], properties: { col: { type: 'integer', minimum: 0, maximum: COLS - 1 } } } },
  }, async (req) => {
    const { col } = req.body as { col: number };
    const k = movesKey(req.sid);
    for (let attempt = 0; attempt < 5; attempt++) {
      const conn = db.duplicate(); // WATCH is per connection, so use a dedicated one
      try {
        await conn.watch(k);
        const moves = (await conn.lrange(k, 0, -1)).map(Number);
        const state = replay(moves);
        if (state.winner || state.draw) throw httpError(409, 'Game over — start a new game');
        if (state.board[col].every(Boolean)) throw httpError(409, 'This column is full');
        const result = await conn.multi().rpush(k, col).exec(); // null if the list changed since WATCH
        if (result) {
          const next = [...moves, col];
          return { moves: next, ...replay(next) };
        }
      } finally {
        conn.disconnect();
      }
    }
    throw httpError(409, 'Too many concurrent moves, try again');
  });

  // Undo = drop the last element of the list.
  app.post('/undo', async (req) => {
    await db.rpop(movesKey(req.sid));
    const moves = await load(movesKey(req.sid));
    return { moves, ...replay(moves) };
  });

  app.delete('/', async (req) => {
    await db.del(movesKey(req.sid));
    return { moves: [], ...replay([]) };
  });
}
