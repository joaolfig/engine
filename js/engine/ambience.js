// Ambientação do mundo: hora do dia, iluminação dinâmica, clima, sombra de nuvens,
// raios de sol e vinheta. O game designer escolhe por sala em rooms[].ambience
// (ou um padrão em settings.ambience):
//   { "time": "noite", "weather": "vagalumes", "clouds": false, "rays": false }
(function () {
  const T = G.TILE, R = G.rect;

  // Horas do dia. dark = escuridão (0..1); tint = filtro de cor; lantern = a party carrega luz.
  G.AMB_TIMES = {
    dia: { label: 'Dia', dark: 0, clouds: true },
    amanhecer: { label: 'Amanhecer', dark: 0.12, darkColor: '#3a2050', tint: '#ffb0c8', tintMode: 'soft-light', tintA: 0.45, clouds: true },
    tarde: { label: 'Pôr do sol', dark: 0.14, darkColor: '#3a1a40', tint: '#ff9a40', tintMode: 'soft-light', tintA: 0.55, clouds: true, glow: 1.2 },
    noite: { label: 'Noite', dark: 0.62, darkColor: '#081038', tint: '#4060c0', tintMode: 'multiply', tintA: 0.25, lantern: 48, glow: 1.4 },
    caverna: { label: 'Caverna / masmorra', dark: 0.82, darkColor: '#05040c', lantern: 34, glow: 1.6 },
  };
  G.AMB_WEATHER = {
    nenhum: { label: 'Nenhum' },
    folhas: { label: 'Folhas caindo', n: 12 },
    petalas: { label: 'Pétalas', n: 16 },
    vagalumes: { label: 'Vaga-lumes', n: 14 },
    chuva: { label: 'Chuva', n: 80, dark: 0.12 },
    neve: { label: 'Neve', n: 60 },
    poeira: { label: 'Poeira no ar', n: 22 },
  };
  G.AMB_DEFAULTS = { time: 'dia', weather: 'nenhum', clouds: null, rays: false, vignette: true };

  const rnd = (a, b) => a + Math.random() * (b - a);

  // Canvas auxiliares (reaproveitados)
  let lightC = null, vigC = null;
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // Degradê radial em degraus (anéis "pixelados" em vez de um borrão liso)
  function steppedGradient(ctx, x, y, r, color, steps) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    steps = steps || 4;
    for (let i = 0; i < steps; i++) {
      const a0 = i / steps, a1 = (i + 1) / steps, v = 1 - i / steps;
      g.addColorStop(a0, color(v)); g.addColorStop(Math.min(1, a1 - 0.001), color(v));
    }
    g.addColorStop(1, color(0));
    return g;
  }
  const hexA = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  // Nuvens: blocos de sombra pré-gerados que passam devagar
  const CLOUDS = [];
  for (let i = 0; i < 4; i++) {
    const parts = [], w = 50 + Math.random() * 50;
    for (let k = 0; k < 6; k++) parts.push([rnd(0, w), rnd(-8, 8), rnd(18, 34), rnd(10, 18)]);
    CLOUDS.push({ x: i * 140 + rnd(0, 40), y: rnd(10, 150), speed: rnd(4, 7), parts });
  }

  const Ambience = {
    // Configuração efetiva de uma sala
    of(room, project) {
      const base = Object.assign({}, G.AMB_DEFAULTS, project && project.settings && project.settings.ambience, room.def.ambience);
      const time = G.AMB_TIMES[base.time] || G.AMB_TIMES.dia;
      const weather = G.AMB_WEATHER[base.weather] || G.AMB_WEATHER.nenhum;
      return { ...base, T: time, W: weather, clouds: base.clouds == null ? !!time.clouds : base.clouds };
    },

    // Estado por sala (partículas do clima)
    state(room) {
      if (!room.amb) room.amb = { parts: [], weather: null };
      return room.amb;
    },

    update(dt, game) {
      const room = game.room;
      if (!room) return;
      const a = this.of(room, game.project), st = this.state(room);
      if (st.weather !== a.weather) { st.weather = a.weather; st.parts = []; }
      const W = a.W, want = W.n || 0, t = game.time;
      while (st.parts.length < want) st.parts.push(this.spawn(a.weather, st.parts.length < want * 0.9));
      for (const p of st.parts) this.move(p, a.weather, dt, t);
      st.parts = st.parts.filter((p) => !p.dead);
      for (const c of CLOUDS) { c.x += c.speed * dt; if (c.x > G.W + 60) { c.x = -120; c.y = rnd(10, 150); } }
      // poeira dos passos na terra / respingo na água
      const p = game.party;
      if (p && p.moving && p.state === 'normal' && game.state === 'play') {
        p.stepT = (p.stepT || 0) + dt;
        if (p.stepT > 0.22) {
          p.stepT = 0;
          const tl = room.tile(Math.floor(p.x / T), Math.floor((p.y + 3) / T));
          if (tl && tl.ground === 'dirt') game.particles.push({ x: p.x + rnd(-3, 3), y: p.y + 4, vx: rnd(-8, 8), vy: rnd(-10, -4), life: 0.35, c: '#e0c898', s: 1 });
          if (tl && tl.ground === 'grass' && Math.random() < 0.3) game.particles.push({ x: p.x + rnd(-3, 3), y: p.y + 3, vx: rnd(-12, 12), vy: rnd(-16, -8), life: 0.3, c: '#7cc456', s: 1 });
        }
      }
    },

    spawn(kind, anywhere) {
      const p = { x: rnd(-20, G.W + 20), y: anywhere ? rnd(-10, G.RH) : rnd(-30, -4), t: rnd(0, 10), life: Infinity };
      switch (kind) {
        case 'folhas': p.c = ['#5aa84e', '#8cc84a', '#d8a040', '#c86a30'][Math.floor(rnd(0, 4))]; p.vx = rnd(10, 22); p.vy = rnd(12, 22); break;
        case 'petalas': p.c = ['#ffc0d8', '#ff9ac0', '#fff0f6'][Math.floor(rnd(0, 3))]; p.vx = rnd(14, 26); p.vy = rnd(8, 16); break;
        case 'vagalumes': p.y = rnd(10, G.RH - 10); p.vx = rnd(-6, 6); p.vy = rnd(-6, 6); break;
        case 'chuva': p.vx = -40; p.vy = rnd(220, 280); p.y = anywhere ? rnd(-10, G.RH) : rnd(-20, 0); p.groundY = rnd(p.y + 10, G.RH + 10); break;
        case 'neve': p.vx = rnd(-4, 4); p.vy = rnd(10, 22); p.s = Math.random() < 0.3 ? 2 : 1; break;
        case 'poeira': p.y = rnd(0, G.RH); p.vx = rnd(-3, 3); p.vy = rnd(-4, -1); break;
      }
      return p;
    },
    move(p, kind, dt, time) {
      p.t += dt;
      if (kind === 'vagalumes' || kind === 'poeira') {
        p.vx += rnd(-20, 20) * dt; p.vy += rnd(-20, 20) * dt;
        p.vx = G.clamp(p.vx, -8, 8); p.vy = G.clamp(p.vy, -8, 8);
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < -10) p.x = G.W + 10; if (p.x > G.W + 10) p.x = -10;
        if (p.y < -10) p.y = G.RH + 10; if (p.y > G.RH + 10) p.y = -10;
        return;
      }
      const wind = G.wind(time, p.x, p.y);
      p.x += (p.vx + (kind === 'chuva' ? 0 : wind * 14)) * dt;
      p.y += p.vy * dt;
      if (kind === 'chuva' && p.y > p.groundY) p.dead = true;
      if (p.y > G.RH + 10 || p.x > G.W + 30 || p.x < -40) p.dead = true;
    },

    // Desenha toda a ambientação de uma sala por cima dela. (ox, oy) = deslocamento da sala.
    draw(b, room, ox, oy, game, o) {
      o = o || {};
      const a = this.of(room, game.project), t = game.time, TM = a.T;
      b.save();
      b.translate(Math.round(ox), Math.round(oy));
      b.beginPath(); b.rect(0, 0, G.W, G.RH); b.clip();

      // sombra das nuvens
      if (a.clouds) {
        b.fillStyle = 'rgba(16,24,60,0.075)';
        for (const c of CLOUDS) {
          b.beginPath();
          for (const [px, py, w, h] of c.parts) b.ellipse(Math.round(c.x + px), Math.round(c.y + py), w, h * 0.8, 0, 0, Math.PI * 2);
          b.fill();
        }
      }

      // raios de sol (diagonais, pulsando devagar)
      if (a.rays) {
        b.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {
          const k = 0.035 + 0.025 * Math.sin(t * 0.6 + i * 1.7);
          b.fillStyle = `rgba(255,240,190,${Math.max(0, k)})`;
          const x0 = 20 + i * 64 + Math.sin(t * 0.2 + i) * 8;
          b.beginPath(); b.moveTo(x0, -4); b.lineTo(x0 + 22, -4); b.lineTo(x0 - 50, G.RH + 4); b.lineTo(x0 - 72, G.RH + 4); b.fill();
        }
        b.globalCompositeOperation = 'source-over';
      }

      // luzes
      const lights = this.lights(room, game, a, o);
      const dark = Math.min(0.95, (TM.dark || 0) + (a.W.dark || 0)) * (o.preview ? 0.6 : 1);
      if (dark > 0) {
        if (!lightC) lightC = canvas(G.W, G.RH);
        const lc = lightC.getContext('2d');
        lc.globalCompositeOperation = 'source-over';
        lc.clearRect(0, 0, G.W, G.RH);
        lc.fillStyle = hexA(TM.darkColor || '#000010', dark);
        lc.fillRect(0, 0, G.W, G.RH);
        lc.globalCompositeOperation = 'destination-out';
        for (const L of lights) {
          lc.fillStyle = steppedGradient(lc, L.x, L.y, L.r, (v) => `rgba(0,0,0,${Math.min(1, v * 1.5)})`, 10);
          lc.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
        }
        b.drawImage(lightC, 0, 0);
        // coisas que brilham sozinhas (janelas acesas, néon, chamas) ficam por cima do escuro
        if (dark > 0.2) {
          for (let ty = 0; ty < G.ROWS; ty++) for (let tx = 0; tx < G.COLS; tx++) {
            const tl = room.tile(tx, ty);
            if (tl && tl.glow) tl.glow(b, tx * T, ty * T, tx, ty, room, t);
          }
        }
      }
      // brilho colorido das luzes
      if (lights.length) {
        b.globalCompositeOperation = 'lighter';
        const gk = (TM.glow || 1) * 0.09;
        for (const L of lights) {
          if (!L.color) continue;
          const r = L.r * 0.55;
          b.fillStyle = steppedGradient(b, L.x, L.y, r, (v) => hexA(L.color, v * v * gk * (L.k || 1)), 4);
          b.fillRect(L.x - r, L.y - r, r * 2, r * 2);
        }
        b.globalCompositeOperation = 'source-over';
      }

      // filtro de cor da hora do dia
      if (TM.tint) {
        b.globalCompositeOperation = TM.tintMode || 'soft-light';
        b.globalAlpha = TM.tintA || 0.3;
        b.fillStyle = TM.tint; b.fillRect(0, 0, G.W, G.RH);
        b.globalAlpha = 1; b.globalCompositeOperation = 'source-over';
      }

      // clima
      const st = this.state(room);
      for (const p of st.parts) this.drawPart(b, p, a.weather, t);

      // vinheta suave
      if (a.vignette !== false) {
        if (!vigC) {
          vigC = canvas(G.W, G.RH);
          const v = vigC.getContext('2d');
          const gr = v.createRadialGradient(G.W / 2, G.RH / 2, G.RH * 0.45, G.W / 2, G.RH / 2, G.W * 0.7);
          gr.addColorStop(0, 'rgba(5,6,26,0)'); gr.addColorStop(1, 'rgba(5,6,26,0.28)');
          v.fillStyle = gr;
          v.fillRect(0, 0, G.W, G.RH);
        }
        b.drawImage(vigC, 0, 0);
      }
      b.restore();
    },

    // Quão escura está a sala (0..1): usado pelos tiles (janelas acesas à noite)
    darkness(room) {
      const a = this.of(room, G.Project.data);
      return Math.min(0.95, (a.T.dark || 0) + (a.W.dark || 0));
    },

    lights(room, game, a, o) {
      const L = [], t = game.time, darkNow = (a.T.dark || 0) + (a.W.dark || 0);
      for (let ty = 0; ty < G.ROWS; ty++) for (let tx = 0; tx < G.COLS; tx++) {
        const tl = room.tile(tx, ty);
        if (tl && tl.light) {
          const li = typeof tl.light === 'function' ? tl.light(tx, ty) : tl.light;
          if (li.night && darkNow < 0.2) continue; // postes e vitrines só acendem no escuro
          const f = li.steady ? 1 : 1 + Math.sin(t * 9 + tx * 3) * 0.04 + Math.sin(t * 23 + ty) * 0.03;
          L.push({ x: tx * T + 8, y: ty * T + (li.y == null ? 4 : li.y), r: li.r * f, color: li.color, k: li.k });
        }
      }
      for (const e of room.entities) {
        const li = typeof e.light === 'function' ? e.light(t) : e.light;
        if (li && !e.dead) L.push({ x: e.x, y: e.y - (li.dy || 4), r: li.r, color: li.color, k: li.k });
      }
      const pp = game.party;
      if (!o.preview && pp && pp.lanternOn && pp.char && pp.char.ability === 'lanterna' && room === game.room) {
        const rad = (pp.char.params && pp.char.params.radius) || G.Abilities.lanterna.params.radius;
        L.push({ x: pp.x, y: pp.y - 8 - (pp.z || 0), r: rad + Math.sin(t * 3) * 2, color: '#fff0b0', k: 1 });
      } else if (!o.preview && pp && a.T.lantern && room === game.room) {
        const p = game.party;
        L.push({ x: p.x, y: p.y - 6 - (p.z || 0), r: a.T.lantern + Math.sin(t * 4) * 1.5, color: '#ffe0a0', k: 0.6 });
      }
      if (a.weather === 'vagalumes') {
        for (const p of this.state(room).parts) {
          const on = (Math.sin(p.t * 2.2) + 1) / 2;
          if (on > 0.3) L.push({ x: p.x, y: p.y, r: 6 * on + 3, color: '#c8ff60', k: on * 0.6 });
        }
      }
      return L;
    },

    drawPart(b, p, kind, t) {
      const x = Math.round(p.x), y = Math.round(p.y);
      switch (kind) {
        case 'folhas': case 'petalas': {
          const f = Math.floor(p.t * 6) % 4;
          R(b, p.c, x, y, f % 2 ? 1 : 2, f % 2 ? 2 : 1);
          if (f === 0) R(b, 'rgba(0,0,0,0.25)', x + 6, y + 10, 2, 1);
          break;
        }
        case 'vagalumes': {
          const on = (Math.sin(p.t * 2.2) + 1) / 2;
          R(b, on > 0.5 ? '#f0ffa0' : '#a8d040', x, y, 1, 1);
          if (on > 0.7) { R(b, 'rgba(200,255,96,0.5)', x - 1, y, 3, 1); R(b, 'rgba(200,255,96,0.5)', x, y - 1, 1, 3); }
          break;
        }
        case 'chuva':
          R(b, 'rgba(180,210,255,0.55)', x, y, 1, 4); R(b, 'rgba(180,210,255,0.35)', x + 1, y - 3, 1, 3);
          if (p.y > p.groundY - 6 && p.y < G.RH) { R(b, 'rgba(200,225,255,0.6)', x - 1, Math.round(p.groundY), 3, 1); }
          break;
        case 'neve': R(b, '#ffffff', x, y, p.s || 1, p.s || 1); break;
        case 'poeira': R(b, 'rgba(255,240,200,' + (0.25 + 0.25 * Math.sin(p.t * 1.5)) + ')', x, y, 1, 1); break;
      }
    },
  };
  G.Ambience = Ambience;
})();
