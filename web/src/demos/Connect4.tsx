import { useState } from 'react';
import { api, cx, useLoad } from '../lib.ts';
import { Button, Cmd, Panel } from '../components/ui.tsx';

type Player = 'red' | 'yellow';
type Game = { moves: number[]; board: (Player | null)[][]; next: Player; winner: Player | null; line: [number, number][]; draw: boolean };

const COLS = 7;
const ROWS = 6;

export default function Connect4() {
  const [game, , setGame] = useLoad<Game>('/connect4');
  const [hover, setHover] = useState<number | null>(null);
  if (!game) return null;

  const over = Boolean(game.winner) || game.draw;
  const winning = new Set(game.line.map(([c, r]) => `${c}:${r}`));
  const act = (method: string, path: string, body?: unknown) => api<Game>(method, `/connect4${path}`, body).then(setGame);

  const status = game.winner ? `${cap(game.winner)} wins!` : game.draw ? 'Draw' : `${cap(game.next)} to play`;

  return (
    <div className="stack">
      <Panel
        title={<span className="row gap-sm"><span className={cx('disc-mini', game.winner ?? game.next)} />{status}</span>}
        actions={
          <>
            <Button size="sm" variant="ghost" disabled={!game.moves.length} onClick={() => act('POST', '/undo')}>Undo</Button>
            <Button size="sm" variant="primary" onClick={() => act('DELETE', '')}>New game</Button>
          </>
        }
      >
        <div className="c4" onMouseLeave={() => setHover(null)}>
          {Array.from({ length: COLS }, (_, col) => (
            <button
              key={col}
              className={cx('c4-col', hover === col && !over && 'hover')}
              onMouseEnter={() => setHover(col)}
              onClick={() => act('POST', '/move', { col })}
              disabled={over}
              aria-label={`Drop in column ${col + 1}`}
            >
              {Array.from({ length: ROWS }, (_, i) => {
                const row = ROWS - 1 - i; // render top row first
                const cell = game.board[col][row];
                return <span key={row} className={cx('c4-cell', cell, winning.has(`${col}:${row}`) && 'win')} />;
              })}
            </button>
          ))}
        </div>
        <p className="hint">
          Each move is <Cmd>WATCH</Cmd> → <Cmd>LRANGE</Cmd> → <Cmd>MULTI</Cmd> <Cmd>RPUSH</Cmd> <Cmd>EXEC</Cmd>. If someone else moved in between, EXEC fails and the server retries: optimistic locking.
        </p>
      </Panel>

      <Panel title="connect4:moves — a List">
        <div className="chips">
          {game.moves.length === 0 && <span className="muted">Empty — no moves yet</span>}
          {game.moves.map((col, i) => (
            <span key={i} className={cx('chip static move', i % 2 === 0 ? 'red' : 'yellow')} title={`Move ${i + 1}`}>{col}</span>
          ))}
        </div>
        <p className="hint">The board is rebuilt from this list of column numbers. Undo is just <Cmd>RPOP</Cmd>.</p>
      </Panel>
    </div>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
