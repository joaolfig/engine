# Guia do Game Designer

Você não precisa programar nem instalar nada. Tudo acontece no site, e o **seu jogo é um arquivo
`.json` no seu computador**, com todo o game design dentro: salas, personagens, inimigos e textos.
O site nunca recebe esse arquivo.

## Fluxo de trabalho

1. Abra o site e clique em **Editor**.
2. Na primeira vez, escolha **Novo jogo** (ou **Abrir a demo**) e depois **Salvar como…** para escolher
   onde guardar o arquivo (por exemplo, `Documentos/meu-jogo.json`).
3. Edite e aperte **Ctrl+S**. No Chrome e no Edge, isso grava direto no seu arquivo. O ● ao lado do
   nome indica que há alterações não salvas.
4. Clique em **▶ Testar** para jogar na hora. Marque "começar nesta sala" para testar só a sala atual.
5. Na próxima vez, o editor oferece **Reabrir meu-jogo.json**.
6. Para mandar o jogo pra alguém jogar: **Exportar jogo** gera um `.html` que abre com dois cliques,
   sem internet.

Se o navegador fechar sem você salvar, aparece **Continuar de onde parei** ao abrir o editor.
Para trabalhar em dupla, mande o `.json` para o programador ou guarde no mesmo repositório git.

## Salas

O mundo é uma grade de salas. Cada sala é uma tela de **16 x 11 tiles**, e a chave dela é
`"x,y"`: `"1,0"` fica à direita de `"0,0"`, e `"0,1"` fica abaixo de `"0,0"`.

- No **Mapa do mundo**, clique em `+` para criar uma sala vizinha.
- **Saídas**: deixe uma abertura (chão) na borda, e a sala vizinha precisa ter a abertura
  no mesmo lugar. A faixa apagada em volta do mapa mostra a borda da vizinha pra ajudar.
- ★ marca a sala onde o jogo começa. Ela precisa de um `P` (posição inicial).

### Legenda dos tiles

| Caractere | O que é | Quem atravessa |
|---|---|---|
| `.` `,` `:` | Grama, flores, terra | todos |
| `#` `T` | Parede de rocha, árvore | ninguém |
| `~` | Água funda | só quem tem trait `nadar` |
| `_` | Buraco | quem pula (`pular`); quem anda cai, perde ½ coração e volta pra entrada da sala |
| `%` | Rocha rachada | ninguém, até ser quebrada (`quebrar`) |
| `o` | Placa de pressão | todos. Quando **todas** as placas da sala estão apertadas, os portões abrem |
| `\|` | Portão | ninguém, até a sala ser resolvida |
| `S` | Placa com texto | é sólida. O texto fica em "Textos das placas" |
| `f` | Buraco tapado | todos (aparece quando um bloco cai num buraco) |
| `&` | Porta trancada | ninguém. Gasta uma **chave** (aperte atacar de frente pra ela) e vira chão |
| `=` | Piso de pedra (masmorra, ruína) | todos |
| `!` | Tocha | ninguém. Ilumina em volta (bom pra salas escuras) |
| `}` | Arbusto | ninguém, até ser cortado pela espada ou levantado (`levantar`). Pode soltar item |
| `'` | Grama alta | todos. A espada corta, e pode soltar item |
| `/` | Vaso | ninguém, até ser levantado (`levantar`) ou explodido. Pode soltar item |
| `§` | Cristal | ninguém, até ser quebrado com a arrancada (`correr`) |
| `` ` `` | Estaca do gancho | ninguém. O `gancho` prende nela e puxa a party |
| `\` | Barranco | só de cima pra baixo: ande contra ele e a party pula. Não dá pra subir |

Arbustos, grama alta e vasos voltam quando a party sai da sala e entra de novo (menos os que ficam na borda da sala).
No JSON, o barranco é escrito com duas barras (`"\\"`) e conta como **um** caractere. No editor, é só pintar.

### Cidade

| Caractere | O que é | Quem atravessa |
|---|---|---|
| `-` | Calçada (faz meio-fio sozinha quando encosta na rua) | todos |
| `+` | Asfalto. A faixa amarela aparece sozinha no meio de uma rua de 2 tiles | todos |
| `"` | Faixa de pedestre | todos |
| `@` | Bueiro | todos |
| `{` | Telhado (coloque em cima das fachadas) | ninguém |
| `[` | Prédio (fachada com janelas que **acendem à noite**) | ninguém |
| `]` | Loja (toldo, vitrine e às vezes letreiro de néon) | ninguém |
| `(` | Poste de luz (acende no escuro) | ninguém |
| `)` | Máquina de refrigerante (brilha no escuro) | ninguém |
| `^` `;` `?` | Hidrante, lixeira, banco de praça | ninguém |
| `<` | Grade | ninguém |
| `>` | Carro estacionado (a cor muda sozinha) | ninguém |

Os objetos (placas, tochas, postes...) desenham embaixo o mesmo chão que está em volta deles:
grama lá fora, pedra na masmorra, calçada na cidade. O topo das paredes `#` também muda
com o tipo de sala: mato num lugar aberto, pedra numa masmorra ou cidade.

### Ambientação (hora do dia e clima)

Cada sala tem uma ambientação, escolhida no editor em **Ambientação desta sala**. Marque
**ver no editor** pra ter uma prévia ali mesmo.

| Hora (`time`) | Efeito |
|---|---|
| `dia` | normal, com sombra de nuvens passando |
| `amanhecer` | rosado |
| `tarde` | pôr do sol alaranjado |
| `noite` | escuro azulado. A party carrega uma luz pequena |
| `caverna` | quase breu. Só tochas, cristais e lanternas iluminam |

| Clima (`weather`) | |
|---|---|
| `folhas`, `petalas` | caem levadas pelo vento |
| `vagalumes` | piscam e iluminam (lindo à noite) |
| `chuva` | escurece um pouco e respinga no chão |
| `neve`, `poeira` | |

Também dá pra ligar `rays` (raios de sol) e desligar `clouds` (sombra de nuvens) ou
`vignette` (borda escura). No JSON fica assim:

```json
"ambience": { "time": "noite", "weather": "chuva", "clouds": false }
```

Pra usar a mesma ambientação no jogo inteiro, ponha ela em `settings.ambience`. Cada sala
pode mudar só o que quiser.

### Objetos

| Caractere | O que é |
|---|---|
| `P` | Início da party |
| `B` | Bloco empurrável (precisa de trait `empurrar`). Volta ao lugar se você sair da sala sem resolver o puzzle |
| `h` | Coração (cura 1 coração) |
| `$` | Baú. O conteúdo é escolhido em **Baús desta sala**, no editor |
| letra do NPC | NPC com diálogo. O caractere é definido em `npcs` (veja abaixo) |
| `*` | Cristal: tocar nele vence o jogo |
| `s`, `c`, … | Inimigos. O caractere é definido em `enemies` (veja abaixo) |

## Placas, diálogos e NPCs

Os textos aparecem numa janela no estilo JRPG, letra por letra. Um texto longo é dividido em
páginas de 3 linhas sozinho, e a seta ▼ mostra que tem mais.

- **Placas `S`:** escreva o texto no editor. Pra forçar uma página nova, coloque uma linha só com `---`.
- **`{attack}`, `{ability}`, `{wheel}`…** viram o nome da tecla ou botão que o jogador está usando.
- **NPCs:** personagens que falam, com uma placa de nome em cima da caixa. No editor, clique em **👥 Personagens e itens**, aba **NPCs**:
  - **+ Novo NPC** cria um NPC.
  - Escreva as falas, uma caixa por página.
  - Escolha a aparência.
  - Clique em **🖌 Pintar no mapa**.
  - **Excluir** tira o NPC do projeto e do mapa.

A mesma janela edita a **party** (habilidade, lugar na party, velocidade, cores), os **inimigos** (vida, comportamento, o que deixam cair) e os **itens**.

Pra quem programa, o mesmo fica em `npcs` no JSON avançado:

```json
"npcs": {
  "sabio": {
    "name": "Velho Sábio",
    "char": "v",
    "ai": "parado",
    "look": { "style": "knight", "body": "#5a4a9a" },
    "dialogue": ["Primeira página.", "Segunda página.", "Terceira."]
  }
}
```

`ai` pode ser `parado` ou `vagar` (anda devagar pela sala). Depois é só pintar o `v` no mapa.

### Escolhas, variáveis e eventos

Tudo isso se faz pela janela **👥 Personagens e itens** (fichas dos NPCs e aba **Variáveis**). No JSON fica assim:

```json
"settings": { "variables": { "ajudou_cida": { "start": 0, "note": "1 se aceitou ajudar" } } },
"npcs": {
  "lumi_npc": {
    "name": "Lumi", "char": "L", "hero": "lumi",
    "dialogue": ["Eu entro na party por 10 moedas."],
    "choices": [
      { "text": "Pagar 10 moedas", "if": { "var": "dinheiro", "min": 10 },
        "fail": ["Isso não dá 10 moedas!"],
        "do": [ { "add": "dinheiro", "amount": -10 }, { "add": "progresso", "amount": 1 },
                { "say": ["Fechado!"] }, { "hide": true }, { "join": "lumi" } ] },
      { "text": "Agora não" }
    ],
    "stages": [ { "if": { "var": "progresso", "min": 1 }, "dialogue": ["..."], "choices": [] } ]
  }
}
```

- **Variáveis:** `dinheiro` (as moedas) e `progresso` são básicas. As outras são criadas em
  `settings.variables`, com o valor inicial `start`. Nas condições também valem `vida` e o id de um item.
- **Condição (`if`):** `{ "var": "x", "eq": 1 }` (igual), `"min"` (pelo menos), `"max"` (no máximo),
  ou `{ "has": "chave" }`. Uma lista de condições exige todas.
- **Opção (`choices`):** `text`, `if`, `fail` (fala quando a condição não vale) e `do` (ações em ordem).
  `"hideIfNot": true` esconde a opção quando a condição não vale.
- **Ações (`do`):** `add` + `amount`, `set` + `value`, `give` + `amount`, `join`, `leave`, `hide`, `say`.
- **Falas alternativas (`stages`):** vale a **última** etapa cujo `if` (e `needs`, se tiver) vale.
- **`hero`:** o NPC usa a aparência desse herói e some sozinho quando o herói já está na party.
- **Ação `teleport`:** `{ "teleport": "1,0", "x": 3, "y": 5 }` leva a party para a sala `1,0`, no tile (3, 5).

### Objetos

Criados na aba **Objetos** da janela 👥. No JSON ficam em `objects`:

```json
"objects": {
  "portal_volta": { "name": "Portal", "char": "O", "look": { "style": "portal", "color": "#b070ff" },
                    "trigger": "encostar", "do": [ { "teleport": "0,0", "x": 2, "y": 3 } ] },
  "diario": { "name": "Diário", "char": "Y", "look": { "style": "livro" }, "trigger": "botao",
              "dialogue": ["Dia 1. Cheguei à clareira..."] }
}
```

- `trigger`: `botao` (apertar o botão de frente), `encostar` (pisar/encostar) ou `nenhum` (decoração).
- `look.style`: `computador`, `livro`, `estante`, `portal`, `buraco_negro`, `pedra`, `cartaz`, `caixa`, `invisivel`; ou `look.sprite` com um PNG seu.
- `solid` (bloqueia a passagem; padrão do desenho), `pull` (puxa a party; para `encostar`), `showName` (plaquinha com o nome).
- `if` + `fail`, `dialogue`, `do` (ações depois do texto), `choices` e `stages`: iguais aos dos NPCs.

## Baús, itens e drops

Tudo o que a party pode ganhar é um **item**. A engine já vem com seis itens:

| id | Nome | Tipo (`kind`) |
|---|---|---|
| `coracao` | Coração | `cura`: recupera `amount` meios corações |
| `vida` | Recipiente de Coração | `vida`: aumenta a vida máxima |
| `chave` | Chave Pequena | `chave`: abre uma porta `&` |
| `moeda` | Moeda | `moeda`: soma no contador do HUD |
| `poder` | Pedaço de Poder | `poder`: força em dobro e passo 25% mais rápido, até levar 3 danos |
| `bolota` | Bolota Guardiã | `bolota`: metade do dano, até levar 3 danos |

O Pedaço de Poder cai sozinho a cada 30 inimigos derrotados, e a Bolota a cada 12 derrotados sem levar
dano, como em LA. Mude ou desligue em `settings.physics` (`powerKills`, `acornKills`).

O tipo `colecionavel` guarda o item no inventário, que aparece no menu de pausa.
Pra criar itens novos, use `items` no JSON avançado. Dá pra mudar nome, ícone e cor:

```json
"items": {
  "gema": { "name": "Gema Azul", "kind": "moeda", "amount": 5, "icon": "gema", "color": "#5fd7ff",
            "description": "Vale 5 moedas." },
  "mapa": { "name": "Mapa da Ilha", "kind": "colecionavel", "icon": "pergaminho" }
}
```

Os ícones são `coracao`, `vida`, `chave`, `moeda`, `gema`, `pocao`, `estrela`, `pergaminho`, `poder`, `bolota`, `pena`, `bomba`, `bota`, `nadadeira`, `espada` e `corrente`.

## Habilidades que abrem a história

Em Link's Awakening, cada item novo abre um pedaço do mapa. Aqui é igual: o obstáculo é a tranca
e a habilidade é a chave. Crie um item do tipo `habilidade` e coloque num baú, ou dê por um NPC:

```json
"items": {
  "pena":   { "name": "Pena",       "kind": "habilidade", "ability": "pular",  "icon": "pena" },
  "nadar":  { "name": "Nadadeiras", "kind": "habilidade", "trait": "nadar",    "icon": "nadadeira" },
  "espada": { "name": "Espada",     "kind": "habilidade", "trait": "espada",   "icon": "espada" }
}
```

| Obstáculo | O que abre |
|---|---|
| Buraco `_` de 1 tile | `pular` |
| Rocha rachada `%` | `bomba` ou `quebrar` |
| Lago `~` | traço `nadar` |
| Cristal `§` | `correr` |
| Buraco ou lago com estaca `` ` `` do outro lado | `gancho` |
| Arbusto `}` | a espada, ou `levantar` |
| Vaso `/` | `levantar` ou `bomba` |
| Bloco `B` | traço `empurrar` |

- Quem aprende é a party toda. Pra ensinar só um personagem, use `"who": "lira"`.
- Quem sabe mais de uma habilidade troca com {cycle} (C no teclado, LT/RT no controle).
- Personagem que começa sem nada: `"ability": "nenhuma"`.
- Pra party começar sem espada, use `"startWithoutSword": true` em `settings`.

**NPCs que acompanham a história:** `stages` é uma lista de etapas. Vale a **última** cujo item em `needs` a party já tem.

```json
"guarda": { "name": "Guarda", "char": "g", "dialogue": ["Ninguém passa sem botas."],
  "stages": [ { "needs": "botas", "dialogue": ["Belas botas! Pode passar."], "leaves": true } ] }
```

`leaves` faz o NPC sair do caminho. `gives` dá um item uma vez só, `takes: true` pega o item de `needs`
em troca e `after` é a fala depois da entrega. As etapas ainda são editadas pelo JSON.

Veja um jogo pronto assim em `jogar.html?projeto=exemplos/aventura.json`. Ordem: espada, pena, bomba, nadadeiras e botas.

**Baús `$`:** no editor, em **Baús desta sala**, escolha o item, a quantidade e, se quiser, um
texto próprio pra quando o baú abrir. A ordem dos baús é a mesma das placas: de cima pra baixo,
da esquerda pra direita. O baú continua aberto se a party sair e voltar.

**Baú secreto:** marque **secreto** no baú (ou `"secret": true` no JSON). Ele fica invisível e só aparece
quando todos os inimigos da sala são derrotados. Depois disso continua lá, mesmo se a party sair e voltar.

**Drops de inimigos:** cada inimigo tem uma lista `drops`. A engine sorteia **um** item da lista,
e o que sobra das chances é "não cai nada":

```json
"drops": [
  { "item": "coracao", "chance": 0.25 },
  { "item": "moeda", "amount": 2, "chance": 0.4 }
]
```

Neste exemplo: 25% de chance de cair coração, 40% de moeda e 35% de nada.
Itens que caem de inimigos piscam e somem depois de 8 segundos.

## Assets: sprites, tiles, sons e música

Dá pra trocar qualquer desenho ou som da engine pelos de vocês, no painel **Assets** do editor:

1. Clique em **+ Adicionar arquivos…**, ou arraste os arquivos pra dentro do painel. Aceita PNG e áudio (WAV, MP3 ou OGG).
2. Os arquivos são guardados **dentro do .json do jogo**. Continua sendo um arquivo só, e nada vai pra internet.
3. Escolha onde usar cada um:
   - **Sprites** de personagens, NPCs e inimigos. A folha tem **4 linhas** (baixo, cima, esquerda, direita) e uma coluna por quadro de caminhada. O padrão é quadros de 16×16 e 2 quadros. Pra mudar, use `frameW`, `frameH` e `frames` em `look`.
   - **Arte dos tiles:** escolha um tileset e a coluna e a linha do desenho, contadas em blocos de 16 px.
   - **Sons:** cada efeito da engine (ataque, abrir baú, cursor do menu…) pode ser trocado por um arquivo.
   - **Música:** uma pro título, uma padrão e, se quiser, uma por sala (em **Música desta sala**). As músicas tocam em loop e fazem transição suave quando a sala muda.

O que não for trocado continua com o desenho ou som da engine. Arquivos grandes deixam o .json
pesado. Música em OGG ou MP3 curto com loop funciona bem.

## Visual da interface (tema JRPG)

As cores das janelas, do HUD, do título e do logo ficam em `settings.ui`, no JSON avançado.
Só precisa escrever as que quiser mudar:

```json
"settings": {
  "subtitle": "uma aventura em grupo",
  "winText": "Você encontrou o Cristal!",
  "ui": { "windowTop": "#3a56c8", "windowBottom": "#0e1550", "highlight": "#ffd86b" }
}
```

As opções são `windowTop`, `windowBottom`, `border`, `borderShade`, `outline`, `text`,
`textShadow`, `highlight`, `muted`, `danger`, `good`, `hudTop`, `hudBottom`, `skyTop`,
`skyBottom`, `logoTop` e `logoBottom`. Por exemplo, pra uma janela vermelha estilo "vilão",
use `"windowTop": "#c83a3a", "windowBottom": "#500e0e"`.

## Personagens e party

No painel "Personagens, inimigos e party (JSON)". Os comentários `//` abaixo só explicam os campos: não copie eles, porque JSON não aceita comentários.

A party tem de **1 a 4** personagens.

```json
"party": ["tano", "lira", "pip", "lumi"],
"characters": {
  "lira": {
    "name": "Lira",
    "role": "A Acrobata",
    "speed": 76,            // pixels por segundo (um tile = 16)
    "damage": 1,            // dano do ataque (J)
    "ability": "pular",     // habilidade da tecla K
    "params": { "distance": 56, "duration": 0.45 },
    "traits": [],           // passivos: "nadar", "empurrar"
    "look": { "style": "acro", "body": "#3e9c5c", "hair": "#e2742b" }
  }
}
```

| Habilidade (`ability`) | O que faz |
|---|---|
| `quebrar` | quebra rocha rachada `%` |
| `pular` | pulo guiável por cima de buracos (`duration`, `height`, `airSpeed`) |
| `bolha` | tiro que atravessa água e buracos (`speed`, `range`, `damage`, `cooldown`) |
| `correr` | arrancada rápida pra frente, derruba inimigos e para na parede (`speed`, `duration`, `damage`) |
| `levantar` | ergue vaso ou arbusto e arremessa (`speed`, `damage`) |
| `gancho` | corrente que puxa a party até a estaca, por cima de buraco e água; atordoa inimigos e traz itens (`speed`, `range`, `damage`, `stun`) |
| `bomba` | uma por vez; quebra rocha rachada `%` (`fuse`, `radius`, `damage`, `selfDamage`) |
| `escudo` | segurando o botão, bloqueia pedras e inimigos que vêm de frente |
| `arco` | flecha rápida em linha reta (`speed`, `range`, `damage`, `cooldown`) |
| `bumerangue` | vai e volta em 8 direções, atordoa, corta arbustos e traz itens (`speed`, `range`, `damage`, `stun`) |
| `lanterna` | liga/desliga uma luz forte (`radius`). É o que faz uma sala `caverna` ficar jogável |

Traços (`traits`): `nadar`, `empurrar` e `raio` (com a vida cheia, o golpe lança um raio).

**Giro:** todo personagem pode segurar o botão de ataque depois do golpe. Ele anda com a espada
erguida, sem virar, e quando ela pisca é só soltar pra girar com o dobro da força.

Para testar tudo isso, abra `jogar.html?projeto=exemplos/mecanicas.json`.

Estilos de visual (`look.style`): `knight`, `acro`, `blob`, `urbano` (moletom, boné e mochila).

A lista de habilidades, traits, estilos e IAs que existem (com os parâmetros que dá pra
ajustar) aparece em **Referência**, dentro do editor. Ela é gerada pela própria engine,
então está sempre atualizada. Se você quiser uma habilidade que não existe, peça ao
programador: ele cria no código, e ela aparece nessa lista.

## Inimigos

```json
"enemies": {
  "slime": { "name": "Gosma", "char": "s", "hp": 2, "speed": 26, "damage": 1,
             "ai": "vagar", "look": { "style": "slime", "body": "#8e4fc4" } }
}
```

`damage` conta em meios corações (`1` = ½ coração). `settings.maxHp` também conta em
meios corações (`6` = 3 corações).

**Empurrar pra fora:** o golpe da espada, o escudo e a arrancada jogam o inimigo pra trás. Se ele
for parar em cima de um buraco `_`, cai; na água funda `~`, afunda. Conta como derrotado (vale pro
baú secreto), mas não deixa drop. Inimigos com `"voa": true` (no editor: **Voa**) não caem.

## Avisos

Se algo estiver errado (linha com tamanho errado, habilidade que não existe, placa sem texto…),
o painel **Avisos do projeto** diz onde está o problema.

## Menu de pausa

O jogador abre com {start}. O menu tem:
- **Itens:** o inventário, com a descrição de cada item (o campo `description`).
- **Status:** visual, papel, velocidade, força, habilidade e traços de cada personagem.
- **Formação:** escolha dois personagens pra trocar de lugar. A ordem define as teclas 1–4 e quem vem atrás de quem.
- **Controles** (se `allowRemap` estiver ligado), **Som** e **Título**.

O menu também mostra o tempo de jogo, as moedas, as chaves, o lugar atual e a vida.

## Trocar de personagem

- **Anterior / próximo** (Q/E no teclado, LB/RB no controle): o anterior ou o próximo.
- **1, 2, 3, 4** no teclado: direto no personagem.
- **Roda de troca** (Shift no teclado, Y no controle): segure o botão e o jogo pausa e mostra a party em cruz. Aponte uma direção com o direcional ou o analógico e solte o botão.

Se o personagem escolhido não pode ficar onde a party está (por exemplo, trocar pra quem não
nada no meio da água), a troca é recusada.

## Controles

Os controles padrão do jogo são decisão sua. No editor, abra **Controles (padrão do jogo)**:

- **+ tecla**: clique e aperte a tecla. Uma tecla só pode estar numa ação de cada vez.
- **+ botão**: escolha um botão do controle (A, B, X, Y, LB, RB, Start, d-pad…).
- **analógico esquerdo também move**: liga ou desliga o analógico.
- **o jogador pode mudar os controles**: se ligado, o jogador troca os controles em
  Pausa → Controles. A troca fica salva só no navegador dele, e ele pode voltar ao seu
  padrão com "Restaurar padrão do jogo".

Nos textos das placas, escreva `{attack}`, `{ability}`, `{start}`, `{next}`, `{prev}`, `{slot1}`…
e o jogo troca pelo nome da tecla atual. Se o jogador mudou a tecla, ou se está usando um controle,
o texto continua certo.

## Física (sensação de movimento)

O padrão imita **Link's Awakening**. Os números vêm do código original do jogo e de medições em
vídeo de gameplay. Para mudar, edite `settings.physics` no painel JSON:

| Campo | Padrão | O que faz |
|---|---|---|
| `walkSpeed` | 60 | px/s de quem não tem `speed` (LA: 1 px por quadro) |
| `diagonal` | 0.75 | na diagonal anda 75% em cada eixo (igual LA) |
| `swimSpeed` | 0.5 | multiplicador na água (LA: metade). Cada personagem pode ter o seu `swimSpeed` |
| `knockbackSpeed` / `knockbackTime` | 75 / 0.25 | o empurrão ao levar dano |
| `invulnTime` | 1.0 | segundos piscando depois de levar dano |
| `pitPull` | 30 | o buraco puxa quem encosta na borda (LA faz isso). `0` desliga |
| `fallTime` | 0.6 | segundos da queda no buraco |
| `pushDelay` | 0.25 | segundos empurrando antes do bloco andar |
| `attackTime` | 0.22 | duração do golpe (parado no chão; no ar continua andando, como em LA) |
| `attackCancel` | 0.117 | segundos até um novo aperto poder emendar outro golpe (LA: 7 quadros) |
| `inputBuffer` | 0.1 | segundos que um ataque apertado cedo demais fica guardado. `0` desliga (LA não tem) |
| `airControl` | 0.27 | segundos pra ganhar velocidade máxima no ar (LA: 16 quadros). `0` vira na hora |
| `chargeTime` / `spinTime` | 0.67 / 0.43 | segundos pra carregar o giro (LA: 40 quadros) e duração dele. `chargeTime: 0` desliga |
| `powerKills` / `acornKills` | 30 / 12 | derrotas até cair o Pedaço de Poder e a Bolota. `0` desliga |
| `powerHits` | 3 | danos levados até o poder acabar |
| `scrollTimeH` / `scrollTimeV` | 0.67 / 0.53 | duração da troca de tela (LA: velocidade constante) |

O **pulo** (`pular`) funciona como a Pena de Roc: dá pra guiar no ar, e quem pula parado sobe e
desce no lugar. O pulo guarda o embalo: soltar o direcional no ar não freia. A distância é mais ou menos `speed × airSpeed × duration`. Na demo, a Lira usa
`airSpeed: 1.5` para passar buracos de 2 tiles. Em LA, a pena sozinha passa só 1 tile.

### Padrões de movimento dos inimigos (`ai`)

- `vagar`: anda em 4 direções e às vezes para, como as gosmas.
- `perseguir`: vaga e, quando a party chega a menos de `range` px, persegue em 8 direções.
- `atirador`: estilo Octorok. Anda em 4 direções, para, pisca e atira uma pedra pra frente
  (`shotSpeed`, `shootChance`).
- `parado`: não se move.
