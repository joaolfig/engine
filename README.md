# Projeto Trio — engine de aventura top-down com party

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
3. O site fica em `https://<usuario>.github.io/<repo>/`.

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
js/engine/   genérico, não sabe nada do "Projeto Trio"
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
// Sprites desenhados à mão: crie um G.Styles.meuSprite que use ctx.drawImage(...)
```

### Física calibrada em Link's Awakening
`G.PHYSICS_DEFAULTS` (em `core.js`) vem do [LADX-Disassembly](https://github.com/zladx/LADX-Disassembly),
das [medições de velocidade da ZeldaSpeedRuns](https://www.zeldaspeedruns.com/ladx/general/movement-speeds)
e de uma medição quadro a quadro de um vídeo de gameplay a 60 fps. Resultados: caminhada de ~59 px/s,
sem aceleração; rolagem de tela de 4 px/quadro, linear. O designer ajusta em `settings.physics`.

### Controles em camadas
`G.Input.DEFAULTS` (engine) → `projeto.controls` (game designer) → ajustes do jogador
(`localStorage["trio-controles:<id do projeto>"]`, só as ações que ele mudou).
`settings.allowRemap: false` trava os controles no padrão do designer.

### Formato do projeto
O arquivo tem `format: "trio-projeto"` e `version: 1`. Se você mudar o formato de um jeito
incompatível, suba `G.Project.VERSION` e converta os projetos antigos em `G.Project.load`. Assim os
arquivos antigos do designer continuam abrindo. Cada mapa é uma lista de 11 strings de 16 caracteres,
então dá pra comparar versões no git.
