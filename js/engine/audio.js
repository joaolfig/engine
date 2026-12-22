// Efeitos sonoros sintetizados (sem arquivos de áudio). Troque por samples depois se quiser.
(function () {
  // Cada nota: [freqInicial, freqFinal, duração, forma de onda, volume, atraso]
  const SOUNDS = {
    swing: [[700, 250, 0.07, 'square', 0.04]],
    hit: [[320, 90, 0.12, 'square', 0.07]],
    kill: [[500, 60, 0.25, 'sawtooth', 0.06]],
    hurt: [[220, 70, 0.3, 'sawtooth', 0.08]],
    jump: [[220, 640, 0.16, 'square', 0.05]],
    land: [[160, 70, 0.08, 'triangle', 0.1]],
    push: [[110, 60, 0.14, 'triangle', 0.12]],
    break: [[160, 40, 0.3, 'sawtooth', 0.09], [90, 30, 0.3, 'square', 0.05, 0.04]],
    swap: [[440, 880, 0.07, 'square', 0.04], [660, 1320, 0.08, 'square', 0.04, 0.07]],
    heart: [[660, 990, 0.08, 'square', 0.05], [990, 1480, 0.12, 'square', 0.05, 0.08]],
    splash: [[900, 200, 0.18, 'triangle', 0.07]],
    fall: [[600, 80, 0.6, 'triangle', 0.08]],
    pop: [[1200, 500, 0.06, 'sine', 0.06]],
    bubble: [[300, 900, 0.1, 'sine', 0.08]],
    fill: [[200, 60, 0.3, 'triangle', 0.12]],
    error: [[180, 150, 0.12, 'square', 0.05]],
    talk: [[880, 880, 0.03, 'square', 0.02]],
    open: [
      [392, 392, 0.12, 'square', 0.05], [523, 523, 0.12, 'square', 0.05, 0.12],
      [659, 659, 0.12, 'square', 0.05, 0.24], [784, 784, 0.3, 'square', 0.05, 0.36],
    ],
    win: [
      [523, 523, 0.15, 'square', 0.05], [659, 659, 0.15, 'square', 0.05, 0.15],
      [784, 784, 0.15, 'square', 0.05, 0.3], [1046, 1046, 0.5, 'square', 0.05, 0.45],
    ],
    gameover: [
      [392, 392, 0.2, 'triangle', 0.08], [330, 330, 0.2, 'triangle', 0.08, 0.2],
      [262, 262, 0.2, 'triangle', 0.08, 0.4], [196, 150, 0.6, 'triangle', 0.08, 0.6],
    ],
  };

  G.Sfx = {
    ac: null,
    on: true,
    play(name) {
      if (!this.on || !SOUNDS[name]) return;
      try {
        if (!this.ac) this.ac = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) { return; }
      const ac = this.ac, now = ac.currentTime;
      for (const [f0, f1, d, type, vol, delay = 0] of SOUNDS[name]) {
        const o = ac.createOscillator(), g = ac.createGain();
        const t = now + delay;
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + d);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(ac.destination);
        o.start(t);
        o.stop(t + d + 0.02);
      }
    },
  };
})();
