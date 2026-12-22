// Mundo = grade de salas ("x,y"). Cada sala é uma tela 16x11, como em Link's Awakening.
(function () {
  const T = G.TILE;

  class Room {
    constructor(key, def, world) {
      this.key = key;
      const [rx, ry] = key.split(',').map(Number);
      this.rx = rx; this.ry = ry;
      this.world = world;
      this.def = def;
      this.name = def.name || 'Sala ' + key;
      this.grid = [];
      this.spawns = [];
      this.signText = {};
      this.plates = [];
      this.entities = [];
      this.pressed = new Set();
      this.initialized = false;
      this.solved = false;

      const map = def.map || [];
      let signIndex = 0;
      const perChar = {};
      for (let y = 0; y < G.ROWS; y++) {
        const row = map[y] || '';
        for (let x = 0; x < G.COLS; x++) {
          let ch = row[x] === undefined ? '#' : row[x];
          if (G.Spawns[ch]) {
            perChar[ch] = (perChar[ch] || 0) + 1;
            this.spawns.push({ ch, x, y, n: perChar[ch] - 1 });
            ch = G.Spawns[ch].floor || '.';
          } else if (!G.Tiles[ch]) {
            ch = '.';
          }
          this.grid.push(ch);
          if (G.Tiles[ch].sign) this.signText[x + ',' + y] = (def.signs || [])[signIndex++] || '...';
          if (G.Tiles[ch].plate) this.plates.push({ x, y });
        }
      }
      // o chão debaixo de objetos/inimigos acompanha o chão em volta (pedra na masmorra)
      for (const sp of this.spawns) {
        if (!G.Spawns[sp.ch].floor || G.Spawns[sp.ch].floor === '.') this.grid[sp.y * G.COLS + sp.x] = G.floorNear(this, sp.x, sp.y);
      }
    }

    tile(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= G.COLS || ty >= G.ROWS) return null;
      return G.Tiles[this.grid[ty * G.COLS + tx]];
    }

    setTile(tx, ty, ch) { this.grid[ty * G.COLS + tx] = ch; }

    blocked(tx, ty, m) {
      m = m || {};
      if (tx < 0 || ty < 0 || tx >= G.COLS || ty >= G.ROWS) {
        // Fora da sala: só a party passa, e só se existir sala vizinha naquele lado.
        if (!m.canExit) return true;
        const dx = tx < 0 ? -1 : tx >= G.COLS ? 1 : 0;
        const dy = ty < 0 ? -1 : ty >= G.ROWS ? 1 : 0;
        if (!this.world.get(this.rx + dx, this.ry + dy)) return true;
        return this.blocked(G.clamp(tx, 0, G.COLS - 1), G.clamp(ty, 0, G.ROWS - 1), m);
      }
      const t = this.tile(tx, ty);
      if (t.solid) return true;
      if (t.gate && !this.solved) return true;
      if (m.flying) return false;
      if (t.water && !m.swim) return true;
      if (t.pit && m.avoidPits) return true;
      return false;
    }

    // Chamado sempre que a party entra na sala.
    enter(game) {
      const make = (s) => {
        const sp = G.Spawns[s.ch];
        if (!sp.create) return;
        const e = sp.create(s.x * T + T / 2, s.y * T + T / 2, this, s.n);
        e.spawnRef = s;
        this.entities.push(e);
      };
      if (!this.initialized) {
        this.initialized = true;
        this.spawns.forEach(make);
        return;
      }
      if (G.regrowTiles) G.regrowTiles(this);
      // Inimigos renascem; blocos voltam ao lugar se o puzzle não foi resolvido.
      const again = (s) => {
        const sp = G.Spawns[s.ch];
        return sp.respawn || (sp.resetOnEnter && !this.solved);
      };
      this.entities = this.entities.filter((e) => !(e.spawnRef && again(e.spawnRef)) && !e.transient);
      this.spawns.filter(again).forEach(make);
    }

    update(dt, game) {
      for (const e of this.entities) if (!e.dead && e.update) e.update(dt, game);
      this.entities = this.entities.filter((e) => !e.dead);

      // Placas de pressão: pressionadas por bloco parado ou pela party no chão.
      this.pressed.clear();
      const p = game.party;
      const ptx = Math.floor(p.x / T), pty = Math.floor(p.y / T);
      for (const pl of this.plates) {
        const byParty = p.state === 'normal' && ptx === pl.x && pty === pl.y;
        const byBlock = this.entities.some((e) => e.pressesPlates && !e.move && e.tx === pl.x && e.ty === pl.y);
        if (byParty || byBlock) this.pressed.add(pl.x + ',' + pl.y);
      }
      if (!this.solved && this.plates.length && this.pressed.size === this.plates.length) {
        this.solved = true;
        G.Sfx.play('open');
        game.toast('Um portão se abriu!');
        game.shake(0.2);
      }
    }

    drawTiles(b, time) {
      for (let ty = 0; ty < G.ROWS; ty++) {
        for (let tx = 0; tx < G.COLS; tx++) {
          const ch = this.grid[ty * G.COLS + tx], art = G.TileArt[ch];
          if (art) b.drawImage(art.img, art.sx, art.sy, T, T, tx * T, ty * T, T, T);
          else G.Tiles[ch].draw(b, tx * T, ty * T, tx, ty, this, time);
        }
      }
    }

    // Partes altas (copa das árvores) desenhadas por cima dos personagens
    drawTop(b, time) {
      for (let ty = 0; ty < G.ROWS; ty++) {
        for (let tx = 0; tx < G.COLS; tx++) {
          const ch = this.grid[ty * G.COLS + tx], t = G.Tiles[ch];
          if (t.drawTop && !G.TileArt[ch]) t.drawTop(b, tx * T, ty * T, tx, ty, this, time);
        }
      }
    }
  }

  class World {
    constructor(project) {
      this.rooms = {};
      for (const k in project.rooms) this.rooms[k] = new Room(k, project.rooms[k], this);
    }
    get(rx, ry) { return this.rooms[rx + ',' + ry] || null; }
  }

  G.Room = Room;
  G.World = World;
})();
