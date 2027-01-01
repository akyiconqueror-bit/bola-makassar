// Membuat public/people.js: mesh manusia halus dari fungsi jarak (SDF), lengkap dengan bobot tulang.
// Jalankan ulang setelah mengubah bentuk: node tools/build-people.js
const fs = require('fs'), path = require('path');
const { hypot, max, min, sin, cos, abs } = Math;
const TH = 0.42; // sudut lengan saat pose dasar
const SH = [0.176, 1.435, -0.01], HIP = [0.095, 0.93, 0];
// Tulang: 0 badan, 1 punggung, 2 kepala, 3/4 bahu, 5/6 siku, 7/8 paha, 9/10 lutut, 11/12 telapak (kiri = -x)
const arm = (s, t) => [s * (SH[0] + sin(TH) * t), SH[1] - cos(TH) * t, SH[2]];
const SEG = [[[0, .88, 0], [0, 1, 0], .15], [[0, 1.08, 0], [0, 1.42, 0], .15], [[0, 1.57, 0], [0, 1.72, 0], .1],
  ...[-1, 1].map(s => [arm(s, .04), arm(s, .27), .055]), ...[-1, 1].map(s => [arm(s, .3), arm(s, .72), .042]),
  ...[-1, 1].map(s => [[s * .095, .87, 0], [s * .1, .53, 0], .085]), ...[-1, 1].map(s => [[s * .1, .47, 0], [s * .1, .13, -.01], .055]),
  ...[-1, 1].map(s => [[s * .1, .05, 0], [s * .1, .04, .14], .045])];

// ---- bentuk dasar ----
const ell = (x, y, z, a, b, c, rx, ry, rz) => { x -= a; y -= b; z -= c; const k0 = hypot(x / rx, y / ry, z / rz), k1 = hypot(x / rx / rx, y / ry / ry, z / rz / rz); return k1 < 1e-6 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const cone = (x, y, z, A, B, ra, rb) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], h = max(0, min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h); };
const su = (k, ...d) => d.reduce((a, b) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; });
const sub = (a, b, k = .01) => -su(k, -a, b);

const skull = (x, y, z) => su(.035, ell(x, y, z, 0, 1.685, -.014, .077, .098, .098), ell(x, y, z, 0, 1.622, .016, .066, .078, .068));
function head(x, y, z) {
  const ax = abs(x);
  let d = skull(x, y, z);
  d = su(.025, d, ell(ax, y, z, .037, 1.645, .05, .026, .024, .03), ell(x, y, z, 0, 1.566, .058, .026, .02, .022));
  d = su(.016, d, cone(ax, y, z, [.012, 1.699, .077], [.046, 1.702, .062], .011, .009));
  d = sub(d, ell(ax, y, z, .031, 1.677, .1, .019, .011, .016), .012);
  d = su(.01, d, cone(x, y, z, [0, 1.692, .083], [0, 1.65, .101], .007, .0125), ell(ax, y, z, .012, 1.645, .09, .0095, .008, .011));
  d = su(.008, d, cone(ax, y, z, [0, 1.6115, .0805], [.021, 1.609, .0725], .0058, .003), cone(ax, y, z, [0, 1.6005, .079], [.019, 1.604, .0715], .0064, .003));
  d = su(.01, d, ell(ax, y, z, .08, 1.668, -.008, .011, .031, .019));
  return su(.03, d, cone(x, y, z, [0, 1.42, -.02], [0, 1.58, -.014], .062, .054));
}
const armT = (x, y, z) => { const ax = abs(x), px = ax - SH[0], py = y - SH[1]; return [px * sin(TH) - py * cos(TH), px * cos(TH) + py * sin(TH), z - SH[2]]; }; // (sepanjang, samping, depan)
function arms(x, y, z) {
  const [t, u, w] = armT(x, y, z);
  let d = su(.03, cone(t, u, w, [.02, 0, 0], [.27, 0, 0], .05, .038), ell(t, u, w, .14, 0, .01, .09, .046, .047), cone(t, u, w, [.28, 0, 0], [.53, 0, 0], .039, .025), ell(t, u, w, .36, .004, 0, .085, .043, .04));
  d = su(.022, d, ell(t, u, w, .585, 0, .002, .05, .017, .036));
  for (let i = 0; i < 4; i++) { const o = -.027 + i * .0185, l = [.075, .088, .083, .062][3 - i]; d = su(.007, d, cone(t, u, w, [.618, -.002, o], [.618 + l * .55, -.008, o * 1.04], .0098, .009), cone(t, u, w, [.618 + l * .55, -.008, o * 1.04], [.618 + l * .95, -.024, o], .009, .0078)); }
  return su(.012, d, cone(t, u, w, [.565, -.004, .03], [.628, -.018, .056], .0125, .009));
}
function legs(x, y, z) {
  const ax = abs(x);
  return su(.03, cone(ax, y, z, [.095, .92, 0], [.1, .52, .004], .083, .05), ell(ax, y, z, .1, .5, .012, .046, .05, .046), cone(ax, y, z, [.1, .48, 0], [.1, .1, -.01], .046, .033), ell(ax, y, z, .1, .36, -.022, .052, .11, .05));
}
const fold = (x, y, z, a) => a * (sin(y * 46 + x * 21) * sin(x * 33 + z * 27 + y * 9));
function shirt(b) {
  const P = { m: [.176, .15, .115, 0], f: [.157, .132, .104, 1], b: [.19, .187, .15, 0] }[b];
  return (x, y, z) => {
    const ax = abs(x), [t, u, w] = armT(x, y, z);
    let d = su(.07, ell(x, y, z, 0, 1.3, -.004, P[0], .2, P[2] + .004), ell(x, y, z, 0, 1.04, b === 'b' ? .022 : .002, P[1] + .01, .24, P[2]), cone(ax, y, z, [0, 1.437, -.014], [.142, 1.408, -.012], .06, .056));
    if (P[3]) d = su(.05, d, ell(ax, y, z, .066, 1.285, .068, .062, .062, .05), ell(x, y, z, 0, .96, 0, .163, .13, .118));
    d = su(.05, d, ell(x, y, z, 0, .92, 0, { m: .17, f: .172, b: .2 }[b], .12, { m: .126, f: .127, b: .16 }[b]));
    const sl = max(cone(t, u, w, [-.01, 0, 0], [.2, 0, 0], .056, .069), t - .2);
    d = su(.045, d, sl) + fold(x, y, z, .002);
    d = max(d, .875 - y + .012 * cos(x * 9));
    return max(d, -ell(x, y, z, 0, 1.52, .012, .068, .062, .074));
  };
}
const collar = (x, y, z) => { const e = ell(x, y, z, 0, 1.512, .008, .074, .062, .08), n = cone(x, y, z, [0, 1.40, -.02], [0, 1.58, -.014], .062, .054); return max(abs(e + .002) - .0075, y - 1.493 - (-z) * .25, -(y - 1.44), -n); };
function shorts(b) {
  const W = { m: .148, f: .152, b: .172 }[b], D = { m: .104, f: .106, b: .13 }[b];
  return (x, y, z) => {
    const ax = abs(x);
    let d = su(.05, ell(x, y, z, 0, .94, 0, W, .13, D), cone(ax, y, z, [.078, .84, 0], [.113, .57, .004], .09, .103)) + fold(x, y, z, .0014);
    d = max(d, .575 - y, y - 1.0);
    return sub(d, cone(x, y, z, [0, .5, -.2], [0, .5, .2], .3, .3) > 0 ? 1 : max(.016 - .0 - abs(x) > 0 ? abs(x) - .008 : 1, y - .76), .006);
  };
}
const socks = (x, y, z) => max(legs(x, y, z) - .006 - (y > .385 ? .003 : 0), y - .415, .05 - y);
function shoes(x, y, z) {
  const ax = abs(x) - .1;
  const d = su(.03, cone(ax, y, z, [0, .085, -.018], [0, .05, -.04], .041, .04), cone(ax, y, z, [0, .07, 0], [.004, .038, .125], .042, .034), cone(ax, y, z, [0, .035, -.045], [.004, .03, .14], .037, .037));
  return max(d, .004 - y, y - .115);
}
// ---- rambut, janggut, penutup kepala ----
const line = z => z < -.05 ? 1.592 : z < 0 ? 1.592 + (z + .05) / .05 * .07 : z < .03 ? 1.662 : z < .07 ? 1.662 + (z - .03) / .04 * .076 : 1.738;
const capH = (r, lift = 0) => (x, y, z) => max(skull(x, y, z) - r, line(z) + lift - y);
const bump = (x, y, z, f, a) => a * (sin(x * f) * sin(y * f + 1) + sin(z * f + 2) * sin(x * f * .7 + y * f));
const HAIR = {
  pendek: (x, y, z) => su(.02, capH(.009)(x, y, z), max(ell(x, y, z, 0, 1.752, -.008, .076, .052, .094), line(z) + .012 - y)) + bump(x, y, z, 150, .0012),
  kribo: (x, y, z) => max(ell(x, y, z, 0, 1.735, -.028, .135, .125, .13) + bump(x, y, z, 75, .005), line(z) - .008 - y, z > .02 ? -ell(x, y, z, 0, 1.64, .12, .088, .098, .08) : -1),
  hijab: (x, y, z) => { const n = su(.05, skull(x, y, z) - .017, cone(x, y, z, [0, 1.6, -.02], [0, 1.47, -.012], .083, .1), ell(x, y, z, 0, 1.43, 0, .172, .07, .128)); return max(sub(n, ell(x, y, z, 0, 1.655, .12, .056, .081, .075), .012), 1.385 - y) + .002 * sin(y * 90 + x * 40); },
  kuda: (x, y, z) => su(.02, capH(.011)(x, y, z), ell(x, y, z, 0, 1.738, -.118, .022, .022, .02), cone(x, y, z, [0, 1.74, -.14], [0, 1.65, -.185], .029, .031), cone(x, y, z, [0, 1.65, -.185], [0, 1.5, -.155], .031, .009)) + bump(x, y, z, 110, .0012),
  jambul: (x, y, z) => min(capH(.0035)(x, y, z), max(su(.03, ell(x, y, z, 0, 1.772, -.02, .04, .045, .098), ell(x, y, z, .004, 1.79, .05, .036, .03, .04)), line(z) - y) + bump(x, y, z, 120, .002)),
  bob: (x, y, z) => max(su(.03, skull(x, y, z) - .016, ell(x, y, z, 0, 1.64, -.025, .098, .1, .1)), 1.56 - y, z > 0 ? (max(-ell(x, y, z, 0, 1.635, .125, .068, .102, .1), -1)) : -1) + bump(x, y, z, 120, .001),
  ikal: (x, y, z) => min(capH(.0035)(x, y, z), max(ell(x, y, z, 0, 1.768, -.004, .083, .054, .096) + bump(x, y, z, 130, .0065), 1.722 + (z < 0 ? -.01 : 0) - y)),
  cepol: (x, y, z) => min(su(.012, capH(.009)(x, y, z), ell(x, y, z, 0, 1.79, -.085, .036, .034, .036)) + bump(x, y, z, 130, .0012)),
  panjang: (x, y, z) => su(.03, capH(.014)(x, y, z), max(ell(x, y, z, 0, 1.56, -.07, .095, .2, .055), -(1.4 - y) - .4)) + bump(x, y, z, 110, .0015),
  peci: (x, y, z) => min(capH(.006)(x, y, z), max(ell(x, y, z, 0, 1.75, -.014, .092, 9, .112), 1.728 - y - z * .12, y - 1.82)),
  botak: null
};
const jawz = (r, top) => (x, y, z) => max(su(.02, skull(x, y, z), ell(x, y, z, 0, 1.566, .058, .026, .02, .022)) - r, y - top - (z < .02 ? .035 : 0), -.012 - z, 1.53 - y, .013 - cone(abs(x), y, z, [0, 1.606, .085], [.019, 1.606, .077], .001, .001));
const kumisF = (x, y, z) => cone(abs(x), y, z, [.003, 1.6235, .0875], [.028, 1.612, .074], .0062, .0035);
const BEARD = { penuh: (x, y, z) => min(jawz(.0075, 1.636)(x, y, z), kumisF(x, y, z)) + bump(x, y, z, 200, .0008), tipis: (x, y, z) => min(max(jawz(.005, 1.598)(x, y, z), abs(x) - .03), kumisF(x, y, z) + .002), kumis: (x, y, z) => kumisF(x, y, z) - .002 };
const lips = (x, y, z) => min(cone(abs(x), y, z, [.003, 1.6125, .0832], [.0215, 1.6085, .0745], .0052, .0022), cone(abs(x), y, z, [0, 1.6005, .0822], [.019, 1.6045, .0735], .0062, .0026));
const brows = (x, y, z) => { const q = cone(abs(x), y, z, [.016, 1.704, .0865], [.047, 1.7045, .068], .0046, .003); return q; };
const band = (x, y, z) => max(skull(x, y, z) - .0135, abs(y - 1.722 - z * .12) - .012);

// ---- permukaan: naive surface nets ----
function mesh(f, lo, hi, h) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / h) + 2), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k), P = (i, a) => lo[a] + (i - .5) * h;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[I(i, j, k)] = f(P(i, 0), P(j, 1), P(k, 2));
  const id = new Int32Array(V.length).fill(-1), pos = [], tri = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, s = [0, 0, 0];
    for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) if (!(a >> b & 1)) {
      const e = a | 1 << b, o = [a & 1, a >> 1 & 1, a >> 2], v0 = V[I(i + o[0], j + o[1], k + o[2])], v1 = V[I(i + (e & 1), j + (e >> 1 & 1), k + (e >> 2))];
      if (v0 < 0 !== v1 < 0) { const t = v0 / (v0 - v1); for (let q = 0; q < 3; q++) s[q] += o[q] + (q === b ? t : 0); c++; }
    }
    if (c) { id[I(i, j, k)] = pos.length / 3; pos.push(P(i, 0) + s[0] / c * h, P(j, 1) + s[1] / c * h, P(k, 2) + s[2] / c * h); }
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let b = 0; b < 3; b++) {
    const g = [i, j, k], e = g.slice(); e[b]++; const v0 = V[I(...g)], v1 = V[I(...e)]; if (v0 < 0 === v1 < 0) continue;
    const u = (b + 1) % 3, w = (b + 2) % 3, q = (a, c) => { const o = g.slice(); o[u] -= a; o[w] -= c; return id[I(...o)]; }, A = q(0, 0), B = q(1, 0), C = q(1, 1), D = q(0, 1); if (min(A, B, C, D) < 0) continue;
    if (v0 < 0) tri.push(A, B, C, A, C, D); else tri.push(A, C, B, A, D, C);
  }
  const nor = [], E = h * .25;
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = pos.slice(i, i + 3), g = [f(x + E, y, z) - f(x - E, y, z), f(x, y + E, z) - f(x, y - E, z), f(x, y, z + E) - f(x, y, z - E)], l = hypot(...g) || 1, d = max(-h / 2, min(h / 2, f(x, y, z))) * .8; for (let q = 0; q < 3; q++) { g[q] /= l; pos[i + q] -= g[q] * d * min(1, l / (2 * E)); } nor.push(...g); }
  return { pos, nor, tri };
}
function pick(m, keep) { // sisakan segitiga terpilih, rapikan indeks
  const map = new Map(), o = { pos: [], nor: [], tri: [] };
  for (let i = 0; i < m.tri.length; i += 3) { const t = m.tri.slice(i, i + 3), c = [0, 1, 2].map(a => (m.pos[t[0] * 3 + a] + m.pos[t[1] * 3 + a] + m.pos[t[2] * 3 + a]) / 3), n = t.reduce((a, v) => a + m.nor[v * 3 + 2], 0); if (!keep(c, n)) continue; for (const v of t) { if (!map.has(v)) { map.set(v, o.pos.length / 3); o.pos.push(...m.pos.slice(v * 3, v * 3 + 3)); o.nor.push(...m.nor.slice(v * 3, v * 3 + 3)); } o.tri.push(map.get(v)); } }
  return o;
}
const join = (...ms) => { const o = { pos: [], nor: [], tri: [] }; for (const m of ms) { const b = o.pos.length / 3; o.pos = o.pos.concat(m.pos); o.nor = o.nor.concat(m.nor); o.tri = o.tri.concat(m.tri.map(v => v + b)); } return o; };
const both = (f, lo, hi, h) => join(mesh(f, [lo[0], lo[1], lo[2]], hi, h), mesh(f, [-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]], h));

// bobot tulang dari jarak ke ruas tulang
const segD = (p, [A, B, r]) => max(.02, cone(p[0], p[1], p[2], A, B, 0, 0)) / r;
function skin(m, bones, pow = 5) {
  const si = [], sw = [];
  for (let i = 0; i < m.pos.length; i += 3) {
    const p = m.pos.slice(i, i + 3), L = bones.filter(b => b < 3 || (b % 2 ? p[0] < .03 : p[0] > -.03)).map(b => [b, segD(p, SEG[b]) ** -pow]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, b) => a + b[1], 0);
    let q = L.map(l => Math.round(l[1] / s * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0);
    for (let k = 0; k < 4; k++) { si.push(L[k] ? L[k][0] : 0); sw.push(q[k] || 0); }
  }
  return Object.assign(m, { si, sw });
}
const out = {}, stat = {};
function save(name, m) {
  const n = m.pos.length / 3, b = Buffer.alloc(n * 17 + m.tri.length * 2); let o = 0;
  for (const v of m.pos) o = b.writeInt16LE(Math.round(v * 16000), o); for (const v of m.nor) o = b.writeInt8(Math.round(max(-1, min(1, v)) * 127), o);
  for (const v of m.si) o = b.writeUInt8(v, o); for (const v of m.sw) o = b.writeUInt8(v, o); for (const v of m.tri) o = b.writeUInt16LE(v, o);
  out[name] = [n, m.tri.length, b.toString('base64')]; stat[name] = [n, m.tri.length / 3];
}
const HB = [[-.16, 1.36, -.24], [.16, 1.9, .16]], AR = [[.1, .68, -.1], [.6, 1.52, .1]], LG = [[.005, .0, -.13], [.22, .98, .13]], SR = [[-.5, .83, -.2], [.5, 1.55, .22]], ST = [[-.27, .53, -.2], [.27, 1.05, .2]], SO = [[.005, -.03, -.12], [.2, .46, .22]];
// pemain
const A = both(arms, ...AR, .0155), tOf = c => armT(...c)[0];
save('lengan', skin(pick(A, c => tOf(c) > .165 && tOf(c) < .53), [3, 4, 5, 6])); save('tangan', skin(pick(A, c => tOf(c) >= .53), [5, 6]));
save('kaki', skin(pick(both(legs, ...LG, .021), c => c[1] > .36 && c[1] < .63), [7, 8, 9, 10])); save('kaus', skin(both(socks, ...SO, .021), [9, 10, 11, 12], 7)); save('sepatu', skin(both(shoes, ...SO, .0165), [11, 12]));
const H1 = [2]; save('kepala', skin(pick(mesh(head, ...HB, .0095), c => c[1] > 1.43), [1, 2], 3));
save('bibir', skin(mesh(lips, [-.03, 1.585, .06], [.03, 1.625, .1], .0042), H1)); save('alis', skin(mesh(brows, [-.07, 1.68, .05], [.07, 1.72, .1], .0045), H1)); save('pita', skin(mesh(band, ...HB, .014), H1)); save('kerah', skin(mesh(collar, [-.12, 1.4, -.12], [.12, 1.56, .13], .0095), [1]));
for (const k in HAIR) if (HAIR[k]) save('r_' + k, skin(mesh(HAIR[k], k === 'hijab' ? [-.24, 1.35, -.2] : k === 'panjang' ? [-.16, 1.34, -.2] : HB[0], k === 'hijab' ? [.24, 1.84, .18] : HB[1], k === 'hijab' ? .0165 : .0145), k === 'hijab' ? [1, 2] : H1, 3));
for (const k in BEARD) save('j_' + k, skin(mesh(BEARD[k], [-.1, 1.51, -.04], [.1, 1.69, .12], .0085), H1));
for (const b of ['m', 'f', 'b']) {
  const S = mesh(shirt(b), ...SR, .024), B = [0, 1, 3, 4, 5, 6];
  save('baju_' + b + 'D', skin(pick(S, (c, n) => n >= 0), B)); save('baju_' + b + 'B', skin(pick(S, (c, n) => n < 0), B)); save('celana_' + b, skin(mesh(shorts(b), ...ST, .0255), [0, 7, 8, 9, 10], 4));
}
// penonton: versi ringan
const C = .056, lA = both(arms, ...AR, .037); save('c_lengan', skin(pick(lA, c => tOf(c) > .08), [3, 4, 5, 6]));
save('c_kepala', skin(pick(mesh(head, ...HB, .03), c => c[1] > 1.4), [1, 2], 3)); save('c_sepatu', skin(both(shoes, ...SO, .045), [11, 12]));
save('c_celana', skin(join(mesh((x, y, z) => min(max(su(.05, ell(x, y, z, 0, .94, 0, .158, .13, .113), cone(abs(x), y, z, [.088, .9, 0], [.1, .08, 0], .09, .06)), .07 - y, y - 1)), [-.25, .03, -.18], [.25, 1.04, .18], C)), [0, 7, 8, 9, 10], 4));
save('c_rok', skin(mesh((x, y, z) => max(cone(x, y, z, [0, .95, 0], [0, .1, 0], .135, .2), .12 - y, y - 1), [-.26, .06, -.25], [.26, 1.05, .25], .07), [0]));
for (const b of ['m', 'f', 'b']) save('c_baju_' + b, skin(mesh(shirt(b), ...SR, C), [0, 1, 3, 4, 5, 6]));
for (const k of ['pendek', 'kribo', 'hijab', 'panjang', 'peci', 'kuda']) save('c_' + k, skin(mesh(HAIR[k], k === 'hijab' ? [-.24, 1.35, -.2] : [-.17, 1.34, -.24], [.24, 1.9, .18], .036), k === 'hijab' ? [1, 2] : H1, 3));
fs.writeFileSync(path.join(__dirname, '../public/people.js'), '// Dibuat oleh tools/build-people.js. Jangan diedit langsung.\nwindow.BMPeople = ' + JSON.stringify(out).replace(/\],/g, '],\n') + ';\n');
console.log(JSON.stringify(stat)); console.log('ukuran', fs.statSync(path.join(__dirname, '../public/people.js')).size);
