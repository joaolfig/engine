// Carimba a versão nos <script> e <link> locais do site (ex.: js/main.js?v=20261222-1930).
// Assim o navegador baixa os arquivos novos a cada publicação, em vez de usar cópia velha.
// Roda sozinho antes de cada commit (gancho em .git/hooks/pre-commit). Manual: node ferramentas/carimbo.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const d = new Date();
const p = (n) => String(n).padStart(2, '0');
const v = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
for (const f of ['index.html', 'jogar.html', 'editor.html']) {
  const file = path.join(root, f);
  const src = fs.readFileSync(file, 'utf8');
  const out = src.replace(/((?:src|href)="(?:js|css)\/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g, `$1?v=${v}"`);
  if (out !== src) fs.writeFileSync(file, out);
}
console.log('versão carimbada:', v);
