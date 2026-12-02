import { useState } from 'react';
import { api, useLoad } from '../lib.ts';
import { Button, Cmd, Empty, Panel } from '../components/ui.tsx';

type Board = { entries: { member: string; score: number }[] };

export default function Leaderboard() {
  const [data, reload] = useLoad<Board>('/leaderboard');
  const [member, setMember] = useState('');
  const [score, setScore] = useState('');
  const entries = data?.entries ?? [];
  const top = Math.max(1, ...entries.map((e) => e.score));

  const act = (method: string, path: string, body?: unknown) => api(method, `/leaderboard${path}`, body).then(reload);

  return (
    <div className="stack">
      <Panel title="Add or update a player">
        <form
          className="row gap-sm wrap"
          onSubmit={(e) => {
            e.preventDefault();
            if (!member.trim() || score === '') return;
            act('POST', '', { member: member.trim(), score: Number(score) }).then(() => {
              setMember('');
              setScore('');
            });
          }}
        >
          <input value={member} onChange={(e) => setMember(e.target.value)} placeholder="Player" maxLength={32} className="grow" />
          <input type="number" value={score} onChange={(e) => setScore(e.target.value)} placeholder="Score" className="w-140" />
          <Button variant="primary" type="submit">ZADD</Button>
        </form>
        <p className="hint">Adding an existing player just updates their score — members are unique.</p>
      </Panel>

      <Panel
        title="Ranking"
        actions={
          <>
            <Button size="sm" variant="ghost" onClick={() => act('POST', '/seed')}>Load sample</Button>
            <Button size="sm" variant="ghost" onClick={() => act('DELETE', '')} disabled={!entries.length}>Clear</Button>
          </>
        }
      >
        {entries.length === 0 ? (
          <Empty>No players yet. Add one, or load the sample.</Empty>
        ) : (
          <ol className="ranking">
            {entries.map((e, i) => (
              <li key={e.member}>
                <span className={`rank rank-${i + 1}`}>{i + 1}</span>
                <div className="grow">
                  <div className="row between">
                    <strong>{e.member}</strong>
                    <span className="mono">{e.score.toLocaleString()}</span>
                  </div>
                  <div className="bar"><span style={{ width: `${Math.max(2, (e.score / top) * 100)}%` }} /></div>
                </div>
                <div className="row gap-xs">
                  <Button size="sm" variant="ghost" title="ZINCRBY -100" onClick={() => act('POST', `/${encodeURIComponent(e.member)}/incr`, { by: -100 })}>−100</Button>
                  <Button size="sm" variant="ghost" title="ZINCRBY +100" onClick={() => act('POST', `/${encodeURIComponent(e.member)}/incr`, { by: 100 })}>+100</Button>
                  <Button size="sm" variant="ghost" title="ZREM" aria-label={`Remove ${e.member}`} onClick={() => act('DELETE', `/${encodeURIComponent(e.member)}`)}>✕</Button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="hint">Read with <Cmd>ZREVRANGE leaderboard 0 -1 WITHSCORES</Cmd> — already sorted, no ORDER BY needed.</p>
      </Panel>
    </div>
  );
}
