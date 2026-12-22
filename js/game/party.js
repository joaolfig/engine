// A PARTY: um só corpo no mundo (o líder), os outros membros seguem atrás como "trilha".
// Trocar de personagem troca quem é o líder — e com ele, o que dá pra atravessar.
(function () {
  const T = G.TILE;
  const FOOT = 3;          // o sprite desenha o pé um pouco abaixo do centro da hitbox
  const FOLLOW_GAP = 14;   // distância (em pontos de trilha) entre seguidores

  class Party {
    constructor(game, ids, maxHp) {
      this.game = game;
      this.ids = ids.slice();
      this.index = 0;
      this.maxHp = maxHp;
      this.hp = maxHp;
      this.x = 0; this.y = 0; this.w = 10; this.h = 8; this.z = 0;
      this.facing = 'down';
      this.state = 'normal'; // normal | jump | fall
      this.timer = 0;
      this.invuln = 0;
      this.walkT = 0;
      this.moving = false;
      this.attackT = 0;
      this.attackDur = 0.22;
      this.attackBuf = 0; // aperto de ataque guardado (s restantes)
      this.charge = null; // s com a espada erguida (null = não está carregando)
      this.spinT = 0;     // s restantes do giro
      this.carry = null;  // vaso/arbusto erguido
      this.hook = null; this.hop = null;
      this.shield = false;
      this.hitSet = null;
      this.pushT = 0;
      this.jump = null;
      this.knock = null;
      this.cooldown = 0;
      this.trail = [];
      this.entry = { x: 0, y: 0 };
      this.wasWater = false;
    }

    get id() { return this.ids[this.index]; }
    get char() { return G.Characters[this.id]; }
    get dir() { return G.DIR[this.facing]; }
    moverFor(c) { return { swim: !!c.swim, canExit: true }; }
    get mover() { return this.moverFor(this.char); }

    cancelActions() { this.charge = null; this.spinT = 0; this.carry = null; this.hook = null; this.hop = null; this.dash = null; this.attackT = 0; this.attackBuf = 0; this.shield = false; }
    // Força do golpe, contando o Pedaço de Poder
    get power() { return this.char.damage * (this.game.hasPower('poder') ? 2 : 1); }

    place(x, y) {
      this.x = x; this.y = y;
      this.entry = { x, y };
      this.trail = [];
    }

    frontPoint(dist) {
      const d = this.dir;
      return { x: this.x + d.x * dist, y: this.y + d.y * dist };
    }
    frontTile() {
      const f = this.frontPoint(12);
      return { x: Math.floor(f.x / T), y: Math.floor(f.y / T) };
    }
    tileUnder(room) {
      room = room || this.game.room;
      return room.tile(Math.floor(this.x / T), Math.floor(this.y / T));
    }
    onWater(room) { const t = this.tileUnder(room); return !!(t && t.water); }

    update(dt) {
      const g = this.game, room = g.room, I = G.Input;
      this.invuln = Math.max(0, this.invuln - dt);
      this.cooldown = Math.max(0, this.cooldown - dt);
      const ox = this.x, oy = this.y;
      this.shield = false;

      if (this.state === 'hook') { // o gancho manda na posição (veja mecanicas.js)
        if (!this.hook || this.hook.dead) { this.hook = null; this.state = 'normal'; this.checkHazards(); }
        this.recordTrail(ox, oy);
        return;
      }
      if (this.state === 'hop') { // descendo o barranco
        const h = this.hop, k = Math.min(1, (h.t += dt) / h.dur);
        this.x = G.lerp(h.x0, h.x1, k); this.y = G.lerp(h.y0, h.y1, k);
        this.z = 4 * 10 * k * (1 - k);
        if (k >= 1) { this.state = 'normal'; this.hop = null; this.z = 0; G.Sfx.play('land'); this.checkHazards(); }
        this.recordTrail(ox, oy);
        return;
      }

      if (this.state === 'fall') {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'normal';
          this.x = this.entry.x; this.y = this.entry.y;
          this.trail = [];
          this.damage(1, null, true);
        }
        return;
      }

      if (this.state === 'jump') {
        // Pulo de Link's Awakening: dá pra guiar no ar, com a mesma velocidade nos dois eixos
        // (na diagonal NÃO fica mais lento, ao contrário de andar). Parado, sobe e desce no lugar.
        // O pulo guarda o embalo: soltar o direcional não freia, e virar leva alguns quadros (airControl).
        const j = this.jump;
        j.t += dt;
        const ax = G.Input.axisX(), ay = G.Input.axisY();
        if (this.attackT <= 0) this.face(ax, ay);
        this.updateAttack(dt, true); // dá pra golpear no ar sem perder velocidade
        const ac = G.Physics.airControl > 0 ? (j.speed * dt) / G.Physics.airControl : Infinity;
        const toward = (v, t) => (v < t ? Math.min(t, v + ac) : Math.max(t, v - ac));
        if (ax || !G.Physics.airControl) j.vx = toward(j.vx, ax * j.speed);
        if (ay || !G.Physics.airControl) j.vy = toward(j.vy, ay * j.speed);
        G.moveEntity(this, j.vx * dt, j.vy * dt, room, this.mover);
        this.moving = !!(j.vx || j.vy);
        const k = Math.min(1, j.t / j.dur);
        this.z = 4 * j.height * k * (1 - k); // parábola (gravidade constante)
        if (k >= 1) {
          this.state = 'normal'; this.jump = null; this.z = 0;
          G.Sfx.play('land');
          g.burst(this.x, this.y + 2, '#e8dcc0', 5, 30);
          this.checkHazards();
        }
        this.recordTrail(ox, oy);
        return;
      }

      // Troca de personagem
      if (this.attackT <= 0 && this.spinT <= 0 && !this.carry && !this.knock) {
        const n = this.ids.length;
        if (I.pressed('wheel') && n > 1) { this.game.openWheel(); return; }
        if (I.pressed('next')) this.switchTo((this.index + 1) % n);
        else if (I.pressed('prev')) this.switchTo((this.index - 1 + n) % n);
        if (I.pressed('cycle') && this.charge == null && !this.dash) G.Progress.cycle(g);
        for (let i = 0; i < n; i++) if (I.pressed('slot' + (i + 1))) this.switchTo(i);
      }

      // Ataque / interação / habilidade
      // Vira ANTES de atacar: direção + ataque no mesmo quadro golpeia pro lado novo (ordem do LA)
      if (this.attackT <= 0 && this.spinT <= 0 && this.charge == null && !this.knock && !this.dash) this.face(I.axisX(), I.axisY());
      if (!this.updateAttack(dt, false) && !this.knock) {
        if (I.pressed('ability') && this.spinT <= 0) {
          const c = this.char;
          G.Abilities[c.ability].use(g, this, c);
        }
      }
      this.shield = this.char.ability === 'escudo' && I.held('ability') && this.attackT <= 0 && this.spinT <= 0 && this.charge == null;
      if (g.state !== 'play') return;
      if (this.state !== 'normal') { this.recordTrail(ox, oy); return; }

      // Movimento
      if (this.knock) {
        this.knock.t -= dt;
        G.moveEntity(this, this.knock.vx * dt, this.knock.vy * dt, room, this.mover);
        if (this.knock.t <= 0) this.knock = null;
        this.moving = false;
      } else if (this.dash) {
        // Arrancada: vai reto na direção travada; bate na parede e para
        const d = this.dash;
        d.t -= dt;
        for (const s of [-3, 3]) { // as botas quebram cristais e seguem em frente
          const tx = Math.floor((this.x + d.d.x * 11 + d.d.y * s) / T), ty = Math.floor((this.y + d.d.y * 11 + d.d.x * s) / T), tl = room.tile(tx, ty);
          if (tl && tl.smash) { G.removeTile(g, tx, ty, { silent: true }); g.burst(tx * T + 8, ty * T + 8, tl.bits, 14, 70); G.Sfx.play('break'); g.shake(0.15); }
        }
        const res = G.moveEntity(this, d.d.x * d.speed * dt, d.d.y * d.speed * dt, room, this.mover, true);
        this.moving = true; this.walkT += dt * 2;
        if (Math.random() < 0.5) g.particles.push({ x: this.x - d.d.x * 6, y: this.y + 3, vx: -d.d.x * 20, vy: -8, life: 0.25, c: '#e8dcc0', s: 1 });
        for (const e of room.entities) {
          if (e.enemy && !e.dead && !d.hit.has(e) && G.overlap(this, e)) { d.hit.add(e); e.hit(d.damage, this, g); }
        }
        if (res.hitX || res.hitY) { this.dash = null; g.shake(0.12); G.Sfx.play('hit'); this.knock = { vx: -d.d.x * 60, vy: -d.d.y * 60, t: 0.12 }; }
        else if (d.t <= 0) this.dash = null;
      } else {
        const ax = I.axisX(), ay = I.axisY();
        this.moving = this.attackT <= 0 && this.spinT <= 0 && (ax !== 0 || ay !== 0);
        if (this.moving) {
          const c = this.char;
          const P = G.Physics;
          let sp = (c.speed || P.walkSpeed) * (ax && ay ? P.diagonal : 1);
          if (g.hasPower('poder')) sp *= 1.25; // LA: 20/16
          if (this.onWater()) sp *= c.swimSpeed != null ? c.swimSpeed : P.swimSpeed;
          const res = G.moveEntity(this, ax * sp * dt, ay * sp * dt, room, this.mover, true);
          this.walkT += dt;

          if (this.tryHop(ax, ay, dt)) { this.recordTrail(ox, oy); return; }

          // Empurrar: precisa da trait "empurrar" e andar reto contra o bloco por um instante.
          const hit = res.hitX || res.hitY;
          if (c.canPush && hit && hit.pushable && (ax === 0 || ay === 0)) {
            this.pushT += dt;
            if (this.pushT > G.Physics.pushDelay) { hit.tryPush(this.dir, g); this.pushT = 0; }
          } else this.pushT = 0;
        } else this.pushT = 0;
      }

      this.checkHazards();
      this.recordTrail(ox, oy);
    }

    checkHazards() {
      if (this.state !== 'normal') return;
      const t = this.tileUnder();
      if (t && t.pit) {
        this.state = 'fall'; this.timer = G.Physics.fallTime; this.cancelActions(); this.knock = null;
        G.Sfx.play('fall');
        return;
      }
      this.pitPull();
      const w = !!(t && t.water);
      if (w !== this.wasWater) {
        this.game.burst(this.x, this.y - 2, '#d6f0ff', 8, 40);
        if (w) G.Sfx.play('splash');
        this.wasWater = w;
      }
    }

    // Como em Link's Awakening: encostar o pé na borda de um buraco puxa pra dentro.
    // Andando (60 px/s) dá pra escapar do puxão (30 px/s); parado, você cai.
    pitPull() {
      const pull = G.Physics.pitPull;
      if (!pull) return;
      const room = this.game.room, dt = 1 / 60;
      const l = Math.floor((this.x - this.w / 2) / T), r = Math.floor((this.x + this.w / 2 - 0.01) / T);
      const tp = Math.floor((this.y - this.h / 2) / T), b = Math.floor((this.y + this.h / 2 - 0.01) / T);
      let best = null;
      for (let ty = tp; ty <= b; ty++) for (let tx = l; tx <= r; tx++) {
        const t = room.tile(tx, ty);
        if (t && t.pit) {
          const cx = tx * T + T / 2, cy = ty * T + T / 2, d = Math.hypot(cx - this.x, cy - this.y);
          if (!best || d < best.d) best = { cx, cy, d };
        }
      }
      if (!best || best.d < 0.5) return;
      const k = Math.min(1, (pull * dt) / best.d);
      G.moveEntity(this, (best.cx - this.x) * k, (best.cy - this.y) * k, room, this.mover);
    }

    recordTrail(ox, oy) {
      if (Math.abs(this.x - ox) + Math.abs(this.y - oy) > 0.01) {
        this.trail.unshift({ x: this.x, y: this.y, f: this.facing });
        if (this.trail.length > 80) this.trail.length = 80;
      }
    }

    switchTo(i) {
      if (i === this.index || i < 0 || i >= this.ids.length) return;
      if (this.state !== 'normal' || this.attackT > 0) return;
      const nc = G.Characters[this.ids[i]];
      if (G.collides(this.game.room, this.x, this.y, this.w, this.h, this.moverFor(nc), this)) {
        this.game.toast(this.onWater() ? nc.name + ' não sabe nadar!' : nc.name + ' não cabe aqui!');
        G.Sfx.play('error');
        return;
      }
      this.index = i;
      this.pushT = 0; this.dash = null; this.charge = null;
      this.game.burst(this.x, this.y - 8, '#ffffff', 10, 50);
      G.Sfx.play('swap');
      this.game.toast(nc.name + ' — ' + nc.role, 1.1);
    }

    // Vira o personagem. Na diagonal mantém o lado atual se ele já for um dos dois apertados.
    face(ax, ay) {
      if (!ax && !ay) return;
      const fx = ax < 0 ? 'left' : 'right', fy = ay < 0 ? 'up' : 'down';
      if (!ay) this.facing = fx;
      else if (!ax) this.facing = fy;
      else if (this.facing !== fx && this.facing !== fy) this.facing = fx;
    }

    // Avança o golpe e lê o botão. Retorna true se há (ou começou) um golpe ou interação neste quadro.
    updateAttack(dt, air) {
      const P = G.Physics, press = G.Input.pressed('attack');
      this.attackBuf = Math.max(0, this.attackBuf - dt);
      if (this.carry) { // com algo nas mãos, qualquer botão de ação arremessa
        if (!press && !G.Input.pressed('ability')) return false;
        this.game.room.entities.push(new G.Thrown(this, this.carry));
        this.carry = null;
        G.Sfx.play('swing');
        return true;
      }
      if (this.spinT > 0) { this.spinT -= dt; this.spinHits(); return true; }
      if (this.attackT > 0) {
        this.attackT -= dt;
        this.attackHits();
        if (press) this.attackBuf = P.inputBuffer;
        // Como em LA, apertar de novo no meio do golpe já emenda o próximo
        const can = this.attackDur - this.attackT >= P.attackCancel - 1e-6;
        if ((press || this.attackBuf > 0) && can) this.startAttack();
        // Continuou segurando depois do golpe: fica com a espada erguida, carregando o giro
        else if (this.attackT <= 0 && !air && P.chargeTime > 0 && this.canCharge && G.Input.held('attack')) this.charge = 0;
        return true;
      }
      if (this.charge != null) {
        if (G.Input.held('attack')) { this.updateCharge(dt); return !air && G.Input.pressed('ability'); }
        const full = this.charge >= P.chargeTime;
        this.charge = null;
        if (full && !air) { this.spinT = P.spinTime; this.hitSet = new Set(); G.Sfx.play('spin'); return true; }
      }
      if (this.knock) { if (press) this.attackBuf = P.inputBuffer; return false; }
      if (press) {
        if (air || !this.tryInteract()) this.startAttack();
        return true;
      }
      if (this.attackBuf > 0) { this.startAttack(); return true; }
      return false;
    }

    startAttack(short) {
      if (!short && this.game.noSword) { this.attackBuf = 0; return; } // ainda não achou a espada
      this.attackBuf = 0; this.charge = null; this.canCharge = !short;
      if (!short && (this.char.traits || []).includes('raio') && this.hp >= this.maxHp) {
        const d = this.dir;
        this.game.room.entities.push(new G.Shot(this.x + d.x * 12, this.y + d.y * 12, d, { speed: 240, range: 1, damage: this.power, beam: true }));
      }
      this.attackDur = short ? 0.15 : G.Physics.attackTime;
      this.attackT = this.attackDur;
      this.hitSet = new Set();
      if (!short) G.Sfx.play('swing');
    }

    attackBox() {
      const d = this.dir;
      return { x: this.x + d.x * 12, y: this.y - 5 + d.y * 12, w: d.x ? 14 : 18, h: d.y ? 14 : 18 };
    }

    attackHits() {
      const box = this.attackBox();
      for (const e of this.game.room.entities) {
        if (e.enemy && !e.dead && !this.hitSet.has(e) && G.overlap(box, e)) {
          this.hitSet.add(e);
          e.hit(this.power, this, this.game);
        }
      }
      G.cutTiles(this.game, { x: box.x, y: box.y + 3, w: box.w - 4, h: box.h - 4 });
    }

    // Espada erguida: carrega o giro e espeta quem encostar na ponta
    updateCharge(dt) {
      const full = G.Physics.chargeTime, was = this.charge, d = this.dir;
      this.charge = Math.min(full, this.charge + dt);
      if (was < full && this.charge >= full) G.Sfx.play('charged');
      const tip = { x: this.x + d.x * 13, y: this.y + d.y * 13, w: 8, h: 8 };
      for (const e of this.game.room.entities) if (e.enemy && !e.dead && G.overlap(tip, e)) e.hit(this.power, this, this.game);
    }

    // Giro: acerta em volta com o dobro da força
    spinHits() {
      const box = { x: this.x, y: this.y - 2, w: 42, h: 42 };
      for (const e of this.game.room.entities) {
        if (e.enemy && !e.dead && !this.hitSet.has(e) && G.overlap(box, e)) { this.hitSet.add(e); e.hit(this.power * 2, this, this.game); }
      }
      G.cutTiles(this.game, box);
    }

    // Barranco: andar contra ele no sentido da descida pula por cima (só desce, não sobe)
    tryHop(ax, ay, dt) {
      const f = this.frontTile(), t = this.game.room.tile(f.x, f.y), d = this.dir;
      if (!t || t.ledge !== this.facing || ax !== d.x || ay !== d.y) { this.hopT = 0; return false; }
      this.hopT = (this.hopT || 0) + dt;
      if (this.hopT < 0.13) return false;
      const x1 = this.x + d.x * 28, y1 = this.y + d.y * 28;
      if (x1 < 0 || y1 < 0 || x1 > G.W || y1 > G.RH || G.collides(this.game.room, x1, y1, this.w, this.h, this.mover, this)) return false;
      this.hopT = 0; this.charge = null; this.attackT = 0;
      this.state = 'hop';
      this.hop = { x0: this.x, y0: this.y, x1, y1, t: 0, dur: 0.4 };
      G.Sfx.play('jump');
      return true;
    }

    tryInteract() {
      const room = this.game.room;
      const f = this.frontTile();
      const t = room.tile(f.x, f.y);
      if (t && t.sign) {
        this.game.openDialog(room.signText[f.x + ',' + f.y] || '...');
        return true;
      }
      if (t && t.locked) { this.game.tryUnlock(f.x, f.y, t); return true; }
      const fp = this.frontPoint(10);
      for (const e of room.entities) {
        if (e.interact && !e.hidden && G.dist(e, fp) < 12) { e.interact(this.game); return true; }
      }
      return false;
    }

    startJump(airSpeed, duration, height) {
      if (this.state !== 'normal' || this.attackT > 0) return;
      this.state = 'jump';
      const speed = (this.char.speed || G.Physics.walkSpeed) * airSpeed;
      const ax = G.Input.axisX(), ay = G.Input.axisY(), k = ax && ay ? G.Physics.diagonal : 1;
      this.jump = { speed, vx: ax * speed * k, vy: ay * speed * k, t: 0, dur: duration, height };
      G.Sfx.play('jump');
    }

    damage(n, from, force) {
      const g = this.game;
      if (!force && (this.invuln > 0 || this.state === 'fall')) return;
      // Escudo: segura o que vem de frente e empurra o inimigo pra trás
      if (!force && from && this.shield) {
        const dx = from.x - this.x, dy = from.y - this.y, d = Math.hypot(dx, dy) || 1;
        if ((dx * this.dir.x + dy * this.dir.y) / d > 0.6) {
          G.Sfx.play('block');
          g.burst(this.x + this.dir.x * 9, this.y - 5 + this.dir.y * 9, '#ffffff', 4, 40);
          if (from.enemy) { from.hurtT = 0.12; from.kb = { x: this.dir.x * 130, y: this.dir.y * 130 }; }
          return;
        }
      }
      if (!force) {
        g.cleanKills = 0;
        if (g.hasPower('bolota')) n = Math.floor(n / 2);
        if (g.power && ++g.power.hits >= G.Physics.powerHits) { g.power = null; g.toast('O poder acabou.', 1.2); }
      }
      this.charge = null; this.spinT = 0; this.carry = null;
      this.hp = Math.max(0, this.hp - n);
      this.invuln = G.Physics.invulnTime;
      G.Sfx.play('hurt');
      g.shake(0.15);
      if (from && this.state === 'normal') {
        const a = Math.atan2(this.y - from.y, this.x - from.x);
        const P = G.Physics;
        this.knock = { vx: Math.cos(a) * P.knockbackSpeed, vy: Math.sin(a) * P.knockbackSpeed, t: P.knockbackTime };
      }
      if (this.hp <= 0) g.gameOver();
    }

    // ---------- desenho ----------
    collectDrawables(list, room) {
      let k = 0;
      for (let i = 0; i < this.ids.length; i++) {
        if (i === this.index) continue;
        k++;
        const pt = this.trail[Math.min(k * FOLLOW_GAP, this.trail.length - 1)] || { x: this.x, y: this.y, f: this.facing };
        const id = this.ids[i];
        const t = room.tile(Math.floor(pt.x / T), Math.floor(pt.y / T));
        const frame = this.moving ? Math.floor(this.walkT * 8 + k) % 4 : 0;
        list.push({
          y: pt.y - 0.01 * k,
          draw: (b) => {
            const swim = !!(t && t.water);
            const z = t && t.pit ? 6 : 0;
            if (!swim) G.shadow(b, pt.x, pt.y + FOOT, 10);
            G.drawChar(b, id, pt.x, pt.y + FOOT, { facing: pt.f, frame, z, swim, pose: swim ? 'swim' : this.moving ? 'walk' : 'idle' });
            if (swim) G.ripple(b, pt.x, pt.y + FOOT, this.game.time);
          },
        });
      }
      list.push({ y: this.y, draw: (b) => this.drawLeader(b, room) });
    }

    // Pose do desenho (characters.js): o que o líder está fazendo agora.
    pose(swim) {
      const moving = this.moving;
      if (this.spinT > 0) return { pose: 'spin', p: 1 };
      if (this.attackT > 0) return { pose: 'attack', p: 1 - this.attackT / this.attackDur };
      if (this.charge != null) return { pose: 'charge', p: 1, moving };
      if (this.carry) return { pose: 'carry', moving };
      if (this.z > 0) return { pose: 'jump' };
      if (swim) return { pose: 'swim' };
      if (this.shield) return { pose: 'shield', moving };
      if (this.pushT > 0) return { pose: 'push' };
      return { pose: moving ? 'walk' : 'idle' };
    }

    drawLeader(b, room) {
      const y = this.y + FOOT;
      if (this.state === 'fall') {
        G.drawChar(b, this.id, this.x, y, { facing: this.facing, scale: Math.max(0, this.timer / G.Physics.fallTime) });
        return;
      }
      if (this.invuln > 0 && Math.floor(this.invuln * 20) % 2 === 0) return;
      const swim = this.state === 'normal' && this.onWater(room);
      if (!swim) G.shadow(b, this.x, y, this.z > 0 ? 8 : 10);
      const up = this.facing === 'up';
      if (this.game.power) { // aura do poder ativo
        b.globalAlpha = 0.35 + 0.2 * Math.sin(this.game.time * 10);
        const c = this.game.power.kind === 'poder' ? '#ff5a4a' : '#5fa8ff', ax = Math.round(this.x), ay = Math.round(y - this.z);
        G.rect(b, c, ax - 7, ay - 17, 14, 16); G.rect(b, c, ax - 5, ay - 19, 10, 20);
        b.globalAlpha = 1;
      }
      if (up) this.drawGear(b);
      if (this.attackT > 0 && up) this.drawSlash(b);
      G.drawChar(b, this.id, this.x, y, {
        facing: this.facing,
        frame: this.moving || this.pushT > 0 ? Math.floor(this.walkT * 8) % 4 : 0,
        z: this.z, swim, ...this.pose(swim),
      });
      if (swim) G.ripple(b, this.x, y, this.game.time);
      if (this.attackT > 0 && !up) this.drawSlash(b);
      if (!up) this.drawGear(b);
      if (this.spinT > 0) this.drawBlade(b, Math.atan2(this.dir.y, this.dir.x) + (1 - this.spinT / G.Physics.spinTime) * Math.PI * 2, 6);
      if (this.carry) G.drawCarried(b, this.carry.kind, this.x, this.y - 12 - this.z);
    }

    // Espada erguida (carregando) e escudo
    drawGear(b) {
      const d = this.dir;
      if (this.charge != null) {
        this.drawBlade(b, Math.atan2(d.y, d.x), 0);
        if (this.charge >= G.Physics.chargeTime && Math.floor(this.game.time * 12) % 2) {
          G.rect(b, '#ffffff', Math.round(this.x + d.x * 15) - 2, Math.round(this.y - 4 + d.y * 15) - 2, 4, 4);
        }
      }
      if (this.shield) {
        const x = Math.round(this.x + d.x * 7), y = Math.round(this.y - 4 + d.y * 6), w = d.x ? 3 : 9;
        G.rect(b, '#2a3a6a', x - (w >> 1) - 1, y - 5, w + 2, 10);
        G.rect(b, '#5a8ae0', x - (w >> 1), y - 4, w, 8);
        G.rect(b, '#ffd86b', x - (d.x ? 0 : 1), y - 2, d.x ? 1 : 3, 4);
      }
    }

    drawBlade(b, a, extra) {
      b.save();
      b.translate(Math.round(this.x), Math.round(this.y - 4 - this.z));
      b.rotate(a);
      G.rect(b, this.char.look.weapon || '#e6edf3', 4, -1, 11 + extra, 3);
      G.rect(b, '#ffffff', 5, -1, 9 + extra, 1);
      b.restore();
    }

    drawSlash(b) {
      const p = 1 - this.attackT / this.attackDur;
      const d = this.dir;
      const a = Math.atan2(d.y, d.x) + (p - 0.5) * 2.2;
      b.save();
      b.translate(Math.round(this.x), Math.round(this.y - 4 - this.z));
      b.rotate(a);
      G.rect(b, this.char.look.weapon || '#e6edf3', 4, -1, 11, 3);
      G.rect(b, '#ffffff', 5, -1, 9, 1);
      b.restore();
    }
  }

  G.Party = Party;
})();
