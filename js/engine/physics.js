// Colisão AABB contra o grid de tiles e contra entidades sólidas.
// "mover" descreve o que a coisa que se move consegue atravessar:
//   { swim, flying, avoidPits, canExit }
(function () {
  const T = G.TILE;

  // Retorna: a entidade sólida atingida, true (tile), ou null (livre).
  G.collides = function (room, x, y, w, h, m, self) {
    for (const e of room.entities) {
      if (e === self || !e.solid || e.dead) continue;
      if (Math.abs(e.x - x) * 2 < e.w + w && Math.abs(e.y - y) * 2 < e.h + h) return e;
    }
    const l = Math.floor((x - w / 2) / T), r = Math.floor((x + w / 2 - 0.01) / T);
    const t = Math.floor((y - h / 2) / T), b = Math.floor((y + h / 2 - 0.01) / T);
    for (let ty = t; ty <= b; ty++) {
      for (let tx = l; tx <= r; tx++) if (room.blocked(tx, ty, m)) return true;
    }
    return null;
  };

  // Ajuda a "escorregar" pelas quinas (como em Zelda) quando bate quase de raspão.
  function nudge(e, room, m, sx, sy) {
    for (let o = 1; o <= 6; o++) {
      for (const s of [-1, 1]) {
        const px = sx ? 0 : s * o, py = sy ? 0 : s * o;
        if (!G.collides(room, e.x + sx + px, e.y + sy + py, e.w, e.h, m, e)) {
          const qx = sx ? 0 : s, qy = sy ? 0 : s;
          if (!G.collides(room, e.x + qx, e.y + qy, e.w, e.h, m, e)) { e.x += qx; e.y += qy; }
          return;
        }
      }
    }
  }

  // Move em passos de no máximo 1px, eixo por eixo. Retorna o que bloqueou cada eixo.
  G.moveEntity = function (e, dx, dy, room, m, useNudge) {
    const res = { hitX: null, hitY: null };
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    const sx = dx / n, sy = dy / n;
    for (let i = 0; i < n; i++) {
      if (sx && !res.hitX) {
        const c = G.collides(room, e.x + sx, e.y, e.w, e.h, m, e);
        if (c) { res.hitX = c; if (useNudge && c === true && !dy) nudge(e, room, m, sx, 0); }
        else e.x += sx;
      }
      if (sy && !res.hitY) {
        const c = G.collides(room, e.x, e.y + sy, e.w, e.h, m, e);
        if (c) { res.hitY = c; if (useNudge && c === true && !dx) nudge(e, room, m, 0, sy); }
        else e.y += sy;
      }
    }
    return res;
  };
})();
