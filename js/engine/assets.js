// Assets embutidos no projeto: imagens (sprites, tilesets) e áudio (efeitos, músicas).
// Ficam em project.assets = { id: { data: "data:image/png;base64,..." } }, então o jogo
// continua sendo UM arquivo (e o jogo exportado também).
(function () {
  const T = G.TILE;

  G.Assets = {
    images: {},   // id -> HTMLImageElement
    sounds: {},   // id -> AudioBuffer
    async load(project) {
      this.images = {}; this.sounds = {};
      const jobs = [];
      for (const id in project.assets || {}) {
        const a = project.assets[id];
        if (a.data.startsWith('data:image')) {
          jobs.push(new Promise((res) => {
            const img = new Image();
            img.onload = () => { this.images[id] = img; res(); };
            img.onerror = () => { console.warn('asset de imagem inválido:', id); res(); };
            img.src = a.data;
          }));
        } else if (a.data.startsWith('data:audio')) {
          jobs.push((async () => {
            try {
              const ac = G.Sfx.context();
              if (!ac) return;
              const bin = atob(a.data.split(',')[1]);
              const buf = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
              this.sounds[id] = await ac.decodeAudioData(buf.buffer);
            } catch (e) { console.warn('asset de áudio inválido:', id, e.message); }
          })());
        }
      }
      await Promise.all(jobs);
      // Efeitos sonoros substituídos pelo designer
      G.Sfx.overrides = {};
      for (const ev in project.sounds || {}) if (this.sounds[project.sounds[ev]]) G.Sfx.overrides[ev] = this.sounds[project.sounds[ev]];
      // Arte de tiles
      G.TileArt = {};
      for (const ch in project.tileArt || {}) {
        const ta = project.tileArt[ch], img = this.images[ta.sprite];
        if (img) G.TileArt[ch] = { img, sx: (ta.x || 0) * T, sy: (ta.y || 0) * T };
      }
    },
  };
  G.TileArt = {};

  // Folha de sprites: 4 linhas (baixo, cima, esquerda, direita) e N colunas (quadros de caminhada).
  // look: { sprite, frameW=16, frameH=16, frames=2 }. Desenha com o pé em (x, y).
  const ROW = { down: 0, up: 1, left: 2, right: 3 };
  G.drawSprite = function (b, look, x, y, facing, frame) {
    const img = G.Assets.images[look.sprite];
    if (!img) return false;
    const fw = look.frameW || 16, fh = look.frameH || 16, n = look.frames || 2;
    const rows = Math.max(1, Math.floor(img.height / fh));
    const row = Math.min(rows - 1, ROW[facing] || 0);
    b.drawImage(img, ((frame || 0) % n) * fw, row * fh, fw, fh, Math.round(x - fw / 2), Math.round(y - fh), fw, fh);
    return true;
  };

  // ---------------- Música (loop, troca suave entre salas) ----------------
  G.Music = {
    current: null, node: null, gain: null, volume: 0.5,
    play(id) {
      if (id === this.current) return;
      this.stop();
      this.current = id || null;
      const buf = id && G.Assets.sounds[id];
      const ac = G.Sfx.context();
      if (!buf || !ac || !G.Sfx.on) return;
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = buf; src.loop = true;
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(this.volume, ac.currentTime + 0.6);
      src.connect(g).connect(ac.destination);
      src.start();
      this.node = src; this.gain = g;
    },
    stop() {
      const ac = G.Sfx.ac;
      if (this.node && ac) {
        const n = this.node, g = this.gain;
        g.gain.setValueAtTime(g.gain.value, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.4);
        n.stop(ac.currentTime + 0.45);
      }
      this.node = null; this.gain = null; this.current = null;
    },
    refresh() { const id = this.current; this.current = null; this.play(id); },
  };

  // ---------------- Armazenamento grande (IndexedDB) ----------------
  // localStorage só aguenta ~5 MB; com música embutida o projeto passa disso.
  G.Store = {
    db: null,
    open() {
      return (this.db = this.db || new Promise((res, rej) => {
        const r = indexedDB.open('engine-store', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }));
    },
    async get(k) {
      try {
        const db = await this.open();
        return await new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
      } catch (e) { return null; }
    },
    async set(k, v) {
      try {
        const db = await this.open();
        await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; });
      } catch (e) { /* sem IndexedDB */ }
    },
    async del(k) {
      try {
        const db = await this.open();
        await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = res; });
      } catch (e) { /* nada */ }
    },
  };
})();
