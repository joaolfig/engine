// Tela "Personagens e itens" do editor: party, NPCs, inimigos e itens editados por formulário,
// sem JSON. Mexe direto no projeto através de G.EditorAPI (definido em editor.js).
(function () {
  const A = () => G.EditorAPI;
  const P = () => G.EditorAPI.project;
  const esc = (s) => G.EditorAPI.esc(s);

  const LOOK_DEF = {
    style: 'knight', body: '#888888', bodyD: '#555555', trim: '#dddddd',
    skin: '#f1c08e', hair: '#444444', dark: '#2a2a2a', weapon: '#e6edf3',
  };
  const ENEMY_DEF = { hp: 2, speed: 28, damage: 1, ai: 'vagar' };

  // Nomes amigáveis do que a engine conhece pelo id.
  const STYLE_NAMES = { knight: 'Cavaleiro (elmo)', acro: 'Ágil (cabelo solto)', urbano: 'Urbano (moletom e boné)', blob: 'Bolinha' };
  const ENEMY_STYLE_NAMES = { slime: 'Gosma', octorok: 'Polvo (atira)', besouro: 'Besouro' };
  const NPC_AI = { parado: 'Fica parado no lugar', vagar: 'Anda devagar pela sala' };
  const ENEMY_AI = {
    parado: 'Fica parado',
    vagar: 'Anda à toa pela sala',
    perseguir: 'Anda à toa e persegue a party quando ela chega perto',
    atirador: 'Anda, para e atira pedras pra frente',
  };
  const COLORS = { body: 'Roupa', bodyD: 'Sombra da roupa', trim: 'Detalhes', skin: 'Pele', hair: 'Cabelo / elmo', dark: 'Pernas e contorno', weapon: 'Arma' };
  const ENEMY_COLORS = { body: 'Cor principal', dark: 'Sombra' };
  const PARAMS = {
    duration: ['Duração', 'segundos'], height: ['Altura do pulo', 'pixels'], airSpeed: ['Velocidade no ar', 'vezes a normal'],
    speed: ['Velocidade', ''], damage: ['Dano', 'meios corações'], cooldown: ['Espera entre usos', 'segundos'],
    fuse: ['Pavio', 'segundos'], stun: ['Atordoa por', 'segundos'], selfDamage: ['Dano na própria party', 'meios corações'],
    range: ['Alcance', 'segundos no ar'], radius: ['Raio (luz ou explosão)', 'pixels'],
  };
  const KINDS = {
    cura: ['Cura', 'Quanto cura (em meios corações)'],
    vida: ['Aumenta a vida máxima', 'Quanto aumenta (em meios corações)'],
    chave: ['Chave (abre porta trancada)', null],
    moeda: ['Dinheiro', 'Vale quantas moedas'],
    poder: ['Força em dobro (temporário)', null],
    bolota: ['Metade do dano (temporário)', null],
    habilidade: ['Ensina uma habilidade (abre caminho na história)', null],
    colecionavel: ['Guardar no inventário', null],
  };
  const ICONS = { coracao: 'Coração', vida: 'Coração extra', chave: 'Chave', moeda: 'Moeda', gema: 'Gema', pocao: 'Poção', estrela: 'Estrela', pergaminho: 'Pergaminho', poder: 'Pedaço de poder', bolota: 'Bolota', pena: 'Pena', bomba: 'Bomba', bota: 'Bota', nadadeira: 'Nadadeira', espada: 'Espada', corrente: 'Gancho' };
  const ABIL_DESC = {
    nenhuma: 'Sem habilidade: o botão de habilidade não faz nada com ele.',
    quebrar: 'Quebra a rocha rachada que estiver na frente.',
    pular: 'Pula por cima de buracos (dá pra guiar no ar).',
    correr: 'Dispara pra frente bem rápido, derruba inimigos e para ao bater numa parede.',
    lanterna: 'Liga e desliga uma luz forte em volta da party. Ilumina salas escuras (caverna, noite).',
    bolha: 'Atira uma bolha que passa por cima de água e buracos e acerta inimigos.',
    levantar: 'Levanta vasos e arbustos e arremessa nos inimigos.',
    gancho: 'Lança uma corrente que puxa a party até a estaca do gancho, por cima de buraco e água. Também atordoa inimigos e traz itens.',
    bomba: 'Põe uma bomba (uma por vez). Quebra rocha rachada e machuca inimigos, e a party também.',
    escudo: 'Segurando o botão, bloqueia pedras e inimigos que vêm de frente.',
    arco: 'Atira flechas rápidas em linha reta.',
    bumerangue: 'Vai e volta: atordoa inimigos, corta arbustos e traz itens.',
  };
  const RANDOM_COLORS = ['#c0483a', '#3e9c5c', '#4a7ad8', '#d89a2a', '#9a4ac0', '#2aa8a8', '#d8587a', '#6a6a7a'];

  const TABS = [
    ['party', 'Party (heróis)'],
    ['npcs', 'NPCs'],
    ['objects', 'Objetos'],
    ['enemies', 'Inimigos'],
    ['items', 'Itens'],
    ['vars', 'Variáveis'],
  ];
  let tab = 'party', sel = null, open = false, time = 0;
  let previews = []; // canvases animados: { c, draw(b, t) }

  // ---------- janela ----------
  const root = document.createElement('div');
  root.id = 'cast';
  root.hidden = true;
  root.innerHTML = `
    <div class="cwin">
      <div class="ctop">
        <b data-pixel="2">Personagens e itens</b>
        <div class="ctabs"></div>
        <button class="cclose" title="Fechar (Esc)">✕ Fechar</button>
      </div>
      <div class="cbody">
        <div class="cside"><div class="clist"></div><button class="cnew primary"></button></div>
        <div class="cform"></div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  let form = $('.cform');
  form.addEventListener('focusin', () => A().snapshot()); // cada campo editado vira um passo de desfazer

  $('.cclose').onclick = close;
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { close(); return; }
    if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) setTimeout(render, 0); // desfazer/refazer do editor
  }, true);

  function show(t, id) {
    tab = t || tab; sel = id || null;
    open = true; root.hidden = false;
    render();
    requestAnimationFrame(loop);
  }
  function close() {
    open = false; root.hidden = true;
    A().refreshAll();
  }

  function loop() {
    if (!open) return;
    time += 1 / 60;
    for (const p of previews) {
      if (!p.c.isConnected) continue;
      const b = p.c.getContext('2d');
      b.imageSmoothingEnabled = false;
      b.clearRect(0, 0, p.c.width, p.c.height);
      try { p.draw(b, time); } catch (e) { /* desenho incompleto enquanto edita */ }
    }
    requestAnimationFrame(loop);
  }

  // ---------- dados ----------
  const group = () => (tab === 'party' ? 'characters' : tab);
  function itemsAll() {
    const out = {};
    for (const id in G.ITEM_DEFAULTS) out[id] = Object.assign({}, G.ITEM_DEFAULTS[id], P().items[id]);
    for (const id in P().items) if (!out[id]) out[id] = P().items[id];
    return out;
  }
  // Variáveis: "dinheiro" e "progresso" vêm de base; o resto o designer cria (ficam em settings.variables).
  const BASIC_VARS = {
    dinheiro: { note: 'As moedas da party. Mostrado no topo da tela.', basic: true },
    progresso: { note: 'Em que ponto da história o jogador está. Some +1 a cada capítulo.', basic: true },
  };
  function varsAll() {
    const own = (P().settings.variables = P().settings.variables || {});
    const out = {};
    for (const k in BASIC_VARS) out[k] = Object.assign({ name: k }, BASIC_VARS[k], own[k]);
    for (const k in own) if (!out[k]) out[k] = Object.assign({ name: k }, own[k]);
    return out;
  }
  function entries() {
    if (tab === 'items') return itemsAll();
    if (tab === 'vars') return varsAll();
    return P()[group()] || {};
  }
  function ids() {
    const e = entries(), all = Object.keys(e);
    if (tab !== 'party') return all;
    const party = P().party.filter((id) => e[id]);
    return party.concat(all.filter((id) => !party.includes(id)));
  }
  function slug(s) {
    return (s || 'novo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'novo';
  }
  function newId(name, taken) {
    let id = slug(name), n = 2;
    while (taken[id]) id = slug(name) + '-' + n++;
    return id;
  }
  function usedChars(except) {
    const u = new Set(Object.keys(G.Tiles).concat(Object.keys(G.BaseSpawns)));
    for (const g of ['npcs', 'enemies', 'objects']) for (const id in P()[g] || {}) if (P()[g][id] !== except && P()[g][id].char) u.add(P()[g][id].char);
    return u;
  }
  function freeChar() {
    const u = usedChars();
    for (const c of 'abcdeghijklmnpqrstuvwxyzACDEFHIJKLMNOQRUVWXYZ0123456789') if (!u.has(c)) return c;
    return null;
  }
  function countOnMap(ch) {
    let n = 0;
    for (const k in P().rooms) for (const row of P().rooms[k].map) for (const c of row) if (c === ch) n++;
    return n;
  }
  function floorAround(map, x, y) {
    const count = {};
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = (map[y + dy] || '')[x + dx], t = c && G.Tiles[c];
      if (t && t.ground && !t.solid && !t.water && !t.pit) count[c] = (count[c] || 0) + 1;
    }
    let best = '.', n = 0;
    for (const c in count) if (count[c] > n) { best = c; n = count[c]; }
    return best;
  }
  // Troca (ou apaga, se to=null) uma letra em todos os mapas.
  function replaceOnMaps(from, to) {
    for (const k in P().rooms) {
      const r = P().rooms[k];
      const orig = r.map.slice();
      r.map = orig.map((row, y) => [...row].map((c, x) => (c === from ? (to || floorAround(orig, x, y)) : c)).join(''));
    }
  }
  function commit(full) {
    A().changed();
    if (full) A().refreshAll();
    renderList();
  }

  // ---------- desenho das prévias ----------
  function lookOf(def) { return Object.assign({}, LOOK_DEF, def.look); }
  const FACINGS = ['down', 'left', 'up', 'right'];
  function drawPerson(def, x, y, facing) {
    return (b, t) => {
      const f = facing || FACINGS[Math.floor(t / 1.2) % 4];
      G.shadow(b, x, y, 10);
      G.drawLook(b, lookOf(def), x, y, { facing: f, frame: Math.floor(t * 7) % 4, pose: 'walk' });
    };
  }
  function drawEnemy(def, x, y) {
    let e = null;
    return (b, t) => {
      const d = Object.assign({}, ENEMY_DEF, def, { look: Object.assign({ style: 'slime' }, def.look) });
      e = e || new G.Enemy(x, y, d);
      e.def = d; e.x = x; e.y = y; e.t = t;
      e.facing = FACINGS[Math.floor(t / 1.2) % 4];
      e.dir = { x: 0, y: Math.floor(t * 4) % 2 ? 1 : 0 };
      e.draw(b);
    };
  }
  function drawObject(def, x, y) {
    let o = null;
    return (b, t) => {
      const d = Object.assign({ trigger: 'botao' }, def, { look: Object.assign({ style: 'computador' }, def.look) });
      o = o || new G.WorldObject(x, y, d);
      o.def = d; o.x = x; o.y = y; o.t = t;
      o.solid = d.solid != null ? !!d.solid : (G.ObjectStyles[d.look.style] || {}).solid;
      o.draw(b);
    };
  }
  function drawItem(it, x, y) {
    return (b) => { (G.ItemIcons[it.icon] || G.ItemIcons.estrela)(b, x, y, it.color); };
  }
  function previewFor(t, def, w, h, scale) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.style.width = w * scale + 'px'; c.style.height = h * scale + 'px';
    const draw = t === 'objects' ? drawObject(def, w >> 1, h - 9)
      : t === 'items' ? drawItem(def, (w - 10) >> 1, (h - 10) >> 1)
      : t === 'enemies' ? drawEnemy(def, w >> 1, h - 8)
      : drawPerson(def, w >> 1, h - 3);
    previews.push({ c, draw });
    return c;
  }

  // ---------- lista ----------
  function render() {
    previews = [];
    const tabs = $('.ctabs');
    tabs.innerHTML = '';
    for (const [k, label] of TABS) {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = k === tab ? 'on' : '';
      b.onclick = () => { tab = k; sel = null; render(); };
      tabs.appendChild(b);
    }
    $('.cnew').textContent = { party: '+ Novo herói', npcs: '+ Novo NPC', objects: '+ Novo objeto', enemies: '+ Novo inimigo', items: '+ Novo item', vars: '+ Nova variável' }[tab];
    $('.cnew').onclick = create;
    const list = ids();
    if (!sel || !entries()[sel]) sel = list[0] || null;
    renderList();
    renderForm();
  }

  function renderList() {
    const box = $('.clist');
    previews = previews.filter((p) => !box.contains(p.c));
    box.innerHTML = '';
    const e = entries();
    for (const id of ids()) {
      const def = e[id];
      const b = document.createElement('button');
      b.className = 'citem' + (id === sel ? ' sel' : '');
      if (tab === 'vars') b.appendChild(el('span', { className: 'cvaric', textContent: def.basic ? '★' : '#' }));
      else b.appendChild(previewFor(tab, def, tab === 'items' ? 14 : 20, 22, 2));
      let sub = '';
      if (tab === 'party') {
        const i = P().party.indexOf(id);
        sub = i >= 0 ? `${i + 1}º da party` : 'fora da party';
      } else if (tab === 'npcs' || tab === 'enemies' || tab === 'objects') {
        const n = countOnMap(def.char);
        sub = n ? `no mapa: ${n}` : 'não está no mapa';
        if (tab === 'objects') sub = (TRIGGERS[def.trigger || 'botao'] || '').split(' ')[0] + ' · ' + sub;
      } else if (tab === 'vars') sub = (def.basic ? 'básica · ' : '') + 'começa em ' + (def.start || 0);
      else sub = (KINDS[def.kind] || ['?'])[0];
      b.insertAdjacentHTML('beforeend', `<span><b>${esc(def.name || id)}</b><small>${esc(sub)}</small></span>`);
      b.onclick = () => { sel = id; render(); };
      box.appendChild(b);
    }
    if (!box.children.length) box.innerHTML = '<p class="hint">Nada aqui ainda.</p>';
  }

  // ---------- criar / excluir ----------
  function create() {
    A().snapshot();
    const p = P();
    if (tab === 'party') {
      const id = newId('heroi', p.characters);
      const color = RANDOM_COLORS[Object.keys(p.characters).length % RANDOM_COLORS.length];
      p.characters[id] = { name: 'Novo herói', role: '', speed: 60, damage: 1, ability: 'nenhuma', traits: [], look: Object.assign({}, LOOK_DEF, { style: 'acro', body: color }) };
      if (p.party.length < 4) p.party.push(id);
      sel = id;
    } else if (tab === 'npcs' || tab === 'enemies' || tab === 'objects') {
      const ch = freeChar();
      if (!ch) return alert('Acabaram as letras livres para o mapa.');
      if (tab === 'objects') {
        p.objects = p.objects || {};
        const id = newId('objeto', p.objects);
        p.objects[id] = { name: 'Computador', char: ch, look: { style: 'computador' }, trigger: 'botao', dialogue: ['A tela mostra uma mensagem.'] };
        sel = id;
      } else if (tab === 'npcs') {
        const id = newId('npc', p.npcs);
        p.npcs[id] = { name: 'Novo NPC', char: ch, ai: 'parado', look: Object.assign({}, LOOK_DEF, { style: 'urbano', body: '#4a7ad8' }), dialogue: ['Olá!'] };
        sel = id;
      } else {
        const id = newId('inimigo', p.enemies);
        p.enemies[id] = { name: 'Novo inimigo', char: ch, hp: 2, speed: 28, damage: 1, ai: 'vagar', look: { style: 'slime', body: '#4ab04a', dark: '#2a6a2a' }, drops: [{ item: 'coracao', chance: 0.25 }] };
        sel = id;
      }
    } else if (tab === 'vars') {
      const own = (p.settings.variables = p.settings.variables || {});
      let i = 1; while (varsAll()['marcador' + i]) i++;
      own['marcador' + i] = { start: 0, note: '' };
      sel = 'marcador' + i;
    } else {
      const id = newId('item', itemsAll());
      p.items[id] = { name: 'Novo item', kind: 'colecionavel', icon: 'estrela', color: '#ffd86b', description: '' };
      sel = id;
    }
    commit(true);
    render();
  }

  function remove(id) {
    const p = P(), def = entries()[id];
    if (tab === 'vars') {
      if (def.basic) return alert('Dinheiro e progresso são básicas e não podem ser excluídas.');
      const n = varUses(id).length;
      if (!confirm(`Excluir a variável ${id}?` + (n ? `\nEla ainda é usada em ${n} NPC(s); lá ela continua valendo 0.` : ''))) return;
      A().snapshot();
      delete p.settings.variables[id];
      sel = null; commit(true); render();
      return;
    }
    if (tab === 'party') {
      const left = p.party.filter((x) => x !== id && p.characters[x]);
      if (!left.length) return alert('A party precisa de pelo menos um herói. Crie outro antes de excluir este.');
      if (!confirm(`Excluir ${def.name}?`)) return;
      A().snapshot();
      p.party = left;
      delete p.characters[id];
    } else if (tab === 'npcs' || tab === 'enemies' || tab === 'objects') {
      const n = countOnMap(def.char);
      if (!confirm(`Excluir ${def.name}?` + (n ? `\nEle também sai do mapa (${n} lugar${n > 1 ? 'es' : ''}).` : ''))) return;
      A().snapshot();
      replaceOnMaps(def.char, null);
      delete p[tab][id];
    } else {
      if (G.ITEM_DEFAULTS[id]) {
        if (!confirm(`Voltar "${def.name}" ao padrão da engine?`)) return;
        A().snapshot();
        delete p.items[id];
      } else {
        if (!confirm(`Excluir o item ${def.name}?\nBaús com ele passam a dar um Coração, e ele sai dos drops dos inimigos.`)) return;
        A().snapshot();
        delete p.items[id];
        for (const k in p.rooms) for (const c of p.rooms[k].chests || []) if (c && c.item === id) c.item = 'coracao';
        for (const k in p.enemies) if (p.enemies[k].drops) p.enemies[k].drops = p.enemies[k].drops.filter((d) => d.item !== id);
      }
    }
    sel = null;
    commit(true);
    render();
  }

  // ---------- formulário ----------
  function el(tag, props, kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    for (const k of kids || []) e.append(k);
    return e;
  }
  function field(label, input, hint) {
    const w = el('div', { className: 'cfield' });
    w.append(el('label', { textContent: label }), input);
    if (hint) w.append(el('div', { className: 'hint', innerHTML: hint }));
    return w;
  }
  function text(obj, key, onChange, ph) {
    const i = el('input', { value: obj[key] || '', placeholder: ph || '' });
    i.oninput = () => { if (i.value) obj[key] = i.value; else delete obj[key]; (onChange || commit)(); };
    return i;
  }
  function num(obj, key, def, min, max, step, onChange) {
    const wrap = el('div', { className: 'cnum' });
    const r = el('input', { type: 'range', min, max, step: step || 1, value: obj[key] ?? def });
    const n = el('input', { type: 'number', min, max, step: step || 1, value: obj[key] ?? def });
    const set = (v) => { obj[key] = +v; r.value = n.value = v; (onChange || commit)(); };
    r.oninput = () => set(r.value);
    n.onchange = () => set(Math.max(min, Math.min(max, +n.value || def)));
    wrap.append(r, n);
    return wrap;
  }
  function select(options, value, onChange) {
    const s = el('select');
    for (const k in options) s.add(new Option(options[k], k));
    s.value = value;
    s.onchange = () => onChange(s.value);
    return s;
  }
  function section(title) { return el('h4', { textContent: title }); }

  function renderForm() {
    previews = previews.filter((p) => !form.contains(p.c));
    form.innerHTML = '';
    const def = sel && entries()[sel];
    if (!def) { form.innerHTML = '<p class="hint">Clique em “+ Novo” para criar.</p>'; return; }
    if (tab === 'party') formHero(def);
    else if (tab === 'npcs') formNpc(def);
    else if (tab === 'enemies') formEnemy(def);
    else if (tab === 'objects') formObject(def);
    else if (tab === 'vars') formVar(sel, def);
    else formItem(def);
  }

  function head(def, kind) {
    const h = el('div', { className: 'chead' });
    const big = el('div', { className: 'cbig' });
    if (kind === 'items') big.append(previewFor(kind, def, 14, 14, 5));
    else if (kind === 'objects') big.append(previewFor(kind, def, 22, 26, 3));
    else for (const f of (kind === 'enemies' ? [null] : FACINGS)) {
      const c = document.createElement('canvas');
      c.width = 22; c.height = 26; c.style.width = '66px'; c.style.height = '78px';
      previews.push({ c, draw: kind === 'enemies' ? drawEnemy(def, 11, 18) : drawPerson(def, 11, 23, f) });
      big.append(c);
    }
    const actions = el('div', { className: 'cact' });
    if (kind === 'npcs' || kind === 'enemies' || kind === 'objects') {
      actions.append(el('button', { className: 'primary', textContent: '🖌 Pintar no mapa', title: 'Fecha esta janela com o pincel pronto', onclick: () => { close(); A().selectBrush(def.char); } }));
    }
    if (kind !== 'items') {
      actions.append(el('button', { textContent: 'Duplicar', onclick: () => duplicate(def) }));
    }
    actions.append(el('button', {
      className: 'danger',
      textContent: kind === 'items' && G.ITEM_DEFAULTS[sel] ? 'Voltar ao padrão' : 'Excluir',
      onclick: () => remove(sel),
    }));
    h.append(big, actions);
    form.append(h);
  }

  function duplicate(def) {
    A().snapshot();
    const p = P(), g = group();
    const copy = JSON.parse(JSON.stringify(def));
    copy.name = (def.name || '') + ' (cópia)';
    if (g !== 'characters') { copy.char = freeChar(); if (!copy.char) return alert('Acabaram as letras livres para o mapa.'); }
    const id = newId(copy.name, p[g]);
    p[g][id] = copy;
    if (g === 'characters' && p.party.length < 4) p.party.push(id);
    sel = id;
    commit(true);
    render();
  }

  function charField(def) {
    const i = el('input', { value: def.char, maxLength: 1, style: 'width:48px;text-align:center;font-weight:700' });
    const msg = el('span', { className: 'hint' });
    i.onchange = () => {
      const v = i.value;
      if (v === def.char) return;
      if (v.length !== 1 || /\s/.test(v)) { i.value = def.char; msg.textContent = 'Use um caractere só.'; return; }
      if (usedChars(def).has(v)) { i.value = def.char; msg.textContent = `"${v}" já é usado por outro tile ou personagem.`; return; }
      replaceOnMaps(def.char, v);
      def.char = v;
      msg.textContent = 'Trocado também no mapa ✓';
      commit(true);
    };
    return field('Letra no mapa', el('div', { className: 'row' }, [i, msg]), 'É o que aparece no mapa do jogo. Normalmente não precisa mudar.');
  }

  function lookSection(def, colors, styles) {
    def.look = def.look || {};
    const L = def.look;
    form.append(section('Aparência'));
    form.append(field('Estilo do desenho', select(styles, L.style || Object.keys(styles)[0], (v) => { L.style = v; commit(); })));
    const grid = el('div', { className: 'ccolors' });
    for (const k in colors) {
      const base = (L[k] || (tab === 'enemies' ? '#888888' : LOOK_DEF[k]) || '#a0c0ff').slice(0, 7);
      const c = el('input', { type: 'color', value: base });
      c.oninput = () => { L[k] = c.value; commit(); };
      grid.append(el('label', {}, [c, el('span', { textContent: colors[k] })]));
    }
    form.append(grid);
    const imgs = Object.keys(P().assets).filter((id) => P().assets[id].data.startsWith('data:image'));
    const opts = { '': '(desenho da engine, com as cores acima)' };
    for (const id of imgs) opts[id] = id;
    form.append(field('Desenho próprio (sprite)', select(opts, L.sprite || '', (v) => { if (v) L.sprite = v; else delete L.sprite; commit(); G.Assets.load(P()); }),
      imgs.length ? 'A folha de sprites tem 4 linhas (baixo, cima, esquerda, direita).' : 'Pra usar um desenho seu, primeiro adicione o PNG em <b>Assets</b> (painel da direita).'));
    if (L.sprite) {
      const sz = el('div', { className: 'crow' });
      const nf = (k, label, d) => {
        const i = el('input', { type: 'number', min: 1, max: 64, value: L[k] || d, style: 'width:56px' });
        i.onchange = () => { L[k] = Math.max(1, +i.value || d); commit(); };
        sz.append(el('span', { textContent: label }), i);
      };
      nf('frameW', 'Quadro: largura', 16); nf('frameH', 'altura', 16); nf('frames', 'quadros por linha', 2);
      form.append(sz);
    }
    spriteButtons(def);
  }

  // Exportar a folha de sprites (PNG no formato da engine) e importar de volta depois de editar.
  function spriteButtons(def) {
    if (!G.AssetExport) return;
    const kind = group(), id = sel;
    const file = el('input', { type: 'file', accept: 'image/png,image/gif,image/webp', hidden: true });
    const msg = el('span', { className: 'hint' });
    file.onchange = async () => {
      const f = file.files[0]; file.value = '';
      if (!f) return;
      try {
        const r = await G.AssetExport.importSprite(def, f, kind);
        commit(true); renderForm();
        form.querySelector('.cspritemsg').textContent = `Importado ✓ (quadros de ${r.fw}×${r.fh}, ${r.n} por linha)`;
      } catch (e) { msg.textContent = 'Não deu: ' + e.message; }
    };
    msg.classList.add('cspritemsg');
    form.append(el('div', { className: 'crow' }, [
      el('button', { textContent: '⬇ Exportar sprite (PNG)', title: 'Baixa a folha de sprites deste personagem pra editar num programa de desenho', onclick: () => G.AssetExport.downloadSprite(kind, id) }),
      el('button', { textContent: '⬆ Importar sprite editado', onclick: () => file.click() }), file, msg,
    ]));
    form.append(el('div', { className: 'hint', innerHTML: 'Exporte, edite no seu programa de desenho (Aseprite, Piskel, Photoshop...) e importe de volta. Mantenha o fim do nome do arquivo (ex.: <code>_16x24_4q</code>): ele diz o tamanho dos quadros.' }));
  }

  function formHero(c) {
    head(c, 'party');
    const p = P();
    form.append(section('Quem é'));
    form.append(field('Nome', text(c, 'name', () => commit())));
    form.append(field('Papel', text(c, 'role', null, 'ex.: O Forte'), 'Aparece no menu de pausa, embaixo do nome.'));
    const pos = { '-1': 'Fora da party (não aparece no jogo)' };
    for (let i = 0; i < 4; i++) pos[i] = `${i + 1}º lugar${i === 0 ? ' (começa jogando com ele)' : ''}`;
    form.append(field('Lugar na party', select(pos, String(p.party.indexOf(sel)), (v) => {
      const i = +v, rest = p.party.filter((x) => x !== sel);
      if (i < 0 && !rest.length) { alert('A party precisa de pelo menos um herói.'); return renderForm(); }
      if (i >= 0) rest.splice(Math.min(i, rest.length), 0, sel);
      const out = rest.length > 4 ? rest.filter((x, k) => k < 4) : rest;
      if (rest.length > 4) alert(`A party tem no máximo 4. ${p.characters[rest[4]].name} saiu da party.`);
      p.party = out;
      commit(true); renderForm();
    }), 'No jogo, as teclas 1 a 4 trocam de herói, na ordem desta lista.'));

    form.append(section('Habilidade (botão de habilidade)'));
    const ab = {};
    for (const k in G.Abilities) ab[k] = k === 'nenhuma' ? 'Nenhuma' : G.Abilities[k].label;
    const desc = el('div', { className: 'hint' });
    const params = el('div', { className: 'cparams' });
    const showAb = () => {
      const a = G.Abilities[c.ability] || G.Abilities.nenhuma;
      desc.textContent = ABIL_DESC[c.ability] || a.description;
      params.innerHTML = '';
      c.params = c.params || {};
      for (const k in a.params) {
        const [label, unit] = PARAMS[k] || [k, ''];
        const i = el('input', { type: 'number', step: 'any', value: c.params[k] ?? '', placeholder: a.params[k] });
        i.oninput = () => { if (i.value === '') delete c.params[k]; else c.params[k] = +i.value; if (!Object.keys(c.params).length) delete c.params; commit(); };
        params.append(el('label', {}, [el('span', { textContent: label + (unit ? ` (${unit})` : '') }), i]));
      }
      if (Object.keys(a.params).length) params.prepend(el('div', { className: 'hint', textContent: 'Ajustes finos (deixe vazio para usar o padrão, que aparece em cinza):' }));
    };
    form.append(field('Habilidade', select(ab, c.ability || 'nenhuma', (v) => { c.ability = v; delete c.params; showAb(); commit(); })));
    form.append(desc, params);
    showAb();

    form.append(section('Jeitos dele'));
    c.traits = c.traits || [];
    for (const k in G.Traits) {
      const cb = el('input', { type: 'checkbox', checked: c.traits.includes(k) });
      cb.onchange = () => { c.traits = cb.checked ? c.traits.concat(k) : c.traits.filter((t) => t !== k); commit(); renderForm(); };
      form.append(el('label', { className: 'ccheck' }, [cb, el('span', { textContent: G.Traits[k] })]));
    }
    form.append(section('Números'));
    form.append(field('Velocidade andando', num(c, 'speed', 64, 30, 120), 'Uns 60 é o normal. Mais alto, mais rápido.'));
    form.append(field('Dano do ataque', num(c, 'damage', 1, 1, 6), 'Quanto tira da vida dos inimigos por golpe.'));
    if (c.traits.includes('nadar')) form.append(field('Velocidade nadando', num(c, 'swimSpeed', 1, 0.3, 2, 0.1), '1 = igual a andar.'));
    lookSection(c, COLORS, STYLE_NAMES);
  }

  function formNpc(n) {
    head(n, 'npcs');
    form.append(section('Quem é'));
    form.append(field('Nome', text(n, 'name', () => commit()), 'Aparece numa plaquinha em cima da caixa de fala.'));
    form.append(field('Comportamento', select(NPC_AI, n.ai || 'parado', (v) => { n.ai = v; commit(); })));
    form.append(charField(n));

    form.append(section('O que ele fala'));
    form.append(el('div', { className: 'hint', innerHTML: 'Cada caixa é uma página (o jogador aperta o botão pra passar). Texto comprido vira várias páginas sozinho.<br>Escreva <code>{attack}</code> ou <code>{ability}</code> pra mostrar o botão que o jogador usa.' }));
    if (!Array.isArray(n.dialogue)) n.dialogue = n.dialogue ? [n.dialogue] : [];
    const pages = el('div', { className: 'cpages' });
    const draw = () => {
      pages.innerHTML = '';
      n.dialogue.forEach((t, i) => {
        const ta = el('textarea', { value: t, rows: 2, placeholder: 'Escreva a fala aqui' });
        ta.oninput = () => { n.dialogue[i] = ta.value; commit(); };
        const mv = (d) => { A().snapshot(); const j = i + d; [n.dialogue[i], n.dialogue[j]] = [n.dialogue[j], n.dialogue[i]]; commit(); draw(); };
        const btns = el('div', { className: 'cpgbtn' }, [
          el('button', { textContent: '↑', title: 'Subir', disabled: i === 0, onclick: () => mv(-1) }),
          el('button', { textContent: '↓', title: 'Descer', disabled: i === n.dialogue.length - 1, onclick: () => mv(1) }),
          el('button', { textContent: '✕', title: 'Apagar página', onclick: () => { A().snapshot(); n.dialogue.splice(i, 1); commit(); draw(); } }),
        ]);
        pages.append(el('div', { className: 'cpage' }, [el('span', { className: 'cpn', textContent: `Página ${i + 1}` }), ta, btns]));
      });
    };
    draw();
    form.append(pages, el('button', { textContent: '+ Página', onclick: () => { A().snapshot(); n.dialogue.push(''); commit(); draw(); pages.lastChild.querySelector('textarea').focus(); } }));
    choicesSection(n);
    stagesSection(n);
    form.append(section('É um herói?'));
    const heroes = { '': 'Não, é um NPC comum' };
    for (const id in P().characters) heroes[id] = 'Sim: ' + (P().characters[id].name || id);
    form.append(field('Herói que ele representa', select(heroes, n.hero || '', (v) => { if (v) n.hero = v; else delete n.hero; commit(); renderForm(); }),
      'Use pra um herói que está no mundo esperando pra entrar na party. O NPC fica com a cara do herói e some sozinho quando ele já está na party.'));
    if (!n.hero) lookSection(n, COLORS, STYLE_NAMES);
  }

  // ---------- variáveis ----------
  function varUses(id) {
    const out = [];
    const re = new RegExp('"(?:add|set|var)":"' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"');
    for (const k in P().npcs) if (re.test(JSON.stringify(P().npcs[k]))) out.push(P().npcs[k].name || k);
    return out;
  }
  function formVar(id, v) {
    const own = (P().settings.variables = P().settings.variables || {});
    const mine = () => (own[id] = own[id] || {});
    const h = el('div', { className: 'chead' }, [el('div', { className: 'cvaric big', textContent: v.basic ? '★' : '#' }),
      el('div', {}, [el('b', { textContent: id }), el('div', { className: 'hint', textContent: v.basic ? 'Variável básica da engine.' : 'Variável criada por você.' })])]);
    if (!v.basic) h.append(el('button', { textContent: 'Excluir', onclick: () => remove(id) }));
    form.append(h);
    form.append(el('div', { className: 'hint', innerHTML: 'Uma variável é um número que o jogo guarda. Use pra marcar a história (<code>progresso</code>), escolhas do jogador (<code>ajudou_cida</code> = 0 ou 1), contadores (<code>gatos_achados</code>)... As falas dos NPCs mudam a variável (ação <b>Somar</b> ou <b>Mudar</b>) e conferem ela (<b>Só funciona se</b>, <b>Falas alternativas</b>).' }));
    if (!v.basic) {
      const n = el('input', { value: id });
      const msg = el('span', { className: 'hint' });
      n.onchange = () => {
        const nv = n.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_]+/g, '_');
        if (!nv || nv === id) { n.value = id; return; }
        if (varsAll()[nv] || G.Items[nv] || nv === 'vida' || nv === 'moedas') { n.value = id; msg.textContent = 'Esse nome já existe.'; return; }
        A().snapshot();
        own[nv] = own[id]; delete own[id];
        // troca o nome também nas falas dos NPCs
        const re = new RegExp('("(?:add|set|var)":)"' + id + '"', 'g');
        for (const k in P().npcs) P().npcs[k] = JSON.parse(JSON.stringify(P().npcs[k]).replace(re, '$1"' + nv + '"'));
        sel = nv; commit(true); render();
      };
      form.append(field('Nome', el('div', { className: 'crow' }, [n, msg]), 'Sem espaços nem acentos. Trocar o nome troca também nas falas dos NPCs.'));
    }
    const st = el('input', { type: 'number', value: v.start || 0, style: 'width:90px' });
    st.onchange = () => { const x = Math.round(+st.value || 0); if (x) mine().start = x; else delete mine().start; commit(); renderList(); };
    form.append(field('Valor no começo do jogo', st));
    if (!v.basic) {
      const note = el('textarea', { rows: 2, value: v.note || '', placeholder: 'Ex.: 1 quando o jogador aceitou ajudar a Dona Cida' });
      note.oninput = () => { if (note.value) mine().note = note.value; else delete mine().note; commit(); };
      form.append(field('Anotação (pra você lembrar o que ela marca)', note));
    }
    const uses = varUses(id);
    form.append(field('Onde é usada', el('div', { className: 'hint', textContent: uses.length ? uses.join(', ') : 'Em nenhum NPC ainda.' })));
  }

  // Lista de ações (usada nas opções, nos objetos...). Muda a lista no lugar.
  function actionsEditor(list, change) {
    const acts = el('div', { className: 'cacts' }), real = el('div');
    const heroes = {}; for (const id in P().characters) heroes[id] = P().characters[id].name || id;
    const items = {}; for (const id in G.Items) items[id] = G.Items[id].name || id;
    const vl = varList();
    const redraw = () => { const n = actionsEditor(list, change); real.replaceWith(n); };

    list.forEach((a, ai) => {
      const kind = Object.keys(ACTIONS).find((k) => k in a) || 'say';
      const row = el('div', { className: 'crow' }, [el('span', { className: 'cpn', textContent: `${ai + 1}.` })]);
      row.append(select(ACTIONS, kind, (v) => {
        const fresh = { teleport: { teleport: Object.keys(P().rooms)[0], x: 8, y: 5 }, add: { add: 'dinheiro', amount: -1 }, set: { set: 'missao', value: 1 }, give: { give: Object.keys(G.Items)[0] }, join: { join: Object.keys(heroes)[0] }, leave: { leave: Object.keys(heroes)[0] }, hide: { hide: true }, say: { say: [''] } }[v];
        list[ai] = fresh; change(); redraw();
      }));
      if (kind === 'add' || kind === 'set') {
        const v = el('input', { value: a[kind], style: 'width:110px' }); v.setAttribute('list', vl);
        v.onchange = () => { a[kind] = v.value.trim() || 'dinheiro'; change(); };
        const key = kind === 'add' ? 'amount' : 'value';
        const q = el('input', { type: 'number', value: a[key] ?? 0, style: 'width:60px', title: kind === 'add' ? 'Negativo tira (ex.: -10)' : '' });
        q.onchange = () => { a[key] = +q.value || 0; change(); };
        row.append(v, el('span', { textContent: kind === 'add' ? '±' : '=' }), q);
      }
      if (kind === 'give') {
        row.append(select(items, a.give, (v) => { a.give = v; change(); }));
        const q = el('input', { type: 'number', value: a.amount || 1, min: 1, style: 'width:50px' });
        q.onchange = () => { a.amount = Math.max(1, +q.value || 1); change(); };
        row.append(q);
      }
      if (kind === 'join' || kind === 'leave') row.append(select(heroes, a[kind], (v) => { a[kind] = v; change(); }));
      if (kind === 'teleport') {
        const rooms = {}; for (const k in P().rooms) rooms[k] = (P().rooms[k].name || 'Sala') + ' (' + k + ')';
        row.append(select(rooms, a.teleport, (v) => { a.teleport = v; change(); }));
        for (const k of ['x', 'y']) {
          const q = el('input', { type: 'number', min: 0, max: k === 'x' ? 15 : 10, value: a[k] ?? (k === 'x' ? 8 : 5), style: 'width:50px', title: k === 'x' ? 'coluna (0 a 15)' : 'linha (0 a 10)' });
          q.onchange = () => { a[k] = G.clamp(Math.round(+q.value || 0), 0, k === 'x' ? 15 : 10); change(); };
          row.append(el('span', { textContent: k === 'x' ? 'coluna' : 'linha' }), q);
        }
      }
      if (kind === 'say') {
        const ta = el('textarea', { rows: 1, value: (a.say || []).join('\n'), placeholder: 'Uma linha por página' });
        ta.oninput = () => { a.say = ta.value.split('\n'); change(); };
        row.append(ta);
      }
      const mv = (d) => { A().snapshot(); const j = ai + d; [list[ai], list[j]] = [list[j], list[ai]]; change(); redraw(); };
      row.append(el('div', { className: 'cpgbtn' }, [
        el('button', { textContent: '↑', disabled: ai === 0, onclick: () => mv(-1) }),
        el('button', { textContent: '↓', disabled: ai === list.length - 1, onclick: () => mv(1) }),
        el('button', { textContent: '✕', onclick: () => { A().snapshot(); list.splice(ai, 1); change(); redraw(); } }),
      ]));
      acts.append(row);
    });
    const wrap = el('div', {}, [acts, el('button', { textContent: '+ Ação', onclick: () => { A().snapshot(); list.push({ say: [''] }); change(); redraw(); } })]);
    real.append(wrap);
    return real;
  }

  // ---------- opções no fim da fala (escolhas e eventos) ----------
  const ACTIONS = {
    add: 'Somar ou tirar de uma variável', set: 'Mudar variável para um valor', give: 'Dar um item',
    join: 'Herói entra na party', leave: 'Herói sai da party', hide: 'Este NPC/objeto some do mundo', say: 'Falar mais', teleport: 'Teleportar a party',
  };
  function varList() {
    let dl = document.getElementById('cvars');
    if (!dl) { dl = el('datalist', { id: 'cvars' }); document.body.append(dl); }
    dl.innerHTML = '';
    const vars = varsAll();
    for (const v in vars) dl.append(el('option', { value: v, label: vars[v].note || 'variável' }));
    for (const v in G.Items) if (G.Items[v].kind !== 'moeda') dl.append(el('option', { value: v, label: 'quantos ' + (G.Items[v].name || v) + ' a party tem' }));
    dl.append(el('option', { value: 'vida', label: 'vida da party (meios corações)' }));
    return 'cvars';
  }
  // Condição: sempre / variável =, ≥, ≤ valor / tem o item. Mexe em obj.if.
  const COND_MODES = { '': 'sempre', eq: 'variável igual a…', min: 'variável pelo menos…', max: 'variável no máximo…', has: 'tem o item…' };
  function condEditor(obj, label, change, redraw) {
    const cw = el('div', { className: 'crow' });
    const c = obj.if;
    const m = !c ? '' : c.has ? 'has' : c.eq != null ? 'eq' : c.max != null ? 'max' : 'min';
    cw.append(el('span', { textContent: label }), select(COND_MODES, m, (v) => {
      const old = obj.if && obj.if.var;
      if (!v) delete obj.if;
      else if (v === 'has') obj.if = { has: Object.keys(G.Items)[0] };
      else obj.if = { var: old || 'dinheiro', [v]: v === 'eq' ? 1 : v === 'min' ? 1 : 0 };
      if (!obj.takes) delete obj.needs; // etapa antiga ("needs") vira a condição nova
      change(); redraw();
    }));
    if (m === 'has') cw.append(select(Object.fromEntries(Object.keys(G.Items).map((k) => [k, G.Items[k].name || k])), c.has, (v) => { c.has = v; change(); }));
    else if (m) {
      const v = el('input', { value: c.var, style: 'width:120px', placeholder: 'variável' }); v.setAttribute('list', varList());
      v.onchange = () => { c.var = v.value.trim() || 'dinheiro'; change(); };
      const q = el('input', { type: 'number', value: c[m], style: 'width:64px' });
      q.onchange = () => { c[m] = +q.value || 0; change(); };
      cw.append(v, el('span', { textContent: { eq: '=', min: '≥', max: '≤' }[m] }), q);
    }
    return cw;
  }

  // "stages": falas alternativas. Vale a ÚLTIMA cuja condição vale; se nenhuma vale, a fala normal.
  function stagesSection(n) {
    form.append(section('Falas alternativas'));
    form.append(el('div', { className: 'hint', innerHTML: 'Opcional. O NPC fala outra coisa quando a condição vale. Ex.: <code>progresso ≥ 2</code>. Se mais de uma valer, ganha a <b>mais de baixo</b>; se nenhuma valer, ele usa a fala normal lá de cima.<br>Pra marcar a história, use a variável <code>progresso</code> (some +1 a cada capítulo com a ação <b>Somar ou tirar</b>) ou crie marcadores na aba <b>Variáveis</b> (ex.: <code>ajudou_cida = 1</code>) e mude com <b>Mudar variável para um valor</b>.' }));
    const list = el('div');
    const change = () => { if (n.stages && !n.stages.length) delete n.stages; commit(); };
    const draw = () => {
      list.innerHTML = '';
      (n.stages || []).forEach((st, i) => {
        if (st.needs && !st.if) st.if = { has: st.needs };
        const box = el('div', { className: 'cchoice' });
        box.append(el('div', { className: 'crow' }, [el('b', { textContent: `Fala alternativa ${i + 1}` }), el('span', { style: 'flex:1' }),
          el('button', { textContent: '✕', title: 'Apagar', onclick: () => { A().snapshot(); n.stages.splice(i, 1); change(); draw(); } })]));
        box.append(condEditor(st, 'Quando:', change, draw));
        const ta = el('textarea', { rows: 2, value: (st.dialogue || []).join('\n'), placeholder: 'O que ele fala (uma linha por página)' });
        ta.oninput = () => { st.dialogue = ta.value.split('\n').filter((x) => x.trim()); change(); };
        box.append(ta);
        const sub = el('div');
        box.append(sub);
        list.append(box);
        // opções próprias desta fala
        const keep = form; form = sub; choicesSection(st, true); form = keep;
      });
    };
    draw();
    form.append(list, el('button', { textContent: '+ Fala alternativa', onclick: () => { A().snapshot(); (n.stages = n.stages || []).push({ if: { var: 'progresso', min: 1 }, dialogue: [''] }); change(); draw(); } }));
  }

  function choicesSection(n, inner) {
    form.append(inner ? el('div', { className: 'hint', innerHTML: '<b>Opções no fim desta fala</b>' }) : section('Opções no fim da fala'));
    if (!inner) form.append(el('div', { className: 'hint', innerHTML: 'Opcional. Depois da última página o jogador escolhe uma opção (ex.: <b>Pagar 10 moedas</b> / <b>Agora não</b>). Cada opção pode ter uma condição e uma lista do que acontece, em ordem.<br><b>Variável</b>: <code>dinheiro</code>, <code>progresso</code> ou uma que você criou na aba <b>Variáveis</b>. Também vale o id de um item (quantos a party tem).' }));
    n.choices = n.choices || [];
    const list = el('div');
    const heroes = {}; for (const id in P().characters) heroes[id] = P().characters[id].name || id;
    const items = {}; for (const id in G.Items) items[id] = G.Items[id].name || id;
    const vl = varList();
    const change = () => { if (!n.choices.length) delete n.choices; commit(); };
    const draw = () => {
      list.innerHTML = '';
      n.choices = n.choices || [];
      n.choices.forEach((c, ci) => {
        const box = el('div', { className: 'cchoice' });
        const t = el('input', { value: c.text || '', placeholder: 'Texto da opção' });
        t.oninput = () => { c.text = t.value; change(); };
        box.append(el('div', { className: 'crow' }, [el('b', { textContent: `Opção ${ci + 1}` }), t,
          el('button', { textContent: '✕', title: 'Apagar opção', onclick: () => { A().snapshot(); n.choices.splice(ci, 1); change(); draw(); } })]));
        box.append(condEditor(c, 'Só funciona se:', change, draw));
        if (c.if) {
          const hide = el('input', { type: 'checkbox', checked: !!c.hideIfNot });
          hide.onchange = () => { if (hide.checked) c.hideIfNot = true; else delete c.hideIfNot; change(); draw(); };
          box.append(el('label', { className: 'ccheck' }, [hide, el('span', { textContent: 'Esconder esta opção quando não der (em vez de recusar)' })]));
        }
        if (c.if && !c.hideIfNot) {
          const f = el('textarea', { rows: 1, value: (c.fail || []).join('\n'), placeholder: 'O que ele fala se não der (uma linha por página)' });
          f.oninput = () => { const v = f.value.split('\n').filter((x) => x.trim()); if (v.length) c.fail = v; else delete c.fail; change(); };
          box.append(f);
        }
        // ações
        c.do = c.do || [];
        box.append(el('div', { className: 'hint', textContent: 'O que acontece, em ordem:' }), actionsEditor(c.do, change));
        list.append(box);
      });
    };
    draw();
    form.append(list, el('button', { textContent: '+ Opção', onclick: () => { A().snapshot(); n.choices = n.choices || []; n.choices.push({ text: n.choices.length ? 'Agora não' : 'Sim', do: [] }); change(); draw(); } }));
  }

  const TRIGGERS = {
    botao: 'Apertando o botão de frente pra ele (ler, usar)',
    encostar: 'Encostando ou pisando em cima (portal, área)',
    nenhum: 'Nenhum: só decoração',
  };
  function formObject(o) {
    head(o, 'objects');
    o.look = o.look || { style: 'computador' };
    form.append(section('O que é'));
    form.append(field('Nome', text(o, 'name', () => { commit(); renderList(); }), 'Pra você achar na lista. Só aparece no jogo se marcar abaixo.'));
    const sn = el('input', { type: 'checkbox', checked: !!o.showName });
    sn.onchange = () => { if (sn.checked) o.showName = true; else delete o.showName; commit(); };
    form.append(el('label', { className: 'ccheck' }, [sn, el('span', { textContent: 'Mostrar o nome numa plaquinha em cima da fala' })]));
    form.append(charField(o));

    form.append(section('Como o jogador interage'));
    form.append(field('Jeito de interagir', select(TRIGGERS, o.trigger || 'botao', (v) => { o.trigger = v; commit(); renderForm(); })));
    const styleSolid = (G.ObjectStyles[o.look.style] || {}).solid;
    form.append(field('Bloqueia a passagem?', select({ '': `padrão do desenho (${styleSolid ? 'sim' : 'não'})`, sim: 'Sim, é sólido', nao: 'Não, dá pra passar por cima' },
      o.solid == null ? '' : o.solid ? 'sim' : 'nao', (v) => { if (!v) delete o.solid; else o.solid = v === 'sim'; commit(); })));
    if (o.trigger === 'encostar') {
      const pl = el('input', { type: 'checkbox', checked: !!o.pull });
      pl.onchange = () => { if (pl.checked) o.pull = true; else delete o.pull; commit(); };
      form.append(el('label', { className: 'ccheck' }, [pl, el('span', { textContent: 'Puxa a party quando ela chega perto (buraco negro)' })]));
    }
    if (o.trigger !== 'nenhum') {
      const change = () => commit();
      const redraw = () => renderForm();
      form.append(condEditor(o, 'Só funciona se:', change, redraw));
      if (o.if) {
        const f = el('textarea', { rows: 1, value: (o.fail || []).join('\n'), placeholder: 'O que aparece quando não dá (uma linha por página). Vazio = nada.' });
        f.oninput = () => { const v = f.value.split('\n').filter((x) => x.trim()); if (v.length) o.fail = v; else delete o.fail; commit(); };
        form.append(f);
      }
      form.append(section('O que aparece'));
      const ta = el('textarea', { rows: 3, value: (o.dialogue || []).join('\n'), placeholder: 'O texto que o jogador lê (uma linha por página). Deixe vazio pra não mostrar nada.' });
      ta.oninput = () => { const v = ta.value.split('\n'); if (v.some((x) => x.trim())) o.dialogue = v; else delete o.dialogue; commit(); };
      form.append(ta, el('div', { className: 'hint', innerHTML: 'Ex.: um livro com a história do lugar, um computador com um e-mail, uma placa de aviso. Escreva <code>{attack}</code> pra mostrar o botão.' }));
      form.append(section('O que acontece depois'));
      form.append(el('div', { className: 'hint', innerHTML: 'Ações em ordem, depois do texto. Ex.: <b>Teleportar a party</b> (portal), <b>Mudar variável</b> (ligou o computador), <b>Dar um item</b>, <b>Este objeto some</b>.' }));
      o.do = o.do || [];
      form.append(actionsEditor(o.do, () => { if (!o.do.length) delete o.do; commit(); o.do = o.do || []; }));
      choicesSection(o);
      stagesSection(o);
    }
    const ST = {}; for (const k in G.ObjectStyles) ST[k] = G.ObjectStyles[k].label;
    lookSection(o, { color: 'Cor principal' }, ST);
  }

  function formEnemy(e) {
    head(e, 'enemies');
    form.append(section('Quem é'));
    form.append(field('Nome', text(e, 'name', () => commit())));
    form.append(charField(e));
    const extra = el('div');
    const showAi = () => {
      extra.innerHTML = '';
      if (e.ai === 'perseguir') {
        extra.append(field('Distância que ele enxerga a party', num(e, 'range', 80, 30, 200), 'Em pixels. Um tile tem 16.'));
        extra.append(field('Velocidade perseguindo', num(e, 'chaseSpeed', Math.round((e.speed || 28) * 1.4), 10, 120)));
      }
      if (e.ai === 'atirador') {
        extra.append(field('Velocidade da pedra', num(e, 'shotSpeed', 110, 40, 250)));
        const o = { v: Math.round((e.shootChance ?? 0.5) * 100) };
        extra.append(field('Chance de atirar quando para (%)', num(o, 'v', 50, 0, 100, 5, () => { e.shootChance = o.v / 100; commit(); })));
      }
    };
    form.append(field('Comportamento', select(ENEMY_AI, e.ai || 'vagar', (v) => { e.ai = v; showAi(); commit(); })), extra);
    showAi();
    const voa = el('input', { type: 'checkbox', checked: !!e.voa });
    voa.onchange = () => { if (voa.checked) e.voa = true; else delete e.voa; commit(); };
    form.append(el('label', { className: 'ccheck' }, [voa, el('span', { textContent: 'Voa: não cai em buraco nem na água quando é empurrado' })]));
    form.append(section('Números'));
    form.append(field('Vida', num(e, 'hp', 2, 1, 20), 'Quantos golpes de dano 1 ele aguenta.'));
    form.append(field('Velocidade', num(e, 'speed', 28, 0, 100)));
    form.append(field('Dano no jogador', num(e, 'damage', 1, 1, 8), 'Em meios corações.'));

    form.append(section('O que ele deixa cair'));
    form.append(el('div', { className: 'hint', textContent: 'Quando é derrotado, sorteia no máximo uma coisa desta lista.' }));
    if (!e.drops) e.drops = [];
    const box = el('div', { className: 'cdrops' });
    const items = itemsAll();
    const itemOpts = {};
    for (const id in items) itemOpts[id] = items[id].name;
    const draw = () => {
      box.innerHTML = '';
      let sum = 0;
      e.drops.forEach((d, i) => {
        sum += d.chance || 0;
        const pct = { v: Math.round((d.chance || 0) * 100) };
        const ch = el('input', { type: 'number', min: 0, max: 100, value: pct.v });
        ch.onchange = () => { d.chance = Math.max(0, Math.min(100, +ch.value || 0)) / 100; commit(); draw(); };
        const q = el('input', { type: 'number', min: 1, value: d.amount || 1 });
        q.onchange = () => { const v = Math.max(1, +q.value || 1); if (v === 1) delete d.amount; else d.amount = v; commit(); };
        box.append(el('div', { className: 'cdrop' }, [
          select(itemOpts, d.item, (v) => { d.item = v; commit(); }),
          el('label', {}, [el('span', { textContent: 'qtd' }), q]),
          el('label', {}, [el('span', { textContent: 'chance %' }), ch]),
          el('button', { textContent: '✕', title: 'Tirar da lista', onclick: () => { A().snapshot(); e.drops.splice(i, 1); commit(); draw(); } }),
        ]));
      });
      const none = Math.round((1 - sum) * 100);
      box.append(el('div', { className: none < 0 ? 'hint bad' : 'hint', textContent: none < 0 ? `As chances somam mais de 100% (${100 - none}%). Diminua alguma.` : `Não deixa nada: ${none}% das vezes.` }));
    };
    draw();
    form.append(box, el('button', { textContent: '+ Coisa que pode cair', onclick: () => { A().snapshot(); e.drops.push({ item: 'moeda', chance: 0.2 }); commit(); draw(); } }));
    lookSection(e, ENEMY_COLORS, ENEMY_STYLE_NAMES);
  }

  function formItem(view) {
    // itens da engine só passam a existir no projeto quando o designer muda algo neles
    const p = P(), id = sel;
    const it = () => (p.items[id] = p.items[id] || Object.assign({}, G.ITEM_DEFAULTS[id]));
    head(view, 'items');
    if (G.ITEM_DEFAULTS[id]) form.append(el('div', { className: 'hint', textContent: 'Item que já vem com a engine. Dá pra mudar o nome, o ícone e a cor.' }));
    const proxy = new Proxy({}, { get: (o, k) => view[k], set: (o, k, v) => { it()[k] = v; view[k] = v; return true; }, deleteProperty: (o, k) => { delete it()[k]; delete view[k]; return true; } });
    form.append(field('Nome', text(proxy, 'name', () => commit())));
    const amt = el('div');
    const showKind = () => {
      amt.innerHTML = '';
      const lab = (KINDS[view.kind] || [])[1];
      if (lab) amt.append(field(lab, num(proxy, 'amount', 1, 1, 99)));
      if (view.kind === 'habilidade') {
        const ab = { '': '(nenhuma)' }, tr = { '': '(nenhum)', espada: 'Espada (se o jogo começa sem ela)' }, who = { '': 'Todo mundo' };
        for (const k in G.Abilities) if (k !== 'nenhuma') ab[k] = G.Abilities[k].label;
        for (const k in G.Traits) tr[k] = G.Traits[k];
        for (const k in p.characters) who[k] = p.characters[k].name || k;
        const put = (k) => (v) => { if (v) proxy[k] = v; else delete proxy[k]; commit(); };
        amt.append(field('Habilidade que ensina', select(ab, view.ability || '', put('ability')), 'Coloque o item num baú. O caminho seguinte deve precisar dela: buraco pra Pulo, rocha rachada pra Bomba, cristal pra Arrancada.'));
        amt.append(field('Traço que ensina', select(tr, view.trait || '', put('trait'))));
        amt.append(field('Quem aprende', select(who, view.who || '', put('who'))));
      }
    };
    const kinds = {};
    for (const k in KINDS) kinds[k] = KINDS[k][0];
    form.append(field('O que ele faz', select(kinds, view.kind || 'colecionavel', (v) => { proxy.kind = v; showKind(); commit(); })), amt);
    showKind();
    form.append(section('Ícone'));
    const grid = el('div', { className: 'cicons' });
    for (const k in G.ItemIcons) {
      if (!ICONS[k]) continue;
      const b = el('button', { title: ICONS[k], className: (view.icon || 'estrela') === k ? 'sel' : '' });
      b.append(previewFor('items', { icon: k, get color() { return view.color; } }, 12, 12, 3));
      b.onclick = () => { A().snapshot(); proxy.icon = k; commit(); renderForm(); };
      grid.append(b);
    }
    form.append(grid);
    const col = el('input', { type: 'color', value: (view.color || '#ffd86b').slice(0, 7) });
    col.oninput = () => { proxy.color = col.value; commit(); };
    form.append(field('Cor do ícone', col, 'Muda a cor da chave, gema, poção, estrela e pergaminho.'));
    const ta = el('textarea', { value: view.description || '', rows: 2, placeholder: 'ex.: Abre a porta do porão.' });
    ta.oninput = () => { if (ta.value) proxy.description = ta.value; else delete proxy.description; commit(); };
    form.append(field('Descrição (aparece no menu de itens)', ta));
  }

  G.CastEditor = { show };
})();
