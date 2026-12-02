import { useState } from 'react';
import { api, useLoad } from '../lib.ts';
import { Button, Cmd, Panel, Segmented } from '../components/ui.tsx';

type Value = { value: number };

export default function Counter() {
  const [data, , setData] = useLoad<Value>('/counter');
  const [step, setStep] = useState('1');
  const [input, setInput] = useState('');
  const by = Number(step);

  const run = (method: string, path: string, body?: unknown) => api<Value>(method, `/counter${path}`, body).then(setData);

  return (
    <div className="stack">
      <Panel>
        <div className="counter">
          <Button variant="default" className="counter-btn" onClick={() => run('POST', '/decr', { by })} aria-label="Decrement">−</Button>
          <div className="counter-value">{data?.value ?? '–'}</div>
          <Button variant="primary" className="counter-btn" onClick={() => run('POST', '/incr', { by })} aria-label="Increment">+</Button>
        </div>
        <div className="row center gap-md wrap">
          <span className="muted">Step</span>
          <Segmented value={step} onChange={setStep} options={['1', '5', '10', '100'].map((v) => ({ value: v, label: v }))} />
        </div>
        <p className="hint center">
          <Cmd>INCRBY counter {by}</Cmd> and <Cmd>DECRBY counter {by}</Cmd> are atomic — concurrent clicks from many clients never lose an update.
        </p>
      </Panel>

      <Panel title="Set a value">
        <form
          className="row gap-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim() === '') return;
            run('PUT', '', { value: Math.trunc(Number(input)) }).then(() => setInput(''));
          }}
        >
          <input type="number" value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. 42" className="grow" />
          <Button variant="primary" type="submit">SET</Button>
          <Button variant="ghost" type="button" onClick={() => run('DELETE', '')}>Reset (DEL)</Button>
        </form>
      </Panel>
    </div>
  );
}
