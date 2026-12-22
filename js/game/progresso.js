// PROGRESSÃO: habilidades conquistadas na história, como os itens de Link's Awakening.
// Um item { kind: "habilidade", ability, trait, who, params } ensina algo à party (ou só a "who").
// O tile no caminho (buraco, rocha, lago...) vira a "tranca", e a habilidade é a "chave".
(function () {
  const KEYS = ['ability', 'params', 'abilityName', 'swim', 'canPush', 'traits'];
  let base = {}; // como cada personagem era no começo do jogo

  const snap = (c) => { const o = {}; for (const k of KEYS) o[k] = Array.isArray(c[k]) ? c[k].slice() : c[k]; return o; };

  G.Progress = {
    // Novo jogo: todo mundo volta a saber só o que o projeto define.
    reset(g) {
      if (this.project !== g.project) { base = {}; this.project = g.project; for (const id in G.Characters) base[id] = snap(G.Characters[id]); }
      for (const id in base) Object.assign(G.Characters[id], snap(base[id]));
      this.known = {};
      for (const id in base) {
        const b = base[id];
        this.known[id] = b.ability === 'nenhuma' ? [] : [{ ability: b.ability, params: b.params, name: b.abilityName }];
      }
      g.noSword = !!g.project.settings.startWithoutSword;
    },

    // Aprende o que o item ensina e já deixa a habilidade nova na mão.
    learn(g, it) {
      if (it.trait === 'espada') g.noSword = false;
      for (const id in this.known) {
        if (it.who && it.who !== id) continue;
        const c = G.Characters[id];
        if (it.trait && it.trait !== 'espada' && !c.traits.includes(it.trait)) c.traits.push(it.trait);
        c.swim = c.traits.includes('nadar');
        c.canPush = c.traits.includes('empurrar');
        if (it.ability) {
          if (!this.known[id].some((k) => k.ability === it.ability)) this.known[id].push({ ability: it.ability, params: it.params || {}, name: G.Abilities[it.ability].label });
          this.equip(id, it.ability);
        }
      }
    },
    equip(id, ability) {
      const k = this.known[id].find((x) => x.ability === ability);
      if (k) Object.assign(G.Characters[id], { ability: k.ability, params: k.params, abilityName: k.name });
    },
    // Botão "Trocar habilidade": passa pra próxima que o personagem conhece.
    cycle(g) {
      const id = g.party.id, list = this.known[id] || [];
      if (list.length < 2) return;
      const i = list.findIndex((x) => x.ability === G.Characters[id].ability);
      this.equip(id, list[(i + 1) % list.length].ability);
      G.Sfx.play('cursor');
      g.toast(G.Characters[id].abilityName, 0.8);
    },
    // Página extra na mensagem de quem acabou de aprender.
    hint(g, it) {
      if (it.trait === 'espada') return 'Aperte {attack} para atacar.';
      if (!it.ability) return null;
      const many = Object.values(this.known).some((l) => l.length > 1);
      return 'Aperte {ability} para usar.' + (many ? ' {cycle} troca de habilidade.' : '');
    },
  };

  // Tranca das botas: só quebra com a arrancada ("correr").
  const R = G.rect;
  G.Tiles['§'] = {
    name: 'Cristal (quebra correndo)', solid: true, tall: false, smash: true, bits: '#9fe8ff',
    draw(b, x, y, tx, ty, room, time) {
      G.TileKit.base(b, x, y, tx, ty, room, time);
      R(b, 'rgba(16,24,48,0.3)', x + 1, y + 13, 14, 3);
      R(b, '#1a4a7a', x + 2, y + 5, 12, 10); R(b, '#1a4a7a', x + 5, y + 1, 6, 14);
      R(b, '#4aa8e0', x + 3, y + 6, 4, 8); R(b, '#6ac8f4', x + 6, y + 2, 4, 12); R(b, '#3a88c0', x + 10, y + 7, 3, 7);
      R(b, '#d8f6ff', x + 6, y + 3, 1, 8); R(b, '#d8f6ff', x + 4, y + 7, 1, 4);
      if (Math.sin((time || 0) * 3 + tx * 2 + ty) > 0.9) R(b, '#ffffff', x + 9, y + 4, 2, 2);
    },
  };
})();
