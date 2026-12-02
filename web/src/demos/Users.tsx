import { useEffect, useState } from 'react';
import { api, useLoad } from '../lib.ts';
import { Button, Cmd, Empty, Panel, Segmented, Switch } from '../components/ui.tsx';

type User = { id: string; username: string; name: string; region: string; premium: boolean; online: boolean };
const REGIONS = ['europe', 'americas', 'asia', 'africa', 'oceania'];
const SETS = ['all', 'online', 'premium', ...REGIONS];
const OPS = { inter: { cmd: 'SINTER', label: 'A ∩ B', text: 'in both' }, union: { cmd: 'SUNION', label: 'A ∪ B', text: 'in either' }, diff: { cmd: 'SDIFF', label: 'A − B', text: 'in A, not in B' } };
type Op = keyof typeof OPS;
const setKey = (s: string) => (REGIONS.includes(s) ? `users:region:${s}` : `users:${s}`);

export default function Users() {
  const [data, reload] = useLoad<{ users: User[] }>('/users');
  const users = data?.users ?? [];
  const [form, setForm] = useState({ username: '', name: '', region: 'europe', premium: false });

  const [a, setA] = useState('online');
  const [op, setOp] = useState<Op>('inter');
  const [b, setB] = useState('premium');
  const [result, setResult] = useState<string[] | null>(null);

  useEffect(() => {
    api<{ ids: string[] }>('GET', `/users/sets?a=${a}&op=${op}&b=${b}`).then((r) => setResult(r.ids)).catch(() => setResult(null));
  }, [a, op, b, data]);

  const act = (method: string, path: string, body?: unknown) => api(method, `/users${path}`, body).then(reload);
  const byId = new Map(users.map((u) => [u.id, u]));

  return (
    <div className="stack">
      <Panel title="Add a user">
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            act('POST', '', { ...form, username: form.username.trim().toLowerCase(), name: form.name.trim() }).then(() =>
              setForm({ ...form, username: '', name: '' }),
            );
          }}
        >
          <input required pattern="[a-z0-9_]{2,20}" title="2–20 lowercase letters, digits or _" placeholder="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          <input required placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })}>
            {REGIONS.map((r) => <option key={r}>{r}</option>)}
          </select>
          <label className="row gap-sm">
            <Switch checked={form.premium} onChange={(premium) => setForm({ ...form, premium })} label="Premium" /> Premium
          </label>
          <Button variant="primary" type="submit">Create</Button>
        </form>
        <p className="hint">
          One <Cmd>MULTI</Cmd> transaction: <Cmd>HSET user:&lt;id&gt;</Cmd> plus <Cmd>SADD</Cmd> into <code>users:all</code>, <code>users:region:…</code> and <code>users:premium</code>.
        </p>
      </Panel>

      <Panel
        title={`Users (${users.length})`}
        actions={
          <>
            <Button size="sm" variant="ghost" onClick={() => act('POST', '/seed')}>Load sample</Button>
            <Button size="sm" variant="ghost" disabled={!users.length} onClick={() => act('DELETE', '')}>Clear</Button>
          </>
        }
      >
        {users.length === 0 ? (
          <Empty>No users yet. Create one, or load the sample.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>User</th><th>Region</th><th>Plan</th><th>Online</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong> <span className="muted">@{u.username}</span></td>
                  <td>{u.region}</td>
                  <td>{u.premium ? <span className="tag tag-accent">premium</span> : <span className="muted">free</span>}</td>
                  <td><Switch checked={u.online} label={`${u.username} online`} onChange={(online) => act('PUT', `/${u.id}/online`, { online })} /></td>
                  <td className="num"><Button size="sm" variant="ghost" aria-label={`Delete ${u.username}`} onClick={() => act('DELETE', `/${u.id}`)}>✕</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="hint">Toggling "online" is a single <Cmd>SADD</Cmd> / <Cmd>SREM</Cmd> on <code>users:online</code>.</p>
      </Panel>

      <Panel title="Set operations">
        <div className="row gap-sm wrap">
          <select value={a} onChange={(e) => setA(e.target.value)} aria-label="Set A">{SETS.map((s) => <option key={s}>{s}</option>)}</select>
          <Segmented value={op} onChange={setOp} options={(Object.keys(OPS) as Op[]).map((o) => ({ value: o, label: OPS[o].label }))} />
          <select value={b} onChange={(e) => setB(e.target.value)} aria-label="Set B">{SETS.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <p className="hint"><Cmd>{OPS[op].cmd} {setKey(a)} {setKey(b)}</Cmd> — users {OPS[op].text}.</p>
        <div className="chips">
          {result?.length === 0 && <span className="muted">Empty set</span>}
          {result?.map((id) => <span key={id} className="chip static">{byId.get(id)?.username ?? id}</span>)}
        </div>
      </Panel>
    </div>
  );
}
