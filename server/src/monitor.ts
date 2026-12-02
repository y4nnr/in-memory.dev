import { connect, type Socket } from 'node:net';

/**
 * Minimal MONITOR client over a raw TCP socket.
 * Valkey answers MONITOR with "+OK", then one line per command:
 *   +1733081234.123456 [0 127.0.0.1:50000] "SET" "key" "value"
 * (Client libraries' monitor modes race with their own handshake commands under load.)
 */
export function startMonitor(url: string, onCommand: (time: number, args: string[]) => void, log: (msg: string) => void) {
  const { hostname, port, password, username } = new URL(url);
  let socket: Socket | null = null;
  let closed = false;
  let buffer = '';

  const open = () => {
    socket = connect(Number(port || 6379), hostname || '127.0.0.1');
    socket.setEncoding('utf8');
    socket.on('connect', () => {
      if (password) socket!.write(`AUTH ${username ? `${username} ` : ''}${password}\r\n`);
      socket!.write('MONITOR\r\n');
    });
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      let nl: number;
      while ((nl = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 2);
        const parsed = parseLine(line);
        if (parsed) onCommand(parsed.time, parsed.args);
      }
    });
    socket.on('error', (err) => log(`[valkey:monitor] ${err.message}`));
    socket.on('close', () => {
      buffer = '';
      if (!closed) setTimeout(open, 1000);
    });
  };
  open();

  return () => {
    closed = true;
    socket?.destroy();
  };
}

const LINE = /^\+(\d+\.\d+) \[[^\]]*\] (.*)$/;

export function parseLine(line: string) {
  const m = LINE.exec(line);
  if (!m) return null; // "+OK" and anything unexpected
  return { time: Number(m[1]) * 1000, args: parseArgs(m[2]) };
}

const ESCAPES: Record<string, number> = { n: 10, r: 13, t: 9, a: 7, b: 8 };

/**
 * Parses space-separated, double-quoted, backslash-escaped arguments.
 * Non-printable bytes arrive as \xHH, so bytes are collected and decoded as UTF-8 ("Opéra").
 */
function parseArgs(s: string) {
  const args: string[] = [];
  let i = 0;
  while (i < s.length) {
    if (s[i] !== '"') {
      i++;
      continue;
    }
    const bytes: number[] = [];
    i++;
    while (i < s.length && s[i] !== '"') {
      if (s[i] === '\\') {
        const next = s[i + 1];
        if (next === 'x') {
          bytes.push(parseInt(s.slice(i + 2, i + 4), 16));
          i += 4;
        } else {
          bytes.push(ESCAPES[next] ?? next.charCodeAt(0));
          i += 2;
        }
        continue;
      }
      bytes.push(...Buffer.from(s[i++], 'utf8'));
    }
    args.push(Buffer.from(bytes).toString('utf8'));
    i++;
  }
  return args;
}
