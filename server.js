// Server Bola Makassar: menyajikan folder public dan meneruskan data antarpemain satu room.
// Simulasi berjalan di browser host room; server hanya perantara.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const { WebSocketServer } = require('ws');
const PUB = path.join(__dirname, 'public'), PORT = process.env.PORT || 3000;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const files = new Map(); // berkas siap kirim: isi, versi gzip, dan etag
const MAX_ROOM = 16, MAX_ROOMS = 500, MAX_STATE = 4096;

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }
  if (p === '/health') { res.end('ok'); return; }
  const f = path.join(PUB, path.normalize(p === '/' ? '/index.html' : p));
  if (!f.startsWith(PUB + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404).end('Tidak ditemukan'); return; }
    const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, old = files.get(f);
    const reply = o => {
      const h = { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', etag: o.tag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff' };
      if (req.headers['if-none-match'] === o.tag) { res.writeHead(304, h).end(); return; }
      const gz = o.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''); if (gz) h['content-encoding'] = 'gzip';
      const body = gz ? o.gz : o.raw; h['content-length'] = body.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (old && old.tag === tag) { reply(old); return; }
    fs.readFile(f, (err, raw) => {
      if (err) { res.writeHead(404).end('Tidak ditemukan'); return; }
      const done = gz => { const o = { tag, raw, gz }; files.set(f, o); reply(o); };
      if (/\.(html|js|css)$/.test(f)) zlib.gzip(raw, (x, gz) => done(x ? null : gz)); else done(null);
    });
  });
});

const rooms = new Map(); // kode -> Map(id -> ws)
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
const send = (ws, o) => { if (ws.readyState === 1 && ws.bufferedAmount < 1 << 18) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const list = () => JSON.stringify({ t: 'rooms', list: [...rooms].slice(0, 30).map(([code, m]) => ({ code, n: m.size })) });
let dirty = false;
const changed = () => { dirty = true; };
setInterval(() => { if (!dirty) return; dirty = false; const l = list(); for (const w of wss.clients) if (!w.room) send(w, l); }, 1000);
function cast(ws, o) { const m = rooms.get(ws.room), s = JSON.stringify(o); if (m) for (const w of m.values()) if (w !== ws) send(w, s); }
function leave(ws) {
  const m = rooms.get(ws.room); if (!m) return;
  cast(ws, { t: 'left', id: ws.id }); m.delete(ws.id);
  if (!m.size) rooms.delete(ws.room);
  ws.room = null; changed();
}
wss.on('connection', ws => {
  ws.room = null; ws.alive = true; ws.tokens = 120; ws.at = Date.now();
  send(ws, list());
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => leave(ws));
  ws.on('message', raw => {
    const now = Date.now(); ws.tokens = Math.min(120, ws.tokens + (now - ws.at) * 0.06); ws.at = now; // maks ~60 pesan/detik
    if (--ws.tokens < 0) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join' && typeof m.room === 'string' && /^[A-Z0-9]{4}$/.test(m.room)) {
      leave(ws);
      let r = rooms.get(m.room);
      if (r ? r.size >= MAX_ROOM : rooms.size >= MAX_ROOMS) return send(ws, { t: 'full' });
      if (!r) rooms.set(m.room, r = new Map());
      ws.id = crypto.randomBytes(6).toString('hex'); ws.state = {}; ws.room = m.room;
      send(ws, { t: 'joined', id: ws.id, peers: [...r.values()].map(w => ({ id: w.id, pr: w.state })) });
      r.set(ws.id, ws); cast(ws, { t: 'p', id: ws.id, pr: {} }); changed();
    } else if (m.t === 'p' && ws.room && m.pr && typeof m.pr === 'object' && !Array.isArray(m.pr)) {
      const next = Object.assign(Object.create(null), ws.state, m.pr);
      for (const k in next) if (next[k] === null) delete next[k];
      if (JSON.stringify(next).length > MAX_STATE) return;
      ws.state = next; cast(ws, { t: 'p', id: ws.id, pr: m.pr });
    } else if (m.t === 'leave') { leave(ws); send(ws, list()); }
  });
});
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 15000);
server.listen(PORT, () => console.log('Bola Makassar jalan di http://localhost:' + PORT));
