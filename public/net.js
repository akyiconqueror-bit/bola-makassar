// Dua jalur online dengan antarmuka yang sama:
//  - "claude": kemampuan room milik artifact claude.ai
//  - "ws": server.js di proyek ini (WebSocket /ws)
// room = { me(), peers() -> [{id, pr}], set(patch), leave() }
(function () {
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  async function viaClaude(onChange) {
    const R = await window.claude.use('room');
    if (!R) return null;
    let dead = false;
    const fail = () => { dead = true; onChange(); };
    R.onConnection(onChange, fail);
    R.onPeers(onChange, fail);
    return {
      kind: 'claude',
      ready: () => !dead && R.connected(),
      dead: () => dead,
      rooms() {
        const m = new Map();
        for (const p of R.peers()) {
          const a = obj(p.presence).rm;
          if (p.kind === 'viewer' && !p.sameTab && Array.isArray(a) && /^[A-Z0-9]{4}$/.test(a[0])) m.set(a[0], +a[1] || 1);
        }
        return [...m].map(([code, n]) => ({ code, n }));
      },
      advertise(code, n) { R.presence({ rm: code ? [code, n] : null }).catch(() => {}); },
      async join(code) {
        const r = await R.join('bm-' + code.toLowerCase());
        let lost = false;
        r.onPeers(() => {}, () => { lost = true; });
        return {
          me: () => (r.peers().find(p => p.sameTab) || {}).peer || null,
          peers: () => r.peers().filter(p => p.kind === 'viewer').map(p => ({ id: p.peer, pr: obj(p.presence) })),
          set: patch => { r.presence(patch).catch(() => {}); },
          lost: () => lost || dead,
          leave: () => { r.leave().catch(() => {}); }
        };
      }
    };
  }

  function viaWS(onChange) {
    return new Promise(resolve => {
      let ws, list = [], open = false, cur = null, waiting = null, tries = 0;
      const url = location.protocol.replace('http', 'ws') + '//' + location.host + '/ws';
      const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
      const api = {
        kind: 'ws', ready: () => open, dead: () => false, rooms: () => list, advertise() {},
        join(code) {
          return new Promise((ok, no) => {
            waiting = { ok, no }; send({ t: 'join', room: code });
            setTimeout(() => { if (waiting && waiting.ok === ok) { waiting = null; no(new Error('timeout')); } }, 8000);
          });
        }
      };
      function connect() {
        ws = new WebSocket(url);
        ws.onopen = () => { open = true; tries = 0; resolve(api); onChange(); };
        ws.onerror = () => {};
        ws.onclose = () => {
          const was = open; open = false; if (cur) cur.gone = true; cur = null;
          if (!was && !tries) resolve(null);
          onChange(); setTimeout(connect, Math.min(8000, 1000 * 2 ** tries++));
        };
        ws.onmessage = e => {
          const m = JSON.parse(e.data);
          if (m.t === 'rooms') { list = m.list; onChange(); }
          else if (m.t === 'full') { if (waiting) waiting.no(new Error('full')); waiting = null; }
          else if (m.t === 'joined') {
            const c = cur = { map: new Map(m.peers.map(p => [p.id, obj(p.pr)])), mine: {}, out: null, gone: false };
            const id = m.id; c.map.set(id, c.mine);
            const flush = () => { c.timer = 0; if (c.out && !c.gone) { send({ t: 'p', pr: c.out }); c.out = null; } };
            const room = {
              me: () => id, peers: () => [...c.map].map(([id, pr]) => ({ id, pr })), lost: () => c.gone,
              set(patch) {
                for (const k in patch) if (patch[k] === null) delete c.mine[k]; else c.mine[k] = patch[k];
                c.out = Object.assign(c.out || {}, patch);
                if (!c.timer) c.timer = setTimeout(flush, 30);
              },
              leave() { c.gone = true; if (cur === c) cur = null; send({ t: 'leave' }); }
            };
            if (waiting) waiting.ok(room); waiting = null;
          } else if (cur && m.t === 'p') {
            const o = cur.map.get(m.id) || {}; cur.map.set(m.id, o);
            for (const k in obj(m.pr)) if (m.pr[k] === null) delete o[k]; else o[k] = m.pr[k];
          } else if (cur && m.t === 'left') cur.map.delete(m.id);
        };
      }
      connect(); setInterval(() => send({ t: 'k' }), 20000); // tanda masih tersambung
    });
  }

  window.BMNet = {
    async open(onChange) {
      try {
        if (window.claude && window.claude.use) return await viaClaude(onChange);
        if (/^http/.test(location.protocol)) return await viaWS(onChange);
      } catch (e) { console.warn(e); }
      return null;
    }
  };
})();
