// A small WebSocket server: text messages only, and short ones, which is all controllers need.
import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Socket } from 'node:net';
import type { Duplex } from 'node:stream';

const LIMIT = 1024; // bytes in a message from outside
const TEXT = 1, CLOSE = 8, PING = 9, PONG = 10;

/** One message, ready to send. Servers never mask. */
export function encode(body: string | Buffer, kind = TEXT) {
  const data = Buffer.from(body);
  const head = data.length < 126 ? Buffer.from([0x80 | kind, data.length]) : Buffer.from([0x80 | kind, 126, data.length >> 8, data.length & 255]);
  if (data.length > 65535) throw new Error('Message too long');
  return Buffer.concat([head, data]);
}

/** Takes whole messages off the front of `buffer`. Returns them and what's left. Throws on anything a browser wouldn't send. */
export function decode(buffer: Buffer) {
  const messages: { kind: number; body: Buffer }[] = [];
  while (buffer.length >= 6) {
    const long = (buffer[1] & 127) === 126;
    const size = long ? buffer.readUInt16BE(2) : buffer[1] & 127;
    if (!(buffer[0] & 0x80) || !(buffer[1] & 0x80) || size > LIMIT || (buffer[1] & 127) === 127) throw new Error('Unexpected message');
    const start = long ? 8 : 6;
    if (buffer.length < start + size) break;
    const mask = buffer.subarray(start - 4, start);
    messages.push({ kind: buffer[0] & 15, body: Buffer.from(buffer.subarray(start, start + size).map((b, i) => b ^ mask[i % 4])) });
    buffer = buffer.subarray(start + size);
  }
  return { messages, rest: buffer };
}

/** One end of an open socket. */
export interface Link<In, Out> {
  onMessage: (message: In) => void;
  onClose: () => void;
  send(message: Out): void;
  close(): void;
}

/** Finishes the handshake for a request that wants a socket. Returns null if it was malformed. */
export function accept<In, Out>(req: IncomingMessage, stream: Duplex): Link<In, Out> | null {
  const socket = stream as Socket; // which it is, whatever its type says
  const key = req.headers['sec-websocket-key'];
  if (!key || !/websocket/i.test(req.headers.upgrade ?? '')) { socket.destroy(); return null; }
  const proof = crypto.createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${proof}\r\n\r\n`);
  socket.setNoDelay(true); // a button press shouldn't wait for company
  socket.setTimeout(0);
  const link: Link<In, Out> = {
    onMessage: () => {},
    onClose: () => {},
    send: (value) => { if (socket.writable) socket.write(encode(JSON.stringify(value))); },
    close: () => { if (socket.writable) socket.end(encode('', CLOSE)); setTimeout(() => socket.destroy(), 500).unref(); },
  };
  let waiting: Buffer = Buffer.alloc(0);
  socket.on('data', (chunk: Buffer) => {
    try {
      const { messages, rest } = decode(Buffer.concat([waiting, chunk]));
      waiting = rest;
      for (const { kind, body } of messages) {
        if (kind === TEXT) link.onMessage(JSON.parse(body.toString()) as In);
        else if (kind === PING) socket.write(encode(body, PONG));
        else if (kind === CLOSE) link.close();
      }
    } catch { socket.destroy(); }
  });
  socket.on('error', () => socket.destroy());
  socket.on('close', () => link.onClose());
  return link;
}
