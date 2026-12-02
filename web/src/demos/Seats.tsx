import { useEffect, useState } from 'react';
import { api, cx, useLoad, useTick } from '../lib.ts';
import { Button, Cmd, Empty, Panel } from '../components/ui.tsx';

type State = {
  seatCount: number;
  maxSeats: number;
  price: number;
  selected: number[];
  sold: number[];
  cart: { seat: number; price: number; ttl: number }[];
};

const ROW_SIZE = 8;
const label = (seat: number) => `${String.fromCharCode(65 + Math.floor(seat / ROW_SIZE))}${(seat % ROW_SIZE) + 1}`;

export default function Seats() {
  const [state, reload] = useLoad<State>('/seats');
  const now = useTick(1000);
  // Remember when the state was loaded so cart TTLs can count down locally.
  const loadedAt = useLoadedAt(state);

  const act = (method: string, path: string) => api(method, `/seats${path}`).then(reload);

  const remaining = (ttl: number) => Math.max(0, ttl - Math.floor((now - loadedAt) / 1000));
  const expiredInCart = state?.cart.some((c) => remaining(c.ttl) === 0);
  useEffect(() => {
    if (expiredInCart) reload(); // a cart line expired in Valkey: refresh
  }, [expiredInCart, reload]);

  if (!state) return null;
  const inCart = new Set(state.cart.map((c) => c.seat));
  const selectedCount = state.selected.filter(Boolean).length;
  const held = selectedCount + state.cart.length;

  return (
    <div className="stack">
      <Panel
        title="Choose your seats"
        actions={<span className="muted">{held}/{state.maxSeats} held · ${state.price} each</span>}
      >
        <div className="screen">Screen</div>
        <div className="seats" style={{ gridTemplateColumns: `repeat(${ROW_SIZE}, 1fr)` }}>
          {state.selected.map((bit, seat) => {
            const status = state.sold[seat] ? 'sold' : inCart.has(seat) ? 'cart' : bit ? 'selected' : 'free';
            return (
              <button key={seat} className={cx('seat', `seat-${status}`)} disabled={status === 'sold'} onClick={() => act('POST', `/${seat}/toggle`)} title={`${label(seat)} · ${status}`}>
                {label(seat)}
              </button>
            );
          })}
        </div>
        <div className="legend">
          <span><i className="seat-free" /> Free</span>
          <span><i className="seat-selected" /> Selected</span>
          <span><i className="seat-cart" /> In cart</span>
          <span><i className="seat-sold" /> Sold</span>
        </div>
        <div className="row gap-sm wrap mt">
          <Button variant="primary" disabled={!selectedCount} onClick={() => act('POST', '/cart')}>Add {selectedCount || ''} to cart</Button>
          <Button variant="ghost" disabled={!selectedCount} onClick={() => act('DELETE', '/selection')}>Clear selection</Button>
          <Button variant="ghost" className="ml-auto" onClick={() => act('DELETE', '')}>Reset theater</Button>
        </div>
        <p className="hint">
          Clicking runs <Cmd>FCALL seat_toggle</Cmd> — a Valkey Function that checks "sold", "in cart" and the {state.maxSeats}-seat limit, then <Cmd>SETBIT</Cmd>s, all atomically.
        </p>
      </Panel>

      <Panel title="Bitmaps">
        {(['selected', 'sold'] as const).map((name) => (
          <div key={name} className="bitmap-row">
            <code className="muted">seats:{name}</code>
            <div className="bits">
              {state[name].map((b, i) => (
                <span key={i} className={cx('bit', b === 1 && `bit-on-${name}`)} title={`bit ${i} = ${label(i)}`}>{b}</span>
              ))}
            </div>
          </div>
        ))}
        <p className="hint">{state.seatCount} seats fit in {state.seatCount / 8} bytes. <Cmd>BITCOUNT</Cmd> counts the set bits.</p>
      </Panel>

      <Panel
        title="Cart"
        actions={state.cart.length > 0 && <Button size="sm" variant="ghost" onClick={() => act('DELETE', '/cart')}>Empty</Button>}
      >
        {state.cart.length === 0 ? (
          <Empty>Your cart is empty.</Empty>
        ) : (
          <>
            <ul className="list">
              {state.cart.map((c) => (
                <li key={c.seat} className="row between">
                  <span>Seat <strong>{label(c.seat)}</strong></span>
                  <span className="row gap-md">
                    <span className="tag tag-warn mono" title="HTTL: this field expires on its own">held {remaining(c.ttl)}s</span>
                    <span className="mono">${c.price}</span>
                    <Button size="sm" variant="ghost" aria-label={`Remove ${label(c.seat)}`} onClick={() => act('DELETE', `/cart/${c.seat}`)}>✕</Button>
                  </span>
                </li>
              ))}
            </ul>
            <div className="row between mt">
              <strong>Total ${state.cart.reduce((s, c) => s + c.price, 0)}</strong>
              <Button variant="primary" onClick={() => act('POST', '/checkout')}>Checkout</Button>
            </div>
          </>
        )}
        <p className="hint">
          The cart is a Hash. Each line is written with <Cmd>HSETEX … EX 120</Cmd> (new in Valkey 9): every seat is released on its own when its hold expires.
        </p>
      </Panel>
    </div>
  );
}

/** Timestamp of the last time `state` changed. */
function useLoadedAt(state: unknown) {
  const [at, setAt] = useState(Date.now());
  useEffect(() => {
    setAt(Date.now());
  }, [state]);
  return at;
}
