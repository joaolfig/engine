// Interface no estilo JRPG (janelas azuis com borda chanfrada, cursor ▶, ícones de itens).
// As cores vêm de settings.ui do projeto (o game designer escolhe a identidade visual).
(function () {
  const R = G.rect;

  G.UI_DEFAULTS = {
    windowTop: '#3a56c8',     // degradê da janela (topo)
    windowBottom: '#0e1550',  // degradê da janela (base)
    border: '#f4f4fc',        // borda clara
    borderShade: '#8a94c8',   // linha interna da borda
    outline: '#05061a',       // contorno externo
    text: '#ffffff',
    textShadow: '#0a0c30',
    highlight: '#ffd86b',     // cursor e texto selecionado
    muted: '#a8b4e8',
    danger: '#ff7a8a',
    good: '#8fe39b',
    hudTop: '#1c2468',        // barra do HUD
    hudBottom: '#0a0e34',
    skyTop: '#05061a',        // céu da tela de título
    skyBottom: '#2a2f7a',
    logoTop: '#fff6c8',       // degradê do logo
    logoBottom: '#e08a1e',
  };
  G.UITheme = Object.assign({}, G.UI_DEFAULTS);

  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
  }
  G.mixColor = mix;

  const UI = {
    get t() { return G.UITheme; },

    // Degradê em faixas (cara de 16 bits). bands = quantos tons.
    bands(b, x, y, w, h, top, bottom, n) {
      n = n || 6;
      for (let i = 0; i < n; i++) {
        const y0 = y + Math.floor((h * i) / n), y1 = y + Math.floor((h * (i + 1)) / n);
        R(b, mix(top, bottom, i / (n - 1)), x, y0, w, y1 - y0);
      }
    },

    // Janela JRPG. (x,y,w,h) em pixels do jogo.
    window(b, x, y, w, h, o) {
      o = o || {};
      const t = this.t;
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      // contorno escuro com cantos chanfrados
      R(b, t.outline, x + 2, y, w - 4, h);
      R(b, t.outline, x, y + 2, w, h - 4);
      R(b, t.outline, x + 1, y + 1, w - 2, h - 2);
      // borda clara
      R(b, t.border, x + 2, y + 1, w - 4, h - 2);
      R(b, t.border, x + 1, y + 2, w - 2, h - 4);
      // linha interna
      R(b, t.borderShade, x + 3, y + 2, w - 6, h - 4);
      R(b, t.borderShade, x + 2, y + 3, w - 4, h - 6);
      // fundo
      this.bands(b, x + 3, y + 3, w - 6, h - 6, o.top || t.windowTop, o.bottom || t.windowBottom, o.bands || 7);
      // brilho no topo
      R(b, 'rgba(255,255,255,0.12)', x + 3, y + 3, w - 6, 1);
    },

    text(b, s, x, y, o) {
      o = o || {};
      return G.Font.draw(b, s, x, y, {
        color: o.color || this.t.text,
        shadow: o.shadow === undefined ? this.t.textShadow : o.shadow,
        outline: o.outline, align: o.align, scale: o.scale,
      });
    },

    // Cursor ▶ que balança, como em JRPG.
    cursor(b, x, y, time) {
      const dx = Math.floor(time * 4) % 2;
      G.Font.draw(b, '▶', x + dx, y, { color: this.t.highlight, outline: this.t.outline });
    },

    // Seta ▼ piscando no fim da caixa de diálogo
    more(b, x, y, time) {
      if (Math.floor(time * 3) % 2) return;
      G.Font.draw(b, '▼', x, y + (Math.floor(time * 6) % 2), { color: this.t.highlight, outline: this.t.outline });
    },
  };
  G.UI = UI;

  // ---------------- Ícones de itens (pixel art) ----------------
  // (b, x, y) = canto superior esquerdo de uma área 10x10. c = cor principal do item.
  G.ItemIcons = {
    coracao(b, x, y) { G.drawHeart(b, x + 1, y + 2, 2); },
    vida(b, x, y) {
      G.drawHeart(b, x + 1, y + 2, 2);
      R(b, '#ffffff', x + 7, y, 3, 1); R(b, '#ffffff', x + 8, y - 1, 1, 3);
    },
    chave(b, x, y, c) {
      c = c || '#ffd86b';
      R(b, '#5a3a08', x + 1, y + 1, 5, 5); R(b, c, x + 2, y + 1, 3, 5); R(b, c, x + 1, y + 2, 5, 3);
      R(b, '#5a3a08', x + 3, y + 3, 1, 1);
      R(b, c, x + 5, y + 3, 5, 1); R(b, c, x + 8, y + 4, 1, 2); R(b, c, x + 6, y + 4, 1, 1);
    },
    moeda(b, x, y, c) {
      c = c || '#ffd86b';
      R(b, '#7a4a08', x + 2, y + 1, 6, 8); R(b, '#7a4a08', x + 1, y + 2, 8, 6);
      R(b, c, x + 2, y + 2, 6, 6); R(b, '#fff3b0', x + 3, y + 2, 2, 1); R(b, '#b07818', x + 4, y + 4, 2, 3);
    },
    gema(b, x, y, c) {
      c = c || '#5fd7ff';
      R(b, '#123a5a', x + 2, y + 1, 6, 1); R(b, '#123a5a', x + 1, y + 2, 8, 2); R(b, '#123a5a', x + 2, y + 4, 6, 2);
      R(b, '#123a5a', x + 3, y + 6, 4, 2); R(b, '#123a5a', x + 4, y + 8, 2, 1);
      R(b, c, x + 3, y + 2, 4, 1); R(b, c, x + 2, y + 3, 6, 1); R(b, c, x + 3, y + 4, 4, 2); R(b, c, x + 4, y + 6, 2, 2);
      R(b, '#ffffff', x + 3, y + 3, 1, 1);
    },
    pocao(b, x, y, c) {
      c = c || '#ff5d8a';
      R(b, '#9aa4c0', x + 4, y, 2, 2); R(b, '#1d1a26', x + 2, y + 2, 6, 7); R(b, '#1d1a26', x + 3, y + 1, 4, 1);
      R(b, '#cfe6ff', x + 3, y + 2, 4, 2); R(b, c, x + 3, y + 4, 4, 4); R(b, '#ffffff', x + 3, y + 4, 1, 2);
    },
    poder(b, x, y) {
      for (let i = 0; i < 8; i++) R(b, '#8a5a08', x + 5 - ((i + 2) >> 1), y + 1 + i, ((i + 2) >> 1) * 2, 1);
      for (let i = 1; i < 7; i++) R(b, '#ffd86b', x + 5 - ((i + 1) >> 1), y + 1 + i, ((i + 1) >> 1) * 2, 1);
      R(b, '#ff3d5a', x + 4, y + 5, 2, 2);
    },
    bolota(b, x, y) {
      R(b, '#3a1e08', x + 1, y + 1, 8, 4); R(b, '#8a5a30', x + 2, y + 1, 6, 3); R(b, '#3a1e08', x + 4, y, 2, 1);
      R(b, '#3a1e08', x + 2, y + 5, 6, 4); R(b, '#5fa8ff', x + 3, y + 5, 4, 3); R(b, '#d0e8ff', x + 3, y + 5, 1, 2);
    },
    pena(b, x, y, c) {
      c = c || '#f4f4fc';
      for (let i = 0; i < 7; i++) { R(b, '#3a3654', x + 1 + i, y + 7 - i, 4, 3); R(b, c, x + 2 + i, y + 7 - i, 2, 2); }
      R(b, '#8a94c8', x + 1, y + 8, 2, 1);
    },
    bomba(b, x, y) {
      R(b, '#101428', x + 1, y + 3, 7, 7); R(b, '#3a4a8a', x + 2, y + 4, 5, 5); R(b, '#8a9ad8', x + 3, y + 4, 2, 2);
      R(b, '#c48d52', x + 6, y + 1, 1, 2); R(b, '#ff9a2a', x + 7, y, 2, 2);
    },
    bota(b, x, y, c) {
      c = c || '#d84a3a';
      R(b, '#2a1410', x + 2, y, 5, 9); R(b, '#2a1410', x + 2, y + 5, 8, 5);
      R(b, c, x + 3, y + 1, 3, 6); R(b, c, x + 3, y + 6, 6, 2); R(b, '#ffd86b', x + 3, y + 1, 3, 1); R(b, '#f4f4fc', x + 3, y + 8, 6, 1);
    },
    nadadeira(b, x, y, c) {
      c = c || '#4aa6e0';
      R(b, '#123a5a', x + 3, y, 4, 4); R(b, '#123a5a', x + 1, y + 3, 8, 7);
      R(b, c, x + 4, y + 1, 2, 4); R(b, c, x + 2, y + 5, 6, 4); R(b, '#123a5a', x + 4, y + 6, 1, 3); R(b, '#123a5a', x + 6, y + 6, 1, 3);
    },
    espada(b, x, y, c) {
      for (let i = 0; i < 6; i++) { R(b, '#3a3654', x + 3 + i, y + 5 - i, 3, 3); R(b, c || '#e6edf3', x + 4 + i, y + 5 - i, 1, 2); }
      R(b, '#ffd86b', x + 2, y + 5, 2, 2); R(b, '#ffd86b', x + 4, y + 7, 2, 2); R(b, '#8a5a30', x + 1, y + 8, 2, 2);
    },
    corrente(b, x, y) {
      for (let i = 0; i < 3; i++) { R(b, '#3a3654', x + i * 2, y + 7 - i * 2, 3, 3); R(b, '#d8dde8', x + 1 + i * 2, y + 8 - i * 2, 1, 1); }
      R(b, '#8a5a08', x + 5, y, 5, 5); R(b, '#ffd86b', x + 6, y + 1, 3, 3);
    },
    estrela(b, x, y, c) { G.Font.draw(b, '★', x + 1, y + 1, { color: c || '#ffd86b', shadow: '#5a3a08' }); },
    pergaminho(b, x, y, c) {
      c = c || '#f2e2b4';
      R(b, '#6b4a20', x + 1, y + 1, 8, 8); R(b, c, x + 2, y + 2, 6, 6);
      R(b, '#a07a40', x + 3, y + 3, 4, 1); R(b, '#a07a40', x + 3, y + 5, 3, 1);
    },
  };
  G.drawItemIcon = function (b, item, x, y) {
    if (!item) return;
    (G.ItemIcons[item.icon] || G.ItemIcons.estrela)(b, Math.round(x), Math.round(y), item.color);
  };
})();
