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

### Objetos

| Caractere | O que é |
|---|---|
| `P` | Início da party |
| `B` | Bloco empurrável (precisa de trait `empurrar`). Volta ao lugar se você sair da sala sem resolver o puzzle |
| `h` | Coração (cura 1 coração) |
| `*` | Cristal: tocar nele vence o jogo |
| `s`, `c`, … | Inimigos. O caractere é definido em `enemies` (veja abaixo) |

## Personagens e party

No painel "Personagens, inimigos e party (JSON)". Os comentários `//` abaixo só explicam os campos: não copie eles, porque JSON não aceita comentários.

```json
"party": ["tano", "lira", "pip"],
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

## Avisos

Se algo estiver errado (linha com tamanho errado, habilidade que não existe, placa sem texto…),
o painel **Avisos do projeto** diz onde está o problema.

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
| `attackTime` | 0.22 | duração do golpe (fica parado) |
| `scrollTimeH` / `scrollTimeV` | 0.67 / 0.53 | duração da troca de tela (LA: velocidade constante) |

O **pulo** (`pular`) funciona como a Pena de Roc: dá pra guiar no ar, e quem pula parado sobe e
desce no lugar. A distância é mais ou menos `speed × airSpeed × duration`. Na demo, a Lira usa
`airSpeed: 1.5` para passar buracos de 2 tiles. Em LA, a pena sozinha passa só 1 tile.

### Padrões de movimento dos inimigos (`ai`)

- `vagar`: anda em 4 direções e às vezes para, como as gosmas.
- `perseguir`: vaga e, quando a party chega a menos de `range` px, persegue em 8 direções.
- `atirador`: estilo Octorok. Anda em 4 direções, para, pisca e atira uma pedra pra frente
  (`shotSpeed`, `shootChance`).
- `parado`: não se move.
