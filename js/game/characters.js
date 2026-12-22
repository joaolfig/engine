// Visual dos personagens. Os DADOS (nome, velocidade, cores...) vêm do projeto.json;
// aqui ficam só os "estilos" de desenho que o projeto pode escolher em look.style.
// Para trocar por sprites desenhados à mão: crie um estilo que faça ctx.drawImage(...).
(function () {
  const R = G.rect;

  // ---------- esqueleto dos personagens ----------
  // Todo estilo é montado com as mesmas peças: pernas, tronco, braços e cabeça. Assim as poses
  // (andar, atacar, empurrar, pular, carregar...) valem pra todos.
  //
  // Caminhada em 4 tempos: passo, corpo sobe 1 px, outro passo, sobe de novo. Os braços balançam
  // ao contrário das pernas. De lado, as pernas abrem em passada e o pé aponta pra frente.
  //
  // o.pose: idle | walk | attack | spin | charge | push | jump | swim | carry | shield
  // o.p: progresso do ataque (0 a 1)

  function darken(c, k) {
    if (!c || c[0] !== '#' || c.length < 7) return c;
    k = k == null ? 0.72 : k;
    const n = parseInt(c.slice(1, 7), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
    return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
  }
  G.darken = darken;

  // Retângulos relativos ao pé (dx a partir do centro). Olhando pra esquerda, tudo é espelhado.
  function kit(b, x, y, f, ox) {
    const m = f === 'left' ? -1 : 1, bx = x + m * (ox || 0);
    const r = (c, dx, dy, w, h) => {
      if (!c || w <= 0 || h <= 0) return;
      R(b, c, m === 1 ? bx + dx : bx - dx - w, y + dy, w, h);
    };
    // cantos de cima arredondados (cabeça, elmo, ombros)
    r.top = (c, dx, dy, w, h) => { r(c, dx + 1, dy, w - 2, 1); r(c, dx, dy + 1, w, h - 1); };
    // os quatro cantos arredondados
    r.round = (c, dx, dy, w, h) => { r(c, dx + 1, dy, w - 2, h); r(c, dx, dy + 1, w, h - 2); };
    return r;
  }

  function poseOf(f, fr, o) {
    const pose = o.pose || (fr ? 'walk' : 'idle');
    const ph = (((fr | 0) % 4) + 4) % 4;
    const moving = pose === 'walk' || pose === 'push' || pose === 'swim' || ((pose === 'carry' || pose === 'shield' || pose === 'charge') && o.moving);
    const side = f === 'left' || f === 'right';
    const p = o.p || 0;
    const strike = pose === 'attack' || pose === 'spin' || pose === 'charge';
    // step > 0: perna esquerda (ou a de perto, de lado) na frente
    const step = moving ? [1, 0, -1, 0][ph] : strike ? 1 : 0;
    const bob = moving && (ph & 1) ? -1 : 0;
    const lean = pose === 'push' || (strike && (pose !== 'attack' || p > 0.25)) ? 1 : 0;
    return { pose, ph, moving, side, p, step, bob, lean, strike, f };
  }

  // Monta o boneco. S = medidas e enfeites do estilo.
  function rig(b, L, x, y, f, fr, o, S) {
    const g = poseOf(f, fr, o);
    const { side, step, pose } = g;
    const dip = !side && g.lean && f === 'down' ? 1 : 0; // de frente, o peso vai pra baixo
    const leg = kit(b, x, y, f, 0);
    const up = kit(b, x, y, f, side ? g.lean : 0); // corpo inclina pra frente
    const tw = side ? S.tw - 2 : S.tw, th = S.th || 6, hh = S.hh || 6, hw = side ? S.hw - 1 : S.hw;
    const tb = -4 + g.bob + dip, tt = tb - th, ht = tt - hh;
    Object.assign(g, { L, S, leg, up, tw, th, hh, hw, tb, tt, ht, x0: -(tw >> 1), x1: tw - (tw >> 1) });
    const skin = L.skin, sleeve = S.sleeve || L.body, legC = S.legs || L.dark;

    if (S.behind) S.behind(g);
    // pernas
    if (pose === 'jump') {
      if (side) { leg(darken(legC), -3, tb, 2, 2); leg(legC, 0, tb, 2, 3); if (S.shoe) leg(S.shoe, 0, tb + 2, 3, 1); }
      else { const lw = S.lw || 2; leg(legC, -1 - lw, tb, lw, 2); leg(legC, 1, tb, lw, 3); if (S.shoe) { leg(S.shoe, -1 - lw, tb + 1, lw, 1); leg(S.shoe, 1, tb + 2, lw, 1); } }
    } else if (!side) {
      const lw = S.lw || 2, lb = step < 0 ? -1 : 0, rb = step > 0 ? -1 : 0;
      leg(legC, -1 - lw, tb, lw, lb - tb); leg(legC, 1, tb, lw, rb - tb);
      if (S.shoe) { leg(S.shoe, -1 - lw, lb - 1, lw, 1); leg(S.shoe, 1, rb - 1, lw, 1); }
    } else {
      const fwd = 1, back = -3, mid = -1;
      const near = step > 0 ? fwd : step < 0 ? back : mid, far = step > 0 ? back : step < 0 ? fwd : 0;
      const one = (c, sc, fx) => {
        leg(c, -1, tb, 2, 2); leg(c, fx, tb + 2, 2, -tb - 2);
        if (sc) leg(sc, fx, -1, 3, 1);
      };
      one(darken(legC), S.shoe && darken(S.shoe), far);
      one(legC, S.shoe, near);
    }
    // tronco
    up.top(L.body, g.x0, tt, tw, th);
    if (side) up(L.bodyD, g.x0, tt, 1, th);
    else up(L.bodyD, g.x1 - 1, tt, 1, th);
    if (S.torso) S.torso(g);
    // braços
    arms(g, sleeve, skin);
    // cabeça
    if (side) up.round(skin, -2, ht, hw, hh);
    else up.round(skin, -(hw >> 1), ht, hw, hh);
    if (S.head) S.head(g);
    if (f !== 'up' && !S.noEyes) {
      const ey = tt - 3, c = S.eye || '#1d1a26';
      if (side) up(c, 2, ey, 1, 2);
      else { up(c, -2, ey, 1, 2); up(c, 1, ey, 1, 2); }
    }
    if (S.front) S.front(g);
  }

  function arms(g, sleeve, hand) {
    const { up, side, step, pose, p, tt, f } = g;
    const arm = (dx, dy, len) => { up(sleeve, dx, dy, 1, len - 1); up(hand, dx, dy + len - 1, 1, 1); };
    if (!side) {
      const l = g.x0 - 1, r = g.x1;
      if (pose === 'carry') { up(sleeve, l, tt - 3, 1, 4); up(hand, l, tt - 4, 1, 1); up(sleeve, r, tt - 3, 1, 4); up(hand, r, tt - 4, 1, 1); return; }
      if (pose === 'jump') { up(sleeve, l, tt - 1, 1, 2); up(hand, l, tt - 2, 1, 1); up(sleeve, r, tt - 1, 1, 2); up(hand, r, tt - 2, 1, 1); return; }
      if (pose === 'push') {
        if (f === 'down') { up(sleeve, l, tt + 1, 1, 2); up(sleeve, r, tt + 1, 1, 2); up(hand, l + 2, tt + 3, 2, 1); up(hand, r - 3, tt + 3, 2, 1); }
        else { up(sleeve, l, tt + 1, 1, 2); up(sleeve, r, tt + 1, 1, 2); }
        return;
      }
      if (g.strike || pose === 'shield') {
        arm(l, tt + 1, 4);
        if (f === 'up') { up(sleeve, r, tt - 3, 1, 4); up(hand, r, tt - 4, 1, 1); }
        else if (pose === 'attack' && p < 0.25) { up(sleeve, r, tt - 1, 1, 3); up(hand, r, tt - 2, 1, 1); }
        else { up(sleeve, r - 1, tt + 1, 2, 3); up(hand, r - 1, tt + 4, 2, 2); }
        return;
      }
      // andar: o braço do lado oposto à perna da frente vem junto
      arm(l, tt + 1, step < 0 ? 5 : step > 0 ? 3 : 4);
      arm(r, tt + 1, step > 0 ? 5 : step < 0 ? 3 : 4);
      return;
    }
    // de lado: só o braço de perto aparece
    if (pose === 'carry') { up(sleeve, 0, tt - 3, 2, 4); up(hand, 0, tt - 4, 2, 1); return; }
    if (pose === 'jump') { up(sleeve, -1, tt - 2, 2, 3); up(hand, -1, tt - 3, 2, 1); return; }
    if (pose === 'push' || pose === 'shield') { up(sleeve, 0, tt + 1, 3, 2); up(hand, 3, tt + 1, 2, 2); return; }
    if (g.strike) {
      if (pose === 'attack' && p < 0.25) { up(sleeve, -3, tt + 1, 3, 2); up(hand, -4, tt + 1, 1, 2); }
      else { up(sleeve, 0, tt + 1, 4, 2); up(hand, 4, tt + 1, 2, 2); }
      return;
    }
    const sw = pose === 'swim' ? (g.ph < 2 ? 1 : -1) : -step; // braço ao contrário da perna de perto
    if (sw > 0) { up(sleeve, 0, tt + 1, 2, 3); up(hand, 1, tt + 4, 2, 1); }
    else if (sw < 0) { up(sleeve, -2, tt + 1, 2, 3); up(hand, -3, tt + 4, 2, 1); }
    else { up(sleeve, -1, tt + 1, 2, 3); up(hand, -1, tt + 4, 2, 1); }
  }

  // Cabelo, cachecol e rabo de cavalo atrasam 1 tempo em relação ao corpo (balançam).
  const lag = (g) => (g.moving ? -g.bob : 0);

  // (x, y) = ponto do pé, centro. f = direção. fr = quadro da caminhada (0 a 3). o = pose.
  G.Styles = {
    // Robusto, com elmo, ombreiras e pluma.
    knight(b, L, x, y, f, fr, o) {
      rig(b, L, x, y, f, fr, o || {}, {
        tw: 10, hw: 8, lw: 3, shoe: darken(L.dark, 0.6),
        torso(g) {
          const { up, L, x0, tw, tb, tt, side } = g;
          up(L.trim, x0, tb - 2, tw, 1); // cinto
          if (!side) { up(L.bodyD, x0 - 1, tt, 2, 2); up(L.bodyD, g.x1 - 1, tt, 2, 2); }
          else up(L.bodyD, -1, tt, 3, 2);
        },
        head(g) {
          const { up, L, ht, f, side, hh } = g, h = L.hair;
          if (f === 'up') up.round(h, -4, ht - 1, 8, hh + 1);
          else if (side) { up.top(h, -3, ht - 1, 8, 3); up(h, -3, ht + 2, 2, hh - 2); up(darken(h), -2, ht + 2, 1, hh - 2); }
          else { up.top(h, -4, ht - 1, 8, 3); up(h, -4, ht + 2, 1, 3); up(h, 3, ht + 2, 1, 3); up(darken(h), -4, ht + 1, 8, 1); }
          up(L.trim, -1, ht - 3, 2, 2); // pluma
          if (side) up(L.trim, -2 - lag(g), ht - 2, 1, 1);
        },
      });
    },

    // Magrinha, rabo de cavalo e cachecol que balançam.
    acro(b, L, x, y, f, fr, o) {
      rig(b, L, x, y, f, fr, o || {}, {
        tw: 8, hw: 8, lw: 2,
        behind(g) {
          const { up, L, ht, f, side } = g, s = lag(g);
          if (f === 'down') up(L.hair, 4, ht + 2 + s, 1, 3); // ponta do rabo aparece atrás
          if (side) { up(L.hair, -4, ht + 1 + s, 2, 2); up(L.hair, -5, ht + 3 + s, 2, 2); }
        },
        torso(g) {
          const { up, L, x0, tw, tt, side, moving, ph } = g;
          up(L.trim, x0, tt, tw, 2); // cachecol
          if (side) up(L.trim, x0 - 2, tt + 1 + (moving && ph & 1 ? 0 : 1), 2, 1); // ponta voando
        },
        head(g) {
          const { up, L, ht, f, side, hh, tt } = g, h = L.hair, s = lag(g);
          if (f === 'up') { up.round(h, -4, ht - 1, 8, hh + 1); up(h, -1, tt - 1 + s, 2, 3); up(darken(h), -1, tt + 1 + s, 2, 1); }
          else if (side) { up.top(h, -2, ht - 1, 8, 2); up(h, -2, ht + 1, 3, 3); up(h, 4, ht, 1, 2); }
          else { up.top(h, -4, ht - 1, 8, 2); up(h, -4, ht + 1, 1, 2); up(h, 3, ht + 1, 1, 2); up(h, -1, ht + 1, 2, 1); }
        },
      });
    },

    // Morador da cidade: moletom com capuz, calça jeans, tênis, boné e mochila.
    urbano(b, L, x, y, f, fr, o) {
      rig(b, L, x, y, f, fr, o || {}, {
        tw: 10, hw: 8, lw: 3, shoe: '#1d1a26',
        behind(g) {
          const { up, L, tt, side } = g;
          if (side) up(darken(L.bodyD, 0.9), g.x0 - 2, tt + 1, 2, 4); // mochila
        },
        torso(g) {
          const { up, L, x0, tw, tb, tt, f } = g;
          up(L.bodyD, x0, tb - 1, tw, 1);
          if (f === 'down') { up(L.trim, -2, tt + 1, 1, 2); up(L.trim, 1, tt + 1, 1, 2); }
          if (f === 'up') { up(L.bodyD, -4, tt + 1, 8, 4); up(darken(L.bodyD), -4, tt + 1, 1, 4); up(darken(L.bodyD), 3, tt + 1, 1, 4); }
        },
        head(g) {
          const { up, L, ht, f, side, hh } = g, c = L.trim;
          if (f === 'up') { up(L.hair, -4, ht + 2, 8, hh - 2); up.top(c, -4, ht - 1, 8, 3); up(darken(c), -2, ht + 2, 4, 1); }
          else if (side) { up(L.hair, -2, ht + 2, 2, 3); up.top(c, -2, ht - 1, 8, 3); up(darken(c), 4, ht + 1, 3, 1); }
          else { up.top(c, -5, ht - 1, 10, 3); up(darken(c), -4, ht + 2, 8, 1); up(L.hair, -4, ht + 3, 1, 2); up(L.hair, 3, ht + 3, 1, 2); }
        },
      });
    },

    // Criaturinha redonda com barbatanas. Achata no passo e estica entre os passos.
    blob(b, L, x, y, f, fr, o) {
      const g = poseOf(f, fr, o || {});
      const up = kit(b, x, y, f, g.side ? g.lean : 0), feet = kit(b, x, y, f, 0);
      const sq = g.moving && !(g.ph & 1) ? 1 : 0, st = g.moving && g.ph & 1 ? 1 : 0;
      const w = 10 + sq * 2, h = 8 - sq + st, top = -2 - h - st;
      // pezinhos: alternam no passo
      if (g.pose !== 'jump') {
        const a = g.step > 0 ? -1 : 0, c = g.step < 0 ? -1 : 0;
        if (g.side) { feet(darken(L.dark), g.step > 0 ? -3 : 1, -1, 3, 1); feet(L.dark, g.step > 0 ? 1 : g.step < 0 ? -3 : -1, -1, 3, 1); }
        else { feet(L.dark, -4, -1 + a, 3, 1); feet(L.dark, 1, -1 + c, 3, 1); }
      }
      up(L.body, -(w >> 1), top, w, h);
      up(L.body, -(w >> 1) + 1, top - 1, w - 2, 1);
      up(L.body, -(w >> 1) + 1, top + h, w - 2, 1);
      up(L.bodyD, (w >> 1) - 1, top + 1, 1, h - 1);
      up(L.hair, -1, top - 3, 2, 2); up(L.hair, 0, top - 4 + (g.moving ? -g.bob : 0), 2, 1); // antena
      if (f !== 'up') up(L.trim, -3, top + 4, 6, 3);
      // barbatanas (braços)
      const flap = g.pose === 'carry' || g.pose === 'jump' ? -3 : g.strike || g.pose === 'push' ? 0 : g.moving ? (g.ph & 1 ? -1 : 1) : 1;
      if (g.side) up(L.hair, g.strike || g.pose === 'push' || g.pose === 'shield' ? 4 : -1, top + 4 + flap, 2, 2);
      else { up(L.hair, -(w >> 1) - 1, top + 4 + flap, 1, 3); up(L.hair, (w >> 1), top + 4 + (g.strike ? -2 : flap), 1, 3); }
      const pu = '#13223a', ey = top + 1;
      if (f === 'down') { up('#fff', -4, ey, 3, 3); up('#fff', 1, ey, 3, 3); up(pu, -3, ey + 1, 1, 2); up(pu, 2, ey + 1, 1, 2); }
      else if (g.side) { up('#fff', 2, ey, 3, 3); up(pu, 4, ey + 1, 1, 2); up(L.hair, -(w >> 1) - 2, top + 3, 2, 3); }
      else up(L.hair, -1, top + h - 2, 2, 2);
    },
  };

  // Desenha um personagem. o = { facing, frame (0 a 3), pose, p, moving, z (altura do pulo), swim, scale }
  G.drawChar = function (b, id, x, y, o) {
    const c = G.Characters[id];
    if (c) G.drawLook(b, c.look, x, y, o);
  };
  G.drawLook = function (b, L, x, y, o) {
    o = o || {};
    if (!L) return;
    x = Math.round(x);
    y = Math.round(y - (o.z || 0));
    b.save();
    if (o.scale != null && o.scale !== 1) {
      b.translate(x, y - 6); b.scale(o.scale, o.scale); b.translate(-x, -(y - 6));
    }
    if (o.swim) {
      b.beginPath(); b.rect(x - 12, y - 26, 24, 20); b.clip();
      y += 3;
    }
    if (!(L.sprite && G.drawSprite(b, L, x, y, o.facing || 'down', o.frame || 0))) {
      (G.Styles[L.style] || G.Styles.knight)(b, L, x, y, o.facing || 'down', o.frame || 0, o);
    }
    b.restore();
  };

  G.ripple = function (b, x, y, t) {
    const w = 10 + Math.round(Math.sin(t * 6));
    x = Math.round(x); y = Math.round(y);
    R(b, '#d6f0ff', x - (w >> 1), y - 5, w, 1);
    R(b, '#9fd8f7', x - (w >> 1) - 1, y - 4, w + 2, 1);
  };

  // Traços passivos que o projeto pode dar a um personagem em "traits".
  G.Traits = {
    nadar: 'Atravessa água funda',
    empurrar: 'Empurra blocos pesados',
  };
})();
