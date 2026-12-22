// HABILIDADES ATIVAS (tecla K/X). O projeto.json escolhe uma por personagem em "ability".
// Cada habilidade lê parâmetros opcionais do personagem (c.params), que o game designer
// pode ajustar sem mexer em código.
//
// Para criar uma nova: G.Abilities.minhaHab = { label, description, params, use(game, party, c) {...} }
(function () {
  const T = G.TILE;

  G.Abilities = {
    nenhuma: {
      label: '—',
      description: 'Sem habilidade ativa.',
      params: {},
      use() {},
    },

    quebrar: {
      label: 'Quebrar rocha',
      description: 'Quebra o tile "breakable" à frente (rocha rachada).',
      params: {},
      use(g, p) {
        const f = p.frontTile();
        const t = g.room.tile(f.x, f.y);
        if (t && t.breakable) {
          g.room.setTile(f.x, f.y, t.breaksTo || G.floorNear(g.room, f.x, f.y));
          G.Sfx.play('break');
          g.shake(0.2);
          g.burst(f.x * T + 8, f.y * T + 8, '#9d9cb3', 14, 70);
          g.burst(f.x * T + 8, f.y * T + 8, '#4c4a60', 8, 50);
          p.startAttack(true);
        } else {
          G.Sfx.play('error');
          g.toast('Nada pra quebrar aqui.', 0.8);
        }
      },
    },

    pular: {
      label: 'Pulo',
      description: 'Pulo guiável (como a Pena de Roc): passa por cima de buracos. Distância ≈ speed × airSpeed × duration.',
      // LA: velocidade vertical inicial 2 px/quadro, gravidade 2/16 px/quadro² → 32 quadros, ~16 px de altura
      params: { duration: 0.53, height: 16, airSpeed: 1.0 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params);
        p.startJump(k.airSpeed, k.duration, k.height);
      },
    },

    correr: {
      label: 'Arrancada',
      description: 'Dispara pra frente bem rápido (como as Botas de Pégaso). Derruba inimigos no caminho e para ao bater numa parede.',
      params: { speed: 2.6, duration: 0.32, damage: 1, cooldown: 0.5 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params);
        if (p.cooldown > 0 || p.state !== 'normal') return;
        p.cooldown = k.cooldown + k.duration;
        p.dash = { t: k.duration, speed: (c.speed || G.Physics.walkSpeed) * k.speed, damage: k.damage, d: p.dir, hit: new Set() };
        G.Sfx.play('jump');
        g.burst(p.x, p.y + 2, '#e8dcc0', 6, 30);
      },
    },

    lanterna: {
      label: 'Lanterna',
      description: 'Liga/desliga uma luz forte em volta da party: revela salas escuras (caverna, noite).',
      params: { radius: 96 },
      use(g, p, c) {
        p.lanternOn = !p.lanternOn;
        G.Sfx.play(p.lanternOn ? 'unlock' : 'cursor');
        g.toast(p.lanternOn ? 'Lanterna acesa' : 'Lanterna apagada', 0.8);
      },
    },

    bolha: {
      label: 'Bolha',
      description: 'Dispara uma bolha que atravessa água e buracos e acerta inimigos.',
      params: { speed: 150, range: 0.7, damage: 1, cooldown: 0.45 },
      use(g, p, c) {
        const k = Object.assign({}, this.params, c.params);
        if (p.cooldown > 0) return;
        p.cooldown = k.cooldown;
        const d = p.dir;
        g.room.entities.push(new G.Bubble(p.x + d.x * 8, p.y + d.y * 8, d, k));
        G.Sfx.play('bubble');
      },
    },
  };
})();
