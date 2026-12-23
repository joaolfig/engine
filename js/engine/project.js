// Formato de projeto (projeto.json): carrega, preenche padrões e valida.
// Os avisos são escritos pensando no game designer: dizem ONDE está o problema.
(function () {
  const FORMAT = 'engine-projeto';
  const OLD_FORMATS = ['trio-projeto']; // nome antigo da engine: arquivos salvos antes continuam abrindo
  const VERSION = 1;

  const CHAR_DEFAULTS = {
    name: '?', role: '', speed: 64, damage: 1, ability: 'nenhuma', traits: [], params: {},
  };
  const LOOK_DEFAULTS = {
    style: 'knight', body: '#888888', bodyD: '#555555', trim: '#dddddd',
    skin: '#f1c08e', hair: '#444444', dark: '#2a2a2a', weapon: '#e6edf3',
  };
  const ENEMY_DEFAULTS = { hp: 2, speed: 28, damage: 1, ai: 'vagar', dropChance: 0.35, look: { style: 'slime' } };

  G.Project = {
    FORMAT, VERSION,
    data: null,
    warnings: [],

    // Transforma o JSON em estruturas da engine. Lança erro só se for impossível jogar.
    load(raw) {
      const w = [];
      if (!raw || typeof raw !== 'object') throw new Error('O arquivo não é um projeto válido.');
      if (!raw.rooms || !Object.keys(raw.rooms).length) throw new Error('O projeto não tem nenhuma sala ("rooms").');
      if (raw.format && raw.format !== FORMAT && !OLD_FORMATS.includes(raw.format)) w.push(`Formato "${raw.format}" desconhecido (esperado "${FORMAT}").`);
      if ((raw.version || 1) > VERSION) w.push(`Projeto feito numa versão mais nova da engine (${raw.version}).`);

      const data = JSON.parse(JSON.stringify(raw)); // cópia: nunca altera o original
      data.title = data.title || 'Sem título';
      data.settings = Object.assign({ maxHp: 6, start: [0, 0], allowRemap: true }, data.settings);
      data.settings.physics = Object.assign({}, G.PHYSICS_DEFAULTS, data.settings.physics);
      for (const k in data.settings.physics) {
        if (!(k in G.PHYSICS_DEFAULTS)) w.push(`settings.physics: "${k}" não existe. Opções: ${Object.keys(G.PHYSICS_DEFAULTS).join(', ')}.`);
        else if (typeof data.settings.physics[k] !== 'number') w.push(`settings.physics.${k} precisa ser um número.`);
      }
      G.Physics = data.settings.physics;
      data.id = data.id || data.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

      // Controles: padrão do jogo = padrão da engine + o que o designer definiu.
      const ctl = data.controls || {};
      const known = new Set(G.Input.ACTIONS.map((a) => a.id));
      for (const dev of ['keyboard', 'gamepad']) {
        for (const a in ctl[dev] || {}) {
          if (!known.has(a)) { w.push(`Controles: ação "${a}" não existe. Opções: ${[...known].join(', ')}.`); delete ctl[dev][a]; continue; }
          if (!Array.isArray(ctl[dev][a])) { w.push(`Controles: "${dev}.${a}" precisa ser uma lista, ex.: ["KeyJ"].`); delete ctl[dev][a]; continue; }
          if (dev === 'gamepad' && ctl[dev][a].some((v) => !Number.isInteger(v) || v < 0 || v > 16)) w.push(`Controles: "gamepad.${a}" usa botões de 0 a 16.`);
        }
      }
      data.controls = G.Input.merge(G.Input.DEFAULTS, ctl);
      for (const a of ['up', 'down', 'left', 'right', 'attack', 'start']) {
        if (!data.controls.keyboard[a].length) w.push(`Controles: a ação "${a}" ficou sem tecla no teclado.`);
      }

      // Assets embutidos (imagens e sons em data: URL) — o jogo continua sendo um arquivo só.
      data.assets = data.assets || {};
      for (const id in data.assets) {
        const a = data.assets[id];
        if (!a || !/^data:(image|audio)\//.test(a.data || '')) { w.push(`Asset "${id}": "data" precisa ser uma imagem ou áudio embutido.`); delete data.assets[id]; }
      }
      const assetRef = (id, where, kind) => {
        if (!id) return;
        const a = data.assets[id];
        if (!a) w.push(`${where}: asset "${id}" não existe em "assets".`);
        else if (kind && !a.data.startsWith('data:' + kind)) w.push(`${where}: asset "${id}" não é ${kind === 'image' ? 'uma imagem' : 'um áudio'}.`);
      };

      // Tema visual da interface (janelas JRPG)
      data.settings.ui = Object.assign({}, G.UI_DEFAULTS, data.settings.ui);
      for (const k in data.settings.ui) {
        if (!(k in G.UI_DEFAULTS)) w.push(`settings.ui: "${k}" não existe. Opções: ${Object.keys(G.UI_DEFAULTS).join(', ')}.`);
        else if (!/^#[0-9a-f]{6}$/i.test(data.settings.ui[k])) { w.push(`settings.ui.${k}: use uma cor no formato "#rrggbb".`); data.settings.ui[k] = G.UI_DEFAULTS[k]; }
      }
      G.UITheme = data.settings.ui;

      // Itens: os da engine + os criados pelo designer
      G.Items = {};
      const items = Object.assign({}, JSON.parse(JSON.stringify(G.ITEM_DEFAULTS)), data.items);
      for (const id in items) {
        const it = Object.assign({ name: id, kind: 'colecionavel', amount: 1, icon: 'estrela' }, items[id]);
        it.id = id;
        if (!G.ITEM_KINDS[it.kind]) { w.push(`Item "${id}": kind "${it.kind}" não existe. Opções: ${Object.keys(G.ITEM_KINDS).join(', ')}.`); it.kind = 'colecionavel'; }
        if (it.kind === 'habilidade') {
          if (!it.ability && !it.trait) w.push(`Item "${id}": diga o que ele ensina, em "ability" ou "trait".`);
          if (it.ability && !G.Abilities[it.ability]) { w.push(`Item "${id}": habilidade "${it.ability}" não existe. Opções: ${Object.keys(G.Abilities).join(', ')}.`); delete it.ability; }
          if (it.trait && it.trait !== 'espada' && !G.Traits[it.trait]) { w.push(`Item "${id}": trait "${it.trait}" não existe. Opções: espada, ${Object.keys(G.Traits).join(', ')}.`); delete it.trait; }
          if (it.who && !(data.characters || {})[it.who]) { w.push(`Item "${id}": personagem "${it.who}" não existe.`); delete it.who; }
        }
        if (!G.ItemIcons[it.icon]) w.push(`Item "${id}": icon "${it.icon}" não existe. Opções: ${Object.keys(G.ItemIcons).join(', ')}.`);
        G.Items[id] = it;
      }
      const itemRef = (id, where) => { if (id && !G.Items[id]) w.push(`${where}: item "${id}" não existe. Itens: ${Object.keys(G.Items).join(', ')}.`); };

      // Sons e música
      data.sounds = data.sounds || {};
      for (const ev in data.sounds) assetRef(data.sounds[ev], `sounds.${ev}`, 'audio');
      assetRef(data.settings.titleMusic, 'settings.titleMusic', 'audio');
      data.tileArt = data.tileArt || {};
      for (const ch in data.tileArt) {
        if (!G.Tiles[ch]) w.push(`tileArt: "${ch}" não é um tile.`);
        assetRef(data.tileArt[ch].sprite, `tileArt["${ch}"]`, 'image');
      }

      // Ambientação (hora do dia, clima...)
      const checkAmb = (amb, where) => {
        if (!amb) return;
        for (const k in amb) if (!(k in G.AMB_DEFAULTS)) w.push(`${where}: "${k}" não existe. Opções: ${Object.keys(G.AMB_DEFAULTS).join(', ')}.`);
        if (amb.time && !G.AMB_TIMES[amb.time]) w.push(`${where}: time "${amb.time}" não existe. Opções: ${Object.keys(G.AMB_TIMES).join(', ')}.`);
        if (amb.weather && !G.AMB_WEATHER[amb.weather]) w.push(`${where}: weather "${amb.weather}" não existe. Opções: ${Object.keys(G.AMB_WEATHER).join(', ')}.`);
      };
      checkAmb(data.settings.ambience, 'settings.ambience');
      for (const k in data.rooms) checkAmb(data.rooms[k].ambience, `Sala ${k} ambience`);

      // Personagens
      G.Characters = {};
      for (const id in data.characters || {}) {
        const c = Object.assign({}, CHAR_DEFAULTS, data.characters[id]);
        c.id = id;
        c.look = Object.assign({}, LOOK_DEFAULTS, c.look);
        if (!G.Abilities[c.ability]) {
          w.push(`Personagem "${id}": habilidade "${c.ability}" não existe. Opções: ${Object.keys(G.Abilities).join(', ')}.`);
          c.ability = 'nenhuma';
        }
        for (const t of c.traits) {
          if (!G.Traits[t]) w.push(`Personagem "${id}": trait "${t}" não existe. Opções: ${Object.keys(G.Traits).join(', ')}.`);
        }
        if (!G.Styles[c.look.style]) w.push(`Personagem "${id}": look.style "${c.look.style}" não existe. Opções: ${Object.keys(G.Styles).join(', ')}.`);
        assetRef(c.look.sprite, `Personagem "${id}" look.sprite`, 'image');
        c.swim = c.traits.includes('nadar');
        c.canPush = c.traits.includes('empurrar');
        c.abilityName = c.abilityName || G.Abilities[c.ability].label;
        G.Characters[id] = c;
      }
      data.party = (data.party || []).filter((id) => {
        if (G.Characters[id]) return true;
        w.push(`Party: personagem "${id}" não está em "characters".`);
        return false;
      });
      if (!data.party.length) throw new Error('A party está vazia: coloque ao menos um personagem em "party".');
      if (data.party.length > 4) { w.push('A party pode ter no máximo 4 membros; usando os 4 primeiros.'); data.party.length = 4; }

      // Inimigos -> caracteres de mapa
      G.Spawns = Object.assign({}, G.BaseSpawns);
      for (const id in data.enemies || {}) {
        const e = Object.assign({}, ENEMY_DEFAULTS, data.enemies[id]);
        e.id = id;
        e.look = Object.assign({ style: 'slime' }, e.look);
        if (!e.char || e.char.length !== 1) { w.push(`Inimigo "${id}": "char" precisa ser 1 caractere.`); continue; }
        if (G.Tiles[e.char] || G.BaseSpawns[e.char]) { w.push(`Inimigo "${id}": o caractere "${e.char}" já é usado por um tile/objeto.`); continue; }
        if (!e.drops) e.drops = [{ item: 'coracao', chance: e.dropChance }];
        e.drops.forEach((d) => itemRef(d.item, `Inimigo "${id}" drops`));
        assetRef(e.look.sprite, `Inimigo "${id}" look.sprite`, 'image');
        if (!G.EnemyAI[e.ai]) w.push(`Inimigo "${id}": ai "${e.ai}" não existe. Opções: ${Object.keys(G.EnemyAI).join(', ')}.`);
        if (!G.EnemyStyles[e.look.style]) w.push(`Inimigo "${id}": look.style "${e.look.style}" não existe. Opções: ${Object.keys(G.EnemyStyles).join(', ')}.`);
        G.Spawns[e.char] = { floor: '.', name: e.name || id, enemy: id, respawn: true, create: (x, y) => new G.Enemy(x, y, e) };
      }

      // NPCs (personagens com diálogo)
      for (const id in data.npcs || {}) {
        const n = Object.assign({ name: id, ai: 'parado', dialogue: ['...'] }, data.npcs[id]);
        n.id = id;
        n.look = Object.assign({}, LOOK_DEFAULTS, n.look);
        if (typeof n.dialogue === 'string') n.dialogue = [n.dialogue];
        if (!n.char || n.char.length !== 1) { w.push(`NPC "${id}": "char" precisa ser 1 caractere.`); continue; }
        if (G.Tiles[n.char] || G.Spawns[n.char]) { w.push(`NPC "${id}": o caractere "${n.char}" já é usado.`); continue; }
        (n.stages || []).forEach((s, i) => { itemRef(s.needs, `NPC "${id}", etapa ${i + 1} (needs)`); itemRef(s.gives, `NPC "${id}", etapa ${i + 1} (gives)`); });
        if (G.Events) {
          G.Events.validate(`NPC "${id}"`, n.choices, w, data.rooms);
          (n.stages || []).forEach((s, i) => G.Events.validate(`NPC "${id}", etapa ${i + 1}`, s.choices, w, data.rooms));
          if (n.hero && !(data.characters || {})[n.hero]) w.push(`NPC "${id}": "hero" usa o personagem "${n.hero}", que não existe.`);
        }
        assetRef(n.look.sprite, `NPC "${id}" look.sprite`, 'image');
        G.Spawns[n.char] = { floor: '.', name: n.name + ' (NPC)', npc: id, create: (x, y) => new G.NPC(x, y, n) };
      }

      // Objetos (computador, livro, portal...): como os NPCs, mas com o jeito de interagir escolhido pelo designer
      for (const id in data.objects || {}) {
        const o = Object.assign({ name: id, trigger: 'botao' }, data.objects[id]);
        o.id = id;
        o.look = Object.assign({ style: 'computador' }, o.look);
        if (typeof o.dialogue === 'string') o.dialogue = [o.dialogue];
        if (!o.char || o.char.length !== 1) { w.push(`Objeto "${id}": "char" precisa ser 1 caractere.`); continue; }
        if (G.Tiles[o.char] || G.Spawns[o.char]) { w.push(`Objeto "${id}": o caractere "${o.char}" já é usado.`); continue; }
        if (!o.look.sprite && G.ObjectStyles && !G.ObjectStyles[o.look.style]) w.push(`Objeto "${id}": look.style "${o.look.style}" não existe. Opções: ${Object.keys(G.ObjectStyles).join(', ')}.`);
        assetRef(o.look.sprite, `Objeto "${id}" look.sprite`, 'image');
        if (G.Events) {
          G.Events.validateActions(`Objeto "${id}"`, o.do, w, data.rooms);
          G.Events.validate(`Objeto "${id}"`, o.choices, w, data.rooms);
          (o.stages || []).forEach((s, i) => { G.Events.validate(`Objeto "${id}", etapa ${i + 1}`, s.choices, w, data.rooms); G.Events.validateActions(`Objeto "${id}", etapa ${i + 1}`, s.do, w, data.rooms); });
        }
        G.Spawns[o.char] = { floor: '.', name: o.name + ' (objeto)', object: id, create: (x, y) => new G.WorldObject(x, y, o) };
      }

      // Salas
      for (const key in data.rooms) {
        const r = data.rooms[key];
        const where = `Sala ${key}${r.name ? ' (' + r.name + ')' : ''}`;
        if (!/^-?\d+,-?\d+$/.test(key)) w.push(`${where}: a chave precisa ser "x,y" (ex.: "0,0").`);
        const map = r.map || [];
        if (map.length !== G.ROWS) w.push(`${where}: tem ${map.length} linhas, precisa de ${G.ROWS}.`);
        let signs = 0, chests = 0;
        map.forEach((row, i) => {
          if (row.length !== G.COLS) w.push(`${where}, linha ${i + 1}: tem ${row.length} caracteres, precisa de ${G.COLS}.`);
          for (const ch of row) {
            if (!G.Tiles[ch] && !G.Spawns[ch]) w.push(`${where}, linha ${i + 1}: caractere "${ch}" desconhecido (virou grama).`);
            if (G.Tiles[ch] && G.Tiles[ch].sign) signs++;
            if (ch === '$') chests++;
          }
        });
        if (chests > (r.chests || []).length) w.push(`${where}: tem ${chests} baús "$" mas só ${(r.chests || []).length} em "chests" (os outros dão um coração).`);
        (r.chests || []).forEach((c, i) => itemRef(c.item, `${where}, baú ${i + 1}`));
        if ((r.chests || []).some((c) => c.secret) && !map.some((row) => [...row].some((ch) => G.Spawns[ch] && G.Spawns[ch].enemy))) w.push(`${where}: tem baú secreto mas nenhum inimigo, então ele aparece logo de cara.`);
        assetRef(r.music, `${where} music`, 'audio');
        if (signs > (r.signs || []).length) w.push(`${where}: tem ${signs} placas "S" mas só ${(r.signs || []).length} textos em "signs".`);
      }
      const [sx, sy] = data.settings.start;
      const startRoom = data.rooms[sx + ',' + sy];
      if (!startRoom) throw new Error(`A sala inicial "${sx},${sy}" não existe.`);
      if (!(startRoom.map || []).some((row) => row.includes('P'))) w.push(`Sala inicial ${sx},${sy}: falta o "P" (posição inicial). Usando o centro.`);

      this.data = data;
      this.warnings = w;
      if (w.length) console.warn('[projeto] avisos:\n- ' + w.join('\n- '));
      return data;
    },

    // Cria um projeto mínimo (usado pelo editor em "Novo").
    blank() {
      const wall = '#'.repeat(G.COLS), mid = '#' + '.'.repeat(G.COLS - 2) + '#';
      const map = [wall]; for (let i = 0; i < G.ROWS - 2; i++) map.push(mid); map.push(wall);
      map[5] = '#' + '.'.repeat(6) + 'P' + '.'.repeat(7) + '#';
      return {
        format: FORMAT, version: VERSION, title: 'Novo jogo',
        settings: { maxHp: 6, start: [0, 0] },
        party: ['heroi'],
        characters: { heroi: { name: 'Herói', role: '', speed: 64, damage: 1, ability: 'nenhuma', traits: [], look: { style: 'knight', body: '#3a6ea5' } } },
        enemies: {},
        rooms: { '0,0': { name: 'Início', map, signs: [] } },
      };
    },
  };
})();
