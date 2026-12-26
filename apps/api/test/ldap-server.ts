import { createServer, type Server, type Socket } from 'node:net';

/** Just enough of an LDAP server to try the real client: binds, searches with their filter, and pages of one. */
export interface Asked { base: string; scope: number; filter: string }
export interface Entry { dn: string; attributes: Record<string, string> }

const node = (tag: number, content: Buffer) => {
  const size = content.length < 128 ? Buffer.from([content.length]) : Buffer.from([0x82, content.length >> 8, content.length & 255]);
  return Buffer.concat([Buffer.from([tag]), size, content]);
};
const text = (value: string) => node(0x04, Buffer.from(value));
const join = (tag: number, ...parts: Buffer[]) => node(tag, Buffer.concat(parts));

/** The first element of a buffer, or nothing if it has not arrived whole. */
function read(data: Buffer): { tag: number; content: Buffer; rest: Buffer } | null {
  if (data.length < 2) return null;
  const long = data[1]! & 0x80 ? data[1]! & 0x7f : 0;
  if (data.length < 2 + long) return null;
  const size = long ? data.readUIntBE(2, long) : data[1]!;
  const from = 2 + long;
  return data.length < from + size ? null : { tag: data[0]!, content: data.subarray(from, from + size), rest: data.subarray(from + size) };
}
function children(content: Buffer) {
  const list: { tag: number; content: Buffer }[] = [];
  for (let rest = content; rest.length;) { const part = read(rest)!; list.push(part); rest = part.rest; }
  return list;
}

/** A filter the way people write it. */
function written(tag: number, content: Buffer): string {
  const parts = tag === 0x87 ? [] : children(content);
  if (tag === 0xa0 || tag === 0xa1) return `(${tag === 0xa0 ? '&' : '|'}${parts.map((part) => written(part.tag, part.content)).join('')})`;
  if (tag === 0xa3) return `(${parts.map((part) => part.content.toString()).join('=')})`;
  if (tag === 0xa4) return `(${parts[0]!.content.toString()}=*${children(parts[1]!.content).map((part) => part.content.toString()).join('*')}*)`;
  if (tag === 0xa9) return `(${parts.find((part) => part.tag === 0x82)!.content.toString()}:nested=${parts.find((part) => part.tag === 0x83)!.content.toString()})`;
  return `(${content.toString()}=*)`;
}

export async function startLdap(accounts: Record<string, string>, answer: (asked: Asked) => Entry[]) {
  const binds: string[] = [];
  const searches: Asked[] = [];
  const serve = (socket: Socket) => {
    let waiting = Buffer.alloc(0);
    socket.on('error', () => undefined);
    socket.on('data', (chunk) => {
      waiting = Buffer.concat([waiting, chunk]);
      for (let message = read(waiting); message; message = read(waiting)) {
        waiting = Buffer.from(message.rest);
        const [id, operation] = children(message.content);
        const reply = (tag: number, ...parts: Buffer[]) => socket.write(join(0x30, node(0x02, id!.content), join(tag, ...parts)));
        const result = (tag: number, code: number, why = '') => reply(tag, node(0x0a, Buffer.from([code])), text(''), text(why));
        const parts = operation!.tag === 0x42 ? [] : children(operation!.content);
        if (operation!.tag === 0x60) {
          const name = parts[1]!.content.toString();
          binds.push(name);
          if (accounts[name] !== undefined && accounts[name] === parts[2]!.content.toString()) result(0x61, 0);
          else result(0x61, 49, '80090308: LdapErr: DSID-0C09044E, comment: AcceptSecurityContext error, data 52e, v4563');
        } else if (operation!.tag === 0x63) {
          const asked = { base: parts[0]!.content.toString(), scope: parts[1]!.content[0]!, filter: written(parts[6]!.tag, parts[6]!.content) };
          searches.push(asked);
          for (const entry of answer(asked)) reply(0x64, text(entry.dn), join(0x30, ...Object.entries(entry.attributes).map(([key, value]) => join(0x30, text(key), join(0x31, text(value))))));
          result(0x65, 0);
        } else socket.end();
      }
    });
  };
  const server: Server = createServer(serve);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { port: (server.address() as { port: number }).port, binds, searches, stop: () => new Promise<void>((resolve) => { server.close(() => resolve()); }) };
}
