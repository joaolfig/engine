// Núcleo: constantes da tela e utilitários usados por todo o resto.
(function () {
  const G = (window.G = window.G || {});

  G.TILE = 16;            // tamanho de um tile em pixels
  G.COLS = 16;            // tiles por sala (largura)
  G.ROWS = 11;            // tiles por sala (altura)
  G.HUD = 16;             // altura da barra de HUD no topo
  G.W = G.COLS * G.TILE;  // 256
  G.RH = G.ROWS * G.TILE; // 176 (altura da área da sala)
  G.H = G.RH + G.HUD;     // 192

  // Física padrão, calibrada em Link's Awakening (GB/DX). Valores do jogo original:
  //   andar 16 subpixels/quadro = 1 px/quadro = 60 px/s (medido em vídeo: ~59 px/s)
  //   diagonal 12/16 por eixo | nadar 8/16 | empurrão de dano 20/16 px/quadro por ~15 quadros
  //   rolagem de tela 4 px/quadro, velocidade constante (medido em vídeo)
  // O game designer pode mudar tudo em settings.physics do projeto.
  G.PHYSICS_DEFAULTS = {
    walkSpeed: 60,        // velocidade de referência (px/s) quando o personagem não define "speed"
    diagonal: 0.75,       // fator por eixo andando na diagonal (LA: 0.75; "normalizado" seria 0.707)
    swimSpeed: 0.5,       // multiplicador na água para quem nada (LA: 0.5)
    knockbackSpeed: 75,   // px/s do empurrão ao levar dano (LA: 1.25 px/quadro)
    knockbackTime: 0.25,  // s (LA: ~15 quadros)
    invulnTime: 1.0,      // s piscando depois de levar dano
    pitPull: 30,          // px/s que o buraco "puxa" quando o pé encosta na borda (LA puxa)
    fallTime: 0.6,        // s da animação de queda
    pushDelay: 0.25,      // s empurrando antes do bloco andar
    attackTime: 0.22,     // s do golpe (no chão o personagem fica parado; no ar continua andando, como em LA)
    attackCancel: 0.117,  // s até um novo aperto poder reiniciar o golpe (LA: 7 quadros)
    inputBuffer: 0.1,     // s que um aperto de ataque dado cedo demais fica guardado (0 desliga; LA não tem)
    airControl: 0.27,     // s pra ir de parado à velocidade máxima no ar (LA: 16 quadros). 0 = vira na hora
    chargeTime: 0.67,     // s segurando o ataque pra carregar o giro (LA: 40 quadros). 0 desliga
    spinTime: 0.43,       // s do giro
    powerKills: 30,       // inimigos derrotados até cair um Pedaço de Poder (LA: 30 a 40). 0 desliga
    acornKills: 12,       // derrotados SEM levar dano até cair uma Bolota (LA: 12). 0 desliga
    powerHits: 3,         // danos levados até o poder acabar (LA: 3)
    scrollTimeH: 0.67,    // s da transição horizontal (LA: 160 px a 4 px/quadro)
    scrollTimeV: 0.53,    // s da transição vertical (LA: 128 px a 4 px/quadro)
  };
  G.Physics = Object.assign({}, G.PHYSICS_DEFAULTS);

  G.DIR = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  // Hash determinístico: dá "aleatoriedade" fixa por tile (decoração da grama etc.)
  G.hash = function (x, y, s) {
    let h = (x * 374761393 + y * 668265263 + (s || 0) * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  G.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // Caixas são {x, y, w, h} com x,y no CENTRO.
  G.overlap = (a, b) =>
    Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

  G.rect = function (ctx, color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  G.shadow = function (ctx, x, y, w) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x - Math.floor(w / 2) + 1, y - 2, w - 2, 3);
    ctx.fillRect(x - Math.floor(w / 2), y - 1, w, 1);
  };

  const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  // fill: 0 vazio, 1 meio, 2 cheio
  G.drawHeart = function (ctx, x, y, fill) {
    x = Math.round(x); y = Math.round(y);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 7; c++) {
        if (HEART[r][c] !== '#') continue;
        let col = '#4a3550';
        if (fill === 2 || (fill === 1 && c <= 3)) col = r === 1 && c === 1 ? '#ffd0d8' : '#ff3d5a';
        G.rect(ctx, col, x + c, y + r, 1, 1);
      }
    }
  };
})();
