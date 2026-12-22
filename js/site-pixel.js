// Troca o texto dos elementos com data-pixel pela fonte pixel da engine (mesma do jogo).
// data-pixel="2" define a escala; data-grad="logo" usa o degradê dourado do logo.
(function () {
  function render() {
    if (!G.Font) return;
    const t = G.UI_DEFAULTS || {};
    document.querySelectorAll('[data-pixel]').forEach((el) => {
      const text = el.dataset.text || el.textContent.trim();
      el.dataset.text = text;
      const scale = +el.dataset.pixel || 2;
      let color = getComputedStyle(el).color;
      if (el.dataset.grad === 'logo' && G.mixColor) {
        color = [];
        for (let i = 0; i < 7; i++) color.push(G.mixColor(t.logoTop || '#fff6c8', t.logoBottom || '#e08a1e', i / 6));
      } else {
        const m = color.match(/\d+/g);
        if (m) color = '#' + m.slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('');
      }
      const c = G.Font.toElement(text, { scale, color, outline: el.dataset.grad ? '#05061a' : undefined, shadow: '#05061a' });
      c.className = 'pixel';
      el.textContent = '';
      el.appendChild(c);
    });
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', render); else render();
  G.renderPixelText = render;
})();
