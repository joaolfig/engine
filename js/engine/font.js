// Fonte bitmap (pixel art) com acentos do português. Tudo é desenhado pixel a pixel no
// buffer de baixa resolução, então o texto fica nítido em qualquer escala.
// Métrica: maiúsculas têm 7 px de altura (linhas 0-6), minúsculas 5 (linhas 2-6),
// descendentes vão até a linha 8, acentos de maiúsculas ficam em -2..-1.
(function () {
  const G = (window.G = window.G || {});
  const g = (s) => s.split(' ');

  const GLYPHS = {
    A: g('.###. #...# #...# ##### #...# #...# #...#'),
    B: g('####. #...# #...# ####. #...# #...# ####.'),
    C: g('.###. #...# #.... #.... #.... #...# .###.'),
    D: g('####. #...# #...# #...# #...# #...# ####.'),
    E: g('##### #.... #.... ####. #.... #.... #####'),
    F: g('##### #.... #.... ####. #.... #.... #....'),
    G: g('.###. #...# #.... #.### #...# #...# .###.'),
    H: g('#...# #...# #...# ##### #...# #...# #...#'),
    I: g('### .#. .#. .#. .#. .#. ###'),
    J: g('..### ...#. ...#. ...#. #..#. #..#. .##..'),
    K: g('#...# #..#. #.#.. ##... #.#.. #..#. #...#'),
    L: g('#.... #.... #.... #.... #.... #.... #####'),
    M: g('#...# ##.## #.#.# #.#.# #...# #...# #...#'),
    N: g('#...# ##..# #.#.# #..## #...# #...# #...#'),
    O: g('.###. #...# #...# #...# #...# #...# .###.'),
    P: g('####. #...# #...# ####. #.... #.... #....'),
    Q: g('.###. #...# #...# #...# #.#.# #..#. .##.#'),
    R: g('####. #...# #...# ####. #.#.. #..#. #...#'),
    S: g('.#### #.... #.... .###. ....# ....# ####.'),
    T: g('##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..'),
    U: g('#...# #...# #...# #...# #...# #...# .###.'),
    V: g('#...# #...# #...# #...# #...# .#.#. ..#..'),
    W: g('#...# #...# #...# #.#.# #.#.# #.#.# .#.#.'),
    X: g('#...# #...# .#.#. ..#.. .#.#. #...# #...#'),
    Y: g('#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..'),
    Z: g('##### ....# ...#. ..#.. .#... #.... #####'),

    a: g('..... ..... .###. ....# .#### #...# .####'),
    b: g('#.... #.... ####. #...# #...# #...# ####.'),
    c: g('.... .... .### #... #... #... .###'),
    d: g('....# ....# .#### #...# #...# #...# .####'),
    e: g('..... ..... .###. #...# ##### #.... .###.'),
    f: g('..## .#.. #### .#.. .#.. .#.. .#..'),
    g: g('..... ..... .#### #...# #...# #...# .#### ....# .###.'),
    h: g('#.... #.... ####. #...# #...# #...# #...#'),
    i: g('# . # # # # #'),
    ı: g('. . # # # # #'),
    j: g('..# ... ..# ..# ..# ..# ..# #.# .#.'),
    k: g('#... #... #..# #.#. ##.. #.#. #..#'),
    l: g('#. #. #. #. #. #. .#'),
    m: g('..... ..... ##.#. #.#.# #.#.# #.#.# #.#.#'),
    n: g('..... ..... ####. #...# #...# #...# #...#'),
    o: g('..... ..... .###. #...# #...# #...# .###.'),
    p: g('..... ..... ####. #...# #...# #...# ####. #.... #....'),
    q: g('..... ..... .#### #...# #...# #...# .#### ....# ....#'),
    r: g('.... .... #.## ##.. #... #... #...'),
    s: g('..... ..... .#### #.... .###. ....# ####.'),
    t: g('.#.. .#.. #### .#.. .#.. .#.. ..##'),
    u: g('..... ..... #...# #...# #...# #...# .####'),
    v: g('..... ..... #...# #...# #...# .#.#. ..#..'),
    w: g('..... ..... #...# #...# #.#.# #.#.# .#.#.'),
    x: g('..... ..... #...# .#.#. ..#.. .#.#. #...#'),
    y: g('..... ..... #...# #...# #...# #...# .#### ....# .###.'),
    z: g('..... ..... ##### ...#. ..#.. .#... #####'),

    0: g('.###. #...# #..## #.#.# ##..# #...# .###.'),
    1: g('.#. ##. .#. .#. .#. .#. ###'),
    2: g('.###. #...# ....# ...#. ..#.. .#... #####'),
    3: g('####. ....# ....# .###. ....# ....# ####.'),
    4: g('...#. ..##. .#.#. #..#. ##### ...#. ...#.'),
    5: g('##### #.... ####. ....# ....# #...# .###.'),
    6: g('.###. #.... #.... ####. #...# #...# .###.'),
    7: g('##### ....# ...#. ..#.. .#... .#... .#...'),
    8: g('.###. #...# #...# .###. #...# #...# .###.'),
    9: g('.###. #...# #...# .#### ....# ....# .###.'),

    ' ': g('.. .. .. .. .. .. ..'),
    '.': g('. . . . . . #'),
    '·': g('. . . # . . .'),
    ',': g('.. .. .. .. .. .. .# #.'),
    '!': g('# # # # # . #'),
    '?': g('.###. #...# ....# ...#. ..#.. ..... ..#..'),
    ':': g('. . # . . . #'),
    ';': g('.. .. .# .. .. .. .# #.'),
    '-': g('.... .... .... #### .... .... ....'),
    '+': g('..... ..#.. ..#.. ##### ..#.. ..#.. .....'),
    '=': g('.... .... #### .... #### .... ....'),
    '/': g('....# ....# ...#. ..#.. .#... #.... #....'),
    '\\': g('#.... #.... .#... ..#.. ...#. ....# ....#'),
    '(': g('.# #. #. #. #. #. .#'),
    ')': g('#. .# .# .# .# .# #.'),
    '[': g('## #. #. #. #. #. ##'),
    ']': g('## .# .# .# .# .# ##'),
    '"': g('#.# #.# ... ... ... ... ...'),
    "'": g('# # . . . . .'),
    '*': g('..... #.#.# .###. ##### .###. #.#.# .....'),
    '<': g('...# ..#. .#.. #... .#.. ..#. ...#'),
    '>': g('#... .#.. ..#. ...# ..#. .#.. #...'),
    '_': g('..... ..... ..... ..... ..... ..... ..... #####'),
    '~': g('..... ..... .#..# #.##. ..... ..... .....'),
    '%': g('##..# ##..# ...#. ..#.. .#... #..## #..##'),
    '#': g('.#.#. ##### .#.#. .#.#. .#.#. ##### .#.#.'),
    '|': g('# # # # # # #'),
    '—': g('...... ...... ...... ###### ...... ...... ......'),
    '▶': g('#... ##.. ###. #### ###. ##.. #...'),
    '▼': g('..... ..... ##### .###. ..#.. ..... .....'),
    '↑': g('..#.. .###. #.#.# ..#.. ..#.. ..#.. ..#..'),
    '↓': g('..#.. ..#.. ..#.. ..#.. #.#.# .###. ..#..'),
    '←': g('....... ..#.... .#..... ####### .#..... ..#.... .......'),
    '→': g('....... ....#.. .....#. ####### .....#. ....#.. .......'),
    '×': g('..... #...# .#.#. ..#.. .#.#. #...# .....'),
    '♥': g('....... .##.##. ####### ####### .#####. ..###.. ...#...'),
    '★': g('...#... ...#... ####### .#####. ..###.. .##.##. .#...#.'),
    '●': g('..... .###. ##### ##### ##### .###. .....'),
    '♪': g('..### ..#.# ..#.. ..#.. ###.. ###.. .....'),
  };

  // Acentos: [linhas], desenhados acima da letra (minúsculas: linhas 0-1; maiúsculas: -2..-1)
  const MARKS = {
    acute: g('.# #.'),
    grave: g('#. .#'),
    circ: g('.#. #.#'),
    tilde: g('.##.# #.##.'),
    trema: g('... #.#'),
    cedil: g('.#. ##.'),
  };
  const COMPOSED = {
    á: ['a', 'acute'], à: ['a', 'grave'], â: ['a', 'circ'], ã: ['a', 'tilde'], ä: ['a', 'trema'],
    é: ['e', 'acute'], è: ['e', 'grave'], ê: ['e', 'circ'], ë: ['e', 'trema'],
    í: ['ı', 'acute'], ì: ['ı', 'grave'], î: ['ı', 'circ'], ï: ['ı', 'trema'],
    ó: ['o', 'acute'], ò: ['o', 'grave'], ô: ['o', 'circ'], õ: ['o', 'tilde'], ö: ['o', 'trema'],
    ú: ['u', 'acute'], ù: ['u', 'grave'], û: ['u', 'circ'], ü: ['u', 'trema'],
    ñ: ['n', 'tilde'], ç: ['c', 'cedil'],
    Á: ['A', 'acute'], À: ['A', 'grave'], Â: ['A', 'circ'], Ã: ['A', 'tilde'],
    É: ['E', 'acute'], Ê: ['E', 'circ'], Í: ['I', 'acute'],
    Ó: ['O', 'acute'], Ô: ['O', 'circ'], Õ: ['O', 'tilde'], Ú: ['U', 'acute'], Ü: ['U', 'trema'],
    Ñ: ['N', 'tilde'], Ç: ['C', 'cedil'],
  };
  const ALIAS = { '…': '...', '–': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '⚠': '!', '✓': '*', '↺': '*' };

  // Cada glifo vira uma lista de pixels [x, y] (y pode ser negativo para acentos de maiúsculas).
  const cache = {};
  function pixels(ch) {
    if (cache[ch]) return cache[ch];
    let rows, extra = null;
    if (GLYPHS[ch]) rows = GLYPHS[ch];
    else if (COMPOSED[ch]) { rows = GLYPHS[COMPOSED[ch][0]]; extra = COMPOSED[ch]; }
    else rows = GLYPHS['?'];
    const w = rows[0].length, px = [];
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') px.push([x, y]); });
    if (extra) {
      const m = MARKS[extra[1]], mw = m[0].length;
      const ox = Math.floor((w - mw) / 2);
      if (extra[1] === 'cedil') {
        m.forEach((r, y) => { for (let x = 0; x < mw; x++) if (r[x] === '#') px.push([ox + x, 7 + y]); });
      } else {
        const upper = extra[0] === extra[0].toUpperCase() && extra[0] !== 'ı';
        const oy = upper ? -2 : 0;
        m.forEach((r, y) => { for (let x = 0; x < mw; x++) if (r[x] === '#') px.push([ox + x, oy + y]); });
      }
    }
    return (cache[ch] = { w, px });
  }

  const norm = (t) => String(t).replace(/[…–“”‘’⚠✓↺]/g, (c) => ALIAS[c]);

  // Renderizações prontas (texto+cor) ficam num cache pequeno.
  const rendered = new Map();
  const PAD = 2; // espaço acima para acentos de maiúsculas

  const Font = {
    LINE: 11,
    measure(text) {
      text = norm(text);
      let w = 0;
      for (const ch of text) w += pixels(ch).w + 1;
      return Math.max(0, w - 1);
    },
    // color: string ou lista de cores por linha do glifo (degradê). shadow: cor da sombra (1px).
    // outline: cor do contorno (8 vizinhos).
    render(text, color, shadow, outline) {
      text = norm(text);
      const key = text + '|' + color + '|' + shadow + '|' + outline;
      let c = rendered.get(key);
      if (c) return c;
      const w = this.measure(text) + 3, h = 9 + PAD + 3;
      c = document.createElement('canvas');
      c.width = Math.max(1, w); c.height = h;
      const x = c.getContext('2d');
      const each = (fn) => {
        let cx = 1;
        for (const ch of text) { const p = pixels(ch); for (const [px, py] of p.px) fn(cx + px, PAD + 1 + py, py); cx += p.w + 1; }
      };
      if (outline) {
        x.fillStyle = outline;
        each((px, py) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) x.fillRect(px + dx, py + dy, 1, 1); });
      } else if (shadow) {
        x.fillStyle = shadow;
        each((px, py) => { x.fillRect(px + 1, py + 1, 1, 1); });
      }
      each((px, py, gy) => {
        x.fillStyle = Array.isArray(color) ? color[G.clamp ? G.clamp(gy, 0, color.length - 1) : Math.max(0, Math.min(color.length - 1, gy))] : color;
        x.fillRect(px, py, 1, 1);
      });
      if (rendered.size > 400) rendered.delete(rendered.keys().next().value);
      rendered.set(key, c);
      return c;
    },
    // (x, y) = canto superior esquerdo da altura de maiúscula. Retorna a largura.
    draw(ctx, text, x, y, o) {
      o = o || {};
      const s = o.scale || 1;
      const c = this.render(text, o.color || '#ffffff', o.shadow === undefined ? '#0a0c30' : o.shadow, o.outline);
      const w = this.measure(text) * s;
      let dx = x;
      if (o.align === 'center') dx = x - Math.floor(w / 2);
      else if (o.align === 'right') dx = x - w;
      ctx.drawImage(c, Math.round(dx - s), Math.round(y - (PAD + 1) * s), c.width * s, c.height * s);
      return w;
    },
    // Quebra em linhas que cabem em maxW pixels (respeita \n).
    wrap(text, maxW) {
      const lines = [];
      for (const para of norm(text).split('\n')) {
        let line = '';
        for (const word of para.split(' ')) {
          const t = line ? line + ' ' + word : word;
          if (this.measure(t) > maxW && line) { lines.push(line); line = word; } else line = t;
        }
        lines.push(line);
      }
      return lines;
    },
    // Para páginas HTML (site/editor): devolve um <canvas> ampliado com o texto.
    toElement(text, o) {
      o = o || {};
      const s = o.scale || 3;
      const src = this.render(text, o.color || '#ffffff', o.shadow === undefined ? '#0a0c30' : o.shadow, o.outline);
      const c = document.createElement('canvas');
      c.width = src.width * s; c.height = src.height * s;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.drawImage(src, 0, 0, c.width, c.height);
      c.style.imageRendering = 'pixelated';
      c.setAttribute('role', 'img');
      c.setAttribute('aria-label', text);
      return c;
    },
  };

  G.Font = Font;
})();
