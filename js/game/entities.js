// Entidades: tudo que vive numa sala e não é tile (blocos, itens, inimigos, projéteis).
(function () {
  const T = G.TILE, R = G.rect;

  // ---------------- Bloco empurrável ----------------
  class Block {
    constructor(x, y) {
      this.x = x; this.y = y;
      this.tx = Math.floor(x / T); this.ty = Math.floor(y / T);
      this.w = 16; this.h = 16;
      this.solid = true; this.pushable = true; this.pressesPlates = true;
      this.move = null;
    }
    tryPush(d, g) {
      if (this.move) return;
      const room = g.room, nx = this.tx + d.x, ny = this.ty + d.y;
      // Nunca deixa o bloco nas bordas da sala (evita bloquear saídas = soft-lock).
      if (nx < 1 || ny < 1 || nx > G.COLS - 2 || ny > G.ROWS - 2) return G.Sfx.play('error');
      const t = room.tile(nx, ny);
      if (!t || t.solid || t.water || t.gate) return G.Sfx.play('error');
      const box = { x: nx * T + 8, y: ny * T + 8, w: 14, h: 14 };
      if (room.entities.some((e) => e !== this && !e.dead && (e.solid || e.enemy) && G.overlap(box, e))) return;
      this.move = { x0: this.x, y0: this.y, x1: box.x, y1: box.y, t: 0 };
      this.tx = nx; this.ty = ny;
      G.Sfx.play('push');
    }
    update(dt, g) {
      if (!this.move) return;
      const m = this.move;
      m.t = Math.min(1, m.t + dt / 0.2);
      this.x = G.lerp(m.x0, m.x1, m.t);
      this.y = G.lerp(m.y0, m.y1, m.t);
      if (m.t >= 1) {
        this.move = null;
        const t = g.room.tile(this.tx, this.ty);
        if (t && t.pit) { // bloco cai no buraco e vira chão
          g.room.setTile(this.tx, this.ty, 'f');
          this.dead = true;
          g.burst(this.x, this.y, '#a68a6d', 12, 50);
          G.Sfx.play('fill');
          g.toast('O bloco tapou o buraco!');
        }
      }
    }
    draw(b) {
      const x = Math.round(this.x - 8), y = Math.round(this.y - 8);
      R(b, '#4b3f36', x, y + 2, 16, 14);
      R(b, '#a68a6d', x, y, 16, 13);
      R(b, '#c7ab8b', x + 1, y + 1, 14, 2);
      R(b, '#8a6f55', x + 3, y + 4, 10, 6);
      R(b, '#a68a6d', x + 4, y + 5, 8, 4);
    }
  }

  // ---------------- Item no chão (coração, moeda, drop de inimigo...) ----------------
  class Pickup {
    constructor(x, y, itemId, amount, dropped) {
      this.x = x; this.y = y; this.w = 10; this.h = 10; this.t = Math.random() * 3;
      this.itemId = itemId; this.amount = amount || 1;
      this.life = dropped ? 8 : Infinity;
      this.transient = !!dropped;
    }
    get item() { return G.Items[this.itemId]; }
    update(dt, g) {
      this.t += dt;
      if (this.held) { // preso no gancho ou no bumerangue
        if (this.held.dead) this.held = null; else { this.x = this.held.x; this.y = this.held.y; }
      } else this.life -= dt;
      if (this.life <= 0) { this.dead = true; return; }
      const p = g.party, it = this.item;
      if (!it || p.state === 'fall' || !G.overlap(this, p)) return;
      if (it.kind === 'cura' && p.hp >= p.maxHp) return; // vida cheia: deixa no chão
      g.giveItem(this.itemId, this.amount, { quiet: ['cura', 'moeda', 'poder', 'bolota'].includes(it.kind) });
      this.dead = true;
      g.burst(this.x, this.y - 6, it.color || '#ffd86b', 6, 30);
    }
    draw(b) {
      if (this.life < 2 && Math.floor(this.t * 10) % 2) return;
      G.shadow(b, this.x, this.y + 4, 7);
      G.drawItemIcon(b, this.item, this.x - 5, this.y - 9 + Math.round(Math.sin(this.t * 4)));
    }
  }

  // ---------------- Baú (conteúdo definido pelo game designer em rooms[].chests) ----------------
  class Chest {
    constructor(x, y, room, n) {
      this.x = x; this.y = y; this.w = 16; this.h = 16; this.solid = true;
      const list = (room && room.def && room.def.chests) || [];
      this.def = list[n] || { item: 'coracao' };
      this.opened = false;
      // Baú secreto: só aparece quando todos os inimigos da sala são derrotados
      this.hidden = !!(this.def.secret && room && room.def);
      if (this.hidden) this.solid = false;
    }
    update(dt, g) {
      if (!this.hidden || g.room.entities.some((e) => e.enemy && !e.dead)) return;
      if (G.overlap(this, g.party)) return; // espera a party sair de cima
      this.hidden = false; this.solid = true;
      G.Sfx.play('secret');
      g.shake(0.1);
      g.burst(this.x, this.y - 4, '#ffffff', 14, 55);
      g.burst(this.x, this.y - 4, '#ffd86b', 10, 35);
      g.toast('Um baú apareceu!');
    }
    interact(g) {
      if (this.opened) { g.openDialog('O baú está vazio.'); return; }
      this.opened = true;
      G.Sfx.play('open');
      g.burst(this.x, this.y - 6, '#ffd86b', 10, 40);
      g.giveItem(this.def.item, this.def.amount || 1, { chest: true, text: this.def.text });
    }
    draw(b) {
      if (this.hidden) return;
      const x = Math.round(this.x - 8), y = Math.round(this.y - 8);
      R(b, 'rgba(0,0,0,0.3)', x + 1, y + 13, 14, 3);
      R(b, '#3a1e08', x + 1, y + 3, 14, 12);
      R(b, '#9a5a22', x + 2, y + 8, 12, 6);
      R(b, '#e8b048', x + 2, y + 8, 12, 1);
      if (this.opened) {
        R(b, '#1a0e04', x + 2, y + 5, 12, 3);
        R(b, '#3a1e08', x + 1, y, 14, 4); R(b, '#c07a30', x + 2, y + 1, 12, 2);
      } else {
        R(b, '#c07a30', x + 2, y + 4, 12, 4); R(b, '#e8b048', x + 2, y + 4, 12, 1);
        R(b, '#ffd86b', x + 7, y + 6, 2, 3); R(b, '#5a3a08', x + 7, y + 8, 2, 1);
      }
      R(b, '#ffd86b', x + 1, y + 8, 1, 6); R(b, '#ffd86b', x + 14, y + 8, 1, 6);
    }
  }

  // ---------------- NPC (definido pelo game designer em "npcs") ----------------
  class NPC {
    constructor(x, y, def) {
      this.def = def;
      this.x = x; this.y = y; this.w = 12; this.h = 10; this.solid = true;
      this.facing = def.facing || 'down'; this.speed = def.speed || 18;
      this.dir = { x: 0, y: 0 }; this.thinkT = Math.random() * 2; this.t = 0;
      this.mover = { avoidPits: true };
    }
    update(dt, g) {
      this.t += dt;
      // NPC que é um herói ("hero"): some do mundo quando esse herói já está na party.
      if (this.def.hero && g.party && g.party.ids.includes(this.def.hero)) { this.dead = true; return; }
      if (this.def.ai === 'vagar' && g.state === 'play') G.EnemyAI.vagar(this, dt, g);
    }
    interact(g) {
      const p = g.party, dx = p.x - this.x, dy = p.y - this.y;
      this.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      this.dir = { x: 0, y: 0 };
      // "stages": vale a ÚLTIMA etapa cujo item exigido ("needs") a party já tem e cuja condição ("if") vale.
      const st = (this.def.stages || []).filter((s) => (!s.needs || g.has(s.needs)) && G.Events.check(g, s.if)).pop();
      // "choices": opções no fim da fala. Cada uma tem "text", "if" (condição), "do" (ações) e "fail" (fala se não der).
      // "hideIfNot": a opção só aparece quando a condição dela vale.
      const choices = ((st ? st.choices : this.def.choices) || []).filter((c) => !c.hideIfNot || G.Events.check(g, c.if));
      const ctx = { npc: this, name: this.def.name };
      const ask = choices.length ? { choices: choices.map((c) => c.text || '...'), onChoice: (i) => G.Events.choose(g, choices[i], ctx) } : {};
      if (!st) { g.openDialog(this.def.dialogue || ['...'], this.def.name, ask); return; }
      const given = (this.given = this.given || new Set());
      const finish = () => {
        if (st.leaves) { this.dead = true; g.burst(this.x, this.y - 6, '#ffffff', 12, 50); }
        if (st.gives && !given.has(st)) {
          if (st.takes && st.needs) g.take(st.needs);
          g.giveItem(st.gives, st.amount || 1);
        }
        given.add(st);
      };
      g.openDialog((given.has(st) && st.after) || st.dialogue || this.def.dialogue || ['...'], this.def.name, {
        then: finish,
        choices: ask.choices,
        onChoice: ask.onChoice && ((i) => {
          finish();
          // se a etapa deu um item, a escolha roda depois que o jogador fechar a mensagem dele
          if (g.state === 'dialog') { const d = g.dialog, t = d.then; d.then = () => { if (t) t(); ask.onChoice(i); }; } else ask.onChoice(i);
        }),
      });
    }
    draw(b) {
      const moving = this.dir.x || this.dir.y;
      G.shadow(b, this.x, this.y + 3, 10);
      if (this.def.hero && G.Characters[this.def.hero]) { // usa a aparência do herói
        G.drawChar(b, this.def.hero, this.x, this.y + 3, { facing: this.facing, frame: moving ? Math.floor(this.t * 7) % 4 : 0, pose: moving ? 'walk' : 'idle' });
        return;
      }
      G.drawLook(b, this.def.look, this.x, this.y + 3, { facing: this.facing, frame: moving ? Math.floor(this.t * 7) % 4 : 0, pose: moving ? 'walk' : 'idle' });
    }
  }

  // ---------------- Cristal (objetivo) ----------------
  class Crystal {
    constructor(x, y) { this.x = x; this.y = y; this.w = 12; this.h = 12; this.t = 0; }
    light(t) { return { r: 64 + Math.sin(t * 3) * 4, color: '#7fe8ff', dy: 10 }; }
    update(dt, g) {
      this.t += dt;
      if (Math.random() < 0.08) g.burst(this.x + (Math.random() * 12 - 6), this.y - 10, '#bff7ff', 1, 10);
      const p = g.party;
      if (p.state === 'normal' && G.overlap(this, p)) g.win();
    }
    draw(b) {
      const x = Math.round(this.x), y = Math.round(this.y - 8 + Math.sin(this.t * 3) * 2);
      G.shadow(b, this.x, this.y + 5, 10);
      b.fillStyle = '#3aa7d8';
      b.beginPath(); b.moveTo(x, y - 8); b.lineTo(x + 6, y - 1); b.lineTo(x, y + 8); b.lineTo(x - 6, y - 1); b.fill();
      b.fillStyle = '#bff4ff';
      b.beginPath(); b.moveTo(x, y - 8); b.lineTo(x, y + 8); b.lineTo(x - 6, y - 1); b.fill();
      R(b, '#ffffff', x - 3, y - 3, 1, 2);
    }
  }

  // ---------------- Bolha (projétil) ----------------
  class Bubble {
    constructor(x, y, d, k) {
      this.x = x; this.y = y; this.w = 8; this.h = 8;
      this.vx = d.x * k.speed; this.vy = d.y * k.speed;
      this.life = k.range; this.damage = k.damage; this.transient = true;
      this.light = { r: 18, color: '#9fe0ff', k: 0.6 };
    }
    update(dt, g) {
      this.life -= dt;
      if (this.life <= 0) return this.pop(g);
      const r = G.moveEntity(this, this.vx * dt, this.vy * dt, g.room, { flying: true });
      if (r.hitX || r.hitY) return this.pop(g);
      for (const e of g.room.entities) {
        if (e.enemy && !e.dead && G.overlap(this, e)) { e.hit(this.damage, this, g); return this.pop(g); }
      }
    }
    pop(g) {
      this.dead = true;
      g.burst(this.x, this.y - 7, '#bfe9ff', 6, 40);
      G.Sfx.play('pop');
    }
    draw(b) {
      const x = Math.round(this.x), y = Math.round(this.y - 7);
      R(b, '#7fc8f0', x - 2, y - 3, 4, 6);
      R(b, '#7fc8f0', x - 3, y - 2, 6, 4);
      R(b, '#dff6ff', x - 1, y - 2, 2, 2);
    }
  }

  // ---------------- Pedra de inimigo (projétil) ----------------
  class Rock {
    constructor(x, y, d, speed, damage) {
      this.x = x; this.y = y; this.w = 6; this.h = 6;
      this.vx = d.x * speed; this.vy = d.y * speed; this.damage = damage; this.transient = true; this.t = 0;
    }
    update(dt, g) {
      this.t += dt;
      const r = G.moveEntity(this, this.vx * dt, this.vy * dt, g.room, { flying: true });
      if (r.hitX || r.hitY || this.t > 2) { this.dead = true; g.burst(this.x, this.y - 4, '#8a6f55', 5, 30); return; }
      const p = g.party;
      if (p.state !== 'fall' && p.z < 4 && G.overlap(this, p)) { p.damage(this.damage, this); this.dead = true; }
    }
    draw(b) {
      const x = Math.round(this.x), y = Math.round(this.y - 4);
      G.shadow(b, x, this.y + 3, 5);
      R(b, '#5a4632', x - 3, y - 2, 6, 5); R(b, '#a68a6d', x - 2, y - 3, 4, 4); R(b, '#d9c4a5', x - 1, y - 2, 1, 1);
    }
  }

  // ---------------- Inimigos (dados vêm do projeto) ----------------
  // Padrões de movimento no estilo de Link's Awakening: só 4 ou 8 direções (nada de ângulo livre),
  // trocas de direção em intervalos aleatórios, pausas antes de atirar.
  const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const facingOf = (d) => (Math.abs(d.x) >= Math.abs(d.y) ? (d.x < 0 ? 'left' : 'right') : d.y < 0 ? 'up' : 'down');
  function wander(e, dt, g, allowStop) {
    e.thinkT -= dt;
    if (e.thinkT <= 0) {
      e.thinkT = 0.6 + Math.random() * 1.2;
      const opts = allowStop ? DIR4.concat([[0, 0]]) : DIR4;
      const o = opts[(Math.random() * opts.length) | 0];
      e.dir = { x: o[0], y: o[1] };
      if (o[0] || o[1]) e.facing = facingOf(e.dir);
    }
    const r = G.moveEntity(e, e.dir.x * e.speed * dt, e.dir.y * e.speed * dt, g.room, e.mover);
    if (r.hitX || r.hitY) e.thinkT = 0; // bateu: escolhe outra direção
  }

  // Comportamentos que o projeto pode escolher em enemies.<id>.ai
  G.EnemyAI = {
    parado() {},
    // Anda em 4 direções e às vezes para (gosmas, Zols).
    vagar(e, dt, g) { wander(e, dt, g, true); },
    // Vaga; quando a party chega perto, persegue em 8 direções (como Moblins/Darknuts).
    perseguir(e, dt, g) {
      const p = g.party;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      if (d < (e.def.range || 80) && d > 1 && p.state !== 'fall') {
        const sp = e.def.chaseSpeed || e.speed * 1.4;
        const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4); // trava em 8 direções
        e.dir = { x: Math.cos(a), y: Math.sin(a) };
        e.facing = facingOf(e.dir);
        const k = Math.abs(e.dir.x) > 0.1 && Math.abs(e.dir.y) > 0.1 ? G.Physics.diagonal / Math.SQRT1_2 : 1;
        G.moveEntity(e, e.dir.x * sp * k * dt, e.dir.y * sp * k * dt, g.room, e.mover);
      } else wander(e, dt, g, true);
    },
    // Estilo Octorok: anda em 4 direções, para, e atira uma pedra pra frente.
    atirador(e, dt, g) {
      if (e.aim > 0) {
        e.aim -= dt;
        if (e.aim <= 0) {
          const d = G.DIR[e.facing];
          g.room.entities.push(new Rock(e.x + d.x * 8, e.y + d.y * 8, d, e.def.shotSpeed || 110, e.def.damage));
          G.Sfx.play('pop');
          e.thinkT = 0;
        }
        return;
      }
      const before = e.thinkT;
      wander(e, dt, g, false);
      if (before > 0 && e.thinkT <= 0 && Math.random() < (e.def.shootChance ?? 0.5)) e.aim = 0.45;
    },
  };

  // Visuais que o projeto pode escolher em enemies.<id>.look.style
  G.EnemyStyles = {
    slime(b, e, x, y, L) {
      const sq = Math.round(Math.sin(e.t * 7));
      R(b, L.dark || '#5b2a86', x - 6, y - 7 + sq, 12, 7 - sq);
      R(b, L.body || '#8e4fc4', x - 5, y - 8 + sq, 10, 6 - sq);
      R(b, '#ffffff55', x - 3, y - 7 + sq, 2, 1);
      R(b, '#fff', x - 3, y - 5 + sq, 2, 2); R(b, '#fff', x + 1, y - 5 + sq, 2, 2);
      R(b, '#1d1a26', x - 2, y - 4 + sq, 1, 1); R(b, '#1d1a26', x + 1, y - 4 + sq, 1, 1);
    },
    octorok(b, e, x, y, L) {
      const f = e.facing || 'down', d = G.DIR[f], st = Math.floor(e.t * 8) % 2;
      R(b, L.dark || '#7a2a1a', x - 6, y - 10, 12, 9);
      R(b, L.body || '#d0553a', x - 5, y - 11, 10, 8);
      R(b, '#f39a7a', x - 3, y - 10, 3, 1);
      R(b, L.dark || '#7a2a1a', x - 5 + st, y - 2, 2, 2); R(b, L.dark || '#7a2a1a', x + 2 - st, y - 2, 2, 2);
      R(b, '#2a1410', x + d.x * 6 - 1, y - 7 + d.y * 5, 3, 3); // boca (lado do tiro)
      if (f !== 'up') { R(b, '#fff', x - 3, y - 8, 2, 2); R(b, '#fff', x + 1, y - 8, 2, 2); R(b, '#1d1a26', x - 2 + d.x, y - 7, 1, 1); R(b, '#1d1a26', x + 2 + d.x, y - 7, 1, 1); }
      if (e.aim > 0 && Math.floor(e.aim * 20) % 2) R(b, '#ffffff88', x - 5, y - 11, 10, 8);
    },
    besouro(b, e, x, y, L) {
      const lg = Math.floor(e.t * 10) % 2;
      for (let i = 0; i < 3; i++) {
        R(b, '#1d1a26', x - 7, y - 7 + i * 2 + (lg && i === 1 ? 1 : 0), 1, 1);
        R(b, '#1d1a26', x + 6, y - 7 + i * 2 + (!lg && i === 1 ? 1 : 0), 1, 1);
      }
      R(b, L.dark || '#4a1a16', x - 6, y - 9, 12, 8);
      R(b, L.body || '#9b3226', x - 5, y - 9, 10, 6);
      R(b, '#e07a62', x - 4, y - 8, 3, 1);
      R(b, L.dark || '#4a1a16', x, y - 9, 1, 7);
      R(b, '#1d1a26', x - 3, y - 11, 6, 2);
      R(b, '#ffdd55', x - 2, y - 11, 1, 1); R(b, '#ffdd55', x + 1, y - 11, 1, 1);
    },
  };

  class Enemy {
    constructor(x, y, def) {
      this.def = def;
      this.x = x; this.y = y; this.w = 12; this.h = 10;
      this.hp = def.hp; this.speed = def.speed;
      this.enemy = true;
      this.dir = { x: 0, y: 0 }; this.facing = 'down'; this.aim = 0; this.thinkT = Math.random(); this.hurtT = 0; this.kb = { x: 0, y: 0 };
      this.t = Math.random() * 10;
      this.mover = { avoidPits: true };
      // Arremessado (golpe, escudo, arrancada): passa por cima de buraco e água e pode cair lá dentro.
      // Quem voa ("voa": true no inimigo) não cai.
      this.knockMover = { swim: true };
    }
    update(dt, g) {
      this.t += dt;
      if (this.fallT != null) { // caindo no buraco ou afundando na água
        this.fallT -= dt;
        if (this.fallT <= 0) this.dead = true;
        return;
      }
      if (this.stunT > 0) this.stunT -= dt;
      if (this.hurtT > 0) {
        this.hurtT -= dt;
        G.moveEntity(this, this.kb.x * dt, this.kb.y * dt, g.room, this.def.voa ? this.mover : this.knockMover);
        if (!this.def.voa) this.checkFall(g);
      } else if (!(this.stunT > 0)) (G.EnemyAI[this.def.ai] || G.EnemyAI.vagar)(this, dt, g);
      const p = g.party;
      if (this.fallT != null) return;
      if (p.state !== 'fall' && p.z < 4 && !(this.stunT > 0) && G.overlap(this, p)) p.damage(this.def.damage, this);
    }
    // Empurrado pra dentro de um buraco ou da água funda: cai e sai do jogo (conta como derrotado, sem drop).
    checkFall(g) {
      const t = g.room.tile(Math.floor(this.x / T), Math.floor(this.y / T));
      if (!t || !(t.pit || (t.water && !this.def.swim))) return;
      this.fallT = this.fallDur = 0.45;
      this.fallInto = t.pit ? 'pit' : 'water';
      this.hurtT = 0; this.stunT = 0;
      this.x = Math.floor(this.x / T) * T + T / 2; this.y = Math.floor(this.y / T) * T + T / 2; // centraliza no buraco
      if (t.pit) G.Sfx.play('fall');
      else { G.Sfx.play('splash'); g.burst(this.x, this.y, '#d6f0ff', 10, 50); }
      const special = g.countKill && g.countKill();
      if (special) g.room.entities.push(new Pickup(this.x, this.y - (t.pit ? 12 : 0), special, 1, true));
    }
    hit(dmg, src, g) {
      if (this.fallT != null) return;
      if (this.hurtT > 0.1) return;
      this.hp -= dmg;
      this.hurtT = 0.25;
      const a = Math.atan2(this.y - src.y, this.x - src.x);
      this.kb = { x: Math.cos(a) * 180, y: Math.sin(a) * 180 };
      this.aim = 0;
      G.Sfx.play('hit');
      if (this.hp <= 0) {
        this.dead = true;
        G.Sfx.play('kill');
        g.burst(this.x, this.y - 4, '#ffffff', 10, 60);
        g.burst(this.x, this.y - 4, (this.def.look && this.def.look.body) || '#8e4fc4', 8, 40);
        const drop = G.rollDrop(this.def.drops);
        const special = g.countKill();
        if (special) g.room.entities.push(new Pickup(this.x, this.y, special, 1, true));
        else if (drop) g.room.entities.push(new Pickup(this.x, this.y, drop.item, drop.amount, true));
      }
    }
    draw(b) {
      const L = this.def.look || {};
      if (this.fallT != null) { // encolhe girando pra dentro do buraco, ou afunda
        const k = Math.max(0, this.fallT / this.fallDur), x = Math.round(this.x), y = Math.round(this.y) + 4;
        b.save();
        if (this.fallInto === 'water') {
          b.beginPath(); b.rect(x - 12, y - 24, 24, 20 + Math.round(-8 * (1 - k))); b.clip();
          b.translate(0, Math.round((1 - k) * 10));
        } else {
          b.translate(x, y - 4); b.scale(k, k); b.translate(-x, -(y - 4));
        }
        this.facing = ['down', 'left', 'up', 'right'][Math.floor(this.t * 12) % 4];
        (L.sprite && G.drawSprite(b, L, x, y, this.facing, 0)) || (G.EnemyStyles[L.style] || G.EnemyStyles.slime)(b, this, x, y, L);
        b.restore();
        if (this.fallInto === 'water') G.ripple(b, x, y, this.t);
        return;
      }
      const x = Math.round(this.x) + (this.stunT > 0 ? Math.floor(this.t * 20) % 2 : 0), y = Math.round(this.y) + 4;
      G.shadow(b, x, y, 12);
      if (this.hurtT > 0 && Math.floor(this.hurtT * 30) % 2) b.globalAlpha = 0.4;
      const moving = this.dir.x || this.dir.y;
      if (!(L.sprite && G.drawSprite(b, L, x, y, this.facing || 'down', moving ? Math.floor(this.t * 6) % 2 : 0))) {
        (G.EnemyStyles[L.style] || G.EnemyStyles.slime)(b, this, x, y, L);
      }
      b.globalAlpha = 1;
    }
  }

  // ---------------- Itens ----------------
  // Tipos (comportamento) que a engine sabe aplicar. O designer cria itens escolhendo um tipo.
  G.ITEM_KINDS = {
    cura: 'Recupera "amount" meios corações',
    vida: 'Aumenta a vida máxima em "amount" meios corações (e cura)',
    chave: 'Vai pro inventário; abre uma porta trancada "&"',
    moeda: 'Dinheiro: soma no contador do HUD',
    poder: 'Força em dobro e passo mais rápido, até levar 3 danos',
    bolota: 'Metade do dano, até levar 3 danos',
    habilidade: 'Ensina uma habilidade ("ability") ou um traço ("trait") à party',
    colecionavel: 'Vai pro inventário (aparece no menu de pausa)',
  };
  G.ITEM_DEFAULTS = {
    coracao: { name: 'Coração', kind: 'cura', amount: 2, icon: 'coracao' },
    vida: { name: 'Recipiente de Coração', kind: 'vida', amount: 2, icon: 'vida' },
    chave: { name: 'Chave Pequena', kind: 'chave', icon: 'chave' },
    moeda: { name: 'Moeda', kind: 'moeda', icon: 'moeda' },
    poder: { name: 'Pedaço de Poder', kind: 'poder', icon: 'poder' },
    bolota: { name: 'Bolota Guardiã', kind: 'bolota', icon: 'bolota' },
  };
  G.Items = JSON.parse(JSON.stringify(G.ITEM_DEFAULTS));

  // Caracteres de mapa fixos da engine. Inimigos são adicionados a partir do projeto (G.Project).
  G.BaseSpawns = {
    P: { floor: '.', name: 'Início da party' },
    B: { floor: '.', name: 'Bloco empurrável', create: (x, y) => new Block(x, y), resetOnEnter: true },
    h: { floor: '.', name: 'Coração', create: (x, y) => new Pickup(x, y, 'coracao', 1, false) },
    $: { floor: '.', name: 'Baú', create: (x, y, room, n) => new Chest(x, y, room, n) },
    '*': { floor: '.', name: 'Cristal (vitória)', create: (x, y) => new Crystal(x, y) },
  };
  G.Spawns = Object.assign({}, G.BaseSpawns);

  // Sorteia UM drop da lista [{ item, amount, chance }] (chances somam; o resto é "nada").
  G.rollDrop = function (drops) {
    if (!drops || !drops.length) return null;
    let r = Math.random();
    for (const d of drops) { if ((r -= d.chance ?? 0) < 0) return d; }
    return null;
  };

  Object.assign(G, { Block, Pickup, Chest, NPC, Crystal, Bubble, Rock, Enemy });
})();
