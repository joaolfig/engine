// Editor de salas para o game designer. Trabalha direto no formato de projeto (.json), salvo no computador do usuário.
(function () {
  const T = G.TILE, COLS = G.COLS, ROWS = G.ROWS;
  const AUTOSAVE = 'engine-editor-autosave', PLAYTEST = 'engine-playtest';
  const SCALE = 3;
  const $ = (s) => document.querySelector(s);

  let project = null, roomKey = '0,0', brush = '#', showGrid = true;
  let fileHandle = null, fileName = null, dirty = false;
  let undoStack = [], redoStack = [], painting = false, strokeSaved = false, hover = null, time = 0;
  const stubRoom = { tile: () => null, pressed: new Set(), solved: false };
  const samples = {};

  // ---------- projeto ----------
  function normalize(p) {
    p.format = G.Project.FORMAT; // arquivos antigos ('trio-projeto') passam pro formato novo ao salvar
    p.version = p.version || G.Project.VERSION;
    p.settings = Object.assign({ maxHp: 6, start: [0, 0], allowRemap: true }, p.settings);
    p.id = p.id || 'jogo-' + Date.now().toString(36);
    p.settings.physics = Object.assign({}, G.PHYSICS_DEFAULTS, p.settings.physics);
    p.party = p.party || []; p.characters = p.characters || {}; p.enemies = p.enemies || {};
    p.rooms = p.rooms || {};
    for (const k in p.rooms) {
      const r = p.rooms[k];
      r.map = r.map || [];
      for (let y = 0; y < ROWS; y++) r.map[y] = ((r.map[y] || '') + '#'.repeat(COLS)).slice(0, COLS);
      r.map.length = ROWS;
      r.signs = r.signs || [];
      r.chests = r.chests || [];
    }
    p.assets = p.assets || {}; p.sounds = p.sounds || {}; p.tileArt = p.tileArt || {};
    p.items = p.items || {}; p.npcs = p.npcs || {}; p.objects = p.objects || {};
    return p;
  }

  function setProject(p, source, name, handle) {
    project = normalize(p);
    fileName = name || null; fileHandle = handle || null; dirty = false;
    $('#welcome').hidden = true;
    showFile();
    const s = project.settings.start.join(',');
    roomKey = project.rooms[s] ? s : Object.keys(project.rooms)[0];
    undoStack = []; redoStack = [];
    revalidate(); refreshAll();
    reloadAssets();
    status('Projeto carregado: ' + source);
  }

  function revalidate() {
    let w;
    try { G.Project.load(project); w = G.Project.warnings; }
    catch (e) { w = [e.message]; }
    $('#warnings').innerHTML = w.map((x) => `<li>${esc(x)}</li>`).join('');
    for (const k in samples) delete samples[k];
  }

  function changed() {
    dirty = true;
    showFile();
    clearTimeout(changed.t);
    changed.t = setTimeout(() => G.Store.set(AUTOSAVE, { name: fileName, data: JSON.parse(JSON.stringify(project)) }), 400);
    revalidate();
  }

  function snapshot() {
    undoStack.push(JSON.stringify(project));
    if (undoStack.length > 80) undoStack.shift();
    redoStack = [];
  }
  function restore(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(project));
    project = JSON.parse(from.pop());
    if (!project.rooms[roomKey]) roomKey = Object.keys(project.rooms)[0];
    changed(); refreshAll();
  }

  const room = () => project.rooms[roomKey];
  const getCh = (r, x, y) => r.map[y][x];
  function setCh(r, x, y, ch) { r.map[y] = r.map[y].slice(0, x) + ch + r.map[y].slice(x + 1); }

  // ---------- pintura ----------
  function paint(x, y, ch) {
    const r = room();
    if (getCh(r, x, y) === ch) return;
    if (ch === 'P') { // só um início por sala
      for (let yy = 0; yy < ROWS; yy++) for (let xx = 0; xx < COLS; xx++) if (getCh(r, xx, yy) === 'P') setCh(r, xx, yy, '.');
    }
    setCh(r, x, y, ch);
  }

  function flood(x, y, ch) {
    const r = room(), from = getCh(r, x, y);
    if (from === ch) return;
    const st = [[x, y]];
    while (st.length) {
      const [cx, cy] = st.pop();
      if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS || getCh(r, cx, cy) !== from) continue;
      setCh(r, cx, cy, ch);
      st.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }

  const view = $('#view'), vctx = view.getContext('2d');
  view.width = (COLS + 2) * T; view.height = (ROWS + 2) * T;
  view.style.width = view.width * SCALE + 'px';
  view.addEventListener('contextmenu', (e) => e.preventDefault());

  function tileFromEvent(e) {
    const r = view.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * (COLS + 2)) - 1;
    const y = Math.floor(((e.clientY - r.top) / r.height) * (ROWS + 2)) - 1;
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  }

  function applyAt(e, t) {
    if (!t) return;
    if (e.altKey) { selectBrush(getCh(room(), t.x, t.y)); return; }
    if (!strokeSaved) { snapshot(); strokeSaved = true; }
    const ch = e.buttons === 2 || e.button === 2 ? '.' : brush;
    if (e.shiftKey) flood(t.x, t.y, ch); else paint(t.x, t.y, ch);
  }

  view.addEventListener('mousedown', (e) => {
    painting = true; strokeSaved = false;
    applyAt(e, tileFromEvent(e));
    if (e.shiftKey || e.altKey) painting = false;
  });
  view.addEventListener('mousemove', (e) => {
    hover = tileFromEvent(e);
    if (painting && !e.shiftKey && !e.altKey) applyAt(e, hover);
    showHover();
  });
  view.addEventListener('mouseleave', () => { hover = null; showHover(); });
  addEventListener('mouseup', () => {
    if (painting && strokeSaved) { changed(); refreshSigns(); }
    painting = false;
  });

  function showHover() {
    if (!hover) { $('#hover').textContent = ''; return; }
    const ch = getCh(room(), hover.x, hover.y);
    $('#hover').textContent = `x ${hover.x}, y ${hover.y} — "${ch}" ${describe(ch)}   |   pincel: "${brush}" ${describe(brush)}`;
  }
  function describe(ch) {
    return (G.Tiles[ch] && G.Tiles[ch].name) || (G.Spawns[ch] && G.Spawns[ch].name) || '?';
  }

  // ---------- desenho ----------
  const worldStub = { get: (x, y) => (project.rooms[x + ',' + y] ? {} : null) };

  function sampleFor(ch) {
    if (!samples[ch]) {
      const sp = G.Spawns[ch];
      samples[ch] = sp && sp.create ? sp.create(0, 0, stubRoom) : null;
    }
    return samples[ch];
  }

  function drawSpawn(b, ch, cx, cy) {
    if (ch === 'P') {
      const id = project.party[0];
      if (G.Characters[id]) { G.shadow(b, cx, cy + 3, 10); G.drawChar(b, id, cx, cy + 3, { facing: 'down' }); }
      return;
    }
    const e = sampleFor(ch);
    if (!e) return;
    e.x = cx; e.y = cy; e.t = time;
    if (e.move) e.move = null;
    e.draw(b);
  }

  const ambCache = {};
  function drawRoomAt(b, key, ox, oy, clip, withAmb) {
    const def = project.rooms[key];
    const r = new G.Room(key, def, worldStub);
    r.amb = ambCache[key] = ambCache[key] || { parts: [], weather: null };
    b.save();
    b.translate(ox, oy);
    if (clip) { b.beginPath(); b.rect(clip[0], clip[1], clip[2], clip[3]); b.clip(); }
    r.drawTiles(b, time);
    for (const s of r.spawns) drawSpawn(b, s.ch, s.x * T + T / 2, s.y * T + T / 2);
    r.drawTop(b, time);
    b.restore();
    if (withAmb && $('#ambPreview').checked) {
      const fake = { project, time, room: r, party: null, state: 'editor', particles: [] };
      G.Ambience.update(1 / 60, fake);
      G.Ambience.draw(b, r, ox, oy, fake, { preview: true });
    }
  }

  function frame() {
    time += 1 / 60;
    const b = vctx;
    b.imageSmoothingEnabled = false;
    G.rect(b, '#0d0b14', 0, 0, view.width, view.height);
    if (project && room()) {
      const [rx, ry] = roomKey.split(',').map(Number);
      // beiradas das salas vizinhas (apagadas)
      const nb = [
        [-1, 0, -COLS * T + T, T, [(COLS - 1) * T, 0, T, ROWS * T]],
        [1, 0, (COLS + 1) * T, T, [0, 0, T, ROWS * T]],
        [0, -1, T, -ROWS * T + T, [0, (ROWS - 1) * T, COLS * T, T]],
        [0, 1, T, (ROWS + 1) * T, [0, 0, COLS * T, T]],
      ];
      for (const [dx, dy, ox, oy, clip] of nb) {
        const k = rx + dx + ',' + (ry + dy);
        if (project.rooms[k]) {
          b.globalAlpha = 0.4;
          drawRoomAt(b, k, ox, oy, clip);
          b.globalAlpha = 1;
        }
      }
      drawRoomAt(b, roomKey, T, T, null, true);
      if (showGrid) {
        b.fillStyle = 'rgba(255,255,255,0.09)';
        for (let x = 0; x <= COLS; x++) b.fillRect(T + x * T, T, 1, ROWS * T);
        for (let y = 0; y <= ROWS; y++) b.fillRect(T, T + y * T, COLS * T, 1);
      }
      if (hover) {
        b.strokeStyle = '#f7d354'; b.lineWidth = 1;
        b.strokeRect(T + hover.x * T + 0.5, T + hover.y * T + 0.5, T - 1, T - 1);
      }
    }
    requestAnimationFrame(frame);
  }

  // ---------- paleta ----------
  function iconCanvas(ch) {
    const c = document.createElement('canvas');
    c.width = T; c.height = T;
    const b = c.getContext('2d');
    if (G.Tiles[ch]) G.Tiles[ch].draw(b, 0, 0, 3, 5, stubRoom, 0);
    else {
      G.Tiles['.'].draw(b, 0, 0, 3, 5, stubRoom, 0);
      b.save(); b.translate(0, ch === 'P' ? -1 : 0); drawSpawn(b, ch, 8, 8); b.restore();
    }
    return c;
  }

  // Paleta agrupada por tipo. Grupos fechados ficam lembrados no navegador.
  const TILE_GROUPS = [
    ['Chão', '.,:=-+"'],
    ['Paredes e natureza', '#T}\''],
    ['Água e buracos', '~_f\\'],
    ['Puzzles e passagens', '%o|&`/§'],
    ['Placas e luz', 'S!'],
    ['Cidade', '[{]()^;?<>@'],
  ];
  function buildPalette() {
    let closed = {};
    try { closed = JSON.parse(localStorage.getItem('engine-pal-closed')) || {}; } catch (e) { /* nada */ }
    const button = (ch) => {
      const bt = document.createElement('button');
      bt.dataset.ch = ch;
      bt.appendChild(iconCanvas(ch));
      bt.insertAdjacentHTML('beforeend', `<span>${esc(describe(ch))}</span><code>${esc(ch)}</code>`);
      bt.onclick = () => selectBrush(ch);
      return bt;
    };
    const mk = (box, groups) => {
      box.innerHTML = '';
      for (const [title, chars] of groups) {
        if (!chars.length) continue;
        const d = document.createElement('details');
        d.className = 'palgroup';
        d.open = !closed[title];
        d.ontoggle = () => { if (d.open) delete closed[title]; else closed[title] = 1; try { localStorage.setItem('engine-pal-closed', JSON.stringify(closed)); } catch (e) { /* nada */ } };
        d.innerHTML = `<summary>${esc(title)} <small>${chars.length}</small></summary>`;
        const grid = document.createElement('div');
        grid.className = 'pal';
        for (const ch of chars) grid.appendChild(button(ch));
        d.appendChild(grid);
        box.appendChild(d);
      }
    };
    const tiles = Object.keys(G.Tiles), used = new Set();
    const tg = TILE_GROUPS.map(([t, s]) => [t, [...s].filter((c) => G.Tiles[c] && !used.has(c) && used.add(c))]);
    tg.push(['Outros', tiles.filter((c) => !used.has(c))]); // tiles novos que ainda não têm grupo
    mk($('#palTiles'), tg);
    const sp = Object.keys(G.Spawns), kind = (c) => (G.Spawns[c].npc ? 'n' : G.Spawns[c].enemy ? 'e' : G.Spawns[c].object ? 'o' : 'b');
    mk($('#palSpawns'), [
      ['Party, baús e puzzles', sp.filter((c) => kind(c) === 'b')],
      ['Objetos (ler, teleportar…)', sp.filter((c) => kind(c) === 'o')],
      ['NPCs', sp.filter((c) => kind(c) === 'n')],
      ['Inimigos', sp.filter((c) => kind(c) === 'e')],
    ]);
    selectBrush(brush);
  }

  function selectBrush(ch) {
    if (!G.Tiles[ch] && !G.Spawns[ch]) return;
    brush = ch;
    document.querySelectorAll('.pal button').forEach((b) => {
      b.classList.toggle('sel', b.dataset.ch === ch);
      if (b.dataset.ch === ch) { const d = b.closest('details'); if (d && !d.open) d.open = true; } // abre o grupo do pincel escolhido
    });
    showHover();
  }

  // ---------- painel direito ----------
  function buildWorld() {
    const keys = Object.keys(project.rooms).map((k) => k.split(',').map(Number));
    const xs = keys.map((k) => k[0]), ys = keys.map((k) => k[1]);
    const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
    const el = $('#world');
    el.innerHTML = '';
    el.style.gridTemplateColumns = `repeat(${x1 - x0 + 1}, 38px)`;
    const start = project.settings.start.join(',');
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const k = x + ',' + y, r = project.rooms[k];
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => project.rooms[x + dx + ',' + (y + dy)]);
        let c;
        if (r) {
          c = document.createElement('button');
          c.className = 'cell room' + (k === roomKey ? ' sel' : '') + (k === start ? ' start' : '');
          c.textContent = (r.name || k).slice(0, 4);
          c.title = `${r.name || ''} (${k})`;
          c.onclick = () => { roomKey = k; refreshAll(); };
        } else if (near) {
          c = document.createElement('button');
          c.className = 'cell add'; c.textContent = '+'; c.title = 'Criar sala ' + k;
          c.onclick = () => createRoom(k);
        } else {
          c = document.createElement('div'); c.className = 'void';
        }
        el.appendChild(c);
      }
    }
  }

  function createRoom(k) {
    snapshot();
    const wall = '#'.repeat(COLS), mid = '#' + '.'.repeat(COLS - 2) + '#';
    const map = [wall]; for (let i = 0; i < ROWS - 2; i++) map.push(mid); map.push(wall);
    project.rooms[k] = { name: 'Nova sala', map, signs: [] };
    roomKey = k;
    changed(); refreshAll();
  }

  function refreshSigns() {
    const r = room();
    const count = r.map.join('').split('').filter((c) => G.Tiles[c] && G.Tiles[c].sign).length;
    const box = $('#signs');
    box.innerHTML = '';
    const n = Math.max(count, r.signs.length);
    if (!n) box.innerHTML = '<div style="color:var(--mut);font-size:12px">Nenhuma placa "S" nesta sala.</div>';
    for (let i = 0; i < n; i++) {
      const ta = document.createElement('textarea');
      const v = r.signs[i] || '';
      ta.value = Array.isArray(v) ? v.join('\n---\n') : v;
      ta.placeholder = i < count ? `Placa ${i + 1}` : `(sobrando — não há placa ${i + 1} no mapa)`;
      ta.onfocus = () => snapshot();
      ta.oninput = () => {
        const pages = ta.value.split(/\n-{3,}\n/);
        r.signs[i] = pages.length > 1 ? pages : ta.value;
        changed();
      };
      box.appendChild(ta);
    }
  }

  // ---------- ambientação da sala ----------
  function refreshAmbience() {
    const r = room(), a = r.ambience || {};
    const fill = (sel, opts, val) => {
      sel.innerHTML = '';
      sel.add(new Option('(padrão do jogo)', ''));
      for (const k in opts) sel.add(new Option(opts[k].label, k));
      sel.value = val || '';
    };
    fill($('#ambTime'), G.AMB_TIMES, a.time);
    fill($('#ambWeather'), G.AMB_WEATHER, a.weather);
    const eff = G.Ambience.of({ def: r }, project);
    $('#ambClouds').checked = !!eff.clouds;
    $('#ambRays').checked = !!eff.rays;
  }
  function setAmb(k, v) {
    snapshot();
    const r = room();
    r.ambience = r.ambience || {};
    if (v === '' || v == null) delete r.ambience[k]; else r.ambience[k] = v;
    if (!Object.keys(r.ambience).length) delete r.ambience;
    changed(); refreshAmbience();
  }

  // ---------- baús da sala ----------
  function refreshChests() {
    const r = room(), box = $('#chests');
    const count = r.map.join('').split('').filter((c) => c === '$').length;
    box.innerHTML = '';
    const n = Math.max(count, r.chests.length);
    if (!n) { box.innerHTML = '<div class="hint">Nenhum baú "$" nesta sala.</div>'; return; }
    for (let i = 0; i < n; i++) {
      const c = r.chests[i] || (r.chests[i] = { item: 'coracao' });
      const row = document.createElement('div');
      row.className = 'chest';
      const sel = document.createElement('select');
      for (const id in G.Items) sel.add(new Option(`${G.Items[id].name} (${id})`, id));
      sel.value = c.item;
      sel.title = i < count ? 'Baú ' + (i + 1) : 'sobrando: não há esse baú no mapa';
      const qty = document.createElement('input');
      qty.type = 'number'; qty.min = 1; qty.value = c.amount || 1; qty.title = 'quantidade';
      const txt = document.createElement('input');
      txt.className = 'txt'; txt.placeholder = `Baú ${i + 1}: texto ao abrir (opcional)`; txt.value = c.text || '';
      sel.onchange = () => { snapshot(); c.item = sel.value; changed(); };
      qty.onchange = () => { snapshot(); c.amount = Math.max(1, +qty.value || 1); if (c.amount === 1) delete c.amount; changed(); };
      txt.onfocus = () => snapshot();
      txt.oninput = () => { if (txt.value) c.text = txt.value; else delete c.text; changed(); };
      const sec = document.createElement('label');
      sec.className = 'hint'; sec.style.cssText = 'display:block;width:100%;margin:2px 0 8px';
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = !!c.secret; cb.style.width = 'auto';
      cb.onchange = () => { snapshot(); if (cb.checked) c.secret = true; else delete c.secret; changed(); };
      sec.append(cb, ' secreto: só aparece ao derrotar todos os inimigos');
      row.append(sel, qty, txt, sec);
      box.appendChild(row);
    }
    r.chests.length = n;
  }

  // ---------- assets (imagens e sons embutidos no .json) ----------
  function reloadAssets() { G.Assets.load(project).then(() => { for (const k in samples) delete samples[k]; }); }
  const audioIds = () => Object.keys(project.assets).filter((id) => project.assets[id].data.startsWith('data:audio'));
  const imageIds = () => Object.keys(project.assets).filter((id) => project.assets[id].data.startsWith('data:image'));
  function assetSelect(ids, value, none, onchange) {
    const sel = document.createElement('select');
    sel.add(new Option(none, ''));
    for (const id of ids) sel.add(new Option(id, id));
    sel.value = value || '';
    sel.onchange = () => { snapshot(); onchange(sel.value || null); changed(); reloadAssets(); };
    return sel;
  }
  function buildAssets() {
    // lista
    const list = $('#assets');
    list.innerHTML = '';
    list.className = 'alist';
    const ids = Object.keys(project.assets);
    if (!ids.length) list.innerHTML = '<div class="hint">Nenhum asset ainda. A engine desenha e sintetiza tudo sozinha até você trocar.</div>';
    for (const id of ids) {
      const a = project.assets[id], img = a.data.startsWith('data:image');
      const row = document.createElement('div');
      row.className = 'aitem';
      const kb = Math.round((a.data.length * 3) / 4 / 1024);
      row.innerHTML = (img ? `<img src="${a.data}">` : '<span style="width:32px;text-align:center">♪</span>') +
        `<span class="nm" title="${esc(id)}">${esc(id)}<br><small>${img ? 'imagem' : 'áudio'} · ${kb} KB</small></span>`;
      if (!img) {
        const play = document.createElement('button');
        play.textContent = '▶';
        play.onclick = () => { const s = G.Assets.sounds[id], ac = G.Sfx.context(); if (s && ac) { const n = ac.createBufferSource(); n.buffer = s; n.connect(ac.destination); n.start(); setTimeout(() => n.stop(), 4000); } };
        row.appendChild(play);
      }
      const del = document.createElement('button');
      del.textContent = '✕'; del.title = 'remover do projeto';
      del.onclick = () => { if (!confirm(`Remover "${id}" do projeto?`)) return; snapshot(); delete project.assets[id]; changed(); refreshAll(); reloadAssets(); };
      row.appendChild(del);
      list.appendChild(row);
    }
    // sprites de personagens, NPCs e inimigos
    const sm = $('#spriteMap');
    sm.innerHTML = '';
    sm.className = 'map2';
    const groups = [['characters', 'Personagem'], ['npcs', 'NPC'], ['enemies', 'Inimigo'], ['objects', 'Objeto']];
    for (const [g, label] of groups) {
      for (const id in project[g] || {}) {
        const def = project[g][id];
        def.look = def.look || {};
        const lab = document.createElement('span');
        lab.textContent = `${label}: ${def.name || id}`;
        sm.append(lab, assetSelect(imageIds(), def.look.sprite, '(desenho da engine)', (v) => { if (v) def.look.sprite = v; else delete def.look.sprite; }));
      }
    }
    // arte dos tiles
    const tm = $('#tileArtMap');
    tm.innerHTML = '';
    tm.className = 'map2';
    for (const ch in G.Tiles) {
      const cur = project.tileArt[ch] || {};
      const lab = document.createElement('span');
      lab.innerHTML = `<code>${esc(ch)}</code> ${esc(G.Tiles[ch].name)}`;
      const wrap = document.createElement('span');
      wrap.style.display = 'flex'; wrap.style.gap = '4px';
      const sel = assetSelect(imageIds(), cur.sprite, '(desenho da engine)', (v) => {
        if (v) project.tileArt[ch] = Object.assign({ x: 0, y: 0 }, project.tileArt[ch], { sprite: v });
        else delete project.tileArt[ch];
      });
      wrap.appendChild(sel);
      if (cur.sprite) {
        for (const ax of ['x', 'y']) {
          const n = document.createElement('input');
          n.type = 'number'; n.min = 0; n.value = cur[ax] || 0; n.style.width = '44px'; n.title = ax === 'x' ? 'coluna no tileset' : 'linha no tileset';
          n.onchange = () => { snapshot(); project.tileArt[ch][ax] = Math.max(0, +n.value || 0); changed(); reloadAssets(); };
          wrap.appendChild(n);
        }
      }
      tm.append(lab, wrap);
    }
    // sons e música
    const so = $('#soundMap');
    so.innerHTML = '';
    so.className = 'map2';
    const addRow = (label, sel) => { const l = document.createElement('span'); l.textContent = label; so.append(l, sel); };
    addRow('Música do título', assetSelect(audioIds(), project.settings.titleMusic, '(nenhuma)', (v) => { if (v) project.settings.titleMusic = v; else delete project.settings.titleMusic; }));
    addRow('Música padrão das salas', assetSelect(audioIds(), project.settings.music, '(nenhuma)', (v) => { if (v) project.settings.music = v; else delete project.settings.music; }));
    for (const ev of G.SOUND_EVENTS) {
      addRow('Efeito: ' + (SOUND_NAMES[ev] || ev), assetSelect(audioIds(), project.sounds[ev], '(som da engine)', (v) => { if (v) project.sounds[ev] = v; else delete project.sounds[ev]; }));
    }
    // música da sala
    const rm = $('#roomMusic');
    rm.innerHTML = '';
    rm.add(new Option('(música padrão)', ''));
    for (const id of audioIds()) rm.add(new Option(id, id));
    rm.value = room().music || '';
  }
  const SOUND_NAMES = {
    swing: 'ataque', hit: 'acertar inimigo', hurt: 'levar dano', kill: 'derrotar inimigo', break: 'quebrar rocha', push: 'empurrar',
    plate: 'placa de pressão', gate: 'portão abrindo', jump: 'pulo', land: 'aterrissar', swap: 'trocar personagem', heart: 'curar',
    splash: 'água', fall: 'cair no buraco', pop: 'moeda / bolha estoura', bubble: 'soltar bolha', fill: 'tapar buraco', error: 'erro',
    cursor: 'cursor do menu', item: 'pegar item', unlock: 'destrancar porta', talk: 'letra do diálogo', open: 'abrir baú', win: 'vitória', gameover: 'derrota',
  };
  async function addAssetFiles(files) {
    let added = 0;
    for (const f of files) {
      if (!/^(image|audio)\//.test(f.type)) { alert(`"${f.name}" não é imagem nem áudio.`); continue; }
      if (f.size > 4 * 1024 * 1024 && !confirm(`"${f.name}" tem ${(f.size / 1048576).toFixed(1)} MB. Arquivos grandes deixam o jogo pesado. Adicionar mesmo assim?`)) continue;
      const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
      let id = f.name.replace(/\.[^.]+$/, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'asset';
      while (project.assets[id]) id += '-2';
      if (!added) snapshot();
      project.assets[id] = { data };
      added++;
    }
    if (added) { changed(); refreshAll(); reloadAssets(); status(added + ' asset(s) adicionado(s) ✓'); }
  }

  function refreshAll() {
    $('#title').value = project.title || '';
    $('#roomKey').textContent = roomKey;
    $('#roomName').value = room().name || '';
    buildWorld();
    refreshSigns();
    refreshChests();
    refreshAmbience();
    buildAssets();
    buildPalette();
    fillAdvanced();
    buildControls();
    buildReference();
  }

  // ---------- controles (padrão do jogo) ----------
  let ctlCapture = null;
  function controls() {
    project.controls = G.Input.merge(G.Input.DEFAULTS, project.controls);
    return project.controls;
  }
  function editControls(fn) { snapshot(); fn(controls()); changed(); buildControls(); }

  function buildControls() {
    const c = G.Input.merge(G.Input.DEFAULTS, project.controls);
    const I = G.Input, box = $('#controls');
    const chips = (list, dev, a) => list.map((v, i) =>
      `<span class="chip">${esc(dev === 'pad' ? I.padName(v) : I.keyName(v))}<b data-del="${dev}|${a}|${i}" title="remover">×</b></span>`).join('');
    let h = '<table>';
    for (const a of I.ACTIONS) {
      const waiting = ctlCapture === a.id;
      h += `<tr><td>${esc(a.label)}</td><td>${chips(c.keyboard[a.id] || [], 'key', a.id)}
        <button class="addk${waiting ? ' wait' : ''}" data-cap="${a.id}" title="clique e aperte a tecla">${waiting ? 'aperte…' : '+ tecla'}</button></td>
        <td>${chips(c.gamepad[a.id] || [], 'pad', a.id)}
        <select data-pad="${a.id}"><option value="">+ botão</option>${I.PAD_NAMES.map((n, i) => `<option value="${i}">${esc(n)}</option>`).join('')}</select></td></tr>`;
    }
    h += '</table>';
    h += `<label class="opt"><input type="checkbox" id="ctlStick" ${c.stick ? 'checked' : ''}> analógico esquerdo também move</label>`;
    h += `<label class="opt"><input type="checkbox" id="ctlRemap" ${project.settings.allowRemap !== false ? 'checked' : ''}> o jogador pode mudar os controles (menu de pausa)</label>`;
    h += '<div class="row" style="margin-top:6px"><button id="ctlReset">Restaurar padrão da engine</button></div>';
    h += '<p style="color:var(--mut);font-size:12px">Nos textos das placas, <code>{attack}</code>, <code>{ability}</code>, <code>{start}</code> etc. viram o nome da tecla atual.</p>';
    box.innerHTML = h;
    box.querySelectorAll('[data-del]').forEach((el) => el.onclick = () => {
      const [dev, a, i] = el.dataset.del.split('|');
      editControls((c) => { (dev === 'pad' ? c.gamepad : c.keyboard)[a].splice(+i, 1); });
    });
    box.querySelectorAll('[data-cap]').forEach((el) => el.onclick = () => {
      ctlCapture = ctlCapture === el.dataset.cap ? null : el.dataset.cap;
      buildControls();
    });
    box.querySelectorAll('[data-pad]').forEach((el) => el.onchange = () => {
      if (el.value === '') return;
      const v = +el.value, a = el.dataset.pad;
      editControls((c) => { c.gamepad[a] = c.gamepad[a] || []; if (!c.gamepad[a].includes(v)) c.gamepad[a].push(v); });
    });
    $('#ctlStick').onchange = (e) => editControls((c) => { c.stick = e.target.checked; });
    $('#ctlRemap').onchange = (e) => { snapshot(); project.settings.allowRemap = e.target.checked; changed(); };
    $('#ctlReset').onclick = () => { if (confirm('Voltar todos os controles para o padrão da engine?')) editControls(() => { project.controls = JSON.parse(JSON.stringify(G.Input.DEFAULTS)); }); };
  }

  function fillAdvanced() {
    const { settings, party, characters, npcs, enemies, items } = project;
    $('#adv').value = JSON.stringify({ settings, party, characters, npcs, enemies, items }, null, 2);
    $('#advMsg').textContent = '';
  }

  function buildReference() {
    const params = (p) => Object.keys(p).length ? ' — params: ' + Object.entries(p).map(([k, v]) => `<code>${k}</code>=${v}`).join(', ') : '';
    let h = '<p><b>Habilidades</b> (campo <code>ability</code>):</p><ul>';
    for (const k in G.Abilities) h += `<li><code>${k}</code>: ${esc(G.Abilities[k].description)}${params(G.Abilities[k].params)}</li>`;
    h += '</ul><p><b>Traits</b> (lista <code>traits</code>):</p><ul>';
    for (const k in G.Traits) h += `<li><code>${k}</code>: ${esc(G.Traits[k])}</li>`;
    h += `</ul><p><b>Estilos de personagem</b> (<code>look.style</code>): ${Object.keys(G.Styles).map((k) => `<code>${k}</code>`).join(', ')}</p>`;
    h += `<p><b>IA de inimigos</b> (<code>ai</code>): ${Object.keys(G.EnemyAI).map((k) => `<code>${k}</code>`).join(', ')}</p>`;
    h += `<p><b>Estilos de inimigo</b> (<code>look.style</code>): ${Object.keys(G.EnemyStyles).map((k) => `<code>${k}</code>`).join(', ')}</p>`;
    $('#ref').innerHTML = h;
  }

  // ---------- arquivos locais ----------
  // Chrome/Edge: File System Access API (abre e salva no MESMO arquivo, lembra o último).
  // Outros navegadores: abrir = upload, salvar = download.
  const FS = 'showOpenFilePicker' in window;
  const TYPES = [{ description: 'Jogo da Engine', accept: { 'application/json': ['.json'] } }];

  const idb = {
    db: null,
    open() {
      return (this.db = this.db || new Promise((res, rej) => {
        const r = indexedDB.open('engine-editor', 1);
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
  };

  const slug = (s) => (s || 'meu-jogo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'meu-jogo';
  const serialize = () => JSON.stringify(project, null, 2) + '\n';

  function showFile() {
    $('#fileName').textContent = (dirty ? '● ' : '') + (fileName || 'sem arquivo');
    document.title = (dirty ? '● ' : '') + (fileName || 'Editor') + ' — Engine';
  }

  async function openFile() {
    if (dirty && !confirm('Há alterações não salvas. Abrir outro arquivo mesmo assim?')) return;
    if (!FS) return $('#file').click();
    try {
      const [h] = await showOpenFilePicker({ types: TYPES });
      await loadHandle(h);
    } catch (e) { if (e.name !== 'AbortError') alert('Não consegui abrir: ' + e.message); }
  }

  async function loadHandle(h) {
    const f = await h.getFile();
    setProject(JSON.parse(await f.text()), f.name, f.name, h);
    idb.set('lastFile', h);
    G.Store.del(AUTOSAVE);
  }

  async function writeTo(handle, text) {
    let perm = await handle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') perm = await handle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') throw new Error('Sem permissão para gravar no arquivo.');
    const w = await handle.createWritable();
    await w.write(text);
    await w.close();
  }

  function download(text, name, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function save(saveAs) {
    const text = serialize();
    try {
      if (FS) {
        if (!fileHandle || saveAs) {
          fileHandle = await showSaveFilePicker({ suggestedName: fileName || slug(project.title) + '.json', types: TYPES });
          fileName = fileHandle.name;
          idb.set('lastFile', fileHandle);
        }
        await writeTo(fileHandle, text);
      } else {
        fileName = fileName || slug(project.title) + '.json';
        download(text, fileName, 'application/json');
      }
      dirty = false;
      G.Store.del(AUTOSAVE);
      showFile();
      status(FS ? 'Salvo ✓ ' + new Date().toLocaleTimeString() : 'Baixado em Downloads ✓');
    } catch (e) {
      if (e.name !== 'AbortError') alert('Não consegui salvar: ' + e.message);
    }
  }

  // Gera um .html único (engine + jogo embutidos) que roda offline com dois cliques.
  async function exportGame() {
    let codes;
    try {
      const srcs = [...document.scripts].map((s) => s.getAttribute('src')).filter((s) => s && !s.includes('editor') && !s.includes('site-pixel'));
      srcs.push('js/main.js');
      codes = await Promise.all(srcs.map((s) => fetch(s).then((r) => { if (!r.ok) throw new Error(s); return r.text(); })));
    } catch (e) {
      return alert('Exportar precisa do editor aberto pelo site (GitHub Pages ou servidor local), não direto do disco.');
    }
    const safe = (t) => t.replace(/<\/script/gi, '<\\/script');
    const data = JSON.stringify(project).replace(/</g, '\\u003c');
    const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(project.title)}</title>
<style>html,body{margin:0;height:100%;background:#0d0b14;overflow:hidden}body{display:flex;align-items:center;justify-content:center}canvas{display:block;image-rendering:pixelated}</style>
</head><body><canvas id="game"></canvas>
<script>window.ENGINE_EMBEDDED=${data};<\/script>
${codes.map((c) => '<script>\n' + safe(c) + '\n<\/script>').join('\n')}
</body></html>
`;
    const name = slug(project.title) + '.html';
    try {
      if (FS) {
        const h = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'Página HTML', accept: { 'text/html': ['.html'] } }] });
        await writeTo(h, html);
      } else download(html, name, 'text/html');
      status('Jogo exportado ✓ (' + Math.round(html.length / 1024) + ' KB)');
    } catch (e) { if (e.name !== 'AbortError') alert('Não consegui exportar: ' + e.message); }
  }

  function status(s) { $('#status').textContent = s; }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function playtest() {
    const p = JSON.parse(JSON.stringify(project));
    if ($('#fromHere').checked) {
      p.settings.start = roomKey.split(',').map(Number);
      const r = p.rooms[roomKey];
      if (!r.map.some((row) => row.includes('P'))) {
        let best = null;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const t = G.Tiles[r.map[y][x]];
          if (t && !t.solid && !t.water && !t.pit && !t.gate) {
            const d = Math.abs(x - COLS / 2) + Math.abs(y - ROWS / 2);
            if (!best || d < best.d) best = { x, y, d };
          }
        }
        if (best) r.map[best.y] = r.map[best.y].slice(0, best.x) + 'P' + r.map[best.y].slice(best.x + 1);
      }
    }
    G.Store.set(PLAYTEST, p).then(() => window.open('jogar.html?playtest=1', 'engine-playtest'));
  }

  async function loadDemo() {
    try {
      const r = await fetch('exemplos/demo.json', { cache: 'no-store' });
      setProject(await r.json(), 'demo (salve para criar seu arquivo)');
    } catch (e) { alert('A demo só abre pelo site (GitHub Pages ou servidor local).'); }
  }

  function newProject() {
    if (dirty && !confirm('Há alterações não salvas. Começar um projeto novo mesmo assim?')) return;
    setProject(G.Project.blank(), 'novo');
  }

  $('#btnNew').onclick = newProject;
  $('#btnOpen').onclick = openFile;
  $('#btnSave').onclick = () => save(false);
  $('#btnSaveAs').onclick = () => save(true);
  $('#btnExport').onclick = exportGame;
  $('#btnPlay').onclick = playtest;
  $('#btnCast').onclick = $('#btnCast2').onclick = () => G.CastEditor.show();
  $('#file').onchange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    f.text().then((t) => {
      try { setProject(JSON.parse(t), f.name, f.name); G.Store.del(AUTOSAVE); }
      catch (err) { alert('Não consegui ler o arquivo: ' + err.message); }
    });
    e.target.value = '';
  };
  addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  $('#btnUndo').onclick = () => restore(undoStack, redoStack);
  $('#btnRedo').onclick = () => restore(redoStack, undoStack);
  $('#title').onfocus = $('#roomName').onfocus = () => snapshot();
  $('#title').oninput = (e) => { project.title = e.target.value; changed(); };
  $('#roomName').oninput = (e) => { room().name = e.target.value; changed(); buildWorld(); };
  $('#btnStart').onclick = () => { snapshot(); project.settings.start = roomKey.split(',').map(Number); changed(); buildWorld(); };
  $('#btnDelRoom').onclick = () => {
    if (Object.keys(project.rooms).length < 2) return alert('O projeto precisa de pelo menos uma sala.');
    if (!confirm(`Excluir a sala ${roomKey}?`)) return;
    snapshot();
    delete project.rooms[roomKey];
    roomKey = Object.keys(project.rooms)[0];
    changed(); refreshAll();
  };
  $('#btnApply').onclick = () => {
    try {
      const v = JSON.parse($('#adv').value);
      snapshot();
      // substitui (não mistura): o que foi apagado do JSON some do projeto
      for (const k of ['settings', 'party', 'characters', 'npcs', 'enemies', 'items', 'objects']) {
        if (k in v) project[k] = v[k]; else if (k !== 'settings') project[k] = k === 'party' ? [] : {};
      }
      normalize(project);
      changed(); refreshAll();
      $('#advMsg').textContent = 'Aplicado ✓';
    } catch (err) { $('#advMsg').textContent = 'JSON inválido: ' + err.message; }
  };

  $('#btnAddAsset').onclick = () => $('#assetFile').click();
  $('#assetFile').onchange = (e) => { addAssetFiles([...e.target.files]); e.target.value = ''; };
  $('#assetBox').addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); });
  $('#assetBox').addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); addAssetFiles([...e.dataTransfer.files]); });
  $('#ambTime').onchange = (e) => setAmb('time', e.target.value);
  $('#ambWeather').onchange = (e) => setAmb('weather', e.target.value);
  $('#ambClouds').onchange = (e) => setAmb('clouds', e.target.checked);
  $('#ambRays').onchange = (e) => setAmb('rays', e.target.checked || null);
  $('#roomMusic').onchange = (e) => { snapshot(); const r = room(); if (e.target.value) r.music = e.target.value; else delete r.music; changed(); };

  addEventListener('keydown', (e) => {
    if (ctlCapture) {
      e.preventDefault();
      const a = ctlCapture;
      ctlCapture = null;
      if (e.code !== 'Escape') {
        editControls((c) => {
          for (const x in c.keyboard) c.keyboard[x] = c.keyboard[x].filter((k) => k !== e.code); // tecla só numa ação
          c.keyboard[a] = (c.keyboard[a] || []).concat(e.code);
        });
      } else buildControls();
      return;
    }
    const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(e.shiftKey); return; }
    if (typing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); restore(undoStack, redoStack); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); restore(redoStack, undoStack); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'g' || e.key === 'G') { if (!G.Tiles[e.key] && !G.Spawns[e.key]) { showGrid = !showGrid; return; } }
    if (e.key.length === 1) selectBrush(e.key);
  });

  // ---------- início: tela de boas-vindas ----------
  async function init() {
    const box = $('#welcomeBtns');
    const add = (label, hint, fn) => {
      const b = document.createElement('button');
      b.innerHTML = `${label}<small>${hint}</small>`;
      b.onclick = fn;
      box.appendChild(b);
    };
    let draft = null;
    draft = await G.Store.get(AUTOSAVE);
    if (!draft) { try { draft = JSON.parse(localStorage.getItem(AUTOSAVE)); } catch (e) { /* nada */ } }
    if (draft && draft.data) {
      add('↺ Continuar de onde parei', `alterações não salvas${draft.name ? ' de ' + esc(draft.name) : ''}`,
        () => { setProject(draft.data, 'rascunho recuperado', draft.name); dirty = true; showFile(); });
    }
    const last = FS ? await idb.get('lastFile') : null;
    if (last) {
      add(`📄 Reabrir ${esc(last.name)}`, 'último arquivo usado', async () => {
        try {
          if ((await last.requestPermission({ mode: 'readwrite' })) === 'granted') await loadHandle(last);
        } catch (e) { alert('Não consegui reabrir (o arquivo foi movido?). Use "Abrir arquivo".'); }
      });
    }
    add('📂 Abrir arquivo…', 'um .json do seu computador', openFile);
    add('✚ Novo jogo', 'começa com uma sala vazia', () => setProject(G.Project.blank(), 'novo'));
    add('★ Abrir a demo', 'salas de exemplo, com a Trilha das Habilidades', loadDemo);
    if (!FS) box.insertAdjacentHTML('beforeend', '<p style="margin:14px 0 0">Dica: no Chrome ou no Edge o editor salva direto no arquivo. Neste navegador, "Salvar" baixa uma cópia.</p>');

    // projeto vazio de fundo enquanto a janela está aberta
    project = normalize(G.Project.blank());
    roomKey = '0,0';
    revalidate(); refreshAll(); showFile();
    $('#welcome').hidden = false;
    requestAnimationFrame(frame);
  }
  // Usado pela tela "Personagens e itens" (editor-cast.js).
  G.EditorAPI = {
    get project() { return project; },
    snapshot, changed, refreshAll, esc, selectBrush,
    TILE: T,
  };
  init();
})();
