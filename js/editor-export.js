// Exportar assets: transforma o que a engine desenha (heróis, NPCs, inimigos, itens, tiles, sons)
// em arquivos comuns (PNG e WAV), no MESMO formato que a engine lê de volta. Assim o designer
// abre no Aseprite/Photoshop/Audacity, mexe e importa de novo.
//   G.AssetExport.sheet(kind, def)     -> { canvas, frameW, frameH, frames }
//   G.AssetExport.downloadSprite(kind, id)
//   G.AssetExport.importSprite(def, file, kind)  (lê o PNG editado e liga no personagem)
//   G.AssetExport.all()                -> baixa um .zip com tudo
(function () {
  const T = G.TILE;
  const A = () => G.EditorAPI;
  const P = () => G.EditorAPI.project;
  const ROWS = ['down', 'up', 'left', 'right']; // ordem das linhas da folha (a mesma do G.drawSprite)
  const LOOK_DEF = { style: 'knight', body: '#3a6ea8', bodyD: '#24476e', trim: '#d9d9e6', skin: '#f1c08e', hair: '#5a3a1a', dark: '#2a2440' };

  // Tamanho do quadro por tipo: heróis e NPCs são mais altos que 16 px (cabelo, chapéu).
  const SIZE = { characters: [16, 24, 4], npcs: [16, 24, 4], enemies: [16, 16, 2], objects: [16, 24, 4] };

  const slug = (s) => String(s || 'asset').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'asset';
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const b = c.getContext('2d'); b.imageSmoothingEnabled = false; return [c, b]; };
  const noShadow = (fn) => { const s = G.shadow; G.shadow = () => {}; try { fn(); } finally { G.shadow = s; } };

  function lookFor(kind, def) {
    if (kind === 'npcs' && def.hero && P().characters[def.hero]) return Object.assign({}, LOOK_DEF, P().characters[def.hero].look);
    return Object.assign({}, LOOK_DEF, def.look);
  }

  // Folha de sprites desenhada pela engine (ou o PNG próprio, se o personagem já usa um).
  function sheet(kind, def) {
    const L = lookFor(kind, def);
    const own = L.sprite && G.Assets.images[L.sprite];
    if (own) {
      const [c, b] = canvas(own.width, own.height);
      b.drawImage(own, 0, 0);
      return { canvas: c, frameW: L.frameW || 16, frameH: L.frameH || 16, frames: L.frames || 2, own: true };
    }
    const [fw, fh, n] = SIZE[kind];
    const [c, b] = canvas(fw * n, fh * 4);
    const look = Object.assign({}, L); delete look.sprite;
    noShadow(() => {
      ROWS.forEach((facing, r) => {
        for (let f = 0; f < n; f++) {
          b.save();
          b.beginPath(); b.rect(f * fw, r * fh, fw, fh); b.clip();
          const x = f * fw + fw / 2, y = (r + 1) * fh; // pé no fundo do quadro
          if (kind === 'objects') {
            const d = Object.assign({ trigger: 'nenhum' }, def, { look: Object.assign({ style: 'computador' }, look) });
            const o = new G.WorldObject(x, y - 8, d);
            o.t = f * 0.25; o.solid = false; // sem sombra: a engine desenha a sombra por fora
            o.draw(b);
          } else if (kind === 'enemies') {
            const d = Object.assign({ hp: 1, speed: 0, damage: 1, ai: 'parado' }, def, { look: Object.assign({ style: 'slime' }, look) });
            const e = new G.Enemy(x, y - 4, d);
            e.facing = facing; e.t = f * 0.25; e.dir = { x: 0, y: f % 2 };
            e.draw(b);
          } else {
            G.drawLook(b, look, x, y, { facing, frame: f, pose: 'walk' });
          }
          b.restore();
        }
      });
    });
    return { canvas: c, frameW: fw, frameH: fh, frames: n, own: false };
  }

  function itemIcon(it, scale) {
    const [c, b] = canvas(16, 16);
    (G.ItemIcons[it.icon] || G.ItemIcons.estrela)(b, 3, 3, it.color);
    if (!scale || scale === 1) return c;
    const [c2, b2] = canvas(16 * scale, 16 * scale);
    b2.drawImage(c, 0, 0, 16 * scale, 16 * scale);
    return c2;
  }

  // Todos os tiles numa grade de 8 colunas (16 px cada). A legenda diz a coluna e a linha de cada um,
  // que é exatamente o que "Arte dos tiles" pede.
  function tileset() {
    const stub = { tile: () => null, pressed: new Set(), solved: false };
    const chars = Object.keys(G.Tiles);
    const COLS = 8, rows = Math.ceil(chars.length / COLS);
    const [c, b] = canvas(COLS * T, rows * T);
    const legend = [];
    chars.forEach((ch, i) => {
      const x = (i % COLS) * T, y = Math.floor(i / COLS) * T;
      b.save(); b.beginPath(); b.rect(x, y, T, T); b.clip();
      const art = G.TileArt[ch];
      if (art) b.drawImage(art.img, art.sx, art.sy, T, T, x, y, T, T);
      else { b.translate(x, y); G.Tiles[ch].draw(b, 0, 0, 3, 5, stub, 0); if (G.Tiles[ch].drawTop) G.Tiles[ch].drawTop(b, 0, 0, 3, 5, stub, 0); }
      b.restore();
      legend.push({ ch, name: G.Tiles[ch].name || ch, x: i % COLS, y: Math.floor(i / COLS) });
    });
    return { canvas: c, legend };
  }

  // ---------- sons: sintetiza o efeito num arquivo WAV ----------
  async function sfxWav(name) {
    const notes = (G.Sfx.SOUNDS || {})[name];
    if (!notes) return null;
    const rate = 44100, len = Math.max(...notes.map((n) => (n[5] || 0) + n[2])) + 0.05;
    const ac = new OfflineAudioContext(1, Math.ceil(rate * len), rate);
    for (const [f0, f1, d, type, vol, delay = 0] of notes) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), delay + d);
      g.gain.setValueAtTime(vol * 4, delay); // mais alto que no jogo, pra ouvir bem ao editar
      g.gain.exponentialRampToValueAtTime(0.0001, delay + d);
      o.connect(g).connect(ac.destination);
      o.start(delay); o.stop(delay + d + 0.02);
    }
    return wav(await ac.startRendering());
  }
  function wav(buf) {
    const ch = buf.getChannelData(0), n = ch.length, out = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * 2, true);
    out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, ch[i])) * 32767, true);
    return new Uint8Array(out.buffer);
  }

  // ---------- .zip simples (sem compressão), sem biblioteca ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (d) => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) { // files: [{ name, data: Uint8Array }]
    const enc = new TextEncoder(), parts = [], central = [];
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); // UTF-8
      h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true);
      c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + size;
    }
    const csize = central.reduce((a, p) => a + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  const pngBytes = (c) => new Promise((res) => c.toBlob((b) => b.arrayBuffer().then((a) => res(new Uint8Array(a))), 'image/png'));
  const dataBytes = (url) => { const bin = atob(url.split(',')[1]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const extOf = (url) => ({ 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav' })[url.slice(5, url.indexOf(';'))] || 'bin';
  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const FOLDER = { characters: 'personagens', npcs: 'npcs', enemies: 'inimigos', objects: 'objetos' };
  const fileName = (kind, id, s) => `${slug(id)}_${s.frameW}x${s.frameH}_${s.frames}q.png`;

  async function downloadSprite(kind, id) {
    const def = P()[kind][id], s = sheet(kind, def);
    save(new Blob([await pngBytes(s.canvas)], { type: 'image/png' }), fileName(kind, id, s));
  }

  // Lê o PNG editado e liga no personagem. O tamanho do quadro vem do nome do arquivo exportado
  // ("tano_16x24_4q.png"); se o nome foi trocado, chuta: 4 linhas e quadros quadrados de 16 de largura.
  function importSprite(def, file, kind) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onerror = () => rej(new Error('não consegui ler o arquivo'));
      r.onload = () => {
        const img = new Image();
        img.onerror = () => rej(new Error('não é uma imagem válida'));
        img.onload = () => {
          const m = file.name.match(/_(\d+)x(\d+)_(\d+)q/);
          let fw, fh, n;
          if (m) { fw = +m[1]; fh = +m[2]; n = +m[3]; }
          else { fh = Math.floor(img.height / 4); fw = img.width % 16 === 0 && img.width >= 16 ? 16 : fh; n = Math.max(1, Math.floor(img.width / fw)); }
          if (img.height < fh * 4 || img.width < fw) return rej(new Error(`a folha precisa ter 4 linhas de ${fh} px (baixo, cima, esquerda, direita).`));
          A().snapshot();
          const p = P();
          let aid = slug((def.name || 'sprite') + '-sprite');
          const base = aid; let k = 2;
          while (p.assets[aid] && (def.look || {}).sprite !== aid) aid = base + '-' + k++;
          p.assets[aid] = { data: r.result };
          const target = kind === 'npcs' && def.hero && p.characters[def.hero] ? p.characters[def.hero] : def;
          target.look = Object.assign({}, target.look, { sprite: aid, frameW: fw, frameH: fh, frames: n });
          G.Assets.load(p).then(() => { A().changed(); res({ aid, fw, fh, n }); });
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }

  async function all() {
    const p = P(), files = [], enc = new TextEncoder();
    const manifest = { formato: 'engine-assets', versao: 1, sprites: {}, tiles: {}, sons: {}, itens: {} };
    const add = (name, data) => files.push({ name, data });
    for (const kind of ['characters', 'npcs', 'enemies', 'objects']) {
      for (const id in p[kind] || {}) {
        const def = p[kind][id];
        if (kind === 'npcs' && def.hero) continue; // usa a folha do herói
        const s = sheet(kind, def), name = `${FOLDER[kind]}/${fileName(kind, id, s)}`;
        add(name, await pngBytes(s.canvas));
        manifest.sprites[name] = { tipo: FOLDER[kind], id, nome: def.name || id, frameW: s.frameW, frameH: s.frameH, frames: s.frames, linhas: ROWS, desenhoProprio: s.own };
      }
    }
    const items = Object.assign({}, G.ITEM_DEFAULTS, G.Items);
    for (const id in items) {
      const name = `itens/${slug(id)}.png`;
      add(name, await pngBytes(itemIcon(items[id])));
      add(`itens/ampliado-4x/${slug(id)}.png`, await pngBytes(itemIcon(items[id], 4)));
      manifest.itens[name] = { id, nome: items[id].name || id, icone: items[id].icon, cor: items[id].color };
    }
    const ts = tileset();
    add('tiles/tileset.png', await pngBytes(ts.canvas));
    for (const t of ts.legend) manifest.tiles[t.ch] = { nome: t.name, coluna: t.x, linha: t.y };
    add('tiles/legenda.txt', enc.encode('Caractere  Coluna  Linha  Nome\n' + ts.legend.map((t) => `${t.ch.padEnd(9)}  ${String(t.x).padEnd(6)}  ${String(t.y).padEnd(5)}  ${t.name}`).join('\n') + '\n'));
    for (const ev of G.SOUND_EVENTS || []) {
      const ownId = p.sounds && p.sounds[ev], own = ownId && p.assets[ownId];
      const data = own ? dataBytes(own.data) : await sfxWav(ev);
      if (!data) continue;
      const name = `sons/${ev}.${own ? extOf(own.data) : 'wav'}`;
      add(name, data);
      manifest.sons[name] = { evento: ev, somProprio: !!own };
    }
    for (const id in p.assets) add(`meus-arquivos/${id}.${extOf(p.assets[id].data)}`, dataBytes(p.assets[id].data));
    add('formatos.json', enc.encode(JSON.stringify(manifest, null, 2)));
    add('LEIA-ME.txt', enc.encode(README));
    save(zip(files), `${slug(p.title || 'jogo')}-assets.zip`);
    return files.length;
  }

  const README = `ASSETS EXPORTADOS DA ENGINE
============================

Estes arquivos estão no MESMO formato que a engine lê. Edite e importe de volta.

personagens/, npcs/, inimigos/, objetos/  (folhas de sprites, PNG)
  - 4 linhas, de cima pra baixo: olhando pra BAIXO, pra CIMA, pra ESQUERDA, pra DIREITA.
  - Cada coluna é um quadro da animação de andar.
  - O nome do arquivo diz o tamanho: tano_16x24_4q.png = quadros de 16x24 px, 4 quadros.
  - O pé do personagem fica na última linha de pixels do quadro, centralizado.
  - Pra usar de volta: editor > Personagens e itens > ficha do personagem >
    "Importar sprite editado". Mantenha o nome do arquivo (ou pelo menos o "_16x24_4q").
  - Você pode aumentar o quadro (ex.: 24x32): troque no nome do arquivo também.
  - Objetos (computador, portal...): só a 1ª linha é usada; as colunas são a animação.

itens/  (ícones, PNG 16x16; ampliado-4x/ é só pra ver melhor)
  - Os ícones dos itens são desenhos da engine: dá pra exportar pra referência,
    mas ainda não dá pra trocar por um PNG.

tiles/tileset.png  (todos os tiles, 16x16 cada, 8 por linha)
  - legenda.txt diz a coluna e a linha de cada tile (contando do 0).
  - Pra usar de volta: editor > Assets > "+ Adicionar arquivos" com o PNG editado,
    depois em "Arte dos tiles" escolha o PNG e a coluna/linha de cada tile.

sons/  (WAV, efeitos sonoros)
  - Um arquivo por evento (swing = ataque, open = abrir baú, cursor = menu...).
  - Os sons sintetizados saem mais altos que no jogo, pra facilitar a edição.
  - Pra usar de volta: editor > Assets > adicionar o arquivo, depois em
    "Sons e música" escolha ele no evento.

meus-arquivos/
  - Cópia dos arquivos que você já tinha colocado no jogo.

formatos.json
  - A mesma informação acima, pra programas: tamanho dos quadros, linhas, eventos.
`;

  G.AssetExport = { sheet, downloadSprite, importSprite, all, tileset, sfxWav, zip };
})();

// Botão "Exportar assets" do painel Assets
(function () {
  const b = document.getElementById('btnExportAssets');
  if (!b) return;
  b.onclick = async () => {
    const old = b.textContent;
    b.disabled = true; b.textContent = 'Gerando…';
    try { const n = await G.AssetExport.all(); b.textContent = `✓ ${n} arquivos`; }
    catch (e) { alert('Não consegui exportar: ' + e.message); b.textContent = old; }
    setTimeout(() => { b.textContent = old; b.disabled = false; }, 2500);
  };
})();
