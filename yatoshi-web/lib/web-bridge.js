// Jembatan Web Request (Next.js) -> antarmuka Node req/res yang dipakai
// source/lib/webapi.js. Semua logika API, auth, webhook dan validasi tetap
// satu sumber di webapi.js; file ini hanya menerjemahkan bentuknya.
import { getBackend } from './backend.js';

export async function layani(request) {
  const backend = getBackend();
  const url = new URL(request.url);

  const headers = {};
  request.headers.forEach((value, key) => { headers[key.toLowerCase()] = value; });

  // Body dibaca sekarang, lalu disajikan sebagai async iterator seperti req Node.
  const chunks = [];
  if (request.body) {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
    }
  }

  let index = 0;
  const req = {
    method: request.method,
    url: url.pathname + url.search,
    headers,
    [Symbol.asyncIterator]() {
      return {
        next: () => Promise.resolve(index < chunks.length
          ? { value: chunks[index++], done: false }
          : { value: undefined, done: true }),
      };
    },
  };

  const res = {
    status: 200,
    headers: {},
    chunks: [],
    writeHead(code, h) {
      this.status = code;
      this.headers = { ...this.headers, ...(h || {}) };
    },
    setHeader(k, v) { this.headers[k] = v; },
    end(s) {
      if (s != null) this.chunks.push(Buffer.isBuffer(s) ? s : Buffer.from(String(s)));
    },
  };

  await backend.webApi.layani(req, res);

  const body = Buffer.concat(res.chunks);
  const out = new Headers();
  for (const [k, v] of Object.entries(res.headers)) {
    if (k.toLowerCase() === 'content-length') continue; // dihitung ulang oleh Response
    out.set(k, String(v));
  }
  return new Response(body.length ? body : null, { status: res.status, headers: out });
}
