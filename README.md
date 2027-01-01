# Bola Makassar

Game sepak bola 3D 4 lawan 4 online di browser (Three.js). Tiga lapangan: SDN Monginsidi, Futsal Holic Pelita, Mini Soccer Pelita Kasih.

Jalankan (Node 18+):

    npm install
    npm start        # http://localhost:3000, port lain lewat variabel PORT
    npm test

## Pasang online

**Cloudflare Workers (gratis).** Di dashboard Cloudflare buka Workers & Pages, buat aplikasi baru dari repo GitHub ini, biarkan pengaturannya, lalu Deploy. Pengaturannya ada di `wrangler.jsonc`, servernya `worker.js`. Dari komputer sendiri: `npx wrangler deploy`.

**Render.** [Deploy ke Render](https://render.com/deploy?repo=https://github.com/akyiconqueror-bit/bola-makassar) memakai `render.yaml` dan `server.js`. Render bisa meminta verifikasi kartu.

Bisa juga di hosting Node lain yang mendukung WebSocket, satu instance saja karena daftar room disimpan di memori.

- `public/sim.js` aturan, fisika bola, bot
- `public/net.js` sambungan online (WebSocket atau room di claude.ai)
- `public/world.js` tampilan 3D, `public/map.js` tapak bangunan dari OpenStreetMap
- `public/human.js` karakter pemain dan penonton; `public/people.js` dibuat oleh `node tools/build-people.js`
- `public/gfx.js` tekstur foto, cahaya HDR, partikel, olah akhir; `public/tex/` dan `public/env.js` dibuat `tools/build-assets.py` dari Poly Haven (CC0): kloofendal_48d_partly_cloudy_puresky, qwantani_night_puresky, small_hangar_01, dan sembilan tekstur yang tercantum di skrip
- `public/life.js` guru, murid, dan suasana SD
- `public/game.js` menu, kontrol, suara, sinkronisasi
- `server.js` server web dan perantara room (Node); `worker.js` versi Cloudflare dengan protokol yang sama

Simulasi berjalan di browser salah satu pemain (host) dan berpindah otomatis kalau host keluar. Cocok untuk main bersama teman; untuk kompetisi, pindahkan simulasi ke server supaya host tidak bisa curang.

Data peta (c) kontributor OpenStreetMap, lisensi ODbL.
