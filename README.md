# Engine — aventura top-down com party

Engine em HTML5 Canvas + JavaScript puro, no estilo de aventuras top-down: salas do tamanho de
uma tela, transição deslizante entre elas, puzzles de bloco e uma **party trocável**, em que
cada personagem atravessa um tipo de obstáculo.

Não tem build, dependências nem instalação. É um site estático, então roda direto no **GitHub Pages**.

O **site** (GitHub Pages) tem só a engine e as ferramentas. O **jogo** é um arquivo `.json` que fica
no computador de quem está criando: o editor abre e salva direto nele, sem enviar nada para o servidor.

| Página | Para quê |
|---|---|
| `index.html` | página inicial do site |
| `editor.html` | editor (abre e salva o `.json` local, testa e exporta o jogo) |
| `jogar.html` | player (abre um `.json` local, `?demo` ou `?projeto=<url>`) |
| `exemplos/demo.json` | a demo de exemplo |
| `GUIA-DESIGN.md` | manual do game designer |

## Publicando no GitHub Pages

1. Crie um repositório e envie esta pasta.
2. Vá em *Settings → Pages → Deploy from branch → `main` / root*.
3. O site fica em `https://<usuario>.github.io/<repo>/` (este: https://joaolfig.github.io/engine/).

Depois disso, todo mundo usa pelo navegador. Os jogos continuam nos computadores de cada um.

## Arquivos locais

- **Chrome e Edge**: o editor usa a File System Access API. **Abrir** e **Salvar** (Ctrl+S) mexem no
  próprio arquivo, e o editor lembra o último arquivo usado (guarda a referência no IndexedDB).
- **Firefox e Safari**: Abrir faz upload e Salvar baixa uma cópia.
- Em qualquer navegador, um rascunho automático fica no `localStorage`, e na próxima vez aparece
  "Continuar de onde parei".
- **Exportar jogo** gera um `.html` único (engine + jogo, cerca de 70 KB) que roda offline com dois cliques.
  Ele busca os scripts da engine no próprio site, então só funciona com o editor aberto pelo site.

Para mexer na engine localmente: `iniciar.bat` (servidor em `http://localhost:8000`).

## Controles

Padrão (o game designer pode mudar no editor, e o jogador no menu de pausa):

Setas/WASD: mover · **J/Z**: atacar / ler placa · **K/X**: habilidade · **Q/E** ou **1–4**: trocar
personagem · **M**: som · Enter: começar. Controle (gamepad): A ataca, B/X habilidade, LB/RB trocam.

## Demo incluída

Cinco salas que ensinam a mecânica da party:
1. **Clareira**: tutorial nas placas.
2. **Abismo**: só a **Lira** pula o buraco.
3. **Lago**: só o **Pip** nada até a saída.
4. **Salão dos Blocos**: o **Tano** quebra a rocha rachada e empurra os blocos para as placas, o que abre o portão.
5. **Santuário**: o cristal encerra o jogo.

## Arquitetura (para o programador)

```
js/engine/   genérico, não sabe nada do jogo
  core.js      constantes (tile 16px, sala 16x11), utilitários
  input.js     ações (up/attack/ability/next...) a partir de teclado e gamepad
  audio.js     efeitos sintetizados via WebAudio
  tiles.js     G.Tiles: legenda caractere → propriedades + desenho
  physics.js   colisão AABB por eixo, com sub-passos e "nudge" de quina
  world.js     Room (grid, spawns, placas/portões, renascimento) e World
  project.js   carrega e valida o projeto.json, gera os avisos
js/game/     regras deste jogo
  characters.js  estilos de desenho (G.Styles) e traits (G.Traits)
  abilities.js   habilidades ativas (G.Abilities)
  party.js       a party: líder, seguidores, troca, ataque, pulo, queda, dano
  entities.js    Block, Heart, Crystal, Bubble, Enemy + G.EnemyAI / G.EnemyStyles
js/main.js     loop (60 fps fixo), estados, transição de salas, HUD, diálogo, boot (embutido/playtest/arquivo)
js/editor.js   editor
```

### Como a party funciona
A party é **um corpo só** (o líder). Os outros membros andam atrás seguindo uma trilha das
posições passadas e são só visuais. Trocar de personagem troca o *mover* do líder
(`{ swim, ... }`). Por isso a colisão muda na hora: o Pip na água vira um tile atravessável.
A troca é recusada se o novo líder não puder ficar onde está (por exemplo, a Lira no meio do lago).

### Pontos de extensão
O designer escolhe essas coisas pelo nome no `projeto.json`, e a aba **Referência** do editor
lista o que existe automaticamente.

```js
// Nova habilidade (tecla K): js/game/abilities.js
G.Abilities.gancho = {
  label: 'Gancho', description: 'Puxa a party até um poste.',
  params: { range: 64 },                          // ajustável pelo designer
  use(game, party, c) { const k = { ...this.params, ...c.params }; /* ... */ },
};

// Novo trait passivo: G.Traits.x = 'descrição', e trate-o em Party.moverFor() / Room.blocked()
// Novo tile: G.Tiles['^'] = { name: 'Espinhos', draw(b,x,y,tx,ty,room,t){...}, hurts: true }
// Nova IA de inimigo: G.EnemyAI.atirador = (e, dt, game) => { ... }
// Sprites desenhados à mão: o designer importa PNG no editor (look.sprite) — veja abaixo
```

### Como incluir novos assets na engine

Existem dois caminhos:

**1. Pelo editor (sem programar), para arte e sons de um jogo:** o painel *Assets* embute
PNG e áudio no `.json` (`project.assets`) e liga cada um a um personagem, tile, efeito ou música.
Isso fica só naquele jogo.

**2. No código da engine, para coisas que todos os jogos podem usar:** cada tipo tem um
registro, e o designer escolhe pelo nome.

| Quero adicionar | Onde | Exemplo |
|---|---|---|
| Visual de personagem desenhado em código | `G.Styles` em `js/game/characters.js` | `G.Styles.mago = (b, L, x, y, facing, frame) => {...}` |
| Visual de inimigo | `G.EnemyStyles` em `js/game/entities.js` | `G.EnemyStyles.morcego = (b, e, x, y, L) => {...}` |
| Ícone de item | `G.ItemIcons` em `js/engine/ui.js` | `G.ItemIcons.espada = (b, x, y, cor) => {...}` (área de 10×10) |
| Item padrão | `G.ITEM_DEFAULTS` em `js/game/entities.js` | `{ name, kind, amount, icon }` |
| Tipo de item (comportamento) | `G.ITEM_KINDS` + `game.giveItem()` em `js/main.js` | ex.: `bomba` |
| Tile | `G.Tiles` em `js/engine/tiles.js` | `G.Tiles['^'] = { name, solid, draw }` |
| Efeito sonoro sintetizado | `SOUNDS` em `js/engine/audio.js` | `[freqIni, freqFim, duração, onda, volume, atraso]` |
| Letra da fonte pixel | `GLYPHS` em `js/engine/font.js` | uma string de `#` e `.` por linha, 7 linhas |
| Arquivo PNG/áudio fixo da engine | `assets/` + `G.Assets` | carregue com `new Image()` e desenhe com `G.drawSprite` |

O editor e a aba *Referência* leem esses registros, então um item novo aparece sozinho nos menus.

A interface usa `js/engine/font.js` (fonte bitmap com acentos), `js/engine/ui.js` (janelas,
cursor, ícones e o tema `G.UITheme`, vindo de `settings.ui`) e `js/engine/assets.js` (imagens,
sons, música em loop e `G.Store`, um armazenamento em IndexedDB pro rascunho e o teste do editor,
porque com música o projeto passa do limite de 5 MB do localStorage).

### Cenário e ambientação

- `js/engine/tiles.js`: tiles da natureza/masmorra, `G.wind` (vento), oclusão (`ao`), `G.GroundDraw` (tipos de chão) e `G.TileKit` (ferramentas pra outros arquivos de tiles).
- `js/engine/tiles-urban.js`: cidade. É um bom modelo de "pacote de tiles". Pra criar outro pacote (deserto, neve...), faça um arquivo novo que registre `G.Tiles[...]` e inclua no `jogar.html` e no `editor.html`.
- Propriedades novas dos tiles: `drawTop` (desenhado por cima dos personagens, ex.: copa da árvore), `glow` (partes que brilham por cima da escuridão), `light` (`{ r, color, y, night }`, ou uma função `(tx, ty)`), `ground` (tipo de chão: as bordas se misturam e os objetos herdam o chão) e `tall: false` (não faz sombra).
- `js/engine/ambience.js`: hora do dia (`G.AMB_TIMES`), clima (`G.AMB_WEATHER`), mapa de luz em degraus, nuvens, raios, filtro de cor e vinheta. Uma entidade vira fonte de luz com `light` (objeto ou função do tempo).

### Física calibrada em Link's Awakening
`G.PHYSICS_DEFAULTS` (em `core.js`) vem do [LADX-Disassembly](https://github.com/zladx/LADX-Disassembly),
das [medições de velocidade da ZeldaSpeedRuns](https://www.zeldaspeedruns.com/ladx/general/movement-speeds)
e de uma medição quadro a quadro de um vídeo de gameplay a 60 fps. Resultados: caminhada de ~59 px/s,
sem aceleração; rolagem de tela de 4 px/quadro, linear. O designer ajusta em `settings.physics`.

### Controles em camadas
`G.Input.DEFAULTS` (engine) → `projeto.controls` (game designer) → ajustes do jogador
(`localStorage["engine-controles:<id do projeto>"]`, só as ações que ele mudou).
`settings.allowRemap: false` trava os controles no padrão do designer.

### Formato do projeto
O arquivo tem `format: "engine-projeto"` (arquivos antigos com `"trio-projeto"` continuam abrindo) e `version: 1`. Se você mudar o formato de um jeito
incompatível, suba `G.Project.VERSION` e converta os projetos antigos em `G.Project.load`. Assim os
arquivos antigos do designer continuam abrindo. Cada mapa é uma lista de 11 strings de 16 caracteres,
então dá pra comparar versões no git.

## Versão dos arquivos (cache do navegador)

Antes de cada commit, `ferramentas/carimbo.js` acrescenta `?v=data-hora` aos `<script>` e `<link>` de `index.html`, `jogar.html` e `editor.html`. Assim quem abre o site sempre baixa a engine nova. Ele roda sozinho pelo gancho `.git/hooks/pre-commit`. Esse gancho não vai junto com o repositório: num clone novo, rode `node ferramentas/carimbo.js` antes de commitar, ou recrie o gancho.
