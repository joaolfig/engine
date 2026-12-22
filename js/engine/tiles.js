// Tiles: cada caractere do mapa vira um tile com propriedades + função de desenho.
// Para criar um tile novo: adicione uma entrada em G.Tiles com um caractere livre.
(function () {
  const T = G.TILE, R = G.rect, H = G.hash;

  const P = (G.Palette = {
    grass: '#79c05a', grassD: '#5ea044', grassL: '#9bd77a',
    dirt: '#d2b47c', dirtD: '#b8945c',
    rock: '#77768c', rockL: '#9d9cb3', rockD: '#4c4a60', rockDD: '#35334a',
    water: '#3c86cf', waterD: '#2c67a8', waterL: '#8fd0f5',
    pit: '#120e18', pitWall: '#3b3048',
    wood: '#a5713e', woodD: '#7a4f27',
    leaf: '#2f7a3c', leafL: '#46a04f', leafD: '#205a2b', trunk: '#6e4524',
    metal: '#a9b0c2', metalD: '#5e6478', stone: '#9a9aa8', stoneD: '#6e6e7e',
  });

  function grass(b, x, y, tx, ty) {
    R(b, P.grass, x, y, T, T);
    for (let i = 0; i < 3; i++) {
      if (H(tx, ty, i) < 0.55) {
        const gx = x + 1 + Math.floor(H(tx, ty, i + 7) * 13);
        const gy = y + 2 + Math.floor(H(tx, ty, i + 13) * 11);
        R(b, P.grassD, gx, gy, 1, 2);
        R(b, P.grassD, gx + 2, gy + 1, 1, 1);
      }
    }
    if (H(tx, ty, 99) < 0.25) {
      R(b, P.grassL, x + Math.floor(H(tx, ty, 98) * 14), y + Math.floor(H(tx, ty, 97) * 14), 2, 1);
    }
  }

  function flowers(b, x, y, tx, ty) {
    grass(b, x, y, tx, ty);
    const cols = ['#fff4f4', '#ffd84d', '#ff8fb1'];
    for (let i = 0; i < 2; i++) {
      const fx = x + 2 + Math.floor(H(tx, ty, i + 30) * 11);
      const fy = y + 2 + Math.floor(H(tx, ty, i + 40) * 11);
      const c = cols[Math.floor(H(tx, ty, i + 50) * 3)];
      R(b, c, fx - 1, fy, 3, 1);
      R(b, c, fx, fy - 1, 1, 3);
      R(b, '#e0a020', fx, fy, 1, 1);
    }
  }

  function dirt(b, x, y, tx, ty) {
    R(b, P.dirt, x, y, T, T);
    for (let i = 0; i < 4; i++) {
      if (H(tx, ty, i + 80) < 0.6) {
        R(b, P.dirtD, x + Math.floor(H(tx, ty, i + 81) * 15), y + Math.floor(H(tx, ty, i + 82) * 15), 1, 1);
      }
    }
  }

  function cliff(b, x, y, tx, ty, room) {
    R(b, P.rockD, x, y, T, T);
    R(b, P.rock, x, y, T, 12);
    R(b, P.rockL, x, y, T, 1);
    const o = (ty % 2) * 8;
    R(b, P.rockD, x, y + 6, T, 1);
    R(b, P.rockD, x + ((o + 4) % 16), y, 1, 6);
    R(b, P.rockD, x + ((o + 12) % 16), y + 7, 1, 5);
    R(b, P.rockDD, x, y + 12, T, 1);
    const below = room.tile(tx, ty + 1);
    if (below && !below.solid) R(b, P.rockDD, x, y + 14, T, 2);
  }

  function tree(b, x, y, tx, ty) {
    grass(b, x, y, tx, ty);
    R(b, 'rgba(0,0,0,0.25)', x + 2, y + 12, 12, 3);
    R(b, P.trunk, x + 6, y + 10, 4, 5);
    R(b, P.leafD, x + 1, y + 2, 14, 10);
    R(b, P.leafD, x + 3, y, 10, 13);
    R(b, P.leaf, x + 2, y + 1, 12, 9);
    R(b, P.leaf, x + 4, y, 8, 11);
    R(b, P.leafL, x + 4, y + 2, 5, 3);
    R(b, P.leafL, x + 9, y + 5, 2, 2);
  }

  function water(b, x, y, tx, ty, room, time) {
    R(b, P.water, x, y, T, T);
    const above = room.tile(tx, ty - 1);
    if (!above || !above.water) R(b, P.waterD, x, y, T, 3);
    for (let i = 0; i < 2; i++) {
      const ph = H(tx, ty, i + 60) * 16;
      const wx = Math.floor((ph + time * (5 + i * 3)) % 16);
      const wy = y + 5 + i * 6 + Math.floor(H(tx, ty, i + 70) * 3);
      R(b, P.waterL, x + wx, wy, Math.min(4, 16 - wx), 1);
    }
  }

  function pit(b, x, y, tx, ty, room) {
    R(b, P.pit, x, y, T, T);
    const a = room.tile(tx, ty - 1);
    if (!a || !a.pit) {
      R(b, P.pitWall, x, y, T, 5);
      R(b, '#2a2236', x, y + 5, T, 2);
    }
    const l = room.tile(tx - 1, ty), r = room.tile(tx + 1, ty);
    if (l && !l.pit) R(b, '#1f1828', x, y, 1, T);
    if (r && !r.pit) R(b, '#1f1828', x + 15, y, 1, T);
  }

  function cracked(b, x, y, tx, ty) {
    grass(b, x, y, tx, ty);
    R(b, P.rockDD, x + 1, y + 3, 14, 12);
    R(b, P.rock, x + 1, y + 1, 14, 12);
    R(b, P.rockL, x + 2, y + 1, 12, 1);
    const c = P.rockDD;
    R(b, c, x + 7, y + 2, 1, 3); R(b, c, x + 6, y + 5, 1, 2); R(b, c, x + 8, y + 6, 1, 3);
    R(b, c, x + 9, y + 9, 1, 2); R(b, c, x + 5, y + 7, 1, 1); R(b, c, x + 4, y + 8, 1, 1);
  }

  function plate(b, x, y, tx, ty, room) {
    grass(b, x, y, tx, ty);
    const on = room.pressed && room.pressed.has(tx + ',' + ty);
    R(b, P.stoneD, x + 2, y + 2, 12, 12);
    R(b, on ? P.stoneD : P.stone, x + 3, y + 3, 10, 10);
    R(b, on ? '#e8c547' : '#c7c7d4', x + 5, y + 5, 6, 6);
    if (!on) R(b, P.stoneD, x + 3, y + 12, 10, 1);
  }

  function gate(b, x, y, tx, ty, room) {
    R(b, P.stoneD, x, y, T, T);
    R(b, P.stone, x + 1, y + 1, 14, 14);
    if (!room.solved) {
      for (let i = 0; i < 4; i++) {
        R(b, P.metalD, x + 1 + i * 4, y, 2, T);
        R(b, P.metal, x + 1 + i * 4, y, 1, T);
      }
      R(b, P.metalD, x, y + 3, T, 2);
      R(b, P.metalD, x, y + 11, T, 2);
    } else {
      R(b, P.stoneD, x + 7, y, 1, T);
    }
  }

  function sign(b, x, y, tx, ty) {
    grass(b, x, y, tx, ty);
    R(b, P.woodD, x + 7, y + 9, 2, 6);
    R(b, P.woodD, x + 2, y + 3, 12, 8);
    R(b, P.wood, x + 2, y + 2, 12, 8);
    R(b, '#5a3a1c', x + 4, y + 4, 8, 1);
    R(b, '#5a3a1c', x + 4, y + 6, 6, 1);
  }

  function door(b, x, y) {
    R(b, P.rockD, x, y, T, T);
    R(b, '#3a1e08', x + 2, y + 1, 12, 15);
    R(b, '#9a5a22', x + 3, y + 2, 10, 14);
    R(b, '#7a4416', x + 5, y + 2, 1, 14); R(b, '#7a4416', x + 10, y + 2, 1, 14);
    R(b, '#ffd86b', x + 6, y + 7, 4, 4); R(b, '#3a1e08', x + 7, y + 8, 2, 2); R(b, '#3a1e08', x + 7, y + 10, 2, 1);
  }

  function filled(b, x, y) {
    R(b, P.stoneD, x, y, T, T);
    R(b, '#8f7f6e', x + 1, y + 1, 14, 14);
    R(b, '#a68a6d', x + 2, y + 2, 12, 11);
  }

  // legenda: caractere -> definição.
  //   solid: bloqueia todos | water: só quem nada | pit: buraco (cai)
  //   breakable: pode ser quebrado | plate: placa de pressão | gate: abre quando a sala é resolvida
  G.Tiles = {
    '.': { name: 'Grama', draw: grass },
    ',': { name: 'Flores', draw: flowers },
    ':': { name: 'Terra', draw: dirt },
    '#': { name: 'Rocha (parede)', solid: true, draw: cliff },
    'T': { name: 'Árvore', solid: true, draw: tree },
    '~': { name: 'Água', water: true, draw: water },
    '_': { name: 'Buraco', pit: true, draw: pit },
    '%': { name: 'Rocha rachada', solid: true, breakable: true, breaksTo: '.', draw: cracked },
    'o': { name: 'Placa de pressão', plate: true, draw: plate },
    '|': { name: 'Portão', gate: true, draw: gate },
    'S': { name: 'Placa (texto)', solid: true, sign: true, draw: sign },
    'f': { name: 'Buraco tapado', draw: filled },
    '&': { name: 'Porta trancada (chave)', solid: true, locked: true, unlocksTo: '.', draw: door },
  };
})();
