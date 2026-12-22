// Tiles urbanos: rua, calçada, prédios, lojas e mobiliário de cidade.
// Postes, vitrines e máquinas acendem sozinhos quando a sala está escura (noite, chuva).
(function () {
  const T = G.TILE, R = G.rect, H = G.hash, K = G.TileKit, at = K.at;

  const U = (G.PaletteUrban = {
    walk: '#a8a4b4', walkD: '#8c889c', walkL: '#c4c0ce', curb: '#6c687c', curbL: '#d4d0dc',
    road: '#3c3c4c', roadD: '#30303e', roadL: '#4c4c5e', paint: '#e8e4d8', paintY: '#f0c040',
    brick: '#a05a48', brickD: '#7e4236', brickL: '#bc7058', mortar: '#6a3a30',
    roof: '#4a5068', roofD: '#383d52', roofL: '#5e6682', ledge: '#8a8ea4',
    glass: '#2a3a58', glassL: '#4a6a98', lit: '#ffd77a', litL: '#fff2c0',
  });
  const isRoad = (t) => t && t.ground === 'road';
  const dark = (room) => (G.Ambience && room && room.def ? G.Ambience.darkness(room) : 0);

  // ---------- chão ----------
  function sidewalk(b, x, y, tx, ty, room) {
    R(b, U.walkD, x, y, T, T);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const c = H(tx * 2 + j, ty * 2 + i, 11) < 0.25 ? U.walkL : U.walk;
      R(b, c, x + j * 8, y + i * 8, 7, 7);
      R(b, U.walkL, x + j * 8, y + i * 8, 7, 1);
      if (H(tx * 2 + j, ty * 2 + i, 12) < 0.12) R(b, U.walkD, x + j * 8 + 2, y + i * 8 + 3, 3, 1); // rachadura
    }
    // meio-fio do lado da rua
    if (isRoad(at(room, tx, ty + 1))) { R(b, U.curb, x, y + 13, T, 3); R(b, U.curbL, x, y + 13, T, 1); }
    if (isRoad(at(room, tx, ty - 1))) { R(b, U.curb, x, y, T, 2); R(b, U.curbL, x, y + 2, T, 1); }
    if (isRoad(at(room, tx - 1, ty))) { R(b, U.curb, x, y, 2, T); R(b, U.curbL, x + 2, y, 1, T); }
    if (isRoad(at(room, tx + 1, ty))) { R(b, U.curb, x + 14, y, 2, T); R(b, U.curbL, x + 13, y, 1, T); }
    K.ao(b, x, y, tx, ty, room);
  }

  function asphalt(b, x, y, tx, ty, room, time) {
    R(b, U.road, x, y, T, T);
    for (let i = 0; i < 6; i++) {
      const px = x + Math.floor(H(tx, ty, i + 600) * 15), py = y + Math.floor(H(tx, ty, i + 610) * 15);
      R(b, H(tx, ty, i + 620) < 0.5 ? U.roadD : U.roadL, px, py, 1, 1);
    }
    if (H(tx, ty, 630) < 0.12) { R(b, U.roadD, x + 3, y + 9, 6, 1); R(b, U.roadD, x + 8, y + 10, 3, 1); }
    // faixa central tracejada: no meio de uma rua horizontal de 2+ tiles
    const up = at(room, tx, ty - 1), dn = at(room, tx, ty + 1);
    if (isRoad(dn) && !isRoad(up)) { if (tx % 2 === 0) R(b, U.paintY, x + 2, y + 15, 10, 1); }
    // chão molhado: reflexo das luzes quando chove/está escuro
    if (dark(room) > 0.3 && H(tx, ty, 640) < 0.35) {
      const k = 0.08 + 0.06 * Math.sin((time || 0) * 2 + tx);
      R(b, `rgba(150,180,255,${k})`, x + 2 + Math.floor(H(tx, ty, 641) * 8), y + 4 + Math.floor(H(tx, ty, 642) * 8), 6, 2);
    }
  }

  function crosswalk(b, x, y, tx, ty, room, time) {
    asphalt(b, x, y, tx, ty, room, time);
    for (let i = 0; i < 4; i++) R(b, U.paint, x + 1 + i * 4, y + 1, 2, 14);
  }

  function manhole(b, x, y, tx, ty, room, time) {
    const r = at(room, tx - 1, ty), l = at(room, tx + 1, ty);
    (isRoad(r) || isRoad(l) ? asphalt : sidewalk)(b, x, y, tx, ty, room, time);
    R(b, '#26262f', x + 3, y + 4, 10, 8); R(b, '#26262f', x + 4, y + 3, 8, 10);
    R(b, '#4a4a58', x + 4, y + 4, 8, 8);
    for (let i = 0; i < 3; i++) R(b, '#2e2e38', x + 5, y + 5 + i * 2, 6, 1);
  }

  // ---------- construções (vista 3/4) ----------
  function facade(b, x, y, tx, ty, room, time) {
    R(b, U.brick, x, y, T, T);
    for (let r = 0; r < 4; r++) {
      R(b, U.mortar, x, y + r * 4 + 3, T, 1);
      R(b, U.mortar, x + ((r + tx) % 2) * 4 + 2, y + r * 4, 1, 3);
      R(b, U.mortar, x + ((r + tx) % 2) * 4 + 10, y + r * 4, 1, 3);
    }
    if (H(tx, ty, 700) < 0.3) R(b, U.brickL, x + 2, y + 1, 4, 2);
    // duas janelas; à noite algumas ficam acesas
    const night = dark(room) > 0.3;
    for (let i = 0; i < 2; i++) {
      const wx = x + 2 + i * 7, wy = y + 3;
      const on = night && H(tx * 2 + i, ty, 710 + Math.floor((time || 0) / 7)) < 0.55;
      R(b, U.brickD, wx - 1, wy - 1, 6, 8);
      R(b, on ? U.lit : U.glass, wx, wy, 4, 6);
      R(b, on ? U.litL : U.glassL, wx, wy, 2, 2);
      R(b, U.brickD, wx + 2, wy, 1, 6);
      R(b, U.walkL, wx - 1, wy + 6, 6, 1); // peitoril
      if (on && H(tx * 2 + i, ty, 720) < 0.3) R(b, '#c08a4a', wx, wy + 4, 4, 2); // cortina
    }
    const below = at(room, tx, ty + 1);
    if (below && !below.solid) { R(b, U.brickD, x, y + 14, T, 2); R(b, 'rgba(0,0,0,0.25)', x, y + 15, T, 1); }
  }

  function roof(b, x, y, tx, ty, room) {
    R(b, U.roof, x, y, T, T);
    for (let i = 0; i < 4; i++) R(b, U.roofD, x, y + i * 4 + 3, T, 1);
    if (H(tx, ty, 730) < 0.18) { // ar-condicionado / caixa d'água
      R(b, '#2a2e3e', x + 3, y + 4, 10, 8); R(b, '#9aa0b4', x + 3, y + 3, 10, 8); R(b, '#c4c8d6', x + 3, y + 3, 10, 1);
      R(b, '#6a7086', x + 5, y + 5, 6, 4); R(b, '#4a5068', x + 6, y + 6, 4, 2);
    } else if (H(tx, ty, 731) < 0.15) { R(b, U.roofL, x + 4, y + 6, 8, 3); }
    const below = at(room, tx, ty + 1), above = at(room, tx, ty - 1);
    if (below && below.building) { R(b, U.ledge, x, y + 13, T, 3); R(b, '#b0b4c6', x, y + 13, T, 1); R(b, U.roofD, x, y + 15, T, 1); }
    else if (below && !below.solid) { R(b, U.ledge, x, y + 12, T, 2); R(b, U.brickD, x, y + 14, T, 2); }
    if (above && !above.solid) R(b, U.roofL, x, y, T, 1);
    if (!at(room, tx - 1, ty) || !at(room, tx - 1, ty).solid) R(b, U.roofL, x, y, 1, T);
  }

  const AWN = [['#d84a4a', '#f4f0e8'], ['#3aa06a', '#f4f0e8'], ['#3a6ad8', '#f4f0e8'], ['#e0a020', '#5a3a10']];
  const NEON = ['#ff4fd8', '#4ff0ff', '#ffe44f', '#7dff6a'];
  function shop(b, x, y, tx, ty, room, time) {
    const night = dark(room) > 0.3;
    R(b, U.brickD, x, y, T, T);
    // vitrine
    R(b, '#1a1a26', x + 1, y + 5, 14, 11);
    R(b, night ? '#ffd890' : U.glass, x + 2, y + 6, 12, 8);
    R(b, night ? '#fff0c8' : U.glassL, x + 2, y + 6, 4, 2);
    for (let i = 0; i < 3; i++) R(b, ['#d84a4a', '#3aa06a', '#e0a020'][Math.floor(H(tx, ty, 740 + i) * 3)], x + 3 + i * 4, y + 11, 3, 3); // mercadorias
    R(b, '#1a1a26', x + 8, y + 6, 1, 8);
    // toldo listrado
    const [c1, c2] = AWN[Math.floor(H(tx, ty, 750) * AWN.length)];
    for (let i = 0; i < 8; i++) R(b, i % 2 ? c2 : c1, x + i * 2, y, 2, 5);
    R(b, 'rgba(0,0,0,0.3)', x, y + 4, T, 1);
    for (let i = 0; i < 8; i++) R(b, i % 2 ? c2 : c1, x + i * 2, y + 5, 2, 1);
    // letreiro neon piscando à noite
    if (night && H(tx, ty, 760) < 0.5) {
      const nc = NEON[Math.floor(H(tx, ty, 761) * NEON.length)];
      if (Math.sin((time || 0) * 3 + tx * 7) > -0.85) { R(b, nc, x + 4, y + 1, 8, 1); R(b, nc, x + 4, y + 3, 8, 1); R(b, '#ffffff', x + 6, y + 2, 4, 1); }
    }
  }
  const shopLight = (tx, ty) => {
    const neon = H(tx, ty, 760) < 0.5 ? NEON[Math.floor(H(tx, ty, 761) * NEON.length)] : '#ffd890';
    return { r: 40, color: neon, y: 18, night: true, k: 0.9 };
  };

  // ---------- mobiliário urbano ----------
  function onFloor(b, x, y, tx, ty, room, time) { K.base(b, x, y, tx, ty, room, time); }
  function shade(b, x, y, w) { R(b, 'rgba(16,24,48,0.35)', x, y, w, 3); }

  function lamp(b, x, y, tx, ty, room, time) {
    onFloor(b, x, y, tx, ty, room, time);
    shade(b, x + 5, y + 13, 8);
    R(b, '#2a2e3e', x + 6, y + 13, 4, 2);
    R(b, '#3a3e52', x + 7, y - 6, 2, 19); R(b, '#5a6078', x + 7, y - 6, 1, 19);
    R(b, '#3a3e52', x + 4, y - 8, 8, 3);
    const on = dark(room) > 0.2;
    R(b, on ? '#fff8d8' : '#c8ccd8', x + 5, y - 6, 6, 2);
  }

  function vending(b, x, y, tx, ty, room, time) {
    onFloor(b, x, y, tx, ty, room, time);
    shade(b, x + 2, y + 13, 13);
    const on = dark(room) > 0.2;
    R(b, '#14141c', x + 2, y - 2, 12, 16);
    R(b, '#c83a4a', x + 3, y - 1, 10, 14); R(b, '#e85a6a', x + 3, y - 1, 10, 1);
    R(b, on ? '#9ff0ff' : '#5a9ab8', x + 4, y + 1, 6, 7);
    for (let i = 0; i < 3; i++) R(b, ['#ffffff', '#ffe04a', '#4af07a'][i], x + 5 + i * 2, y + 3, 1, 3);
    R(b, '#2a2a36', x + 4, y + 10, 6, 2); R(b, '#ffd86b', x + 11, y + 2, 1, 3);
  }

  function hydrant(b, x, y, tx, ty, room, time) {
    onFloor(b, x, y, tx, ty, room, time);
    shade(b, x + 4, y + 12, 9);
    R(b, '#7a1a1a', x + 5, y + 4, 6, 10); R(b, '#d83a3a', x + 6, y + 4, 4, 9); R(b, '#ff7a6a', x + 6, y + 4, 1, 8);
    R(b, '#7a1a1a', x + 4, y + 7, 8, 3); R(b, '#d83a3a', x + 4, y + 7, 8, 1);
    R(b, '#d83a3a', x + 6, y + 2, 4, 2); R(b, '#e8c040', x + 7, y + 1, 2, 1);
  }

  function trashcan(b, x, y, tx, ty, room, time) {
    onFloor(b, x, y, tx, ty, room, time);
    shade(b, x + 3, y + 12, 11);
    R(b, '#1e3a26', x + 4, y + 3, 9, 11); R(b, '#3a7a4a', x + 5, y + 4, 7, 9); R(b, '#5a9a6a', x + 5, y + 4, 2, 9);
    R(b, '#1e3a26', x + 3, y + 2, 11, 2); R(b, '#4a8a5a', x + 3, y + 2, 11, 1);
    R(b, '#1e3a26', x + 6, y + 7, 5, 1); R(b, '#1e3a26', x + 6, y + 10, 5, 1);
  }

  function bench(b, x, y, tx, ty, room, time) {
    onFloor(b, x, y, tx, ty, room, time);
    shade(b, x + 1, y + 12, 15);
    R(b, '#2a2e3e', x + 2, y + 9, 2, 5); R(b, '#2a2e3e', x + 12, y + 9, 2, 5);
    R(b, '#5a3a1c', x + 1, y + 3, 14, 3); R(b, '#a5713e', x + 1, y + 3, 14, 2);
    R(b, '#5a3a1c', x + 1, y + 7, 14, 3); R(b, '#c48d52', x + 1, y + 7, 14, 2);
  }

  function fence(b, x, y, tx, ty, room, time) {
    onFloor(b, x, y, tx, ty, room, time);
    shade(b, x, y + 13, 16);
    R(b, '#3a3e52', x, y + 3, T, 2); R(b, '#3a3e52', x, y + 10, T, 2);
    R(b, '#7a8098', x, y + 3, T, 1); R(b, '#7a8098', x, y + 10, T, 1);
    for (let i = 0; i < 4; i++) { R(b, '#3a3e52', x + 1 + i * 4, y, 2, 15); R(b, '#8a90a8', x + 1 + i * 4, y, 1, 14); R(b, '#aab0c8', x + 1 + i * 4, y - 1, 1, 1); }
  }

  const CARS = [['#d83a3a', '#8a1a1a'], ['#3a6ad8', '#1a3a8a'], ['#e8e4d8', '#9a9688'], ['#f0c040', '#9a7010'], ['#2a2a36', '#14141c']];
  function car(b, x, y, tx, ty, room, time) {
    asphalt(b, x, y, tx, ty, room, time);
    const [c, d] = CARS[Math.floor(H(tx, ty, 800) * CARS.length)];
    R(b, 'rgba(10,10,20,0.45)', x + 1, y + 4, 16, 11);
    R(b, '#14141c', x + 1, y + 3, 3, 2); R(b, '#14141c', x + 12, y + 3, 3, 2); R(b, '#14141c', x + 1, y + 12, 3, 2); R(b, '#14141c', x + 12, y + 12, 3, 2);
    R(b, d, x, y + 4, 16, 9); R(b, c, x, y + 4, 16, 7);
    R(b, '#1a2438', x + 4, y + 5, 3, 5); R(b, '#1a2438', x + 10, y + 5, 2, 5); // vidros
    R(b, '#6a8ac8', x + 4, y + 5, 1, 2); R(b, c, x + 7, y + 5, 3, 5); R(b, 'rgba(255,255,255,0.35)', x + 7, y + 5, 3, 1);
    R(b, '#fff4c0', x + 15, y + 5, 1, 2); R(b, '#fff4c0', x + 15, y + 9, 1, 2); R(b, '#d83a3a', x, y + 5, 1, 2); R(b, '#d83a3a', x, y + 9, 1, 2);
  }

  // ---------- brilho próprio (desenhado por cima da escuridão) ----------
  function facadeGlow(b, x, y, tx, ty, room, time) {
    for (let i = 0; i < 2; i++) {
      const wx = x + 2 + i * 7, wy = y + 3;
      if (H(tx * 2 + i, ty, 710 + Math.floor((time || 0) / 7)) >= 0.55) continue;
      R(b, U.lit, wx, wy, 4, 6); R(b, U.litL, wx, wy, 2, 2); R(b, '#b08040', wx + 2, wy, 1, 6);
      if (H(tx * 2 + i, ty, 720) < 0.3) R(b, '#c08a4a', wx, wy + 4, 4, 2);
      R(b, 'rgba(255,215,122,0.18)', wx - 1, wy + 7, 6, 2); // luz no peitoril
    }
  }
  function shopGlow(b, x, y, tx, ty, room, time) {
    R(b, '#ffd890', x + 2, y + 6, 12, 8); R(b, '#fff0c8', x + 2, y + 6, 4, 2);
    for (let i = 0; i < 3; i++) R(b, ['#d84a4a', '#3aa06a', '#e0a020'][Math.floor(H(tx, ty, 740 + i) * 3)], x + 3 + i * 4, y + 11, 3, 3);
    R(b, '#b08040', x + 8, y + 6, 1, 8);
    if (H(tx, ty, 760) < 0.5 && Math.sin((time || 0) * 3 + tx * 7) > -0.85) {
      const nc = NEON[Math.floor(H(tx, ty, 761) * NEON.length)];
      R(b, nc, x + 4, y + 1, 8, 1); R(b, nc, x + 4, y + 3, 8, 1); R(b, '#ffffff', x + 6, y + 2, 4, 1);
    }
  }
  function lampGlow(b, x, y) { R(b, '#fff8d8', x + 5, y - 6, 6, 2); R(b, 'rgba(255,248,216,0.25)', x + 4, y - 4, 8, 2); }
  function vendingGlow(b, x, y) {
    R(b, '#9ff0ff', x + 4, y + 1, 6, 7);
    for (let i = 0; i < 3; i++) R(b, ['#ffffff', '#ffe04a', '#4af07a'][i], x + 5 + i * 2, y + 3, 1, 3);
    R(b, '#ffd86b', x + 11, y + 2, 1, 3);
  }

  G.GroundDraw.urban = sidewalk;
  G.GroundDraw.road = asphalt;

  Object.assign(G.Tiles, {
    '-': { name: 'Calçada', ground: 'urban', draw: sidewalk },
    '+': { name: 'Asfalto (rua)', ground: 'road', draw: asphalt },
    '"': { name: 'Faixa de pedestre', ground: 'road', draw: crosswalk },
    '@': { name: 'Bueiro', ground: 'urban', draw: manhole },
    '[': { name: 'Prédio (fachada)', solid: true, building: true, draw: facade, glow: facadeGlow },
    '{': { name: 'Telhado', solid: true, draw: roof },
    ']': { name: 'Loja (vitrine)', solid: true, building: true, light: shopLight, draw: shop, glow: shopGlow },
    '(': { name: 'Poste de luz', solid: true, tall: false, light: { r: 70, color: '#e8f0ff', y: -6, night: true, steady: true, k: 0.8 }, draw: lamp, glow: lampGlow },
    ')': { name: 'Máquina de refrigerante', solid: true, tall: false, light: { r: 30, color: '#60e0ff', y: 4, night: true, steady: true }, draw: vending, glow: vendingGlow },
    '^': { name: 'Hidrante', solid: true, tall: false, draw: hydrant },
    ';': { name: 'Lixeira', solid: true, tall: false, draw: trashcan },
    '?': { name: 'Banco de praça', solid: true, tall: false, draw: bench },
    '<': { name: 'Grade', solid: true, tall: false, draw: fence },
    '>': { name: 'Carro estacionado', solid: true, tall: false, ground: 'road', draw: car },
  });
})();
