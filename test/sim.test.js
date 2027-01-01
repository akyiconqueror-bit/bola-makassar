const assert = require('assert');
const { Sim, PH, F, valid } = require('../public/sim.js');
let goals = 0, shots = 0, saves = 0, wins = [0, 0, 0], poss = 0;
const N = 40;
for (let g = 0; g < N; g++) {
  const s = new Sim(); s.start(180);
  let n = 0;
  while (s.phase !== PH.FULL && n++ < 60 * 600) {
    s.step(1 / 60);
    for (const p of s.p) assert(Number.isFinite(p.x + p.z + p.dir) && Math.abs(p.x) <= F.L && Math.abs(p.z) <= F.W);
    assert(Number.isFinite(s.b.x + s.b.y + s.b.z) && Math.abs(s.b.x) <= F.L + F.GD && Math.abs(s.b.z) <= F.W);
  }
  assert.equal(s.phase, PH.FULL);
  goals += s.score[0] + s.score[1]; shots += s.stats[0][0] + s.stats[1][0]; saves += s.stats[0][1] + s.stats[1][1];
  poss += s.stats[0][2] + s.stats[1][2];
  wins[s.score[0] > s.score[1] ? 0 : s.score[0] < s.score[1] ? 1 : 2]++;
}
console.log({ golPerLaga: goals / N, tembakan: shots / N, saves: saves / N, menang0_1_seri: wins, detikDikuasai: poss / N });

// Peserta: pembagian slot, 8 orang, kiper terakhir, pindah tim, keluar.
const s = new Sim();
for (let i = 0; i < 8; i++) assert(s.assign('u' + i) >= 0);
assert.equal(s.assign('u8'), -1); assert(s.ctrl.every(Boolean));
s.drop('u0'); assert.equal(s.ctrl.filter(Boolean).length, 7); assert(s.assign('u8') >= 0);
// Pindah host: paket bisa dimuat ulang dan dilanjutkan.
s.start(60); for (let i = 0; i < 600; i++) s.step(1 / 60);
const wire = JSON.stringify(s.pack()); assert(wire.length < 2500, 'paket ' + wire.length);
const k = JSON.parse(wire); assert(valid(k)); const r = new Sim().load(k);
assert.deepEqual(r.score, s.score); assert.equal(r.phase, s.phase); for (let i = 0; i < 600; i++) r.step(1 / 60);
assert(!valid({})); assert(!valid({ ...k, p: [1] }));
const lk = new Sim(); lk.assign('a', 0); lk.setLook(0, 9); lk.setLook(0, 99); assert.equal(lk.look[0], 9); lk.setLook(0, 2); assert.equal(lk.look[0], 2); assert.equal(new Set(lk.look).size, 8);
assert(!valid({ ...k, l: [0, 1, 2, 3, 4, 5, 6, 99] }));
// Tembakan manusia: dekat gawang kosong harus masuk.
const q = new Sim(); q.assign('a', 0); q.start(60); q.phase = PH.PLAY;
q.p[0].x = 20; q.p[0].z = 0; q.p[0].dir = Math.PI / 2; q.b.x = 20.7; q.b.o = 0; q.p[7].x = 0; q.p[7].z = 15;
for (let i = 1; i < 4; i++) q.p[i + 3].x = -20;
q.cmd('a', 'shoot', 0.4); for (let i = 0; i < 60; i++) q.step(1 / 60);
assert.equal(q.score[0], 1);
console.log('ukuran paket', wire.length, '- semua tes lulus');
