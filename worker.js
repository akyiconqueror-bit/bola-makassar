// Server Bola Makassar untuk Cloudflare Workers. Protokolnya sama dengan server.js.
// Folder public dilayani langsung sebagai aset; hanya /ws dan /health yang sampai ke sini.
// Satu Durable Object memegang semua room: cukup untuk main bersama teman, dan daftar room jadi sederhana.
import { DurableObject } from 'cloudflare:workers';
const MAX_ROOM = 16, MAX_ROOMS = 100, MAX_CONN = 400, MAX_STATE = 4096, MAX_MSG = 8192, SILENT = 75000;

export class Lapangan extends DurableObject {
  rooms = new Map(); // kode -> Map(id -> c)
  conns = new Set();
  timer = null; dirty = false;

  fetch(req) {
    if (req.headers.get('upgrade') !== 'websocket') return new Response('Butuh WebSocket', { status: 426 });
    if (this.conns.size >= MAX_CONN) return new Response('Penuh', { status: 503 });
    const [client, ws] = Object.values(new WebSocketPair()), c = { ws, id: '', room: null, state: {}, tokens: 120, at: Date.now() };
    ws.accept(); this.conns.add(c); this.send(c, this.list());
    const bye = () => { if (!this.conns.delete(c)) return; this.leave(c); try { ws.close(); } catch {} };
    ws.addEventListener('message', e => this.message(c, e.data)); ws.addEventListener('close', bye); ws.addEventListener('error', bye); c.bye = bye;
    this.timer ??= setInterval(() => this.tick(), 1000);
    return new Response(null, { status: 101, webSocket: client });
  }
  tick() {
    const now = Date.now(); for (const c of this.conns) if (now - c.at > SILENT) c.bye(); // sambungan mati diam-diam
    if (this.dirty) { this.dirty = false; const l = this.list(); for (const c of this.conns) if (!c.room) this.send(c, l); }
    if (!this.conns.size) { clearInterval(this.timer); this.timer = null; }
  }
  send(c, o) { try { c.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch {} }
  list() { return JSON.stringify({ t: 'rooms', list: [...this.rooms].slice(0, 30).map(([code, m]) => ({ code, n: m.size })) }); }
  cast(c, o) { const m = this.rooms.get(c.room), s = JSON.stringify(o); if (m) for (const w of m.values()) if (w !== c) this.send(w, s); }
  leave(c) {
    const m = this.rooms.get(c.room); if (!m) return;
    this.cast(c, { t: 'left', id: c.id }); m.delete(c.id); if (!m.size) this.rooms.delete(c.room);
    c.room = null; this.dirty = true;
  }
  message(c, raw) {
    const now = Date.now(); c.tokens = Math.min(120, c.tokens + (now - c.at) * 0.06); c.at = now; // maks ~60 pesan/detik
    if (--c.tokens < 0 || typeof raw !== 'string' || raw.length > MAX_MSG) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join' && typeof m.room === 'string' && /^[A-Z0-9]{4}$/.test(m.room)) {
      this.leave(c); let r = this.rooms.get(m.room);
      if (r ? r.size >= MAX_ROOM : this.rooms.size >= MAX_ROOMS) return this.send(c, { t: 'full' });
      if (!r) this.rooms.set(m.room, r = new Map());
      c.id = crypto.randomUUID().replaceAll('-', '').slice(0, 12); c.state = {}; c.room = m.room;
      this.send(c, { t: 'joined', id: c.id, peers: [...r.values()].map(w => ({ id: w.id, pr: w.state })) });
      r.set(c.id, c); this.cast(c, { t: 'p', id: c.id, pr: {} }); this.dirty = true;
    } else if (m.t === 'p' && c.room && m.pr && typeof m.pr === 'object' && !Array.isArray(m.pr)) {
      const next = Object.assign(Object.create(null), c.state, m.pr); for (const k in next) if (next[k] === null) delete next[k];
      if (JSON.stringify(next).length > MAX_STATE) return;
      c.state = next; this.cast(c, { t: 'p', id: c.id, pr: m.pr });
    } else if (m.t === 'leave') { this.leave(c); this.send(c, this.list()); }
  }
}

export default {
  fetch(req, env) {
    const p = new URL(req.url).pathname;
    if (p === '/health') return new Response('ok');
    if (p === '/ws') return env.LAPANGAN.getByName('utama', { locationHint: 'apac' }).fetch(req);
    return new Response('Tidak ditemukan', { status: 404 });
  }
};
