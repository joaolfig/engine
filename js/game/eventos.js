// EVENTOS: condições e ações que o game designer monta sem programar.
// Usados pelas escolhas no fim da fala dos NPCs ("choices") e pelas etapas ("stages" com "if").
//
// Variáveis: "progresso" (o progresso da história: o designer aumenta), "moedas", "vida", o id de qualquer item (quantos a party tem) ou um nome qualquer
// inventado pelo designer (começa em 0). Ex.: "missao", "falou_com_kai".
//
// Condição: { "var": "dinheiro", "min": 10 }  (também "max" e "eq"); { "has": "chave" };
//           numa opção, "hideIfNot": true esconde a opção quando a condição não vale;
//           uma lista de condições = todas precisam valer.
// Ações (rodam em ordem):
//   { "add": "dinheiro", "amount": -10 }    soma (ou tira) da variável
//   { "set": "missao", "value": 1 }       muda a variável pra um valor
//   { "give": "gema", "amount": 2 }       dá um item (mostra a mensagem)
//   { "join": "kai" }                     personagem entra na party (máximo 4)
//   { "leave": "kai" }                    personagem sai da party
//   { "hide": true }                      o NPC desta conversa some do mundo
//   { "say": ["Página 1", "Página 2"] }   fala (com o nome do NPC)
//   { "teleport": "1,0", "x": 3, "y": 5 } leva a party pra sala "1,0", no tile (3, 5)
(function () {
  const vars = (g) => (g.vars = g.vars || {});

  G.Events = {
    // Começo do jogo: valores iniciais das variáveis.
    reset(g, settings) {
      g.vars = {};
      const v = (settings && settings.variables) || {};
      for (const k in v) if (v[k] && v[k].start) this.setValue(g, k, v[k].start);
    },
    ACTIONS: {
      add: 'Mudar variável (somar ou tirar)',
      set: 'Mudar variável (valor exato)',
      give: 'Dar item',
      join: 'Entrar na party',
      leave: 'Sair da party',
      hide: 'Este NPC some do mundo',
      say: 'Falar',
      teleport: 'Teleportar',
    },

    value(g, name) {
      if (name === 'dinheiro' || name === 'moedas' || name === 'moeda') return g.coins || 0;
      if (name === 'vida') return g.party ? g.party.hp : 0;
      if (G.Items[name]) return (g.inv && g.inv[name]) || 0;
      return vars(g)[name] || 0;
    },
    setValue(g, name, v) {
      v = Math.round(+v || 0);
      if (name === 'dinheiro' || name === 'moedas' || name === 'moeda') g.coins = Math.max(0, v);
      else if (name === 'vida') { if (g.party) g.party.hp = G.clamp(v, 0, g.party.maxHp); }
      else if (G.Items[name] && G.Items[name].kind !== 'moeda') { if (v > 0) g.inv[name] = v; else delete g.inv[name]; }
      else vars(g)[name] = v;
    },

    check(g, c) {
      if (!c) return true;
      if (Array.isArray(c)) return c.every((x) => this.check(g, x));
      if (c.has) return g.has(c.has);
      if (!c.var) return true;
      const v = this.value(g, c.var);
      if (c.min != null && v < c.min) return false;
      if (c.max != null && v > c.max) return false;
      if (c.eq != null && v !== c.eq) return false;
      return true;
    },

    // Roda as ações em ordem. As que abrem uma janela (fala, item) esperam o jogador fechar.
    // ctx = { npc, name }
    run(g, actions, ctx, done) {
      ctx = ctx || {};
      const list = (actions || []).slice();
      const next = () => {
        if (g.state === 'win' || g.state === 'gameover') return;
        const a = list.shift();
        if (!a) { if (done) done(); return; }
        if (a.say) { g.openDialog(a.say, a.name || ctx.name, { then: next }); return; }
        if (a.teleport) { if (g.warpTo(a.teleport, a.x, a.y, next)) return; }
        if (a.give) {
          g.giveItem(a.give, a.amount || 1);
          if (g.state === 'dialog') { const d = g.dialog, t = d.then; d.then = () => { if (t) t(); next(); }; return; }
          return next();
        }
        if (a.add) { this.setValue(g, a.add, this.value(g, a.add) + (+a.amount || 0)); G.Sfx.play(+a.amount < 0 ? 'pop' : 'item'); }
        if (a.set) this.setValue(g, a.set, a.value);
        if (a.join) {
          const p = g.party;
          if (!G.Characters[a.join]) { /* aviso já sai na validação */ }
          else if (p.ids.includes(a.join)) { /* já está */ }
          else if (p.ids.length >= 4) { g.openDialog('A party já tem 4 personagens.', null, { then: next }); return; }
          else {
            p.ids.push(a.join);
            G.Sfx.play('item');
            g.toast(G.Characters[a.join].name + ' entrou na party!', 2);
          }
        }
        if (a.leave) {
          const p = g.party, i = p.ids.indexOf(a.leave);
          if (i >= 0 && p.ids.length > 1) {
            const lead = p.ids[p.index];
            p.ids.splice(i, 1);
            p.index = Math.max(0, p.ids.indexOf(lead));
            if (lead === a.leave) p.switchTo(0);
            g.toast(G.Characters[a.leave].name + ' saiu da party.', 2);
          }
        }
        if (a.hide && ctx.npc) {
          ctx.npc.dead = true;
          g.burst(ctx.npc.x, ctx.npc.y - 6, '#ffffff', 12, 50);
        }
        next();
      };
      next();
    },

    // Escolha feita no diálogo: confere a condição e roda as ações (ou a fala de recusa).
    choose(g, choice, ctx) {
      if (!choice) return;
      if (!this.check(g, choice.if)) {
        G.Sfx.play('error');
        if (choice.fail && choice.fail.length) g.openDialog(choice.fail, ctx && ctx.name);
        return;
      }
      this.run(g, choice.do, ctx);
    },

    // Avisos pro editor (nomes que não existem).
    validate(where, choices, w, rooms) {
      for (const c of choices || []) this.validateActions(where, c.do, w, rooms);
    },
    validateActions(where, list, w, rooms) {
      {
        for (const a of list || []) {
          if (a.teleport && rooms && !rooms[a.teleport]) w.push(`${where}: "teleport" leva pra sala "${a.teleport}", que não existe.`);
          if (a.join && !G.Characters[a.join]) w.push(`${where}: "join" usa o personagem "${a.join}", que não existe.`);
          if (a.leave && !G.Characters[a.leave]) w.push(`${where}: "leave" usa o personagem "${a.leave}", que não existe.`);
          if (a.give && !G.Items[a.give]) w.push(`${where}: "give" usa o item "${a.give}", que não existe.`);
        }
      }
    },
  };
})();
