# Bola Makassar

Game sepak bola 3D 4 lawan 4 online di browser (Three.js). Tiga lapangan: SDN Monginsidi, Futsal Holic Pelita, Mini Soccer Pelita Kasih.

Jalankan (Node 18+):

    npm install
    npm start        # http://localhost:3000, port lain lewat variabel PORT
    npm test

Pasang di hosting Node mana pun yang mendukung WebSocket, satu instance saja karena daftar room disimpan di memori.

- `public/sim.js` aturan, fisika bola, bot
- `public/net.js` sambungan online (WebSocket atau room di claude.ai)
- `public/world.js` tampilan 3D, `public/map.js` tapak bangunan dari OpenStreetMap
- `public/human.js` karakter pemain dan penonton; `public/people.js` dibuat oleh `node tools/build-people.js`
- `public/game.js` menu, kontrol, suara, sinkronisasi
- `server.js` server web dan perantara room

Simulasi berjalan di browser salah satu pemain (host) dan berpindah otomatis kalau host keluar. Cocok untuk main bersama teman; untuk kompetisi, pindahkan simulasi ke server supaya host tidak bisa curang.

Data peta (c) kontributor OpenStreetMap, lisensi ODbL.
