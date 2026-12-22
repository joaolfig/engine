// MECÂNICAS DE LINK'S AWAKENING: habilidades, tiles e objetos.
//   Habilidades: levantar, gancho, bomba, escudo, arco, bumerangue   |  Traço: raio
//   Tiles: arbusto "}", grama alta "'", vaso "/", estaca "`", barranco "\"
//   O giro carregado, a queda do barranco e os poderes temporários ficam em party.js e main.js.
// Velocidades tiradas do código do original (1 px/quadro = 60 px/s).
(function () {
  const T = G.TILE, R = G.rect, H = G.hash, K = G.TileKit;

  // ---------------- Tiles ----------------
  function bush(b, x, y, tx, ty, room, time) {
    K.base(b, x, y, tx, ty, room, time);
    const s = K.sway(time || 0, x, y);
    R(b, 'rgba(16,24,48,0.3)', x + 1, y + 12, 14, 3);
    R(b, '#143d20', x + 1, y + 4, 14, 10); R(b, '#143d20', x + 3, y + 2, 10, 13);
    R(b, '#2f7a3c', x + 2, y + 4, 12, 8); R(b, '#2f7a3c', x + 4, y + 3, 8, 10);
    R(b, '#46a04f', x + 3 + s, y + 4, 5, 4); R(b, '#46a04f', x + 9 + s, y + 6, 4, 3);
    R(b, '#6cc060', x + 4 + s, y + 4, 3, 1); R(b, '#6cc060', x + 10 + s, y + 6, 2, 1);
    R(b, '#205a2b', x + 6, y + 10, 5, 2);
  }
  function tallGrass(b, x, y, tx, ty, room, time) {
    G.GroundDraw.grass(b, x, y, tx, ty, room, time);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
      const gx = x + i * 4 + (r % 2) * 2, gy = y + 2 + r * 5, s = K.sway(time || 0, gx, gy);
      R(b, '#2c6a3c', gx, gy, 3, 4); R(b, '#7cc456', gx + s, gy - 1, 1, 3); R(b, '#a6dc6a', gx + 2 + s, gy, 1, 2);
    }
  }
  function potArt(b, x, y) {
    R(b, '#4a2414', x + 3, y + 3, 10, 12); R(b, '#4a2414', x + 2, y + 6, 12, 7);
    R(b, '#b0603a', x + 4, y + 5, 8, 9); R(b, '#b0603a', x + 3, y + 7, 10, 5);
    R(b, '#d88a58', x + 4, y + 6, 3, 5); R(b, '#f0b080', x + 4, y + 6, 1, 3);
    R(b, '#d88a58', x + 4, y + 3, 8, 2); R(b, '#2a1410', x + 5, y + 4, 6, 1);
  }
  function pot(b, x, y, tx, ty, room, time) {
    K.base(b, x, y, tx, ty, room, time);
    R(b, 'rgba(16,24,48,0.3)', x + 2, y + 13, 13, 3);
    potArt(b, x, y);
  }
  function post(b, x, y, tx, ty, room, time) {
    K.base(b, x, y, tx, ty, room, time);
    R(b, 'rgba(16,24,48,0.3)', x + 3, y + 13, 12, 3);
    R(b, '#3a2414', x + 4, y + 3, 8, 12); R(b, '#8a5a30', x + 5, y + 4, 6, 10); R(b, '#b98046', x + 5, y + 4, 2, 10);
    R(b, '#5e6478', x + 3, y + 6, 10, 3); R(b, '#d8dde8', x + 3, y + 6, 10, 1);
    R(b, '#ffd86b', x + 7, y + 2, 2, 2);
  }
  function ledge(b, x, y, tx, ty, room, time) {
    K.base(b, x, y, tx, ty, room, time);
    R(b, '#3f8a45', x, y + 5, T, 3);
    for (let i = 0; i < T; i += 2) R(b, '#7cc456', x + i, y + 4 + Math.floor(H(tx, ty, i) * 2), 1, 2);
    R(b, '#6a5040', x, y + 8, T, 6); R(b, '#8a6a50', x, y + 8, T, 1); R(b, '#4a3428', x, y + 13, T, 2);
    for (let i = 0; i < 3; i++) R(b, '#4a3428', x + 2 + Math.floor(H(tx, ty, i + 9) * 12), y + 9, 1, 3);
  }

  const LEAVES = [{ item: 'coracao', chance: 0.08 }, { item: 'moeda', chance: 0.12 }];
  // cut: a espada corta | lift: dá pra levantar | hook: o gancho prende | ledge: pula pra esse lado
  // drops: o que pode cair | regrow: volta quando a party sai da sala e entra de novo
  Object.assign(G.Tiles, {
    '}': { name: 'Arbusto (corta / levanta)', solid: true, tall: false, cut: true, lift: 'bush', regrow: true, drops: LEAVES, bits: '#46a04f', draw: bush },
    "'": { name: 'Grama alta (corta)', cut: true, regrow: true, drops: LEAVES, bits: '#7cc456', draw: tallGrass },
    '/': { name: 'Vaso (levanta)', solid: true, tall: false, lift: 'pot', regrow: true, drops: [{ item: 'coracao', chance: 0.2 }, { item: 'moeda', chance: 0.2 }], bits: '#d88a58', draw: pot },
    '`': { name: 'Estaca do gancho', solid: true, tall: false, hook: true, draw: post },
    '\\': { name: 'Barranco (pula pra baixo)', solid: true, tall: false, ledge: 'down', draw: ledge },
  });

  // Tira um tile do mapa (cortado, levantado, explodido). Guarda pra ele crescer de novo.
  G.removeTile = function (g, tx, ty, o) {
    o = o || {};
    const room = g.room, i = ty * G.COLS + tx, ch = room.grid[i], t = G.Tiles[ch];
    if (t.regrow) (room.regrow = room.regrow || {})[i] = ch;
    room.setTile(tx, ty, t.breaksTo || G.floorNear(room, tx, ty));
    if (!o.silent) { g.burst(tx * T + 8, ty * T + 8, t.bits || '#9d9cb3', 9, 55); G.Sfx.play('cut'); }
    if (t.drops) {
      const d = G.rollDrop(t.drops);
      if (d && G.Items[d.item]) room.entities.push(new G.Pickup(tx * T + 8, ty * T + 8, d.item, d.amount, true));
    }
  };
  // Corta tudo que é cortável dentro de uma caixa.
  G.cutTiles = function (g, box) {
    const l = Math.floor((box.x - box.w / 2) / T), r = Math.floor((box.x + box.w / 2 - 0.01) / T);
    const t = Math.floor((box.y - box.h / 2) / T), b = Math.floor((box.y + box.h / 2 - 0.01) / T);
    for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) {
      const tl = g.room.tile(tx, ty);
      if (tl && tl.cut) G.removeTile(g, tx, ty);
    }
  };
  // Chamado quando a party entra na sala. Nas bordas não cresce, pra nunca prender quem chega.
  G.regrowTiles = function (room) {
    for (const i in room.regrow || {}) {
      const x = i % G.COLS, y = Math.floor(i / G.COLS);
      if (x > 0 && y > 0 && x < G.COLS - 1 && y < G.ROWS - 1) { room.grid[i] = room.regrow[i]; delete room.regrow[i]; }
    }
  };

  const enemyHit = (g, box, fn) => {
    for (const e of g.room.entities) if (e.enemy && !e.dead && G.overlap(box, e) && fn(e) !== false) return e;
    return null;
  };
  const grabbable = (g, box) => g.room.entities.find((e) => e instanceof G.Pickup && !e.dead && !e.held && G.overlap(box, e));

  // ---------------- Flecha e raio da espada ----------------
  class Shot {
    constructor(x, y, d, k) {
      Object.assign(this, { x, y, d, w: 6, h: 6, life: k.range, damage: k.damage, speed: k.speed, beam: k.beam, transient: true });
      if (k.beam) this.light = { r: 20, color: '#9fe0ff', k: 0.7 };
    }
    update(dt, g) {
      this.life -= dt;
      const r = G.moveEntity(this, this.d.x * this.speed * dt, this.d.y * this.speed * dt, g.room, { flying: true });
      if (enemyHit(g, this, (e) => { e.hit(this.damage, this, g); }) || r.hitX || r.hitY || this.life <= 0) {
        this.dead = true;
        g.burst(this.x, this.y - 5, this.beam ? '#bff4ff' : '#d9c4a5', 5, 40);
      }
    }
    draw(b) {
      const x = Math.round(this.x), y = Math.round(this.y - 5), v = !!this.d.y;
      if (this.beam) {
        R(b, '#7fd8ff', x - (v ? 3 : 5), y - (v ? 5 : 3), v ? 6 : 10, v ? 10 : 6);
        R(b, '#ffffff', x - (v ? 1 : 4), y - (v ? 4 : 1), v ? 2 : 8, v ? 8 : 2);
        return;
      }
      G.shadow(b, x, this.y + 3, 6);
      R(b, '#8a5a30', x - (v ? 1 : 6), y - (v ? 6 : 1), v ? 2 : 12, v ? 12 : 2);
      R(b, '#e6edf3', x + this.d.x * 6 - 1, y + this.d.y * 6 - 1, 3, 3);
      R(b, '#d84a4a', x - this.d.x * 6 - 1, y - this.d.y * 6 - 1, 3, 3);
    }
  }

  // ---------------- Bumerangue ----------------
  class Boomerang {
    constructor(x, y, d, k) {
      Object.assign(this, { x, y, w: 10, h: 10, vx: d.x * k.speed, vy: d.y * k.speed, k, t: 0, back: false, hit: new Set(), transient: true });
    }
    update(dt, g) {
      const p = g.party;
      this.t += dt;
      if (!this.back) {
        const r = G.moveEntity(this, this.vx * dt, this.vy * dt, g.room, { flying: true });
        G.cutTiles(g, { x: this.x + Math.sign(this.vx) * 5, y: this.y + Math.sign(this.vy) * 5, w: 8, h: 8 });
        if (r.hitX || r.hitY || this.t >= this.k.range) { this.back = true; this.hit.clear(); }
      } else {
        const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1, s = this.k.speed * 1.25 * dt;
        this.x += (dx / d) * Math.min(s, d); this.y += (dy / d) * Math.min(s, d);
        if (d < 8 || this.t > 6) this.dead = true;
      }
      enemyHit(g, this, (e) => {
        if (!this.hit.has(e)) { this.hit.add(e); e.hit(this.k.damage, this, g); e.stunT = Math.max(e.stunT || 0, this.k.stun); }
        return false;
      });
      const it = grabbable(g, this);
      if (it) { it.held = this; this.back = true; }
    }
    draw(b) {
      const x = Math.round(this.x), y = Math.round(this.y - 6);
      G.shadow(b, x, this.y + 3, 8);
      b.save(); b.translate(x, y); b.rotate(Math.floor(this.t * 16) * (Math.PI / 4));
      R(b, '#7a4a08', -5, -5, 4, 10); R(b, '#7a4a08', -5, -5, 10, 4); R(b, '#ffd86b', -4, -4, 2, 8); R(b, '#ffd86b', -4, -4, 8, 2);
      b.restore();
    }
  }

  // ---------------- Gancho (Hookshot) ----------------
  class Hook {
    constructor(p, d, k) {
      Object.assign(this, { x: p.x + d.x * 8, y: p.y + d.y * 8, w: 6, h: 6, d, k, p, t: 0, mode: 'vai', transient: true });
    }
    end() { this.dead = true; if (this.p.hook === this) this.p.hook = null; }
    update(dt, g) {
      const p = this.p, d = this.d, s = this.k.speed * dt;
      if (p.hook !== this || p.state !== 'hook') return this.end();
      this.t += dt;
      if (this.mode === 'vai') {
        const r = G.moveEntity(this, d.x * s, d.y * s, g.room, { flying: true });
        const e = enemyHit(g, this, (en) => { en.hit(this.k.damage, p, g); en.stunT = Math.max(en.stunT || 0, this.k.stun); });
        const it = grabbable(g, this);
        if (it) it.held = this;
        if (r.hitX || r.hitY) {
          const t = g.room.tile(Math.floor((this.x + d.x * 6) / T), Math.floor((this.y + d.y * 6) / T));
          if (t && t.hook) { this.mode = 'puxa'; G.Sfx.play('hit'); return; }
          G.Sfx.play('block');
        }
        if (e || it || r.hitX || r.hitY || this.t > this.k.range) this.mode = 'volta';
      } else if (this.mode === 'volta') {
        const q = Math.hypot(p.x - this.x, p.y - this.y);
        this.x -= d.x * Math.min(q, s * 1.5); this.y -= d.y * Math.min(q, s * 1.5);
        if (q < 10) this.end();
      } else { // puxa a party por cima de buraco e água
        const r = G.moveEntity(p, d.x * s, d.y * s, g.room, { swim: true });
        if (r.hitX || r.hitY || Math.hypot(p.x - this.x, p.y - this.y) < 8) this.end();
      }
    }
    draw(b) {
      const n = Math.max(1, Math.floor(Math.hypot(this.x - this.p.x, this.y - this.p.y) / 6));
      for (let i = 1; i < n; i++) {
        const x = Math.round(G.lerp(this.p.x, this.x, i / n)), y = Math.round(G.lerp(this.p.y, this.y, i / n) - 5);
        R(b, '#3a3654', x - 2, y - 2, 4, 4); R(b, '#d8dde8', x - 1, y - 1, 2, 2);
      }
      const x = Math.round(this.x), y = Math.round(this.y - 5);
      R(b, '#3a3654', x - 4, y - 4, 8, 8); R(b, '#ffd86b', x - 3, y - 3, 6, 6); R(b, '#fff3b0', x - 3, y - 3, 3, 1);
    }
  }

  // ---------------- Bomba ----------------
  class Bomb {
    constructor(x, y, k) { Object.assign(this, { x, y, w: 10, h: 10, k, t: k.fuse, boom: 0, transient: true }); }
    update(dt, g) {
      if (this.boom > 0) { this.boom -= dt; if (this.boom <= 0) this.dead = true; return; }
      this.t -= dt;
      if (this.t <= 0) G.explode(g, this);
    }
    draw(b) {
      const x = Math.round(this.x), y = Math.round(this.y - 3);
      if (this.boom > 0) {
        const q = 1 - this.boom / 0.4, r = this.k.radius * (0.5 + 0.5 * q);
        for (let i = 0; i < 9; i++) {
          const a = i * 0.7 + 0.3, d = i ? r * 0.65 : 0, s = Math.round((1 - q) * 7) + 3;
          const px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d);
          R(b, q < 0.5 ? '#ff9a2a' : '#8a6f6a', px - s, py - s, s * 2, s * 2);
          if (q < 0.6) R(b, '#fff3b0', px - (s >> 1), py - (s >> 1), s, s);
        }
        return;
      }
      const hot = this.t < 0.8 && Math.floor(this.t * 14) % 2;
      G.shadow(b, x, this.y + 4, 9);
      R(b, '#101428', x - 4, y - 5, 8, 10); R(b, '#101428', x - 5, y - 4, 10, 8);
      R(b, hot ? '#e8481c' : '#3a4a8a', x - 4, y - 4, 8, 8); R(b, hot ? '#ffb080' : '#8a9ad8', x - 3, y - 3, 2, 2);
      R(b, '#c48d52', x, y - 8, 1, 3); R(b, Math.floor(this.t * 12) % 2 ? '#ffe46a' : '#ff9a2a', x, y - 9, 2, 2);
    }
  }
  G.explode = function (g, bomb) {
    const rad = bomb.k.radius, c = { x: bomb.x, y: bomb.y };
    bomb.boom = 0.4; bomb.light = { r: rad * 2.5, color: '#ffa040' };
    G.Sfx.play('explode'); g.shake(0.3);
    for (const e of g.room.entities) if (e.enemy && !e.dead && G.dist(e, c) < rad + 6) e.hit(bomb.k.damage, bomb, g);
    for (let ty = Math.floor((c.y - rad) / T); ty <= Math.floor((c.y + rad) / T); ty++) {
      for (let tx = Math.floor((c.x - rad) / T); tx <= Math.floor((c.x + rad) / T); tx++) {
        const t = g.room.tile(tx, ty);
        if (t && (t.breakable || t.cut || t.lift) && Math.hypot(tx * T + 8 - c.x, ty * T + 8 - c.y) < rad + 8) G.removeTile(g, tx, ty);
      }
    }
    const p = g.party;
    if (p.z < 8 && G.dist(p, c) < rad) p.damage(bomb.k.selfDamage, bomb);
  };

  // ---------------- Objeto arremessado (vaso, arbusto) ----------------
  G.drawCarried = (b, kind, x, y) => { const bx = Math.round(x) - 8, by = Math.round(y) - 14; if (kind === 'pot') potArt(b, bx, by); else {
    R(b, '#143d20', bx + 1, by + 4, 14, 10); R(b, '#143d20', bx + 3, by + 2, 10, 13); R(b, '#2f7a3c', bx + 2, by + 4, 12, 8); R(b, '#46a04f', bx + 3, by + 4, 6, 4); R(b, '#6cc060', bx + 4, by + 4, 3, 1);
  } };
  class Thrown {
    constructor(p, c) {
      Object.assign(this, { x: p.x, y: p.y, w: 8, h: 8, d: p.dir, c, t: 0, z: 14, transient: true });
    }
    update(dt, g) {
      this.t += dt;
      const k = this.t / this.c.air;
      this.z = 14 * (1 - k * k);
      const r = G.moveEntity(this, this.d.x * this.c.speed * dt, this.d.y * this.c.speed * dt, g.room, { flying: true });
      const e = enemyHit(g, { x: this.x, y: this.y, w: 12, h: 12 }, (en) => { en.hit(this.c.damage, this, g); });
      if (e || r.hitX || r.hitY || k >= 1) {
        this.dead = true;
        g.burst(this.x, this.y - this.z, this.c.bits, 12, 60);
        G.Sfx.play(this.c.kind === 'pot' ? 'break' : 'cut');
      }
    }
    draw(b) { G.shadow(b, this.x, this.y + 3, 9); G.drawCarried(b, this.c.kind, this.x, this.y - this.z + 6); }
  }

  Object.assign(G, { Shot, Boomerang, Hook, Bomb, Thrown });

  // ---------------- Habilidades ----------------
  const ready = (p, k) => { if (p.cooldown > 0) return false; p.cooldown = k.cooldown; return true; };
  Object.assign(G.Abilities, {
    levantar: {
      label: 'Levantar',
      description: 'Levanta o vaso ou arbusto à frente (como a Pulseira de Força). Aperte de novo pra arremessar.',
      params: { speed: 170, damage: 2 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params), f = p.frontTile(), t = g.room.tile(f.x, f.y);
        if (!t || !t.lift) { G.Sfx.play('error'); return; }
        G.removeTile(g, f.x, f.y, { silent: true });
        p.carry = { kind: t.lift, bits: t.bits, speed: k.speed, damage: k.damage, air: 0.45 };
        p.charge = null;
        G.Sfx.play('lift');
      },
    },
    gancho: {
      label: 'Gancho',
      description: 'Lança uma corrente (como o Hookshot): puxa a party até a estaca, por cima de buraco e água, atordoa inimigos e traz itens.',
      params: { speed: 180, range: 0.7, damage: 1, stun: 1.5 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params);
        p.state = 'hook'; p.charge = null; p.dash = null; p.moving = false;
        p.hook = new Hook(p, p.dir, k);
        g.room.entities.push(p.hook);
        G.Sfx.play('hook');
      },
    },
    bomba: {
      label: 'Bomba',
      description: 'Põe uma bomba no chão, uma por vez. Quebra rocha rachada e machuca inimigos, e a party também.',
      params: { fuse: 2.2, radius: 24, damage: 4, selfDamage: 2 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params);
        if (g.room.entities.some((e) => e instanceof Bomb && !e.dead)) return;
        let f = p.frontPoint(12);
        if (G.collides(g.room, f.x, f.y, 6, 6, { flying: true }, p)) f = p;
        g.room.entities.push(new Bomb(f.x, f.y, k));
        G.Sfx.play('push');
      },
    },
    escudo: {
      label: 'Escudo',
      description: 'Segure o botão: bloqueia pedras e empurra inimigos que vierem de frente. Dá pra andar com ele erguido.',
      params: {},
      use() { G.Sfx.play('cursor'); },
    },
    arco: {
      label: 'Arco',
      description: 'Atira uma flecha reta e rápida. Passa por cima de água e buracos.',
      params: { speed: 240, range: 1.2, damage: 2, cooldown: 0.27 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params);
        if (!ready(p, k)) return;
        g.room.entities.push(new Shot(p.x + p.dir.x * 8, p.y + p.dir.y * 8, p.dir, k));
        G.Sfx.play('swing');
      },
    },
    bumerangue: {
      label: 'Bumerangue',
      description: 'Vai e volta, em 8 direções: machuca e atordoa inimigos, corta arbustos e traz itens.',
      params: { speed: 120, range: 0.67, damage: 1, stun: 1 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params);
        if (g.room.entities.some((e) => e instanceof Boomerang && !e.dead)) return;
        const ax = G.Input.axisX(), ay = G.Input.axisY(), d = ax && ay ? { x: ax * 0.75, y: ay * 0.75 } : p.dir;
        g.room.entities.push(new Boomerang(p.x, p.y, d, k));
        G.Sfx.play('swing');
      },
    },
  });
  G.Traits.raio = 'Com a vida cheia, o golpe lança um raio';
})();
