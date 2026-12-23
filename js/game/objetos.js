// OBJETOS do mundo, criados pelo game designer como os NPCs (project.objects):
// computador, livro, estante, portal, buraco negro, pedra de teleporte, cartaz, área invisível...
// Cada um escolhe COMO se interage:
//   "trigger": "botao"    o jogador aperta o botão de frente pro objeto
//              "encostar" acontece ao pisar/encostar (portal, área invisível)
//              "nenhum"   só decoração
//   "dialogue", "choices", "stages": iguais aos dos NPCs (fala, opções, falas alternativas)
//   "do": ações que rodam depois da fala (ex.: { "teleport": "1,0", "x": 3, "y": 5 })
//   "if" + "fail": só funciona se a condição valer
//   "solid": bloqueia a passagem; "pull": puxa a party pra perto (buraco negro)
//   "look": { "style": "computador", "color": "#5ae0ff" } ou { "sprite": "meu-png" }
(function () {
  const T = G.TILE;
  const R = (b, c, x, y, w, h) => { b.fillStyle = c; b.fillRect(x, y, w, h); };
  const C = (c, d) => c || d;

  // Estilos de desenho (x, y = centro do tile). Desenhos originais da engine.
  G.ObjectStyles = {
    computador: { label: 'Computador', solid: true, light: 26, draw(b, o, x, y, L, t) {
      const glow = C(L.color, '#5ae0ff');
      R(b, '#5a4030', x - 7, y + 1, 14, 6); R(b, '#3a2818', x - 7, y + 6, 14, 1); // mesa
      R(b, '#2a2a38', x - 6, y - 9, 12, 10); R(b, '#4a4a5e', x - 6, y - 9, 12, 1); // monitor
      R(b, glow, x - 5, y - 8, 10, 7);
      b.globalAlpha = 0.35; for (let i = 0; i < 7; i += 2) R(b, '#ffffff', x - 5, y - 8 + i + (Math.floor(t * 6) % 2), 10, 1); b.globalAlpha = 1;
      if (Math.floor(t * 2) % 2) R(b, '#ffffff', x - 3, y - 4, 3, 1); // cursor piscando
      R(b, '#2a2a38', x - 1, y + 1, 2, 1);
      R(b, '#c8c8d0', x - 5, y + 2, 9, 2); R(b, '#8a8a96', x - 5, y + 3, 9, 1); // teclado
    } },
    livro: { label: 'Livro aberto', solid: true, draw(b, o, x, y, L) {
      const capa = C(L.color, '#a04040');
      R(b, '#6a4a30', x - 2, y - 1, 4, 8); R(b, '#4a3020', x - 4, y + 6, 8, 2); // pedestal
      R(b, capa, x - 7, y - 6, 14, 6);
      R(b, '#f4ecd8', x - 6, y - 7, 6, 5); R(b, '#e8dcc0', x, y - 7, 6, 5); R(b, '#b8a888', x - 0, y - 7, 1, 5);
      for (let i = 0; i < 3; i++) { R(b, '#8a7a6a', x - 5, y - 6 + i * 2, 4, 1); R(b, '#8a7a6a', x + 1, y - 6 + i * 2, 4, 1); }
    } },
    estante: { label: 'Estante de livros', solid: true, draw(b, o, x, y, L) {
      R(b, '#5a3a22', x - 8, y - 12, 16, 19); R(b, '#3a2414', x - 7, y - 11, 14, 17);
      const cores = [C(L.color, '#c04848'), '#4870c0', '#d8b040', '#48a060', '#8a50b0', '#d07030'];
      for (let s = 0; s < 3; s++) {
        let px = x - 7;
        for (let i = 0; px < x + 7; i++) { const w = 1 + ((i + s) % 3 === 0 ? 2 : 1); R(b, cores[(i * 3 + s) % cores.length], px, y - 10 + s * 6, w, 5 - ((i + s) % 4 === 0 ? 1 : 0)); px += w + (i % 4 === 3 ? 1 : 0); }
        R(b, '#6a4a2e', x - 7, y - 5 + s * 6, 14, 1);
      }
    } },
    portal: { label: 'Portal', solid: false, light: 40, draw(b, o, x, y, L, t) {
      const c = C(L.color, '#b070ff');
      b.globalAlpha = 0.5; b.fillStyle = c; b.beginPath(); b.ellipse(x, y + 2, 7, 4, 0, 0, 7); b.fill(); b.globalAlpha = 1;
      for (let i = 0; i < 10; i++) {
        const a = t * 3 + (i / 10) * Math.PI * 2, rx = 7, ry = 11;
        R(b, i % 2 ? '#ffffff' : c, Math.round(x + Math.cos(a) * rx * 0.8), Math.round(y - 6 + Math.sin(a) * ry * 0.8), 2, 2);
      }
      b.globalAlpha = 0.35 + Math.sin(t * 4) * 0.15; b.fillStyle = c; b.beginPath(); b.ellipse(x, y - 6, 5, 9, 0, 0, 7); b.fill(); b.globalAlpha = 1;
    } },
    buraco_negro: { label: 'Buraco negro', solid: false, light: 30, draw(b, o, x, y, L, t) {
      const c = C(L.color, '#8040e0');
      for (let i = 0; i < 14; i++) {
        const k = ((i / 14) + t * 0.5) % 1, a = i * 2.4 + t * 4 * (1 + k), r = 3 + (1 - k) * 9;
        b.globalAlpha = 0.3 + k * 0.6;
        R(b, i % 3 ? c : '#ffffff', Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.6), 1, 1);
      }
      b.globalAlpha = 1;
      b.fillStyle = '#05020c'; b.beginPath(); b.ellipse(x, y, 5, 3.5, 0, 0, 7); b.fill();
      b.strokeStyle = c; b.lineWidth = 1; b.beginPath(); b.ellipse(x, y, 6.5, 4.5, t, 0, 4.5); b.stroke();
    } },
    pedra: { label: 'Pedra de teleporte', solid: true, light: 22, draw(b, o, x, y, L, t) {
      const c = C(L.color, '#6af0c0');
      R(b, '#5a5a6a', x - 5, y - 11, 10, 17); R(b, '#7a7a8a', x - 4, y - 12, 8, 1); R(b, '#7a7a8a', x - 5, y - 11, 2, 15);
      R(b, '#3a3a48', x + 3, y - 10, 2, 16); R(b, '#4a4a58', x - 6, y + 5, 12, 2);
      b.globalAlpha = 0.6 + Math.sin(t * 3) * 0.35;
      R(b, c, x - 1, y - 8, 2, 8); R(b, c, x - 3, y - 6, 6, 1); R(b, c, x - 2, y - 2, 4, 1);
      b.globalAlpha = 1;
    } },
    cartaz: { label: 'Cartaz / quadro', solid: true, draw(b, o, x, y, L) {
      R(b, '#4a3020', x - 1, y - 2, 2, 9);
      R(b, '#3a2818', x - 7, y - 11, 14, 10); R(b, C(L.color, '#e8d8a0'), x - 6, y - 10, 12, 8);
      R(b, '#8a7a5a', x - 4, y - 8, 8, 1); R(b, '#8a7a5a', x - 4, y - 6, 6, 1); R(b, '#c04040', x + 2, y - 5, 2, 2);
    } },
    caixa: { label: 'Caixa / baú decorativo', solid: true, draw(b, o, x, y, L) {
      R(b, '#3a2414', x - 7, y - 6, 14, 12); R(b, C(L.color, '#a8743a'), x - 6, y - 5, 12, 10);
      R(b, '#6a4420', x - 6, y - 1, 12, 1); R(b, '#6a4420', x - 1, y - 5, 2, 10);
    } },
    invisivel: { label: 'Invisível (área de evento)', solid: false, draw(b, o, x, y) {
      if (!G.EditorAPI) return; // no jogo não aparece; no editor, um quadrado tracejado
      b.save(); b.strokeStyle = '#f7d354'; b.setLineDash([2, 2]); b.strokeRect(x - 7.5, y - 7.5, 15, 15); b.restore();
      R(b, '#f7d354', x - 1, y - 1, 2, 2);
    } },
  };

  class WorldObject {
    constructor(x, y, def) {
      this.def = def;
      this.x = x; this.y = y; this.w = 12; this.h = 10; this.t = Math.random() * 5;
      const st = G.ObjectStyles[def.look.style] || G.ObjectStyles.computador;
      this.solid = def.solid != null ? !!def.solid : (def.look.sprite ? true : st.solid);
      this.armed = false; // só arma depois que a party sai de cima (quem chega por um portal não volta na hora)
    }
    light(t) {
      const st = G.ObjectStyles[this.def.look.style];
      return st && st.light ? { r: st.light + Math.sin(t * 3) * 2, color: this.def.look.color || '#a0c0ff', dy: 4 } : null;
    }
    update(dt, g) {
      this.t += dt;
      const d = this.def;
      if (d.trigger !== 'encostar') return;
      const p = g.party, dist = G.dist(this, p);
      if (d.pull && g.state === 'play' && dist < 44 && dist > 2 && p.state === 'normal') { // puxa pra perto
        const k = (d.pull === true ? 50 : +d.pull) * (1 - dist / 44) * dt;
        G.moveEntity(p, ((this.x - p.x) / dist) * k, ((this.y - p.y) / dist) * k, g.room, p.mover);
      }
      const near = p.z < 4 && p.state !== 'fall' && dist < (this.solid ? 15 : 8);
      if (!near) { if (dist > (this.solid ? 18 : 12)) this.armed = true; return; }
      if (this.armed && g.state === 'play') { this.armed = false; this.activate(g); }
    }
    interact(g) {
      if (this.def.trigger !== 'botao') return;
      this.activate(g);
    }
    activate(g) {
      const d = this.def, name = d.showName ? d.name : null, ctx = { npc: this, name };
      if (!G.Events.check(g, d.if)) {
        if (d.fail && d.fail.length) g.openDialog(d.fail, name); else if (d.trigger === 'botao') G.Sfx.play('error');
        return;
      }
      const st = (d.stages || []).filter((s) => G.Events.check(g, s.if)).pop();
      const src = st || d;
      const pages = (src.dialogue || []).filter((x) => String(x).trim());
      const choices = (src.choices || []).filter((c) => !c.hideIfNot || G.Events.check(g, c.if));
      const actions = src.do || [];
      if (!pages.length && !choices.length) { G.Events.run(g, actions, ctx); return; }
      g.openDialog(pages.length ? pages : [''], name, {
        then: () => G.Events.run(g, actions, ctx),
        choices: choices.map((c) => c.text || '...'),
        onChoice: (i) => G.Events.run(g, actions, ctx, () => G.Events.choose(g, choices[i], ctx)),
      });
    }
    draw(b) {
      const L = this.def.look, x = Math.round(this.x), y = Math.round(this.y);
      if (L.sprite && G.drawSprite(b, L, x, y + 8, 'down', Math.floor(this.t * 4))) return;
      const st = G.ObjectStyles[L.style] || G.ObjectStyles.computador;
      if (this.solid && L.style !== 'invisivel') G.shadow(b, x, y + 6, 12);
      st.draw(b, this, x, y, L, this.t);
    }
  }
  G.WorldObject = WorldObject;
})();
