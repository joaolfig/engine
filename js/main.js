// Loop principal, estados do jogo, câmera de salas, HUD e textos.
(function () {
  const T = G.TILE;
  const PLAYTEST_KEY = 'trio-playtest';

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

    start(raw) {
      try {
        this.project = G.Project.load(raw);
      } catch (e) {
        this.bootError = e.message;
        this.state = 'boot';
        return;
      }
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
      this.particles = [];
      this.trans = null;
      this.state = 'title';
    },

    // ---------- atualização ----------
    update(dt) {
      G.Input.update();
      const I = G.Input;
      this.time += dt;
      if (this.toastT > 0) this.toastT -= dt;
      if (this.shakeT > 0) this.shakeT -= dt;
      if (I.pressed('mute')) { G.Sfx.on = !G.Sfx.on; this.toast(G.Sfx.on ? 'Som ligado' : 'Som desligado'); }

      switch (this.state) {
        case 'boot': return;
        case 'title':
          if (I.pressed('start') || I.pressed('attack')) {
            this.state = 'play';
            G.Sfx.play('swap');
            this.toast(this.room.name, 2);
          }
          break;
        case 'play':
          if (I.pressed('start')) { this.openMenu(); break; }
          this.party.update(dt);
          if (this.state !== 'play') break;
          this.room.update(dt, this);
          this.checkEdges();
          break;
        case 'dialog': {
          const d = this.dialog;
          const before = Math.floor(d.shown);
          d.shown = Math.min(d.text.length, d.shown + dt * 50);
          if (Math.floor(d.shown) !== before && before % 3 === 0) G.Sfx.play('talk');
          if (I.pressed('attack') || I.pressed('start')) {
            if (d.shown < d.text.length) d.shown = d.text.length;
            else { this.dialog = null; this.state = 'play'; }
          }
          break;
        }
        case 'transition': this.updateTransition(dt); break;
        case 'gameover': if (I.pressed('start') || I.pressed('attack')) this.respawn(); break;
        case 'win': if (I.pressed('start')) this.newGame(); break;
        case 'menu': this.updateMenu(); break;
        case 'controls': this.updateControls(); break;
      }
      this.updateParticles(dt);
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

    // ---------- controles (padrão do jogo + ajustes do jogador) ----------
    controlsKey() { return 'trio-controles:' + this.project.id; },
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
        back: I.rawPressed('Escape') || I.pressed('start'),
      };
    },
    menuItems() {
      const items = [{ id: 'resume', label: 'Continuar' }];
      if (this.project.settings.allowRemap) items.push({ id: 'controls', label: 'Controles' });
      items.push({ id: 'sound', label: 'Som: ' + (G.Sfx.on ? 'ligado' : 'desligado') });
      items.push({ id: 'title', label: 'Voltar ao título' });
      return items;
    },
    openMenu() { this.menuSel = 0; this.state = 'menu'; G.Sfx.play('talk'); },
    updateMenu() {
      const n = this.nav(), items = this.menuItems();
      if (n.up) this.menuSel = (this.menuSel + items.length - 1) % items.length;
      if (n.down) this.menuSel = (this.menuSel + 1) % items.length;
      if (n.up || n.down) G.Sfx.play('talk');
      if (n.back) { this.state = 'play'; return; }
      if (!n.ok) return;
      const id = items[this.menuSel].id;
      if (id === 'resume') this.state = 'play';
      if (id === 'controls') { this.ctlSel = 0; this.state = 'controls'; }
      if (id === 'sound') G.Sfx.on = !G.Sfx.on;
      if (id === 'title') this.newGame();
    },
    updateControls() {
      if (this.ctlCapture) return;
      const n = this.nav(), rows = G.Input.ACTIONS.length + 2;
      if (n.up) this.ctlSel = (this.ctlSel + rows - 1) % rows;
      if (n.down) this.ctlSel = (this.ctlSel + 1) % rows;
      if (n.up || n.down) G.Sfx.play('talk');
      if (G.Input.rawPressed('Escape')) { this.state = 'menu'; return; }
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
      } else this.state = 'menu';
    },

    gameOver() { this.state = 'gameover'; G.Sfx.play('gameover'); },
    win() { this.state = 'win'; G.Sfx.play('win'); },
    openDialog(text) { text = G.Input.fill(text); this.dialog = { text, shown: 0 }; this.state = 'dialog'; },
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

    // ---------- desenho ----------
    draw() {
      const b = this.b, c = this.ctx, S = this.S;
      b.imageSmoothingEnabled = false;
      G.rect(b, '#0d0b14', 0, 0, G.W, G.H);

      if (this.state !== 'boot') {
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
      }

      c.imageSmoothingEnabled = false;
      c.drawImage(this.buf, 0, 0, G.W * S, G.H * S);
      this.drawOverlay();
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
      b.restore();
    },

    drawHUD(b) {
      G.rect(b, '#1b1726', 0, 0, G.W, G.HUD);
      G.rect(b, '#2d2640', 0, G.HUD - 1, G.W, 1);
      const p = this.party;
      for (let i = 0; i < Math.ceil(p.maxHp / 2); i++) {
        const v = p.hp - i * 2;
        G.drawHeart(b, 4 + i * 9, 5, v >= 2 ? 2 : v === 1 ? 1 : 0);
      }
      const n = p.ids.length;
      for (let i = 0; i < n; i++) {
        const bx = G.W - 4 - (n - i) * 15, by = 1, act = i === p.index;
        G.rect(b, act ? '#f7d354' : '#4a4360', bx, by, 14, 14);
        G.rect(b, '#14111d', bx + 1, by + 1, 12, 12);
        b.save();
        b.beginPath(); b.rect(bx + 1, by + 1, 12, 12); b.clip();
        G.drawChar(b, p.ids[i], bx + 7, by + 19, { facing: 'down' });
        b.restore();
        if (!act) G.rect(b, 'rgba(20,17,29,0.5)', bx + 1, by + 1, 12, 12);
      }
    },

    font(size) {
      this.ctx.font = `bold ${Math.round(size * this.S)}px "Trebuchet MS", "Segoe UI", sans-serif`;
    },
    text(s, x, y, o) {
      o = o || {};
      const c = this.ctx, S = this.S;
      this.font(o.size || 7);
      c.textAlign = o.align || 'left';
      c.textBaseline = 'middle';
      if (o.shadow !== false) {
        c.fillStyle = 'rgba(0,0,0,0.75)';
        const d = Math.max(1, S * 0.5);
        c.fillText(s, x * S + d, y * S + d);
      }
      c.fillStyle = o.color || '#fff';
      c.fillText(s, x * S, y * S);
    },
    wrap(text, maxW) {
      const c = this.ctx, lines = [];
      for (const para of String(text).split('\n')) {
        let line = '';
        for (const word of para.split(' ')) {
          const t = line ? line + ' ' + word : word;
          if (c.measureText(t).width > maxW && line) { lines.push(line); line = word; } else line = t;
        }
        lines.push(line);
      }
      return lines;
    },
    dim(a) {
      this.ctx.fillStyle = `rgba(8,6,14,${a})`;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    },

    drawOverlay() {
      const c = this.ctx, S = this.S, blink = Math.floor(this.time * 2) % 2 === 0;

      if (this.state === 'boot') {
        if (this.bootMsg) { this.text(this.bootMsg, G.W / 2, G.H / 2, { align: 'center', size: 7 }); return; }
        this.text('PROJETO TRIO', G.W / 2, 46, { align: 'center', size: 16, color: '#f7d354' });
        this.text('engine de aventura em grupo', G.W / 2, 62, { align: 'center', size: 6, color: '#cfc8e8' });
        this.text('Clique aqui para abrir o arquivo do jogo (.json)', G.W / 2, 96, { align: 'center', size: 7 });
        this.text('ou arraste o arquivo para esta janela.', G.W / 2, 108, { align: 'center', size: 6, color: '#cfc8e8' });
        this.text('O arquivo continua no seu computador: nada é enviado.', G.W / 2, 120, { align: 'center', size: 5, color: '#9c95b8' });
        this.text('D: jogar a demo', G.W / 2, 146, { align: 'center', size: 7, color: '#f7d354' });
        if (this.bootError) {
          this.font(6);
          this.wrap(this.bootError, (G.W - 30) * S).slice(0, 2).forEach((l, i) => this.text(l, G.W / 2, 168 + i * 9, { align: 'center', size: 6, color: '#ff7a8a' }));
        }
        return;
      }

      const ch = this.party.char;
      this.text(ch.name.toUpperCase(), 34, 8.5, { size: 7, color: '#f7d354' });
      this.text(G.Input.label('ability') + ': ' + ch.abilityName, 200, 8.5, { size: 5.5, color: '#cfc8e8', align: 'right' });
      this.party.ids.forEach((id, i) => {
        if (i < 4) this.text(String(i + 1), G.W - 4 - (this.party.ids.length - i) * 15 + 12, 13, { size: 4, color: '#cfc8e8' });
      });

      if (this.toastT > 0 && this.toastMsg && this.state !== 'title') {
        c.globalAlpha = Math.min(1, this.toastT * 4);
        this.font(6);
        const w = c.measureText(this.toastMsg).width / S;
        c.fillStyle = 'rgba(20,17,29,0.85)';
        c.fillRect((G.W / 2 - w / 2 - 6) * S, (G.HUD + 5) * S, (w + 12) * S, 12 * S);
        this.text(this.toastMsg, G.W / 2, G.HUD + 11, { align: 'center', size: 6 });
        c.globalAlpha = 1;
      }

      if (this.state === 'dialog') this.drawDialog();

      if (this.state === 'title') {
        this.dim(0.6);
        this.text(this.project.title.toUpperCase(), G.W / 2, 62, { align: 'center', size: 18, color: '#f7d354' });
        this.text('uma aventura em grupo', G.W / 2, 80, { align: 'center', size: 7, color: '#cfc8e8' });
        const L = (a) => G.Input.label(a);
        if (blink) this.text('Pressione ' + L('start'), G.W / 2, 112, { align: 'center', size: 8 });
        this.text(`${L('up')}${L('left')}${L('down')}${L('right')}: mover    ${L('attack')}: atacar e ler    ${L('ability')}: habilidade`, G.W / 2, 160, { align: 'center', size: 5, color: '#cfc8e8' });
        this.text(`${L('prev')}/${L('next')}: trocar personagem    ${L('start')}: pausa e controles`, G.W / 2, 170, { align: 'center', size: 5, color: '#cfc8e8' });
        const warn = G.Project.warnings.length;
        if (warn) this.text(`⚠ ${warn} aviso(s) no projeto — veja o console (F12)`, G.W / 2, 184, { align: 'center', size: 5, color: '#ff9f6b' });
      }
      if (this.state === 'menu') {
        this.dim(0.7);
        this.text('PAUSA', G.W / 2, 50, { align: 'center', size: 12, color: '#f7d354' });
        this.menuItems().forEach((it, i) => {
          const sel = i === this.menuSel;
          this.text((sel ? '▶ ' : '') + it.label, G.W / 2, 80 + i * 14, { align: 'center', size: 7, color: sel ? '#f7d354' : '#ffffff' });
        });
      }
      if (this.state === 'controls') this.drawControls();
      if (this.state === 'gameover') {
        this.dim(0.7);
        this.text('A party desmaiou...', G.W / 2, 80, { align: 'center', size: 12, color: '#ff7a8a' });
        if (blink) this.text('ENTER para tentar de novo', G.W / 2, 110, { align: 'center', size: 7 });
      }
      if (this.state === 'win') {
        this.dim(0.6);
        this.text('Você encontrou o Cristal!', G.W / 2, 78, { align: 'center', size: 12, color: '#bff4ff' });
        this.text('Fim do protótipo. Obrigado por jogar!', G.W / 2, 98, { align: 'center', size: 7 });
        if (blink) this.text('ENTER para recomeçar', G.W / 2, 124, { align: 'center', size: 7 });
      }
    },

    drawControls() {
      this.dim(0.88);
      const I = G.Input, A = I.ACTIONS, y0 = 24, rh = 9.4;
      this.text('CONTROLES', 14, 10, { size: 8, color: '#f7d354' });
      this.text('teclado', 132, 18, { size: 5, color: '#9c95b8' });
      this.text('controle', 200, 18, { size: 5, color: '#9c95b8' });
      A.forEach((a, i) => {
        const y = y0 + i * rh, sel = i === this.ctlSel, col = sel ? '#f7d354' : '#ffffff';
        this.text((sel ? '▶ ' : '  ') + a.label, 10, y, { size: 5.5, color: col });
        if (this.ctlCapture === a.id) {
          this.text('aperte uma tecla ou botão... (Esc cancela)', 132, y, { size: 5, color: '#8fdc9b' });
        } else {
          this.text(I.labels(a.id, 'key'), 132, y, { size: 5.5, color: col });
          this.text(I.labels(a.id, 'pad'), 200, y, { size: 5.5, color: col });
        }
      });
      const extra = ['Restaurar padrão do jogo', 'Voltar'];
      extra.forEach((t, k) => {
        const i = A.length + k, sel = i === this.ctlSel;
        this.text((sel ? '▶ ' : '  ') + t, 10, y0 + i * rh + 3, { size: 5.5, color: sel ? '#f7d354' : '#cfc8e8' });
      });
    },

    drawDialog() {
      const c = this.ctx, S = this.S, d = this.dialog;
      const x = 8, y = G.H - 56, w = G.W - 16, h = 48;
      c.fillStyle = 'rgba(20,17,29,0.94)';
      c.fillRect(x * S, y * S, w * S, h * S);
      c.strokeStyle = '#f7d354';
      c.lineWidth = Math.max(1, S * 0.7);
      c.strokeRect(x * S + S, y * S + S, (w - 2) * S, (h - 2) * S);
      this.font(6.5);
      let left = Math.floor(d.shown);
      this.wrap(d.text, (w - 16) * S).slice(0, 4).forEach((line, i) => {
        const part = line.slice(0, Math.max(0, left));
        left -= line.length + 1;
        this.text(part, x + 8, y + 10 + i * 9.5, { size: 6.5 });
      });
      if (d.shown >= d.text.length && Math.floor(this.time * 3) % 2) this.text('▼', x + w - 10, y + h - 8, { size: 6, color: '#f7d354' });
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

  function boot() {
    game.initCanvas();
    game.bootMsg = null;
    askForFile();
    if (window.TRIO_EMBEDDED) return game.start(window.TRIO_EMBEDDED);
    const params = new URLSearchParams(location.search);
    if (params.has('playtest')) {
      try {
        const raw = JSON.parse(localStorage.getItem(PLAYTEST_KEY));
        if (raw) return game.start(raw);
      } catch (e) { /* segue */ }
    }
    if (params.get('projeto')) return loadUrl(params.get('projeto'));
    if (params.has('demo')) return loadUrl('exemplos/demo.json');
  }

  G.PLAYTEST_KEY = PLAYTEST_KEY;
  addEventListener('load', boot);
})();
