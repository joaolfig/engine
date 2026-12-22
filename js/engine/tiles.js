// Tiles: cada caractere do mapa vira um tile com propriedades + função de desenho.
// Para criar um tile novo: adicione uma entrada em G.Tiles com um caractere livre.
//
// Visual: pixel art 16-bit com acabamento moderno. Luz vem de cima à esquerda, então
// sólidos fazem sombra (oclusão) no chão abaixo/à direita; as bordas de terra e água
// se misturam com a grama; a vegetação balança com o vento (G.wind).
// draw(b, x, y, tx, ty, room, time)    -> camada do chão
// drawTop(b, x, y, tx, ty, room, time) -> desenhado DEPOIS dos personagens (copa das árvores)
(function () {
  const T = G.TILE, R = G.rect, H = G.hash;

  const P = (G.Palette = {
    grass: '#5aa84e', grassD: '#3f8a45', grassDD: '#2c6a3c', grassL: '#7cc456', grassLL: '#a6dc6a',
    dirt: '#c9a06a', dirtD: '#a87e4e', dirtDD: '#86603a', dirtL: '#e0bf88',
    top: '#8c8ca6', topL: '#aeb0c6', topD: '#6e6e8c',
    face: '#6a6788', faceD: '#524e70', faceDD: '#3a3654', faceL: '#807ea0',
    moss: '#4f8a4a', mossL: '#6aa856',
    deep: '#2a5aa8', water: '#3a7cc8', shallow: '#55a6dc', foam: '#d8f4ff', waterL: '#8fd0f5',
    pit: '#0b0812', pit1: '#3d3350', pit2: '#2a2238', pit3: '#1a1424',
    wood: '#a5713e', woodD: '#7a4f27', woodDD: '#52331a', woodL: '#c48d52',
    leaf: '#2f7a3c', leafL: '#46a04f', leafLL: '#6cc060', leafD: '#205a2b', leafDD: '#143d20', trunk: '#6e4524', trunkD: '#4a2c16',
    metal: '#a9b0c2', metalD: '#5e6478', metalL: '#d8dde8',
    stone: '#9a9aa8', stoneD: '#6e6e7e', stoneL: '#bdbdca', stoneDD: '#4e4e5e',
    floor: '#7a7488', floorD: '#615b70', floorL: '#928ca0',
    shadow: 'rgba(16,24,48,',
  });

  // Vento: -1..1, varia devagar no tempo e no espaço (ondas passando pela grama).
  G.wind = (t, x, y) => Math.sin(t * 1.4 + x * 0.045 + y * 0.025) * 0.6 + Math.sin(t * 0.53 + x * 0.013) * 0.4;
  const sway = (t, x, y, amp) => Math.round(G.wind(t, x, y) * (amp || 1));

  const at = (room, tx, ty) => (room && room.tile ? room.tile(tx, ty) : null);
  const casts = (t) => t && t.solid && t.tall !== false;

  // Oclusão ambiente: sombra suave no chão encostado em coisas altas (acima e à esquerda).
  function ao(b, x, y, tx, ty, room) {
    const up = at(room, tx, ty - 1), left = at(room, tx - 1, ty), ul = at(room, tx - 1, ty - 1);
    if (casts(up)) { R(b, P.shadow + '0.30)', x, y, T, 2); R(b, P.shadow + '0.16)', x, y + 2, T, 2); R(b, P.shadow + '0.07)', x, y + 4, T, 2); }
    if (casts(left)) { R(b, P.shadow + '0.22)', x, y, 2, T); R(b, P.shadow + '0.09)', x + 2, y, 2, T); }
    else if (casts(ul) && !casts(up)) R(b, P.shadow + '0.18)', x, y, 3, 3);
  }

  // ---------- chão ----------
  function grassBase(b, x, y, tx, ty, time) {
    R(b, P.grass, x, y, T, T);
    // manchas de tom (quebra a repetição da grade)
    for (let i = 0; i < 3; i++) {
      const h = H(tx, ty, i + 200);
      const px = x + Math.floor(H(tx, ty, i + 210) * 13), py = y + Math.floor(H(tx, ty, i + 220) * 13);
      if (h < 0.45) { R(b, P.grassD, px, py + 1, 4, 2); R(b, P.grassD, px + 1, py, 2, 4); }
      else if (h < 0.6) { R(b, P.grassL, px, py, 3, 2); }
    }
    // folhas de grama que balançam
    for (let i = 0; i < 5; i++) {
      if (H(tx, ty, i) > 0.62) continue;
      const gx = x + 1 + Math.floor(H(tx, ty, i + 7) * 14), gy = y + 3 + Math.floor(H(tx, ty, i + 13) * 11);
      const s = sway(time, gx, gy);
      R(b, P.grassDD, gx, gy, 1, 2);
      R(b, P.grassD, gx + s, gy - 1, 1, 1);
      if (H(tx, ty, i + 40) < 0.4) { R(b, P.grassDD, gx + 2, gy + 1, 1, 1); R(b, P.grassLL, gx + 2 + s, gy, 1, 1); }
    }
    if (H(tx, ty, 99) < 0.2) R(b, P.grassLL, x + Math.floor(H(tx, ty, 98) * 13), y + Math.floor(H(tx, ty, 97) * 14), 2, 1);
  }
  function grass(b, x, y, tx, ty, room, time) { grassBase(b, x, y, tx, ty, time || 0); ao(b, x, y, tx, ty, room); }

  function flowers(b, x, y, tx, ty, room, time) {
    time = time || 0;
    grassBase(b, x, y, tx, ty, time);
    const cols = [['#fff4f4', '#d8d0e8'], ['#ffd84d', '#e0a020'], ['#ff8fb1', '#d05a80'], ['#a8c8ff', '#6a8ad8']];
    for (let i = 0; i < 3; i++) {
      if (i === 2 && H(tx, ty, 77) < 0.5) continue;
      const fx = x + 2 + Math.floor(H(tx, ty, i + 30) * 11), fy = y + 3 + Math.floor(H(tx, ty, i + 40) * 10);
      const [c, d] = cols[Math.floor(H(tx, ty, i + 50) * cols.length)];
      const s = sway(time * 1.2, fx, fy);
      R(b, P.grassDD, fx, fy + 1, 1, 2);
      R(b, d, fx - 1 + s, fy, 3, 1); R(b, c, fx - 1 + s, fy - 1, 3, 1); R(b, c, fx + s, fy - 2, 1, 1);
      R(b, '#ffe9a0', fx + s, fy - 1, 1, 1);
    }
    ao(b, x, y, tx, ty, room);
  }

  // Terra/caminho: a grama dos vizinhos invade a borda de forma irregular.
  function dirt(b, x, y, tx, ty, room, time) {
    R(b, P.dirt, x, y, T, T);
    for (let i = 0; i < 6; i++) {
      const px = x + Math.floor(H(tx, ty, i + 81) * 15), py = y + Math.floor(H(tx, ty, i + 82) * 15), h = H(tx, ty, i + 80);
      if (h < 0.4) R(b, P.dirtD, px, py, 2, 1);
      else if (h < 0.55) { R(b, P.dirtDD, px, py + 1, 2, 1); R(b, P.dirtL, px, py, 2, 1); } // pedrinha
      else if (h < 0.7) R(b, P.dirtL, px, py, 1, 1);
    }
    const sides = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    sides.forEach(([dx, dy], s) => {
      const n = at(room, tx + dx, ty + dy);
      if (!n || n.ground !== 'grass') return;
      for (let i = 0; i < T; i++) {
        const d = 1 + Math.floor(H(tx * 3 + dx, ty * 3 + dy, i + s * 17) * 2.6);
        if (dy === -1) { R(b, P.grass, x + i, y, 1, d); R(b, P.dirtDD, x + i, y + d, 1, 1); }
        if (dy === 1) { R(b, P.grass, x + i, y + T - d, 1, d); R(b, P.grassD, x + i, y + T - d, 1, 1); }
        if (dx === -1) { R(b, P.grass, x, y + i, d, 1); R(b, P.dirtD, x + d, y + i, 1, 1); }
        if (dx === 1) { R(b, P.grass, x + T - d, y + i, d, 1); R(b, P.grassD, x + T - d, y + i, 1, 1); }
      }
    });
    ao(b, x, y, tx, ty, room);
  }

  // Piso de pedra (masmorras, ruínas)
  function stoneFloor(b, x, y, tx, ty, room) {
    R(b, P.floorD, x, y, T, T);
    const o = (ty % 2) * 4;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const sx = x + j * 8 + ((i ? o : 0) % 8), sy = y + i * 8;
      const c = H(tx * 2 + j, ty * 2 + i, 5) < 0.3 ? P.floorL : P.floor;
      R(b, c, sx, sy, 7, 7);
      R(b, P.floorL, sx, sy, 7, 1);
      if (H(tx * 2 + j, ty * 2 + i, 9) < 0.15) R(b, P.moss, sx + 1, sy + 5, 3, 1);
    }
    ao(b, x, y, tx, ty, room);
  }

  // Tema da sala: o chão mais comum decide o topo das paredes.
  function theme(room) {
    if (!room || !room.grid) return 'grass';
    if (room._themeKey === room.grid.join('')) return room._theme;
    let st = 0, gr = 0;
    for (const ch of room.grid) { const t = G.Tiles[ch]; if (t && (t.ground === 'stone' || t.ground === 'urban' || t.ground === 'road')) st++; else if (t && t.ground) gr++; }
    room._themeKey = room.grid.join('');
    return (room._theme = st > gr ? 'stone' : 'grass');
  }

  // ---------- paredes / penhascos (vista 3/4) ----------
  function cliff(b, x, y, tx, ty, room) {
    const below = at(room, tx, ty + 1), above = at(room, tx, ty - 1);
    const lft = at(room, tx - 1, ty), rgt = at(room, tx + 1, ty);
    const front = below && !below.solid; // face voltada pra câmera
    const grassy = theme(room) === 'grass';
    if (!front && grassy) {
      // topo do penhasco coberto de mato (mais escuro que o chão, pra ler como "alto")
      R(b, P.grassDD, x, y, T, T);
      for (let i = 0; i < 6; i++) {
        const px = x + Math.floor(H(tx, ty, i + 300) * 14), py = y + Math.floor(H(tx, ty, i + 310) * 14), h = H(tx, ty, i + 320);
        if (h < 0.5) { R(b, P.grassD, px, py, 3, 2); R(b, P.grass, px + 1, py, 1, 1); }
        else if (h < 0.65) R(b, '#245a34', px, py, 2, 2);
      }
      if (above && !above.solid) { R(b, P.grass, x, y, T, 1); }
      if (lft && !lft.solid) { R(b, P.faceD, x, y, 2, T); R(b, P.face, x, y, 1, T); }
      if (rgt && !rgt.solid) { R(b, P.faceDD, x + 14, y, 2, T); }
      return;
    }
    if (!front) {
      // topo de pedra (masmorra)
      R(b, P.top, x, y, T, T);
      for (let i = 0; i < 4; i++) {
        const px = x + Math.floor(H(tx, ty, i + 300) * 13), py = y + Math.floor(H(tx, ty, i + 310) * 13), h = H(tx, ty, i + 320);
        if (h < 0.35) { R(b, P.topD, px, py, 3, 1); R(b, P.topL, px, py - 1, 3, 1); }
        else if (h < 0.55) { R(b, P.moss, px, py, 3, 2); R(b, P.mossL, px, py, 2, 1); }
      }
      if (above && !above.solid) { R(b, P.topL, x, y, T, 1); }
      if (lft && !lft.solid) R(b, P.topL, x, y, 1, T);
      if (rgt && !rgt.solid) R(b, P.topD, x + 15, y, 1, T);
      return;
    }
    // borda do topo
    if (grassy) {
      R(b, P.grassDD, x, y, T, 4); R(b, P.grassD, x, y + 1, T, 2);
      for (let i = 0; i < T; i += 2) R(b, P.grass, x + i + (ty % 2), y + 1 + Math.floor(H(tx, ty, i + 390) * 2), 1, 1);
      R(b, '#245a34', x, y + 3, T, 1);
    } else {
      R(b, P.top, x, y, T, 4);
      R(b, above && !above.solid ? P.topL : P.top, x, y, T, 1);
      R(b, P.topL, x, y + 3, T, 1);
    }
    // face de rocha em camadas
    R(b, P.face, x, y + 4, T, 12);
    R(b, P.faceL, x, y + 4, T, 1);
    R(b, P.faceD, x, y + 11, T, 3);
    R(b, P.faceDD, x, y + 14, T, 2);
    for (let i = 0; i < 4; i++) {
      const sx = x + 1 + Math.floor(H(tx, ty, i + 330) * 14), sh = 2 + Math.floor(H(tx, ty, i + 340) * 5);
      R(b, P.faceDD, sx, y + 5 + Math.floor(H(tx, ty, i + 350) * 4), 1, sh);
      R(b, P.faceL, sx + 1, y + 5 + Math.floor(H(tx, ty, i + 350) * 4), 1, Math.max(1, sh - 2));
    }
    R(b, P.faceDD, x, y + 8 + (tx % 2), T, 1);
    // musgo escorrendo da borda
    for (let i = 0; i < 3; i++) {
      if (H(tx, ty, i + 360) > 0.55) continue;
      const mx = x + Math.floor(H(tx, ty, i + 370) * 14), mh = 1 + Math.floor(H(tx, ty, i + 380) * 4);
      R(b, P.moss, mx, y + 4, 2, mh); R(b, P.mossL, mx, y + 4, 1, Math.max(1, mh - 1));
    }
    if (lft && !lft.solid) R(b, P.faceL, x, y + 4, 1, 10);
    if (rgt && !rgt.solid) R(b, P.faceDD, x + 15, y + 4, 1, 12);
  }

  // ---------- árvores (tronco no chão, copa por cima de tudo) ----------
  function treeBase(b, x, y, tx, ty, room, time) {
    grassBase(b, x, y, tx, ty, time || 0);
    ao(b, x, y, tx, ty, room);
    R(b, P.shadow + '0.35)', x + 1, y + 11, 14, 4); R(b, P.shadow + '0.35)', x + 3, y + 10, 10, 6);
    R(b, P.trunkD, x + 5, y + 8, 6, 7); R(b, P.trunk, x + 6, y + 8, 3, 7);
    R(b, P.trunkD, x + 4, y + 14, 2, 1); R(b, P.trunkD, x + 10, y + 14, 2, 1); // raízes
  }
  function treeTop(b, x, y, tx, ty, room, time) {
    const s = sway((time || 0) * 0.8, x, y);
    const k = H(tx, ty, 400) < 0.5 ? 0 : 1; // duas variações
    const cy = y - 7;
    // contorno e massa
    R(b, P.leafDD, x, cy + 4, 16, 11); R(b, P.leafDD, x + 2, cy + 1, 12, 16); R(b, P.leafDD, x + 1 + s, cy + 2, 14, 4);
    R(b, P.leafD, x + 1, cy + 5, 14, 9); R(b, P.leafD, x + 3, cy + 2, 10, 14); R(b, P.leafD, x + 2 + s, cy + 3, 12, 3);
    R(b, P.leaf, x + 2, cy + 4, 11, 7); R(b, P.leaf, x + 4 + s, cy + 2, 7, 4);
    // luz de cima à esquerda
    R(b, P.leafL, x + 3 + s, cy + 3, 6, 3); R(b, P.leafL, x + 2, cy + 6, 3, 3);
    R(b, P.leafLL, x + 4 + s, cy + 3, 3, 1); R(b, P.leafLL, x + 3, cy + 7, 1, 1);
    // tufos
    R(b, P.leafD, x + 6, cy + 9, 4, 2); R(b, P.leafL, x + 10, cy + 7 + k, 2, 2);
    if (k) { R(b, '#d84a4a', x + 11, cy + 10, 2, 2); R(b, '#ff8a7a', x + 11, cy + 10, 1, 1); R(b, '#d84a4a', x + 4, cy + 11, 1, 1); } // frutinhas
  }

  // ---------- água ----------
  function water(b, x, y, tx, ty, room, time) {
    time = time || 0;
    const land = (dx, dy) => { const n = at(room, tx + dx, ty + dy); return n && !n.water; };
    const u = land(0, -1), d = land(0, 1), l = land(-1, 0), r = land(1, 0);
    const near = false;
    R(b, P.deep, x, y, T, T);
    if (u) R(b, P.water, x, y, T, 6); if (d) R(b, P.water, x, y + 10, T, 6);
    if (l) R(b, P.water, x, y, 6, T); if (r) R(b, P.water, x + 10, y, 6, T);
    if (land(-1, -1) && !u && !l) R(b, P.water, x, y, 4, 4); if (land(1, -1) && !u && !r) R(b, P.water, x + 12, y, 4, 4);
    if (land(-1, 1) && !d && !l) R(b, P.water, x, y + 12, 4, 4); if (land(1, 1) && !d && !r) R(b, P.water, x + 12, y + 12, 4, 4);
    // reflexos que se movem (cáusticas)
    for (let i = 0; i < 3; i++) {
      const ph = H(tx, ty, i + 60) * 16;
      const wx = Math.floor((ph + time * (4 + i * 2.5)) % 18) - 2;
      const wy = y + 3 + i * 5 + Math.round(Math.sin(time * 1.5 + tx + i) * 1);
      const len = 3 + Math.floor(H(tx, ty, i + 64) * 3);
      R(b, near ? P.shallow : P.water, x + Math.max(0, wx), wy, Math.max(0, Math.min(len, 16 - wx)), 1);
    }
    // brilho piscando
    if (H(tx, ty, Math.floor(time * 1.5)) < 0.12) {
      const sx = x + 3 + Math.floor(H(tx, ty, 61) * 10), sy = y + 3 + Math.floor(H(tx, ty, 62) * 10);
      R(b, '#ffffff', sx, sy, 1, 1); R(b, P.waterL, sx - 1, sy, 3, 1);
    }
    // margem: sombra da terra + faixa rasa + espuma animada
    const foam = (i) => (i + Math.floor(time * 5) + tx * 3) % 7 < 5;
    if (u) {
      R(b, P.shadow + '0.45)', x, y, T, 2); R(b, P.shallow, x, y + 2, T, 2);
      for (let i = 0; i < T; i++) if (foam(i)) R(b, P.foam, x + i, y + 2 + (Math.sin(time * 3 + i * 0.7) > 0.4 ? 1 : 0), 1, 1);
    }
    if (d) { R(b, P.shallow, x, y + 12, T, 4); for (let i = 0; i < T; i++) if (foam(i + 3)) R(b, P.foam, x + i, y + 14, 1, 1); }
    if (l) { R(b, P.shallow, x, y, 3, T); for (let i = 0; i < T; i++) if (foam(i + 5)) R(b, P.foam, x + 1, y + i, 1, 1); }
    if (r) { R(b, P.shallow, x + 13, y, 3, T); for (let i = 0; i < T; i++) if (foam(i + 1)) R(b, P.foam, x + 14, y + i, 1, 1); }
  }

  // ---------- buraco (abismo com profundidade) ----------
  function pit(b, x, y, tx, ty, room) {
    R(b, P.pit, x, y, T, T);
    const a = at(room, tx, ty - 1);
    if (!a || !a.pit) {
      R(b, P.pit1, x, y, T, 3); R(b, P.pit2, x, y + 3, T, 3); R(b, P.pit3, x, y + 6, T, 3);
      for (let i = 0; i < T; i++) { const dd = Math.floor(H(tx, ty, i + 500) * 2); R(b, P.grass, x + i, y, 1, dd); R(b, P.grassDD, x + i, y + dd, 1, 1); }
    }
    const l = at(room, tx - 1, ty), r = at(room, tx + 1, ty);
    if (l && !l.pit) { R(b, P.pit2, x, y, 2, T); R(b, P.pit1, x, y, 1, T); }
    if (r && !r.pit) { R(b, P.pit3, x + 14, y, 2, T); R(b, P.pit2, x + 15, y, 1, T); }
    const bl = at(room, tx, ty + 1);
    if (bl && !bl.pit) R(b, P.pit3, x, y + 15, T, 1);
  }

  // Chão de baixo dos objetos: o mesmo dos vizinhos (pedra numa masmorra, grama lá fora).
  function base(b, x, y, tx, ty, room, time) {
    const count = {};
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const n = at(room, tx + dx, ty + dy);
      if (n && n.ground && G.GroundDraw[n.ground]) count[n.ground] = (count[n.ground] || 0) + 1;
    }
    const g = Object.keys(count).sort((a, c) => count[c] - count[a])[0] || 'grass';
    G.GroundDraw[g === 'dirt' ? 'grass' : g](b, x, y, tx, ty, room, time);
  }

  // ---------- objetos ----------
  function cracked(b, x, y, tx, ty, room, time) {
    base(b, x, y, tx, ty, room, time);
    R(b, P.shadow + '0.35)', x + 1, y + 12, 15, 4);
    R(b, P.faceDD, x + 1, y + 2, 14, 13); R(b, P.faceDD, x + 2, y + 1, 12, 15);
    R(b, P.face, x + 2, y + 2, 12, 12); R(b, P.faceL, x + 3, y + 2, 9, 5); R(b, P.topL, x + 4, y + 2, 5, 2);
    R(b, P.faceD, x + 2, y + 11, 12, 3);
    const c = P.faceDD;
    R(b, c, x + 7, y + 2, 1, 3); R(b, c, x + 6, y + 5, 1, 2); R(b, c, x + 8, y + 6, 1, 3);
    R(b, c, x + 9, y + 9, 1, 2); R(b, c, x + 5, y + 7, 1, 1); R(b, c, x + 4, y + 8, 1, 1);
    R(b, P.faceL, x + 8, y + 3, 1, 2); R(b, P.faceL, x + 9, y + 7, 1, 2);
  }

  function plate(b, x, y, tx, ty, room, time) {
    base(b, x, y, tx, ty, room, time);
    const on = room && room.pressed && room.pressed.has(tx + ',' + ty);
    R(b, P.stoneDD, x + 1, y + 2, 14, 13);
    R(b, P.stoneD, x + 2, y + 2, 12, 12);
    R(b, on ? P.stoneD : P.stone, x + 3, y + (on ? 4 : 3), 10, on ? 9 : 9);
    if (!on) { R(b, P.stoneL, x + 3, y + 3, 10, 1); R(b, P.stoneDD, x + 3, y + 12, 10, 1); }
    R(b, on ? '#ffd86b' : '#c7c7d4', x + 6, y + 6 + (on ? 1 : 0), 4, 4);
    if (on) R(b, '#fff3b0', x + 6, y + 7, 2, 1);
  }

  function gate(b, x, y, tx, ty, room) {
    R(b, P.floorD, x, y, T, T);
    R(b, P.stoneDD, x, y, 2, T); R(b, P.stoneDD, x + 14, y, 2, T);
    R(b, P.stone, x, y, 2, 2); R(b, P.stone, x + 14, y, 2, 2);
    if (room && room.solved) { R(b, P.floor, x + 2, y, 12, T); R(b, P.metalD, x + 2, y, 12, 2); R(b, P.metal, x + 2, y, 12, 1); return; }
    for (let i = 0; i < 4; i++) { R(b, P.metalD, x + 2 + i * 3, y, 2, T); R(b, P.metal, x + 2 + i * 3, y, 1, T); R(b, P.metalL, x + 2 + i * 3, y + 4, 1, 1); }
    R(b, P.metalD, x + 2, y + 3, 12, 2); R(b, P.metal, x + 2, y + 3, 12, 1);
    R(b, P.metalD, x + 2, y + 11, 12, 2); R(b, P.metal, x + 2, y + 11, 12, 1);
  }

  function sign(b, x, y, tx, ty, room, time) {
    base(b, x, y, tx, ty, room, time);
    R(b, P.shadow + '0.3)', x + 3, y + 13, 11, 3);
    R(b, P.woodDD, x + 7, y + 9, 3, 6); R(b, P.woodD, x + 7, y + 9, 1, 6);
    R(b, P.woodDD, x + 1, y + 2, 14, 9);
    R(b, P.wood, x + 2, y + 2, 12, 7); R(b, P.woodL, x + 2, y + 2, 12, 1); R(b, P.woodD, x + 2, y + 9, 12, 1);
    R(b, P.woodDD, x + 4, y + 4, 8, 1); R(b, P.woodDD, x + 4, y + 6, 6, 1);
  }

  function door(b, x, y, tx, ty, room) {
    cliff(b, x, y, tx, ty, room);
    R(b, P.faceDD, x + 1, y + 1, 14, 15);
    R(b, P.woodDD, x + 2, y + 2, 12, 14);
    R(b, P.wood, x + 3, y + 3, 10, 13); R(b, P.woodL, x + 3, y + 3, 10, 1);
    R(b, P.woodD, x + 5, y + 3, 1, 13); R(b, P.woodD, x + 10, y + 3, 1, 13);
    R(b, P.metalD, x + 3, y + 5, 10, 1); R(b, P.metalD, x + 3, y + 12, 10, 1);
    R(b, '#8a5a08', x + 6, y + 7, 4, 5); R(b, '#ffd86b', x + 6, y + 7, 4, 4); R(b, '#fff3b0', x + 6, y + 7, 2, 1);
    R(b, '#3a1e08', x + 7, y + 8, 2, 2); R(b, '#3a1e08', x + 7, y + 10, 2, 1);
  }

  function filled(b, x, y, tx, ty, room) {
    R(b, P.pit3, x, y, T, T);
    R(b, P.stoneDD, x + 1, y + 1, 14, 14);
    R(b, '#8f7f6e', x + 1, y + 1, 14, 13);
    R(b, '#a68a6d', x + 2, y + 2, 12, 10); R(b, '#bfa17e', x + 2, y + 2, 12, 1);
    R(b, '#7a6a58', x + 5, y + 6, 4, 1); R(b, P.moss, x + 10, y + 9, 3, 2);
    ao(b, x, y, tx, ty, room);
  }

  // Tocha / braseiro: fonte de luz (veja G.Ambience)
  function torch(b, x, y, tx, ty, room, time) {
    base(b, x, y, tx, ty, room, time);
    R(b, P.shadow + '0.35)', x + 3, y + 12, 11, 4);
    R(b, P.stoneDD, x + 4, y + 7, 8, 8); R(b, P.stone, x + 5, y + 7, 6, 7); R(b, P.stoneL, x + 5, y + 7, 6, 1);
    R(b, P.metalD, x + 3, y + 5, 10, 3); R(b, P.metal, x + 3, y + 5, 10, 1);
    torchFlame(b, x, y, tx, ty, room, time);
  }
  function torchFlame(b, x, y, tx, ty, room, time) {
    const f = Math.floor((time || 0) * 10 + tx * 3) % 3;
    const fl = [[4, 6, 5], [5, 4, 6], [4, 5, 4]][f];
    R(b, '#e8481c', x + 5, y + 5 - fl[0], 6, fl[0]);
    R(b, '#ff9a2a', x + 6, y + 5 - fl[1], 4, fl[1]);
    R(b, '#ffe46a', x + 7, y + 5 - Math.min(fl[2], 3), 2, Math.min(fl[2], 3));
    if (f === 1) R(b, '#ffb040', x + 8 + (tx % 2), y - 3, 1, 1);
  }

  // Qual chão colocar quando algo some (rocha quebrada, porta aberta): o mais comum em volta.
  G.floorNear = function (room, tx, ty) {
    const count = {};
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const ch = room.grid[(ty + dy) * G.COLS + (tx + dx)];
      const t = G.Tiles[ch];
      if (t && t.ground && !t.solid && tx + dx >= 0 && tx + dx < G.COLS) count[ch] = (count[ch] || 0) + 1;
    }
    const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    return best === ',' ? '.' : best || '.';
  };

  // Desenho de cada tipo de chão (usado por objetos que ficam "em cima" do chão em volta)
  G.GroundDraw = { grass, stone: stoneFloor, dirt };
  // Ferramentas para outros arquivos de tiles (ex.: tiles-urban.js)
  G.TileKit = { at, ao, sway, base, casts };

  // legenda: caractere -> definição.
  //   solid: bloqueia todos | water: só quem nada | pit: buraco (cai) | tall:false: não faz sombra
  //   breakable: pode ser quebrado | plate: placa de pressão | gate: abre quando a sala é resolvida
  //   ground: tipo de chão (as bordas se misturam) | light: fonte de luz { r, color }
  G.Tiles = {
    '.': { name: 'Grama', ground: 'grass', draw: grass },
    ',': { name: 'Flores', ground: 'grass', draw: flowers },
    ':': { name: 'Terra', ground: 'dirt', draw: dirt },
    '=': { name: 'Piso de pedra', ground: 'stone', draw: stoneFloor },
    '#': { name: 'Rocha (parede)', solid: true, draw: cliff },
    'T': { name: 'Árvore', solid: true, ground: 'grass', draw: treeBase, drawTop: treeTop },
    '~': { name: 'Água', water: true, draw: water },
    '_': { name: 'Buraco', pit: true, draw: pit },
    '%': { name: 'Rocha rachada', solid: true, breakable: true, draw: cracked },
    'o': { name: 'Placa de pressão', plate: true, draw: plate },
    '|': { name: 'Portão', gate: true, draw: gate },
    'S': { name: 'Placa (texto)', solid: true, sign: true, tall: false, draw: sign },
    'f': { name: 'Buraco tapado', draw: filled },
    '&': { name: 'Porta trancada (chave)', solid: true, locked: true, draw: door },
    '!': { name: 'Tocha (luz)', solid: true, tall: false, light: { r: 46, color: '#ffa040' }, draw: torch, glow: torchFlame },
  };
})();
