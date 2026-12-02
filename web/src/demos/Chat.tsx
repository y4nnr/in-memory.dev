import { useCallback, useEffect, useRef, useState } from 'react';
import { api, cx, type ServerEvent, useServerEvents } from '../lib.ts';
import { Button, Cmd, Panel } from '../components/ui.tsx';

type Message = { id: string; from: string; text: string; at: number };
const PEOPLE = ['Alice', 'Bob'];

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [receivers, setReceivers] = useState<number | null>(null);

  const onEvent = useCallback((e: ServerEvent) => {
    if (e.type === 'chat') setMessages((m) => [...m, e].slice(-100));
  }, []);
  useServerEvents(onEvent);

  const send = async (from: string, text: string) => {
    const r = await api<{ receivers: number }>('POST', '/chat', { from, text });
    setReceivers(r.receivers);
  };

  return (
    <div className="stack">
      <div className="chat-grid">
        {PEOPLE.map((me) => <ChatWindow key={me} me={me} messages={messages} onSend={(t) => send(me, t)} />)}
      </div>
      <Panel>
        <p className="hint flush">
          Each message is a <Cmd>PUBLISH chat …</Cmd>. The server holds one <Cmd>PSUBSCRIBE</Cmd> and pushes messages to your browser over a WebSocket.
          {receivers !== null && <> The last message reached <strong>{receivers}</strong> subscriber{receivers === 1 ? '' : 's'}.</>}
        </p>
        <p className="hint">
          Pub/Sub is fire-and-forget: nothing is stored. Reload the page and the conversation is gone. Open this page in a second tab to see messages arrive in both.
        </p>
        <Button size="sm" variant="ghost" onClick={() => setMessages([])}>Clear windows</Button>
      </Panel>
    </div>
  );
}

function ChatWindow({ me, messages, onSend }: { me: string; messages: Message[]; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  return (
    <Panel title={<><span className="avatar">{me[0]}</span> {me}</>} className="chat">
      <div className="chat-log">
        {messages.map((m) => (
          <div key={`${me}-${m.id}`} className={cx('bubble', m.from === me ? 'mine' : 'theirs')}>
            {m.from !== me && <small>{m.from}</small>}
            {m.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="row gap-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSend(text.trim()).then(() => setText(''));
        }}
      >
        <input className="grow" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message as ${me}…`} maxLength={500} />
        <Button variant="primary" type="submit">Send</Button>
      </form>
    </Panel>
  );
}
