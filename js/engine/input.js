// Entrada: teclado + controle (gamepad). O jogo só pergunta por AÇÕES, nunca por teclas.
//
// Camadas de configuração (a de baixo vence):
//   1. G.Input.DEFAULTS          padrão de fábrica da engine
//   2. projeto.controls          padrão do jogo, definido pelo game designer
//   3. ajustes do jogador        salvos no navegador (localStorage), só as ações que ele mudou
(function () {
  const ACTIONS = [
    { id: 'up', label: 'Cima' },
    { id: 'down', label: 'Baixo' },
    { id: 'left', label: 'Esquerda' },
    { id: 'right', label: 'Direita' },
    { id: 'attack', label: 'Atacar / ler' },
    { id: 'ability', label: 'Habilidade' },
    { id: 'cycle', label: 'Trocar habilidade' },
    { id: 'prev', label: 'Personagem anterior' },
    { id: 'next', label: 'Próximo personagem' },
    { id: 'slot1', label: 'Personagem 1' },
    { id: 'slot2', label: 'Personagem 2' },
    { id: 'slot3', label: 'Personagem 3' },
    { id: 'slot4', label: 'Personagem 4' },
    { id: 'wheel', label: 'Roda de troca' },
    { id: 'start', label: 'Começar / pausar' },
    { id: 'mute', label: 'Som liga/desliga' },
  ];

  const DEFAULTS = {
    keyboard: {
      up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
      attack: ['KeyJ', 'KeyZ', 'Space'], ability: ['KeyK', 'KeyX'], cycle: ['KeyC'],
      prev: ['KeyQ'], next: ['KeyE', 'Tab'],
      slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'], slot4: ['Digit4'],
      wheel: ['ShiftLeft'], start: ['Enter'], mute: ['KeyM'],
    },
    // Índices do "standard mapping" (Xbox/PlayStation/Switch Pro no navegador)
    gamepad: {
      up: [12], down: [13], left: [14], right: [15],
      attack: [0], ability: [1, 2], cycle: [6, 7], prev: [4], next: [5], wheel: [3], start: [9],
    },
    stick: true, // analógico esquerdo também move
  };

  const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', '↑ (d-pad)', '↓ (d-pad)', '← (d-pad)', '→ (d-pad)', 'Home'];

  const KEY_NAMES = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espaço', Enter: 'Enter',
    Escape: 'Esc', Tab: 'Tab', Backspace: 'Backspace', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.',
    ControlLeft: 'Ctrl', ControlRight: 'Ctrl dir.', AltLeft: 'Alt', AltRight: 'AltGr', CapsLock: 'Caps',
    Comma: ',', Period: '.', Slash: ';', Semicolon: 'Ç', Quote: '~', BracketLeft: '´', BracketRight: '[',
    Backslash: ']', Minus: '-', Equal: '=', IntlBackslash: '\\', IntlRo: '/',
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));

  const Input = {
    ACTIONS, DEFAULTS, PAD_NAMES,
    keys: new Set(),
    tapped: new Set(),
    rawTapped: new Set(),
    ignore: new Set(),       // teclas/botões ignorados até serem soltos (depois de capturar)
    padPrev: [],
    state: {},
    prev: {},
    last: { x: 0, y: 0 },    // última direção apertada em cada eixo
    bindings: clone(DEFAULTS),
    capturing: null,

    init() {
      addEventListener('keydown', (e) => {
        if (this.capturing) {
          e.preventDefault();
          const cb = this.capturing;
          this.capturing = null;
          this.ignore.add(e.code);
          cb(e.code === 'Escape' ? null : { type: 'key', code: e.code });
          return;
        }
        if (this.bound.has(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
        if (!e.repeat) this.tapped.add(e.code);
        this.keys.add(e.code);
      });
      addEventListener('keyup', (e) => { this.keys.delete(e.code); this.ignore.delete(e.code); });
      addEventListener('blur', () => this.keys.clear());
      this.setBindings(this.bindings);
    },

    // Junta camadas: base + por cima (por ação). Ações não citadas ficam como na base.
    merge(base, over) {
      const out = clone(base);
      if (!over) return out;
      for (const dev of ['keyboard', 'gamepad']) {
        for (const a in over[dev] || {}) out[dev][a] = over[dev][a].slice();
      }
      if (typeof over.stick === 'boolean') out.stick = over.stick;
      return out;
    },

    setBindings(b) {
      this.bindings = clone(b);
      this.bound = new Set(Object.values(this.bindings.keyboard).flat());
    },

    // Espera a próxima tecla ou botão do controle. cb(null) = cancelado (Esc).
    capture(cb) { this.capturing = cb; },

    update() {
      this.prev = this.state;
      const s = {}, kb = this.bindings.keyboard, gp = this.bindings.gamepad;
      for (const a of ACTIONS) {
        s[a.id] = (kb[a.id] || []).some((k) => !this.ignore.has(k) && (this.keys.has(k) || this.tapped.has(k)));
      }
      this.rawTapped = new Set(this.tapped);
      this.tapped.clear();

      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      this.padConnected = false;
      for (const p of pads) {
        if (!p) continue;
        this.padConnected = true;
        const prevB = this.padPrev[p.index] || [];
        const now = p.buttons.map((b) => !!(b && b.pressed));
        for (let i = 0; i < now.length; i++) if (!now[i]) this.ignore.delete('pad' + i);
        if (this.capturing) {
          const i = now.findIndex((v, k) => v && !prevB[k]);
          if (i >= 0) {
            const cb = this.capturing;
            this.capturing = null;
            this.ignore.add('pad' + i);
            cb({ type: 'pad', button: i });
          }
        }
        this.padPrev[p.index] = now;
        const b = (i) => now[i] && !this.ignore.has('pad' + i);
        for (const a of ACTIONS) if ((gp[a.id] || []).some(b)) s[a.id] = true;
        if (this.bindings.stick) {
          const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
          // 8 direções pelo ângulo (fatias iguais de 45°), respondendo já com o analógico a 1/3 do curso
          if (Math.hypot(ax, ay) > 0.35) {
            const o = Math.round(Math.atan2(ay, ax) / (Math.PI / 4)); // -4..4, 0 = direita
            if (Math.abs(o) <= 1) s.right = true;
            if (Math.abs(o) >= 3) s.left = true;
            if (o >= 1 && o <= 3) s.down = true;
            if (o <= -1 && o >= -3) s.up = true;
          }
        }
      }
      if (this.capturing) for (const a in s) s[a] = false;
      this.state = s;
      if (this.pressed('left')) this.last.x = -1;
      if (this.pressed('right')) this.last.x = 1;
      if (this.pressed('up')) this.last.y = -1;
      if (this.pressed('down')) this.last.y = 1;
    },

    held(a) { return !!this.state[a]; },
    pressed(a) { return !!this.state[a] && !this.prev[a]; },
    rawPressed(code) { return this.rawTapped.has(code); },
    // Direções opostas juntas: vale a última apertada (antes o personagem parava ao inverter rápido)
    axisX() { const l = this.held('left'), r = this.held('right'); return l && r ? this.last.x : r ? 1 : l ? -1 : 0; },
    axisY() { const u = this.held('up'), d = this.held('down'); return u && d ? this.last.y : d ? 1 : u ? -1 : 0; },

    keyName(code) {
      if (KEY_NAMES[code]) return KEY_NAMES[code];
      if (/^Key[A-Z]$/.test(code)) return code.slice(3);
      if (/^Digit\d$/.test(code)) return code.slice(5);
      if (/^Numpad/.test(code)) return 'Num ' + code.slice(6);
      return code;
    },
    padName(i) { return PAD_NAMES[i] || 'Botão ' + i; },

    // Nome curto pra mostrar na tela: usa o controle se houver um conectado.
    label(action, b) {
      b = b || this.bindings;
      if (this.padConnected && (b.gamepad[action] || []).length) return this.padName(b.gamepad[action][0]);
      const k = b.keyboard[action] || [];
      return k.length ? this.keyName(k[0]) : '—';
    },
    labels(action, dev, b) {
      b = b || this.bindings;
      const list = (dev === 'pad' ? b.gamepad[action] : b.keyboard[action]) || [];
      return list.length ? list.map((x) => (dev === 'pad' ? this.padName(x) : this.keyName(x))).join(' / ') : '—';
    },
    // Troca "{attack}", "{ability}"... pelo nome da tecla atual (usado nos textos das placas).
    fill(text) {
      return String(text).replace(/\{(\w+)\}/g, (m, a) => (ACTIONS.some((x) => x.id === a) ? this.label(a) : m));
    },
  };

  G.Input = Input;
})();
