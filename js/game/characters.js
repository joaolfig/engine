// Visual dos personagens. Os DADOS (nome, velocidade, cores...) vêm do projeto.json;
// aqui ficam só os "estilos" de desenho que o projeto pode escolher em look.style.
// Para trocar por sprites desenhados à mão: crie um estilo que faça ctx.drawImage(...).
(function () {
  const R = G.rect;

  function eyes(b, f, x, y, c) {
    c = c || '#1d1a26';
    if (f === 'down') { R(b, c, x - 2, y, 1, 2); R(b, c, x + 1, y, 1, 2); }
    else if (f === 'left') R(b, c, x - 3, y, 1, 2);
    else if (f === 'right') R(b, c, x + 2, y, 1, 2);
  }

  // (x, y) = ponto do pé, centro. f = direção. fr = frame da caminhada (0/1).
  G.Styles = {
    // Robusto, com elmo e pluma.
    knight(b, L, x, y, f, fr) {
      R(b, L.dark, x - 4, y - 4, 3, fr ? 3 : 4);
      R(b, L.dark, x + 1, y - 4, 3, fr ? 4 : 3);
      R(b, L.body, x - 5, y - 11, 10, 7);
      R(b, L.trim, x - 5, y - 6, 10, 1);
      R(b, L.bodyD, x - 6, y - 10, 1, 4);
      R(b, L.bodyD, x + 5, y - 10, 1, 4);
      if (f === 'up') {
        R(b, L.hair, x - 5, y - 18, 10, 7);
      } else {
        R(b, L.skin, x - 4, y - 15, 8, 4);
        R(b, L.hair, x - 5, y - 18, 10, 3);
        eyes(b, f, x, y - 14);
      }
      R(b, L.trim, x - 1, y - 20, 2, 2);
    },

    // Magrinha, rabo de cavalo e cachecol.
    acro(b, L, x, y, f, fr) {
      R(b, L.dark, x - 3, y - 4, 2, fr ? 3 : 4);
      R(b, L.dark, x + 1, y - 4, 2, fr ? 4 : 3);
      R(b, L.body, x - 4, y - 10, 8, 6);
      R(b, L.trim, x - 4, y - 10, 8, 2);
      if (f === 'left') R(b, L.trim, x + 4, y - 10, 2, 1);
      if (f === 'right') R(b, L.trim, x - 6, y - 10, 2, 1);
      R(b, L.skin, x - 4, y - 16, 8, 6);
      R(b, L.hair, x - 4, y - 17, 8, 2);
      if (f === 'up') { R(b, L.hair, x - 4, y - 17, 8, 6); R(b, L.hair, x - 1, y - 12, 2, 3); }
      else if (f === 'left') { R(b, L.hair, x + 2, y - 16, 2, 3); R(b, L.hair, x + 4, y - 15, 2, 3); }
      else if (f === 'right') { R(b, L.hair, x - 4, y - 16, 2, 3); R(b, L.hair, x - 6, y - 15, 2, 3); }
      else { R(b, L.hair, x - 4, y - 16, 2, 1); R(b, L.hair, x + 2, y - 16, 2, 1); R(b, L.hair, x + 4, y - 14, 1, 3); }
      if (f !== 'up') eyes(b, f, x, y - 13);
    },

    // Morador da cidade: moletom com capuz, calça jeans, boné e mochila.
    urbano(b, L, x, y, f, fr) {
      R(b, '#1d1a26', x - 4, y - 1, 3, 1); R(b, '#1d1a26', x + 1, y - 1, 3, 1); // tênis
      R(b, L.dark, x - 4, y - 5, 3, fr ? 4 : 5); R(b, L.dark, x + 1, y - 5, 3, fr ? 5 : 4); // calça
      R(b, L.body, x - 5, y - 11, 10, 7); R(b, L.bodyD, x - 5, y - 5, 10, 1);
      R(b, L.trim, x - 1, y - 11, 2, 4); // cordão do capuz
      if (f === 'up') R(b, L.bodyD, x - 4, y - 11, 8, 5); // mochila
      if (f === 'left') R(b, L.bodyD, x + 4, y - 10, 2, 5);
      if (f === 'right') R(b, L.bodyD, x - 6, y - 10, 2, 5);
      R(b, L.skin, x - 4, y - 16, 8, 5);
      R(b, L.hair, x - 4, y - 16, 8, 1);
      R(b, L.trim, x - 5, y - 18, 10, 3); // boné
      if (f === 'down') R(b, L.trim, x - 4, y - 15, 8, 1);
      if (f === 'left') R(b, L.trim, x - 7, y - 16, 3, 1);
      if (f === 'right') R(b, L.trim, x + 4, y - 16, 3, 1);
      if (f === 'up') R(b, L.hair, x - 4, y - 15, 8, 4);
      else eyes(b, f, x, y - 14);
    },

    // Criaturinha redonda com barbatana.
    blob(b, L, x, y, f, fr) {
      const yy = y + (fr ? -1 : 0);
      R(b, L.dark, x - 4, y - 1, 3, 1);
      R(b, L.dark, x + 1, y - 1, 3, 1);
      R(b, L.body, x - 5, yy - 10, 10, 8);
      R(b, L.body, x - 4, yy - 11, 8, 1);
      R(b, L.body, x - 4, yy - 2, 8, 1);
      R(b, L.hair, x - 1, yy - 13, 2, 2);
      R(b, L.hair, x, yy - 14, 2, 1);
      if (f !== 'up') R(b, L.trim, x - 3, yy - 6, 6, 3);
      const pu = '#13223a';
      if (f === 'down') {
        R(b, '#fff', x - 4, yy - 9, 3, 3); R(b, '#fff', x + 1, yy - 9, 3, 3);
        R(b, pu, x - 3, yy - 8, 1, 2); R(b, pu, x + 2, yy - 8, 1, 2);
      } else if (f === 'left') {
        R(b, '#fff', x - 5, yy - 9, 3, 3); R(b, pu, x - 5, yy - 8, 1, 2); R(b, L.hair, x + 5, yy - 7, 2, 3);
      } else if (f === 'right') {
        R(b, '#fff', x + 2, yy - 9, 3, 3); R(b, pu, x + 4, yy - 8, 1, 2); R(b, L.hair, x - 7, yy - 7, 2, 3);
      } else {
        R(b, L.hair, x - 1, yy - 3, 2, 2);
      }
    },
  };

  // Desenha um personagem. o = { facing, frame, z (altura do pulo), swim, scale }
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
      (G.Styles[L.style] || G.Styles.knight)(b, L, x, y, o.facing || 'down', o.frame || 0);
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
