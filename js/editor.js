// Editor de salas para o game designer. Trabalha direto no formato de projeto (.json), salvo no computador do usuário.
(function () {
  const T = G.TILE, COLS = G.COLS, ROWS = G.ROWS;
  const AUTOSAVE = 'trio-editor-autosave', PLAYTEST = 'trio-playtest';
  const SCALE = 3;
  const $ = (s) => document.querySelector(s);

  let project = null, roomKey = '0,0', brush = '#', showGrid = true;
  let fileHandle = null, fileName = null, dirty = false;
  let undoStack = [], redoStack = [], painting = false, strokeSaved = false, hover = null, time = 0;
  const stubRoom = { tile: () => null, pressed: new Set(), solved: false };
  const samples = {};

  // ---------- projeto ----------
  function normalize(p) {
    p.format = p.format || G.Project.FORMAT;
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
    }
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
    try { localStorage.setItem(AUTOSAVE, JSON.stringify({ name: fileName, data: project })); } catch (e) { /* cheio */ }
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

  function drawRoomAt(b, key, ox, oy, clip) {
    const def = project.rooms[key];
    const r = new G.Room(key, def, worldStub);
    b.save();
    b.translate(ox, oy);
    if (clip) { b.beginPath(); b.rect(clip[0], clip[1], clip[2], clip[3]); b.clip(); }
    r.drawTiles(b, time);
    for (const s of r.spawns) drawSpawn(b, s.ch, s.x * T + T / 2, s.y * T + T / 2);
    b.restore();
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
      drawRoomAt(b, roomKey, T, T);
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

  function buildPalette() {
    const mk = (box, chars) => {
      box.innerHTML = '';
      for (const ch of chars) {
        const bt = document.createElement('button');
        bt.dataset.ch = ch;
        bt.appendChild(iconCanvas(ch));
        bt.insertAdjacentHTML('beforeend', `<span>${esc(describe(ch))}</span><code>${esc(ch)}</code>`);
        bt.onclick = () => selectBrush(ch);
        box.appendChild(bt);
      }
    };
    mk($('#palTiles'), Object.keys(G.Tiles));
    mk($('#palSpawns'), Object.keys(G.Spawns));
    selectBrush(brush);
  }

  function selectBrush(ch) {
    if (!G.Tiles[ch] && !G.Spawns[ch]) return;
    brush = ch;
    document.querySelectorAll('.pal button').forEach((b) => b.classList.toggle('sel', b.dataset.ch === ch));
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
      ta.value = r.signs[i] || '';
      ta.placeholder = i < count ? `Placa ${i + 1}` : `(sobrando — não há placa ${i + 1} no mapa)`;
      ta.onfocus = () => snapshot();
      ta.oninput = () => { r.signs[i] = ta.value; changed(); };
      box.appendChild(ta);
    }
  }

  function refreshAll() {
    $('#title').value = project.title || '';
    $('#roomKey').textContent = roomKey;
    $('#roomName').value = room().name || '';
    buildWorld();
    refreshSigns();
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
    const { settings, party, characters, enemies } = project;
    $('#adv').value = JSON.stringify({ settings, party, characters, enemies }, null, 2);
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
  const TYPES = [{ description: 'Jogo do Projeto Trio', accept: { 'application/json': ['.json'] } }];

  const idb = {
    db: null,
    open() {
      return (this.db = this.db || new Promise((res, rej) => {
        const r = indexedDB.open('trio-editor', 1);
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
    document.title = (dirty ? '● ' : '') + (fileName || 'Editor') + ' — Projeto Trio';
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
    localStorage.removeItem(AUTOSAVE);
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
      localStorage.removeItem(AUTOSAVE);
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
      const srcs = [...document.scripts].map((s) => s.getAttribute('src')).filter((s) => s && !s.includes('editor'));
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
<script>window.TRIO_EMBEDDED=${data};<\/script>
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
    localStorage.setItem(PLAYTEST, JSON.stringify(p));
    window.open('jogar.html?playtest=1', 'trio-playtest');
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
  $('#file').onchange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    f.text().then((t) => {
      try { setProject(JSON.parse(t), f.name, f.name); localStorage.removeItem(AUTOSAVE); }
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
      Object.assign(project, v);
      changed(); refreshAll();
      $('#advMsg').textContent = 'Aplicado ✓';
    } catch (err) { $('#advMsg').textContent = 'JSON inválido: ' + err.message; }
  };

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
    try { draft = JSON.parse(localStorage.getItem(AUTOSAVE)); } catch (e) { /* nada */ }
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
    add('★ Abrir a demo', 'cinco salas de exemplo', loadDemo);
    if (!FS) box.insertAdjacentHTML('beforeend', '<p style="margin:14px 0 0">Dica: no Chrome ou no Edge o editor salva direto no arquivo. Neste navegador, "Salvar" baixa uma cópia.</p>');

    // projeto vazio de fundo enquanto a janela está aberta
    project = normalize(G.Project.blank());
    roomKey = '0,0';
    revalidate(); refreshAll(); showFile();
    $('#welcome').hidden = false;
    requestAnimationFrame(frame);
  }
  init();
})();
