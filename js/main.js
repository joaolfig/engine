// Loop principal, estados do jogo, câmera de salas, HUD e textos.
(function () {
  const T = G.TILE;
  const PLAYTEST_KEY = 'engine-playtest';

  const game = (G.game = {
    S: 3, time: 0, state: 'boot',
    particles: [], toastMsg: '', toastT: 0, dialog: null, shakeT: 0, trans: null,
    project: null, bootMsg: 'Carregando projeto...', bootError: null,

    initCanvas() {
      this.canvas = document.getElementById('game');
      this.ctx = this.canvas.getContext('2d');
      this.buf = document.createElement('canvas');
      this.buf.width = G.W; this.buf.height = G.H;
      this.b = this.buf.getContext('2d');
      G.Input.init();
      addEventListener('resize', () => this.resize());
      this.resize();
      let last = performance.now(), acc = 0;
      const step = 1 / 60;
      const loop = (now) => {
        acc += Math.min(0.25, (now - last) / 1000);
        last = now;
        while (acc >= step) { this.update(step); acc -= step; }
        this.draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },

    resize() {
      this.S = Math.max(1, Math.floor(Math.min(innerWidth / G.W, innerHeight / G.H)));
      this.canvas.width = G.W * this.S;
      this.canvas.height = G.H * this.S;
    },

    async start(raw) {
      try {
        this.project = G.Project.load(raw);
      } catch (e) {
        this.bootError = e.message;
        this.state = 'boot';
        return;
      }
      if (Object.keys(this.project.assets).length) { // com assets: espera carregar
        this.bootMsg = 'Carregando assets...';
        await G.Assets.load(this.project);
        this.bootMsg = null;
      } else G.Assets.load(this.project);
      document.title = this.project.title;
      this.loadControls();
      this.newGame();
    },

    newGame() {
      const D = this.project;
      this.world = new G.World(D);
      this.party = new G.Party(this, D.party, D.settings.maxHp);
      const [sx, sy] = D.settings.start;
      const r = this.world.get(sx, sy);
      const sp = r.spawns.find((s) => s.ch === 'P') || { x: G.COLS >> 1, y: G.ROWS >> 1 };
      this.room = r;
      this.party.place(sp.x * T + T / 2, sp.y * T + T / 2);
      r.enter(this);
      this.visited = new Set([r.key]);
      this.inv = {}; this.coins = 0;
      const moedas = Object.keys(G.Items).filter((k) => G.Items[k].kind === 'moeda');
      const txt = JSON.stringify([D.rooms, D.enemies]);
      this.usesCoins = moedas.some((k) => txt.includes('"' + k + '"'));
      this.particles = [];
      this.trans = null;
      this.titleSel = 0;
      this.state = 'title';
      G.Music.play(D.settings.titleMusic);
    },

    roomMusic(room) { return room.def.music || this.project.settings.music; },

    // ---------- atualização ----------
    update(dt) {
      G.Input.update();
      const I = G.Input;
      this.time += dt;
      if (this.toastT > 0) this.toastT -= dt;
      if (this.shakeT > 0) this.shakeT -= dt;
      if (I.pressed('mute')) this.toggleSound();

      switch (this.state) {
        case 'boot': return;
        case 'title': this.updateTitle(); break;
        case 'play':
          if (I.pressed('start')) { this.openMenu(); break; }
          this.party.update(dt);
          if (this.state !== 'play') break;
          this.room.update(dt, this);
          this.checkEdges();
          break;
        case 'dialog': this.updateDialog(dt); break;
        case 'wheel': this.updateWheel(); break;
        case 'transition': this.updateTransition(dt); break;
        case 'gameover': if (I.pressed('start') || I.pressed('attack')) this.respawn(); break;
        case 'win': if (I.pressed('start')) this.newGame(); break;
        case 'menu': this.updateMenu(); break;
        case 'controls': this.updateControls(); break;
      }
      this.updateParticles(dt);
    },

    toggleSound() {
      G.Sfx.on = !G.Sfx.on;
      if (G.Sfx.on) G.Music.refresh(); else { const id = G.Music.current; G.Music.stop(); G.Music.current = id; }
      this.toast(G.Sfx.on ? 'Som ligado' : 'Som desligado');
    },

    titleItems() {
      const items = [{ id: 'start', label: 'Começar aventura' }];
      if (this.project.settings.allowRemap) items.push({ id: 'controls', label: 'Controles' });
      return items;
    },
    updateTitle() {
      const n = this.nav(), items = this.titleItems();
      if (n.up || n.down) { this.titleSel = (this.titleSel + (n.up ? items.length - 1 : 1)) % items.length; G.Sfx.play('cursor'); }
      if (!(n.ok || G.Input.pressed('start'))) return;
      const id = items[this.titleSel].id;
      if (id === 'controls') { this.ctlSel = 0; this.ctlBack = 'title'; this.state = 'controls'; G.Sfx.play('cursor'); return; }
      this.state = 'play';
      G.Sfx.play('swap');
      G.Music.play(this.roomMusic(this.room));
      this.toast(this.room.name, 2);
    },

    checkEdges() {
      const p = this.party;
      let d = null;
      if (p.x < 0) d = 'left'; else if (p.x > G.W) d = 'right';
      else if (p.y < 0) d = 'up'; else if (p.y > G.RH) d = 'down';
      if (!d) return;
      const D = G.DIR[d];
      const to = this.world.get(this.room.rx + D.x, this.room.ry + D.y);
      if (!to) { p.x = G.clamp(p.x, 0, G.W); p.y = G.clamp(p.y, 0, G.RH); return; }
      p.state = 'normal'; p.jump = null; p.z = 0; p.attackT = 0; p.knock = null;
      const x0 = p.x - D.x * G.W, y0 = p.y - D.y * G.RH;
      const x1 = D.x > 0 ? 8 : D.x < 0 ? G.W - 8 : x0;
      const y1 = D.y > 0 ? 7 : D.y < 0 ? G.RH - 6 : y0;
      for (const pt of p.trail) { pt.x -= D.x * G.W; pt.y -= D.y * G.RH; }
      to.enter(this);
      G.Music.play(this.roomMusic(to));
      this.particles = [];
      this.trans = { from: this.room, to, D, t: 0, dur: D.x ? G.Physics.scrollTimeH : G.Physics.scrollTimeV, x0, y0, x1, y1 };
      this.state = 'transition';
    },

    updateTransition(dt) {
      const tr = this.trans, p = this.party;
      tr.t += dt;
      const k = Math.min(1, tr.t / tr.dur), e = k; // linear, como em LA
      const ox = p.x, oy = p.y;
      p.x = G.lerp(tr.x0, tr.x1, e);
      p.y = G.lerp(tr.y0, tr.y1, e);
      p.walkT += dt; p.moving = true;
      p.recordTrail(ox, oy);
      if (k >= 1) {
        this.room = tr.to;
        this.trans = null;
        this.state = 'play';
        p.entry = { x: tr.x1, y: tr.y1 };
        p.wasWater = p.onWater();
        if (!this.visited.has(this.room.key)) { this.visited.add(this.room.key); this.toast(this.room.name, 2); }
      }
    },

    respawn() {
      const p = this.party;
      p.hp = p.maxHp; p.state = 'normal'; p.invuln = 1; p.knock = null; p.z = 0;
      p.place(p.entry.x, p.entry.y);
      this.room.enter(this);
      this.state = 'play';
    },

    // ---------- itens ----------
    // Aplica o efeito do item (tipos em G.ITEM_KINDS). o = { quiet, chest, text }
    giveItem(id, n, o) {
      o = o || {};
      const it = G.Items[id];
      if (!it) return;
      n = n || 1;
      const p = this.party;
      if (it.kind === 'cura') { p.hp = Math.min(p.maxHp, p.hp + it.amount * n); G.Sfx.play('heart'); }
      else if (it.kind === 'vida') { p.maxHp += it.amount * n; p.hp = p.maxHp; }
      else if (it.kind === 'moeda') { this.coins += it.amount * n; G.Sfx.play('pop'); }
      else this.inv[id] = (this.inv[id] || 0) + n;
      if (o.quiet) return;
      G.Sfx.play('item');
      const qty = n > 1 ? n + ' ' : '';
      const msg = o.text || (o.chest ? `Você encontrou: ${qty}${it.name}!` : `Você pegou: ${qty}${it.name}!`);
      const pages = [msg].concat(it.description ? [it.description] : []);
      this.openDialog(pages, null, { item: it });
    },
    // Porta trancada: gasta uma chave
    tryUnlock(tx, ty, t) {
      const key = Object.keys(this.inv).find((k) => G.Items[k] && G.Items[k].kind === 'chave' && this.inv[k] > 0);
      if (!key) { G.Sfx.play('error'); this.openDialog('Está trancada. Precisa de uma chave.'); return; }
      this.inv[key]--;
      if (!this.inv[key]) delete this.inv[key];
      this.room.setTile(tx, ty, t.unlocksTo || '.');
      G.Sfx.play('unlock');
      this.burst(tx * T + 8, ty * T + 8, '#ffd86b', 12, 50);
      this.shake(0.1);
    },

    // ---------- diálogo (páginas, nome de quem fala, efeito máquina de escrever) ----------
    // text: string ou lista de páginas. name: placa com o nome (NPCs). o.item: ícone erguido.
    openDialog(text, name, o) {
      o = o || {};
      const raw = Array.isArray(text) ? text : [text];
      const pages = [];
      const LINES = 3, W = G.W - 32;
      for (const t of raw) {
        const lines = G.Font.wrap(G.Input.fill(String(t)), W);
        for (let i = 0; i < lines.length; i += LINES) pages.push(lines.slice(i, i + LINES));
      }
      this.dialog = { pages, page: 0, shown: 0, name: name || null, item: o.item || null };
      this.state = 'dialog';
    },
    updateDialog(dt) {
      const I = G.Input, d = this.dialog;
      const total = d.pages[d.page].join(' ').length;
      const before = Math.floor(d.shown);
      d.shown = Math.min(total, d.shown + dt * 45);
      if (Math.floor(d.shown) !== before && before % 3 === 0) G.Sfx.play('talk');
      if (I.pressed('attack') || I.pressed('start')) {
        if (d.shown < total) d.shown = total;
        else if (d.page < d.pages.length - 1) { d.page++; d.shown = 0; G.Sfx.play('cursor'); }
        else { this.dialog = null; this.state = 'play'; }
      }
    },

    // ---------- roda de troca rápida (segurar o botão) ----------
    openWheel() { this.wheel = { sel: this.party.index, t: 0 }; this.state = 'wheel'; G.Sfx.play('cursor'); },
    updateWheel() {
      const I = G.Input, w = this.wheel, n = this.party.ids.length;
      const dirs = ['up', 'right', 'down', 'left'];
      dirs.forEach((d, i) => { if (i < n && I.pressed(d) && w.sel !== i) { w.sel = i; G.Sfx.play('cursor'); } });
      const ax = I.axisX(), ay = I.axisY();
      if (Math.hypot(ax, ay) > 0.6) {
        const i = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 1 : 3) : ay > 0 ? 2 : 0;
        if (i < n && w.sel !== i) { w.sel = i; G.Sfx.play('cursor'); }
      }
      if (!I.held('wheel') || I.pressed('attack')) {
        this.state = 'play';
        this.party.switchTo(w.sel);
      }
    },

    // ---------- controles (padrão do jogo + ajustes do jogador) ----------
    controlsKey() { return 'engine-controles:' + this.project.id; },
    loadControls() {
      this.overrides = {};
      if (this.project.settings.allowRemap) {
        try { this.overrides = JSON.parse(localStorage.getItem(this.controlsKey())) || {}; } catch (e) { /* nada */ }
      }
      G.Input.setBindings(G.Input.merge(this.project.controls, this.overrides));
    },
    saveControls() {
      try { localStorage.setItem(this.controlsKey(), JSON.stringify(this.overrides)); } catch (e) { /* nada */ }
      G.Input.setBindings(G.Input.merge(this.project.controls, this.overrides));
    },
    assignControl(action, res) {
      const dev = res.type === 'key' ? 'keyboard' : 'gamepad';
      const val = res.type === 'key' ? res.code : res.button;
      const eff = G.Input.bindings, o = this.overrides;
      o[dev] = o[dev] || {};
      for (const a of G.Input.ACTIONS) {
        if (a.id !== action && (eff[dev][a.id] || []).includes(val)) o[dev][a.id] = eff[dev][a.id].filter((v) => v !== val);
      }
      o[dev][action] = [val];
      this.saveControls();
    },

    // Navegação de menu: aceita as ações E setas/Enter/Esc fixos (pra nunca ficar preso).
    nav() {
      const I = G.Input;
      return {
        up: I.pressed('up') || I.rawPressed('ArrowUp'),
        down: I.pressed('down') || I.rawPressed('ArrowDown'),
        ok: I.pressed('attack') || I.rawPressed('Enter'),
        back: I.rawPressed('Escape') || I.pressed('start') || I.pressed('ability'),
      };
    },
    menuItems() {
      const items = [{ id: 'resume', label: 'Continuar' }];
      if (this.project.settings.allowRemap) items.push({ id: 'controls', label: 'Controles' });
      items.push({ id: 'sound', label: 'Som: ' + (G.Sfx.on ? 'sim' : 'não') });
      items.push({ id: 'title', label: 'Título' });
      return items;
    },
    openMenu() { this.menuSel = 0; this.state = 'menu'; G.Sfx.play('cursor'); },
    updateMenu() {
      const n = this.nav(), items = this.menuItems();
      if (n.up) this.menuSel = (this.menuSel + items.length - 1) % items.length;
      if (n.down) this.menuSel = (this.menuSel + 1) % items.length;
      if (n.up || n.down) G.Sfx.play('cursor');
      if (n.back) { this.state = 'play'; return; }
      if (!n.ok) return;
      const id = items[this.menuSel].id;
      G.Sfx.play('cursor');
      if (id === 'resume') this.state = 'play';
      if (id === 'controls') { this.ctlSel = 0; this.ctlBack = 'menu'; this.state = 'controls'; }
      if (id === 'sound') this.toggleSound();
      if (id === 'title') this.newGame();
    },
    updateControls() {
      if (this.ctlCapture) return;
      const n = this.nav(), rows = G.Input.ACTIONS.length + 2;
      if (n.up) this.ctlSel = (this.ctlSel + rows - 1) % rows;
      if (n.down) this.ctlSel = (this.ctlSel + 1) % rows;
      if (n.up || n.down) G.Sfx.play('cursor');
      if (G.Input.rawPressed('Escape')) { this.state = this.ctlBack || 'menu'; return; }
      if (!n.ok) return;
      const A = G.Input.ACTIONS;
      if (this.ctlSel < A.length) {
        const action = A[this.ctlSel].id;
        this.ctlCapture = action;
        G.Input.capture((res) => {
          this.ctlCapture = null;
          if (res) { this.assignControl(action, res); G.Sfx.play('swap'); }
        });
      } else if (this.ctlSel === A.length) {
        this.overrides = {};
        this.saveControls();
        this.toast('Controles do jogo restaurados');
      } else this.state = this.ctlBack || 'menu';
    },

    gameOver() { this.state = 'gameover'; G.Sfx.play('gameover'); G.Music.stop(); },
    win() { this.state = 'win'; G.Sfx.play('win'); G.Music.stop(); },
    toast(msg, t) { this.toastMsg = msg; this.toastT = t || 1.6; },
    shake(t) { this.shakeT = Math.max(this.shakeT, t); },

    burst(x, y, c, n, spd) {
      n = n || 8; spd = spd || 40;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = spd * (0.4 + Math.random() * 0.6);
        this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + Math.random() * 0.3, c, s: Math.random() < 0.5 ? 1 : 2 });
      }
    },
    updateParticles(dt) {
      const f = Math.pow(0.02, dt);
      for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f; p.life -= dt; }
      this.particles = this.particles.filter((p) => p.life > 0);
    },

    // ---------- desenho (tudo em pixel art no buffer 256x192) ----------
    draw() {
      const b = this.b, c = this.ctx, S = this.S;
      b.imageSmoothingEnabled = false;
      G.rect(b, '#0d0b14', 0, 0, G.W, G.H);

      if (this.state === 'boot') this.drawBoot(b);
      else {
        let sx = 0, sy = 0;
        if (this.shakeT > 0) { sx = Math.round(Math.random() * 4 - 2); sy = Math.round(Math.random() * 4 - 2); }
        b.save();
        b.translate(sx, G.HUD + sy);
        b.beginPath(); b.rect(0, 0, G.W, G.RH); b.clip();
        if (this.state === 'transition') {
          const tr = this.trans, e = Math.min(1, tr.t / tr.dur);
          this.drawRoom(tr.from, -tr.D.x * G.W * e, -tr.D.y * G.RH * e, false);
          this.drawRoom(tr.to, tr.D.x * G.W * (1 - e), tr.D.y * G.RH * (1 - e), true);
        } else this.drawRoom(this.room, 0, 0, true);
        b.restore();
        this.drawHUD(b);
        this.drawUI(b);
      }

      c.imageSmoothingEnabled = false;
      c.drawImage(this.buf, 0, 0, G.W * S, G.H * S);
    },

    drawRoom(room, ox, oy, withParty) {
      const b = this.b;
      b.save();
      b.translate(Math.round(ox), Math.round(oy));
      room.drawTiles(b, this.time);
      const list = room.entities.slice();
      if (withParty) this.party.collectDrawables(list, room);
      list.sort((a, c) => a.y - c.y);
      for (const d of list) d.draw(b, this);
      if (withParty) for (const p of this.particles) G.rect(b, p.c, Math.round(p.x), Math.round(p.y), p.s, p.s);
      // item erguido acima da cabeça (baú / item importante), como em Zelda
      if (withParty && this.state === 'dialog' && this.dialog.item) {
        const p = this.party;
        G.drawItemIcon(b, this.dialog.item, p.x - 5, p.y - 30);
      }
      b.restore();
    },

    // Caixinha com o nome do botão, estilo "botão de console"
    keyCap(b, label, x, y) {
      const t = G.UITheme, w = G.Font.measure(label) + 5;
      G.rect(b, t.outline, x, y, w, 11);
      G.rect(b, t.border, x + 1, y, w - 2, 10);
      G.rect(b, t.borderShade, x + 1, y + 8, w - 2, 2);
      G.Font.draw(b, label, x + 3, y + 1, { color: t.windowBottom, shadow: null });
      return w;
    },

    drawHUD(b) {
      const t = G.UITheme, U = G.UI, p = this.party;
      U.bands(b, 0, 0, G.W, G.HUD, t.hudTop, t.hudBottom, 4);
      G.rect(b, t.outline, 0, G.HUD - 1, G.W, 1);
      G.rect(b, t.borderShade, 0, G.HUD - 2, G.W, 1);
      // corações
      const hearts = Math.ceil(p.maxHp / 2), perRow = 10;
      for (let i = 0; i < hearts; i++) {
        const v = p.hp - i * 2;
        const hx = 3 + (i % perRow) * 8, hy = hearts > perRow ? 1 + Math.floor(i / perRow) * 6 : 4;
        G.drawHeart(b, hx, hy, v >= 2 ? 2 : v === 1 ? 1 : 0);
      }
      let x = 4 + Math.min(hearts, perRow) * 8;
      // habilidade do personagem ativo
      const ch = p.char;
      x += this.keyCap(b, G.Input.label('ability'), x, 2) + 3;
      U.text(b, ch.abilityName, x, 4);
      // moedas e chaves
      const n = p.ids.length, slotsX = G.W - 3 - n * 15;
      let rx = slotsX - 4;
      const keys = Object.keys(this.inv).filter((k) => G.Items[k] && G.Items[k].kind === 'chave').reduce((a, k) => a + this.inv[k], 0);
      if (keys) { const s = '×' + keys; rx -= G.Font.measure(s); U.text(b, s, rx, 4); rx -= 11; G.drawItemIcon(b, G.Items.chave, rx, 3); rx -= 4; }
      if (this.coins || this.usesCoins) { const s = String(this.coins); rx -= G.Font.measure(s); U.text(b, s, rx, 4, { color: t.highlight }); rx -= 11; G.drawItemIcon(b, G.Items.moeda, rx, 3); }
      // retratos da party
      for (let i = 0; i < n; i++) {
        const bx = slotsX + i * 15, by = 1, act = i === p.index;
        G.rect(b, t.outline, bx, by, 14, 14);
        G.rect(b, act ? t.highlight : t.borderShade, bx, by, 14, 14);
        U.bands(b, bx + 1, by + 1, 12, 12, t.windowTop, t.windowBottom, 3);
        b.save(); b.beginPath(); b.rect(bx + 1, by + 1, 12, 12); b.clip();
        G.drawChar(b, p.ids[i], bx + 7, by + 19, { facing: 'down' });
        b.restore();
        if (!act) G.rect(b, 'rgba(5,6,26,0.45)', bx + 1, by + 1, 12, 12);
      }
    },

    drawUI(b) {
      const U = G.UI, t = G.UITheme, blink = Math.floor(this.time * 2) % 2 === 0;
      if (this.toastT > 0 && this.toastMsg && this.state !== 'title') {
        const w = G.Font.measure(this.toastMsg) + 16;
        const slide = Math.min(1, this.toastT * 6);
        U.window(b, G.W / 2 - w / 2, G.HUD + 4 - Math.round((1 - slide) * 20), w, 16);
        U.text(b, this.toastMsg, G.W / 2, G.HUD + 9 - Math.round((1 - slide) * 20), { align: 'center' });
      }
      switch (this.state) {
        case 'dialog': this.drawDialog(b); break;
        case 'wheel': this.drawWheel(b); break;
        case 'title': this.drawTitle(b); break;
        case 'menu': this.drawMenu(b); break;
        case 'controls': this.drawControls(b); break;
        case 'gameover':
          G.rect(b, 'rgba(40,0,10,0.6)', 0, 0, G.W, G.H);
          U.window(b, 48, 64, 160, 52);
          U.text(b, 'A party desmaiou...', G.W / 2, 74, { align: 'center', color: t.danger });
          if (blink) U.text(b, G.Input.label('start') + ': tentar de novo', G.W / 2, 96, { align: 'center' });
          break;
        case 'win':
          G.rect(b, 'rgba(5,6,26,0.5)', 0, 0, G.W, G.H);
          U.window(b, 28, 56, 200, 70);
          U.text(b, this.project.settings.winText || 'Você encontrou o Cristal!', G.W / 2, 68, { align: 'center', color: t.highlight });
          U.text(b, 'Obrigado por jogar!', G.W / 2, 86, { align: 'center' });
          if (blink) U.text(b, G.Input.label('start') + ': recomeçar', G.W / 2, 106, { align: 'center', color: t.muted });
          break;
      }
    },

    drawDialog(b) {
      const U = G.UI, t = G.UITheme, d = this.dialog;
      const x = 6, h = 46, y = G.H - h - 4, w = G.W - 12;
      U.window(b, x, y, w, h);
      if (d.name) {
        const nw = G.Font.measure(d.name) + 14;
        U.window(b, x + 6, y - 13, nw, 16, { bands: 3 });
        U.text(b, d.name, x + 13, y - 8, { color: t.highlight });
      }
      let left = Math.floor(d.shown);
      const lines = d.pages[d.page];
      lines.forEach((line, i) => {
        const part = line.slice(0, Math.max(0, left));
        left -= line.length + 1;
        if (part) U.text(b, part, x + 10, y + 9 + i * 11);
      });
      if (d.shown >= lines.join(' ').length) {
        if (d.page < d.pages.length - 1) U.more(b, x + w - 14, y + h - 11, this.time);
        else if (Math.floor(this.time * 3) % 2) G.rect(b, t.highlight, x + w - 12, y + h - 9, 4, 4);
      }
    },

    drawWheel(b) {
      const U = G.UI, t = G.UITheme, p = this.party, w = this.wheel;
      G.rect(b, 'rgba(5,6,26,0.55)', 0, G.HUD, G.W, G.RH);
      const cx = G.W / 2, cy = G.HUD + 82;
      const pos = [[0, -46], [72, 0], [0, 46], [-72, 0]]; // cima, direita, baixo, esquerda
      p.ids.slice(0, 4).forEach((id, i) => {
        const [dx, dy] = pos[i], sel = i === w.sel, c = G.Characters[id];
        const bx = cx + dx - 15, by = cy + dy - 15;
        U.window(b, bx, by, 30, 30, sel ? { top: G.mixColor(t.windowTop, t.highlight, 0.4) } : null);
        G.drawChar(b, id, cx + dx, cy + dy + 8, { facing: 'down', frame: sel ? Math.floor(this.time * 6) % 2 : 0 });
        U.text(b, c.name, cx + dx, by + 33, { align: 'center', color: sel ? t.highlight : t.text, outline: t.outline, shadow: null });
      });
      const c = G.Characters[p.ids[w.sel]], label = c.abilityName, lw = Math.max(70, G.Font.measure(label) + 16);
      U.window(b, cx - lw / 2, cy - 8, lw, 16, { bands: 3 });
      U.text(b, label, cx, cy - 3, { align: 'center', color: t.highlight });
    },

    drawTitle(b) {
      const U = G.UI, t = G.UITheme, T0 = this.time;
      U.bands(b, 0, 0, G.W, G.H, t.skyTop, t.skyBottom, 12);
      // estrelas
      for (let i = 0; i < 60; i++) {
        const sx = (G.hash(i, 1) * G.W) | 0, sy = (G.hash(i, 2) * 120) | 0;
        const tw = Math.sin(T0 * 2 + i) > 0.6;
        G.rect(b, tw ? '#ffffff' : '#7a84c8', sx, sy, 1, 1);
        if (tw && i % 7 === 0) { G.rect(b, '#ffffff', sx - 1, sy, 3, 1); G.rect(b, '#ffffff', sx, sy - 1, 1, 3); }
      }
      // montanhas
      for (let x = 0; x < G.W; x++) {
        const h1 = 30 + Math.sin(x * 0.03) * 12 + Math.sin(x * 0.11) * 4;
        G.rect(b, '#1a1f5a', x, 150 - h1, 1, h1);
        const h2 = 18 + Math.sin(x * 0.05 + 2) * 8 + Math.sin(x * 0.17) * 3;
        G.rect(b, '#121640', x, 160 - h2, 1, h2);
      }
      G.rect(b, '#2c5a2a', 0, 160, G.W, 32);
      G.rect(b, '#3e7a36', 0, 160, G.W, 2);
      // a party caminhando
      const ids = this.party.ids;
      ids.forEach((id, i) => {
        const x = G.W / 2 + (i - (ids.length - 1) / 2) * 22;
        G.shadow(b, x, 176, 10);
        G.drawChar(b, id, x, 176, { facing: 'down', frame: Math.floor(T0 * 4 + i) % 2 });
      });
      // logo
      const title = this.project.title.toUpperCase();
      const scale = G.Font.measure(title) * 2 > G.W - 16 ? 1 : 2;
      const grad = [];
      for (let i = 0; i < 7; i++) grad.push(G.mixColor(t.logoTop, t.logoBottom, i / 6));
      const ly = 34 + Math.round(Math.sin(T0 * 1.5) * 2);
      G.Font.draw(b, title, G.W / 2, ly, { scale, color: grad, outline: t.outline, align: 'center' });
      U.text(b, this.project.settings.subtitle || 'uma aventura em grupo', G.W / 2, ly + 20, { align: 'center', color: t.muted });
      // menu
      const items = this.titleItems();
      const mw = 112, mh = 10 + items.length * 12;
      U.window(b, G.W / 2 - mw / 2, 82, mw, mh);
      items.forEach((it, i) => {
        const sel = i === this.titleSel;
        if (sel) U.cursor(b, G.W / 2 - mw / 2 + 8, 88 + i * 12, T0);
        U.text(b, it.label, G.W / 2 - mw / 2 + 20, 88 + i * 12, { color: sel ? t.highlight : t.text });
      });
      const L = (a) => G.Input.label(a);
      U.text(b, `${L('attack')} confirma  ·  ${L('prev')}/${L('next')} ou ${L('wheel')}: trocar`, G.W / 2, 140, { align: 'center', color: t.muted });
      const warn = G.Project.warnings.length;
      if (warn) U.text(b, `! ${warn} aviso(s) no projeto (F12)`, G.W / 2, 183, { align: 'center', color: t.danger });
    },

    drawMenu(b) {
      const U = G.UI, t = G.UITheme, p = this.party;
      G.rect(b, 'rgba(5,6,26,0.55)', 0, 0, G.W, G.H);
      // party
      const n = p.ids.length, rowH = 30, ph = 12 + n * rowH;
      U.window(b, 4, 4, 168, ph);
      p.ids.forEach((id, i) => {
        const c = G.Characters[id], y = 10 + i * rowH, act = i === p.index;
        U.window(b, 10, y, 24, 24, { bands: 3 });
        G.drawChar(b, id, 22, y + 20, { facing: 'down', frame: act ? Math.floor(this.time * 4) % 2 : 0 });
        U.text(b, c.name, 40, y + 2, { color: act ? t.highlight : t.text });
        if (act) G.Font.draw(b, '★', 40 + G.Font.measure(c.name) + 4, y + 2, { color: t.highlight, outline: t.outline });
        U.text(b, c.role || '', 40, y + 13, { color: t.muted });
        U.text(b, c.abilityName, 166, y + 2, { align: 'right' });
        if (i < 4) U.text(b, G.Input.label('slot' + (i + 1)), 166, y + 13, { align: 'right', color: t.muted });
      });
      // vida
      const vy = 8 + ph;
      U.window(b, 4, vy, 168, 20);
      U.text(b, 'Vida', 12, vy + 6, { color: t.muted });
      for (let i = 0; i < Math.ceil(p.maxHp / 2); i++) {
        const v = p.hp - i * 2;
        G.drawHeart(b, 40 + (i % 14) * 8, vy + 6, v >= 2 ? 2 : v === 1 ? 1 : 0);
      }
      // comandos
      const items = this.menuItems(), mh = 10 + items.length * 12;
      U.window(b, 176, 4, 76, mh);
      items.forEach((it, i) => {
        const sel = i === this.menuSel;
        if (sel) U.cursor(b, 181, 10 + i * 12, this.time);
        U.text(b, it.label, 192, 10 + i * 12, { color: sel ? t.highlight : t.text });
      });
      // dinheiro
      U.window(b, 176, 8 + mh, 76, 20);
      G.drawItemIcon(b, G.Items.moeda, 182, 13 + mh);
      U.text(b, String(this.coins), 246, 14 + mh, { align: 'right', color: t.highlight });
      // itens
      const iy = vy + 24, ih = G.H - iy - 4;
      U.window(b, 4, iy, 248, ih);
      U.text(b, 'Itens', 12, iy + 6, { color: t.muted });
      const ids = Object.keys(this.inv).filter((k) => this.inv[k] > 0 && G.Items[k]);
      if (!ids.length) U.text(b, '(nenhum ainda)', 46, iy + 6, { color: t.muted });
      ids.forEach((k, i) => {
        const col = i % 2, row = Math.floor(i / 2), x = 46 + col * 102, y = iy + 5 + row * 12;
        if (y > G.H - 16) return;
        G.drawItemIcon(b, G.Items[k], x, y - 1);
        U.text(b, G.Items[k].name + (this.inv[k] > 1 ? ' ×' + this.inv[k] : ''), x + 13, y + 1);
      });
      U.text(b, this.room.name, 246, iy + ih - 14, { align: 'right', color: t.muted });
    },

    drawControls(b) {
      const U = G.UI, t = G.UITheme, I = G.Input, A = I.ACTIONS, rh = 10, y0 = 20;
      U.window(b, 0, 0, G.W, G.H);
      U.text(b, 'CONTROLES', 10, 6, { color: t.highlight });
      U.text(b, 'teclado', 124, 6, { color: t.muted });
      U.text(b, 'controle', 200, 6, { color: t.muted });
      G.rect(b, t.borderShade, 8, 16, G.W - 16, 1);
      A.forEach((a, i) => {
        const y = y0 + i * rh, sel = i === this.ctlSel, col = sel ? t.highlight : t.text;
        if (sel) U.cursor(b, 5, y, this.time);
        U.text(b, a.label, 14, y, { color: col });
        if (this.ctlCapture === a.id) U.text(b, 'aperte... (Esc cancela)', 124, y, { color: t.good });
        else {
          const short = (txt) => txt.split(' / ').slice(0, 2).join(' / ');
          U.text(b, short(I.labels(a.id, 'key')), 124, y, { color: col });
          U.text(b, short(I.labels(a.id, 'pad')), 200, y, { color: col });
        }
      });
      const ey = y0 + A.length * rh + 1;
      ['Restaurar padrão do jogo', 'Voltar'].forEach((s, k) => {
        const sel = A.length + k === this.ctlSel;
        if (sel) U.cursor(b, 5 + k * 160, ey, this.time);
        U.text(b, s, 14 + k * 160, ey, { color: sel ? t.highlight : t.muted });
      });
    },

    drawBoot(b) {
      const U = G.UI, t = G.UITheme;
      U.bands(b, 0, 0, G.W, G.H, t.skyTop, t.skyBottom, 12);
      if (this.bootMsg) { U.text(b, this.bootMsg, G.W / 2, G.H / 2 - 3, { align: 'center' }); return; }
      const grad = [];
      for (let i = 0; i < 7; i++) grad.push(G.mixColor(t.logoTop, t.logoBottom, i / 6));
      G.Font.draw(b, 'ENGINE', G.W / 2, 26, { scale: 2, color: grad, outline: t.outline, align: 'center' });
      U.text(b, 'engine de aventura em grupo', G.W / 2, 48, { align: 'center', color: t.muted });
      U.window(b, 16, 66, G.W - 32, 66);
      U.text(b, 'Clique aqui para abrir o jogo (.json)', G.W / 2, 76, { align: 'center', color: t.highlight });
      U.text(b, 'ou arraste o arquivo para esta janela.', G.W / 2, 90, { align: 'center' });
      U.text(b, 'O arquivo fica no seu computador:', G.W / 2, 106, { align: 'center', color: t.muted });
      U.text(b, 'nada é enviado pra internet.', G.W / 2, 117, { align: 'center', color: t.muted });
      U.window(b, G.W / 2 - 50, 140, 100, 18);
      U.text(b, 'D: jogar a demo', G.W / 2, 146, { align: 'center' });
      if (this.bootError) G.Font.wrap(this.bootError, G.W - 24).slice(0, 2).forEach((l, i) => U.text(b, l, G.W / 2, 166 + i * 11, { align: 'center', color: t.danger }));
    },
  });

  // ---------- inicialização ----------
  // O site (GitHub Pages) só tem a engine. O jogo vem de:
  //   1) um jogo exportado (engine + jogo embutidos num .html)   2) ?playtest (do editor)
  //   3) ?projeto=<url>   4) ?demo   5) senão, o jogador abre/arrasta o arquivo .json local
  function askForFile() {
    const pick = document.createElement('input');
    pick.type = 'file'; pick.accept = '.json,application/json';
    pick.onchange = () => pick.files[0] && readFile(pick.files[0]);
    game.canvas.onclick = () => { if (game.state === 'boot' && !game.bootMsg) pick.click(); };
    addEventListener('keydown', (e) => { if (game.state === 'boot' && !game.bootMsg && e.code === 'KeyD') loadUrl('exemplos/demo.json'); });
    addEventListener('dragover', (e) => e.preventDefault());
    addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer.files[0];
      if (f) readFile(f);
    });
  }
  function readFile(file) {
    file.text().then((txt) => {
      try { game.bootError = null; game.start(JSON.parse(txt)); }
      catch (e) { game.bootError = 'JSON inválido: ' + e.message; game.state = 'boot'; }
    });
  }
  async function loadUrl(url) {
    game.bootMsg = 'Carregando...';
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      game.bootMsg = null; game.bootError = null;
      game.start(await res.json());
    } catch (e) {
      game.bootMsg = null;
      game.bootError = location.protocol === 'file:'
        ? 'Aberto direto do disco o navegador bloqueia isso: abra o arquivo clicando acima.'
        : `Não consegui carregar "${url}" (${e.message}).`;
    }
  }

  async function boot() {
    game.initCanvas();
    game.bootMsg = null;
    askForFile();
    const emb = window.ENGINE_EMBEDDED || window.TRIO_EMBEDDED; // TRIO_: jogos exportados antes da troca de nome
    if (emb) return game.start(emb);
    const params = new URLSearchParams(location.search);
    if (params.has('playtest')) {
      let raw = await G.Store.get(PLAYTEST_KEY);
      if (!raw) { try { raw = JSON.parse(localStorage.getItem(PLAYTEST_KEY)); } catch (e) { /* segue */ } }
      if (raw) return game.start(raw);
    }
    if (params.get('projeto')) return loadUrl(params.get('projeto'));
    if (params.has('demo')) return loadUrl('exemplos/demo.json');
  }

  G.PLAYTEST_KEY = PLAYTEST_KEY;
  addEventListener('load', boot);
})();
