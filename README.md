# Engine: crie sua aventura top-down

Esta é uma engine para fazer jogos de aventura vistos de cima, com salas do tamanho de uma tela,
puzzles e uma **party de até 4 personagens**. Cada personagem atravessa um tipo de obstáculo, e o
jogador troca de personagem para seguir em frente.

**Você não precisa programar.** Tudo é feito no **editor**, pelo navegador:
https://joaolfig.github.io/engine/

Este README é um tutorial do zero. Faça os passos em ordem na primeira vez. Depois use o
[GUIA-DESIGN.md](GUIA-DESIGN.md) como consulta: ele lista todos os tiles, opções e números.
Quem mexe no código da engine lê o [PROGRAMACAO.md](PROGRAMACAO.md).

---

## Sumário

1. [Antes de começar](#1-antes-de-começar)
2. [Jogue a demo](#2-jogue-a-demo)
3. [Conheça o editor](#3-conheça-o-editor)
4. [Salve a sua cópia](#4-salve-a-sua-cópia)
5. [Pinte uma sala](#5-pinte-uma-sala)
6. [Teste o jogo](#6-teste-o-jogo)
7. [Crie salas e ligue umas às outras](#7-crie-salas-e-ligue-umas-às-outras)
8. [Placas](#8-placas)
9. [Party, NPCs, inimigos e itens](#9-party-npcs-inimigos-e-itens)
10. [Baús](#10-baús)
11. [Habilidades que abrem caminho](#11-habilidades-que-abrem-caminho)
12. [Escolhas, variáveis e eventos](#12-escolhas-variáveis-e-eventos)
13. [Ambientação e música](#13-ambientação-e-música)
14. [Seus desenhos e sons](#14-seus-desenhos-e-sons)
15. [Controles](#15-controles)
16. [Compartilhe o jogo](#16-compartilhe-o-jogo)
17. [Receitas prontas](#17-receitas-prontas)
18. [Problemas comuns](#18-problemas-comuns)
19. [Glossário](#19-glossário)

---

## 1. Antes de começar

- **Navegador:** use o **Chrome** ou o **Edge**. Neles o editor salva direto no seu arquivo.
  No Firefox e no Safari funciona, mas "Salvar" baixa uma cópia nova a cada vez.
- **Nada a instalar.** Abra o site e pronto.
- **Onde fica o jogo:** num arquivo `.json` **no seu computador**. O site é só a ferramenta.
  Nada do seu jogo vai para a internet, a não ser que você mesmo mande o arquivo para alguém.
- **Faça cópias:** o `.json` é o seu jogo inteiro. Guarde cópias de vez em quando
  (ex.: `meu-jogo-v1.json`, `meu-jogo-v2.json`).

## 2. Jogue a demo

Antes de criar, jogue a demo para ver o que a engine faz. No site, clique em **Demo**.

**Controles padrão:**

| Ação | Teclado | Controle |
|---|---|---|
| Andar | setas ou WASD | analógico / direcional |
| Atacar, ler placa, falar, abrir baú | J, Z ou Espaço | A |
| Usar a habilidade | K ou X | B ou X |
| Trocar a habilidade do personagem | C | LT / RT |
| Trocar de personagem | Q / E (ou Tab), ou 1 a 4 | LB / RB |
| Roda de personagens | segure Shift | segure Y |
| Pausa (menu) | Enter | Start |
| Liga e desliga o som | M | |

**Salas da demo e o que cada uma ensina:**

| Sala | Onde | O que ensina |
|---|---|---|
| Clareira do Início | começo | placas, NPC, baú com chave |
| Abismo | leste | a **Lira** pula buracos |
| Lago Fundo | leste do Abismo | o **Pip** nada |
| Salão dos Blocos | sul do Lago | sala escura de caverna (tochas, e a lanterna da **Lumi** se ela já estiver na party); o **Tano** quebra rocha e empurra blocos, e as placas de pressão abrem o portão |
| Santuário do Cristal | oeste do Salão | noite com vaga-lumes, porta trancada (chave), cristal do final do jogo |
| Vila da Estação | sul da Clareira | cenário de cidade, noite com chuva; a **Lumi** espera aqui e entra na party por 10 moedas (escolhas e variáveis, passo 12) |
| **Campo de Treino** | oeste da Clareira | cortar mato, giro da espada, barranco, **levantar e arremessar** vasos |
| **Abismo do Gancho** | oeste do Campo | **gancho** por cima do buraco, **bombas** em rochas |
| **Arena das Armas** | sul do Abismo do Gancho | **escudo**, **arco**, **bumerangue**, **botas** (quebram cristal), baú secreto |

As três últimas formam a **Trilha das Habilidades**: cada baú ensina uma habilidade a um personagem.
É o melhor lugar para ver como montar um caminho que só abre com o item certo (passo 11).

## 3. Conheça o editor

No site, clique em **Editor**. Na janela que abre, escolha **★ Abrir a demo**.

A tela tem três partes:

```
┌───────────────┬──────────────────────────────┬────────────────────┐
│  ESQUERDA     │  MEIO                        │  DIREITA           │
│  Paleta:      │  A sala que você está        │  Mapa do mundo     │
│  terreno,     │  editando. Clique para       │  Dados da sala:    │
│  objetos e    │  pintar.                     │  nome, placas,     │
│  inimigos     │                              │  baús, clima,      │
│               │                              │  música, assets,   │
│               │                              │  avisos, controles │
└───────────────┴──────────────────────────────┴────────────────────┘
```

E a barra de cima:

| Botão | O que faz |
|---|---|
| Título | o nome do jogo (aparece na tela de título) |
| Novo / Abrir… / Salvar / Salvar como… | arquivos do jogo |
| Exportar jogo | gera um `.html` que qualquer pessoa joga, até sem internet |
| **👥 Personagens e itens** | party, NPCs, inimigos e itens, tudo por formulário |
| ↶ ↷ | desfazer e refazer (Ctrl+Z, Ctrl+Y) |
| começar nesta sala | quando marcado, o teste começa na sala aberta |
| **▶ Testar** | joga o jogo numa aba nova, do jeito que está agora |

## 4. Salve a sua cópia

A demo é só um modelo. Para ter o seu jogo:

1. Clique em **Salvar como…** e escolha uma pasta e um nome, por exemplo `meu-jogo.json`.
2. Daqui para frente, **Ctrl+S** salva nesse mesmo arquivo.
3. Na próxima vez que abrir o editor, aparece **Reabrir meu-jogo.json**.

O nome do arquivo aparece no topo. Uma bolinha **●** antes do nome quer dizer "tem coisa não salva".
Se o navegador fechar sem querer, o editor guarda um rascunho: na próxima vez aparece
**↺ Continuar de onde parei**.

Quer começar do zero em vez da demo? Use **Novo**.

## 5. Pinte uma sala

Uma sala tem **16 × 11 quadradinhos** (tiles). Cada tile é um tipo de chão, parede ou objeto.

1. Na paleta da esquerda, clique num tile (ex.: **Água**).
2. Clique ou arraste no mapa do meio para pintar.

| Atalho | O que faz |
|---|---|
| clique / arrastar | pinta |
| botão direito | apaga (vira grama) |
| Shift + clique | preenche a área inteira de uma vez (como o balde de tinta) |
| Alt + clique | copia o tile clicado para o pincel |
| G | liga e desliga a grade |
| Ctrl+Z / Ctrl+Y | desfaz / refaz |
| digitar uma letra (ex.: `#`, `~`) | escolhe o tile daquela letra |

Passe o mouse em cima do mapa: embaixo aparece o nome do tile e a posição.

**A paleta é dividida em grupos:** Chão, Paredes e natureza, Água e buracos, Puzzles e passagens,
Placas e luz, e Cidade. Clique no nome de um grupo para fechar ou abrir (o editor lembra).
A tabela completa, com o que cada um faz, está no [GUIA-DESIGN.md](GUIA-DESIGN.md#legenda-dos-tiles).

**Objetos e personagens** ficam na parte de baixo da paleta, também em grupos:
- **Party, baús e puzzles:** **Início da party** (onde o jogo começa), bloco empurrável, coração, **baú**, cristal da vitória;
- **Objetos:** os que você criou (livro, computador, portal...);
- **NPCs** e **Inimigos**.

> Dica: as bordas apagadas em volta do mapa mostram a beirada das salas vizinhas. Use para alinhar as saídas.

## 6. Teste o jogo

Clique em **▶ Testar**. O jogo abre numa aba nova, exatamente como está no editor (não precisa salvar antes).

- Marque **começar nesta sala** para testar direto a sala em que está trabalhando.
- Depois de mudar algo, clique em **▶ Testar** de novo. A aba do teste é reaproveitada.

Teste muito, e sempre jogue como se não soubesse a solução.

## 7. Crie salas e ligue umas às outras

No painel da direita, em **Mapa do mundo**, cada quadrado é uma sala. A estrela **★** marca a
sala inicial.

- **Criar sala:** clique num **+** ao lado de uma sala.
- **Ir para outra sala:** clique nela.
- **Nome da sala:** campo **Nome** (aparece no menu de pausa).
- **★ Sala inicial:** faz o jogo começar nesta sala.
- **Excluir sala:** apaga a sala aberta.

**Como fazer uma passagem:** abra um buraco na parede da borda (pinte grama nela) e faça o mesmo na
sala vizinha, **na mesma linha** (ou na mesma coluna, se for em cima e embaixo). Ao andar pelo
buraco, a tela desliza para a sala ao lado.

```
  sala da esquerda       sala da direita
  ...............#       #...............
  ................  ←→  ................   ← buracos na mesma linha
  ...............#       #...............
```

## 8. Placas

1. Pinte uma **Placa (texto)** `S` na sala.
2. No painel da direita, em **Textos das placas**, escreva o texto.

- Se a sala tem várias placas, os campos seguem a ordem **de cima para baixo, da esquerda para a direita**.
- Uma linha só com `---` começa uma página nova.
- Texto comprido é quebrado em páginas sozinho.
- Escreva `{attack}`, `{ability}`, `{cycle}`, `{start}` ou `{wheel}` para mostrar o botão que o
  jogador usa. Se ele mudar os controles, a placa muda junto.

## 9. Party, NPCs, inimigos e itens

Clique em **👥 Personagens e itens** (no topo). A janela tem 4 abas. Em todas:
**+ Novo** cria, **Duplicar** copia, **Excluir** apaga. A prévia mostra o personagem andando.

### Party (heróis)

- **Nome** e **Papel** (o papel aparece no menu de pausa, ex.: "O Forte").
- **Lugar na party:** 1º a 4º, ou fora da party. O 1º é quem começa jogando. No jogo, as teclas 1 a 4 seguem esta ordem.
- **Habilidade:** o que ele faz com o botão de habilidade. A janela explica cada uma. Os **ajustes
  finos** (distância do pulo, tamanho da luz...) podem ficar vazios: aí vale o padrão, que aparece em cinza.
- **Jeitos dele:** nadar em água funda, empurrar blocos.
- **Velocidade** e **dano** do ataque.
- **Aparência:** estilo do desenho e as cores (roupa, pele, cabelo...). Ou um desenho seu (passo 14).

> Ideia central do jogo: **cada personagem passa por um tipo de obstáculo.** Monte salas em que o
> jogador precise trocar de personagem para seguir.

### NPCs

- **Nome:** aparece numa plaquinha em cima da fala.
- **Comportamento:** fica parado, ou anda devagar pela sala.
- **O que ele fala:** uma caixa por página. **+ Página** adiciona, as setas mudam a ordem.
- **🖌 Pintar no mapa:** fecha a janela com o pincel do NPC pronto. Clique no mapa onde ele deve ficar.

### Inimigos

- **Vida**, **velocidade** e **dano**.
- **Comportamento:** parado, anda à toa, **persegue** a party quando ela chega perto, ou **atira pedras**.
- **Voa:** não cai em buraco nem na água quando é empurrado.
  Cada um tem os seus ajustes (distância que enxerga, velocidade da pedra...).
- **O que ele deixa cair:** uma lista com chance em %. Ex.: coração 25%, moeda 40%.
  A janela mostra quantos % das vezes não cai nada.
- **🖌 Pintar no mapa** para colocar o inimigo na sala.

### Itens

- **O que ele faz:** cura, aumenta a vida, chave, dinheiro, guardar no inventário, poder temporário,
  ou **ensina uma habilidade** (passo 11).
- **Ícone**, **cor** e **descrição** (aparece no menu de itens).
- Os itens que já vêm com a engine (coração, chave, moeda...) podem ter nome e ícone trocados.
  **Voltar ao padrão** desfaz.

> Excluir um NPC ou inimigo também tira ele do mapa. Excluir um item tira ele dos drops,
> e os baús que davam esse item passam a dar um coração.

### Objetos (ler, usar, teleportar)

Objetos são coisas do mundo com que o jogador interage: um **livro** que ele lê, um **computador**,
uma **estante**, um **cartaz**, um **portal**, um **buraco negro**, uma **pedra de teleporte**...
Funcionam como os NPCs: você cria na aba **Objetos**, escolhe uma letra e pinta no mapa.

- **Aparência:** escolha o desenho (computador, livro, estante, portal, buraco negro, pedra de
  teleporte, cartaz, caixa) e a cor. Ou use um desenho seu (passo 14). Existe também o
  **Invisível**: uma área que não aparece no jogo, só no editor, boa para disparar um evento quando o jogador pisa ali.
- **Jeito de interagir:**
  - **Apertando o botão** de frente para ele: livros, computadores, pedras.
  - **Encostando ou pisando em cima:** portais, buracos negros, áreas invisíveis.
  - **Nenhum:** só decoração.
- **Bloqueia a passagem?** Cada desenho tem um padrão (o computador bloqueia, o portal não), mas você escolhe.
- **Puxa a party** (só quando é "encostando"): o objeto arrasta a party para perto, como um buraco negro.
- **Só funciona se:** uma condição (passo 12) e o que aparece quando não dá.
- **O que aparece:** o texto que o jogador lê, uma linha por página.
- **O que acontece depois:** ações em ordem, as mesmas do passo 12, mais **Teleportar a party**
  (escolha a sala, a coluna e a linha de chegada). Também valem **Opções no fim da fala** e **Falas alternativas**.

Na demo: o **Diário do viajante** na Clareira, o **Terminal da Estação** na Vila (leva ao
Santuário), a **Pedra de teleporte** no Santuário (volta à Clareira), o **Buraco negro** no Lago
Fundo e o **Portal de volta** no fim da Arena das Armas.

> Para achar a coluna e a linha de chegada de um teleporte, passe o mouse no mapa da sala de destino:
> embaixo aparece a posição. Quem chega em cima de um portal não é teleportado de novo até sair dele.

## 10. Baús

1. Pinte um **Baú** `$` na sala.
2. No painel da direita, em **Baús desta sala**, escolha o item e a quantidade.
3. Se quiser, escreva o texto que aparece ao abrir.
4. Marque **secreto** para o baú só aparecer depois que todos os inimigos da sala forem derrotados.

Com mais de um baú na sala, a ordem é de cima para baixo, da esquerda para a direita. Um baú
aberto continua aberto, mesmo se a party sair e voltar.

## 11. Habilidades que abrem caminho

É assim que o jogo cresce: **o obstáculo é a tranca, e a habilidade é a chave.** O jogador vê um
caminho que ainda não consegue passar e volta depois, com o item certo.

**Como montar (veja a Trilha das Habilidades na demo):**

1. Em **👥 Personagens e itens → Itens**, crie um item e escolha **O que ele faz: Ensina uma habilidade**.
2. Escolha a **Habilidade que ensina** e **Quem aprende** (um personagem, ou todo mundo).
3. Coloque o item num baú (passo 10).
4. Depois do baú, coloque o obstáculo que precisa dessa habilidade.

| Obstáculo (tile) | O que passa por ele |
|---|---|
| Buraco de 1 tile | Pulo |
| Rocha rachada | Quebrar (Tano) ou Bomba |
| Lago | jeito "nadar" |
| Buraco ou lago com **estaca do gancho** do outro lado | Gancho |
| Arbusto | espada (corta) ou Levantar |
| Vaso | Levantar ou Bomba |
| Cristal | Arrancada (botas) |
| Bloco | jeito "empurrar" |
| Sala escura | Lanterna |
| Inimigo que atira pedras | Escudo |

- Quem já sabe uma habilidade **guarda as duas**: o jogador troca com {cycle} (C no teclado).
- Na demo, a Pulseira ensina **Levantar** ao Tano, e logo depois os vasos tampam a saída. Esse é o padrão.

**NPC que muda de fala depois de um item:** use as **Falas alternativas** com a condição
"tem o item…" (passo 12). A Mestra Ana, no Campo de Treino da demo, é um exemplo pronto.

## 12. Escolhas, variáveis e eventos

Com isso dá pra montar história: o NPC pergunta algo, o jogador escolhe, e o jogo **lembra** a escolha.

**Exemplo da demo:** a Lumi espera na Vila da Estação. Ao falar com ela aparecem as opções
**Pagar 10 moedas** e **Agora não**. Se o jogador paga, o dinheiro diminui, a Lumi some do mapa e
entra na party.

### Variáveis

Uma variável é um número que o jogo guarda. Elas ficam em **👥 Personagens e itens → Variáveis**.

- **dinheiro** e **progresso** vêm de base.
  - `dinheiro` são as moedas da party.
  - `progresso` marca em que ponto da história o jogador está. Comece em 0 e some +1 a cada capítulo.
- **+ Nova variável** cria as suas: dê um nome (sem espaço nem acento), o valor do começo e uma
  anotação pra lembrar o que ela marca.
  Ex.: `ajudou_cida` (0 = não, 1 = sim), `gatos_achados` (um contador).
- A ficha mostra **onde a variável é usada**.
- Nas condições também vale o id de um item (quantos a party tem) e `vida`.

### Opções no fim da fala

Na ficha do NPC, em **Opções no fim da fala**, clique em **+ Opção**. Cada opção tem:

1. **Texto** que o jogador vê (ex.: "Pagar 10 moedas").
2. **Só funciona se** (opcional): sempre, ou uma condição:
   - variável **igual a**, **pelo menos** ou **no máximo** um número (ex.: `dinheiro` ≥ 10, `progresso` = 2);
   - **tem o item…**.

   Se a condição não vale, o NPC diz a fala de recusa que você escrever. Ou marque
   **Esconder esta opção quando não der**: aí a opção só aparece quando vale.
3. **O que acontece, em ordem** (**+ Ação**):

| Ação | O que faz |
|---|---|
| Somar ou tirar de uma variável | ex.: `dinheiro` −10, `progresso` +1 |
| Mudar variável para um valor | ex.: `ajudou_cida` = 1 |
| Dar um item | igual a abrir um baú |
| Herói entra na party | o herói escolhido passa a fazer parte (no máximo 4) |
| Herói sai da party | ele sai (a party nunca fica vazia) |
| Este NPC some do mundo | o NPC desta conversa desaparece de vez |
| Falar mais | mais páginas de fala, uma linha por página |

### Falas alternativas

Ainda na ficha do NPC, **+ Fala alternativa** cria outra fala que vale **quando** uma condição é
verdade (ex.: `progresso` ≥ 1). Cada fala alternativa pode ter as próprias opções.

- Se várias valem, ganha a **mais de baixo** da lista. Ponha as mais avançadas da história por último.
- Se nenhuma vale, o NPC usa a fala normal.

### Herói que espera no mundo

Para um herói que o jogador encontra e recruta:

1. Na aba **Party**, deixe o herói **fora da party**.
2. Crie um NPC e, em **É um herói?**, escolha esse herói. O NPC fica com a cara dele e some sozinho
   quando o herói já está na party.
3. Dê ao NPC uma opção com as ações **Este NPC some do mundo** e **Herói entra na party**.

## 13. Ambientação e música

No painel da direita, para a sala aberta:

- **Hora:** dia, amanhecer, pôr do sol, noite ou caverna (escuro de verdade, precisa de luz).
- **Clima:** folhas, pétalas, vaga-lumes, chuva, neve ou poeira.
- **sombra de nuvens** e **raios de sol**.
- **ver no editor** mostra a ambientação enquanto você pinta.
- **Música desta sala** (depois de adicionar a música em Assets, passo 14).

À noite, postes, janelas, tochas e vitrines acendem sozinhos.

## 14. Seus desenhos e sons

A engine desenha e faz os sons de tudo sozinha, mas você pode trocar pelos seus.
No painel da direita, abra **Assets: imagens, sons e música**:

1. Clique em **+ Adicionar arquivos…** (ou arraste os arquivos). PNG para imagens; WAV, MP3 ou OGG para sons.
2. Ligue cada arquivo ao que ele substitui:
   - **Sprites:** um PNG para um personagem, NPC ou inimigo. A folha tem **4 linhas**
     (olhando para baixo, cima, esquerda, direita) e uma coluna por quadro da caminhada, em quadros de 16×16.
   - **Arte dos tiles:** escolha um PNG de tileset e a coluna e linha do desenho (em blocos de 16 px).
   - **Sons:** cada efeito (ataque, abrir baú, menu...) pode virar um arquivo seu.
   - **Música:** do título, padrão das salas, ou de uma sala só.

Os arquivos ficam **dentro** do `.json`. Prefira arquivos pequenos: música curta em loop, em OGG ou MP3.

### Exportar para editar

Quer mexer num desenho ou som que a engine já tem? Exporte, edite e importe de volta.

- **Um personagem:** na ficha dele (👥 Personagens e itens), clique em **⬇ Exportar sprite (PNG)**.
  Edite no seu programa de desenho (Aseprite, Piskel, Photoshop...) e clique em **⬆ Importar sprite editado**.
  - **Mantenha o fim do nome do arquivo**, ex.: `tano_16x24_4q.png` quer dizer quadros de 16×24 e 4 quadros.
    Se quiser quadros maiores, mude no nome também (ex.: `_24x32_4q`).
  - A folha tem 4 linhas: olhando para baixo, cima, esquerda, direita. O pé fica no fundo do quadro.
  - Com um sprite seu, o personagem usa só a caminhada da folha (as poses de ataque, pulo etc. são do desenho da engine).
- **Tudo de uma vez:** em **Assets**, clique em **⬇ Exportar assets (.zip)**. Vem:
  - `personagens/`, `npcs/`, `inimigos/`: as folhas de sprites;
  - `itens/`: os ícones (só para referência; ainda não dá para trocar por PNG);
  - `tiles/tileset.png` e `legenda.txt`: todos os tiles, com a coluna e a linha de cada um para a **Arte dos tiles**;
  - `sons/`: cada efeito sonoro em WAV;
  - `meus-arquivos/`: cópia dos arquivos que você já tinha posto no jogo;
  - `LEIA-ME.txt` e `formatos.json`: os formatos explicados.

## 15. Controles

No painel da direita, abra **Controles (padrão do jogo)**:

- **+ tecla:** clique e aperte a tecla. **×** remove.
- **+ botão:** escolhe um botão do controle.
- **o jogador pode mudar os controles:** deixa o jogador remapear no menu de pausa.
  Desmarque para travar no seu padrão.

## 16. Compartilhe o jogo

- **Exportar jogo** gera um arquivo `.html` com o jogo inteiro. Quem receber abre com dois cliques,
  até sem internet. Use para mandar para amigos testarem.
- Ou mande o `.json`. A pessoa abre em https://joaolfig.github.io/engine/ → **Jogar**.

## 17. Receitas prontas

**Porta trancada com chave**
1. Pinte uma **Porta trancada** `&` no caminho.
2. Ponha um baú com **Chave Pequena** antes dela (na mesma sala ou em outra).
3. A party gasta a chave ao abrir a porta. Uma chave abre uma porta.

**Puzzle de bloco e portão**
1. Pinte **Placas de pressão** `o` e o mesmo número de **Blocos** `B`.
2. Pinte um **Portão** `|`.
3. Com todos os blocos sobre as placas, o portão abre. Quem empurra é o personagem com o jeito "empurrar".

**Caminho que só um personagem passa**
- Água funda no meio: só quem nada atravessa.
- Buraco: só quem pula.
- Rocha rachada: só quem quebra.

**Sala escura**
1. Escolha **Hora: caverna** na sala.
2. Ponha tochas `!`, ou deixe o jogador usar a Lanterna.

**Baú de recompensa por lutar**
1. Ponha inimigos na sala e um baú.
2. Marque o baú como **secreto**. Ele aparece quando o último inimigo cai.

**Inimigo que cai no buraco**
- Ponha inimigos perto de um buraco ou de água funda. Um golpe ou o escudo empurra o inimigo, e ele cai.
- É um jeito de vencer inimigos fortes sem tirar toda a vida deles.
- Pra um inimigo não cair (um morcego, por exemplo), marque **Voa** na ficha dele.

**Atalho de volta (mão única)**
- Pinte uma fileira de **Barranco** `\`. A party pula para baixo, mas não sobe.
- Deixe uma passagem em outro lugar se o jogador precisar voltar.

**Portal de ida e volta**
1. Na aba **Objetos**, crie um objeto com o desenho **Portal** e o jeito **Encostando**.
2. Em **O que acontece depois**, ponha **Teleportar a party** para a outra sala.
3. Faça outro portal na outra sala, levando de volta, ao lado do primeiro portal.

**Livro ou computador que muda a história**
- Objeto **Apertando o botão**, com o texto e uma ação **Mudar variável** (ex.: `leu_o_diario` = 1).
- Um NPC com uma **Fala alternativa** "quando `leu_o_diario` = 1" comenta o que o jogador leu.

**Herói que entra na party pagando**
- Igual à Lumi na demo: passo 12, "Herói que espera no mundo".
- Condição `dinheiro` ≥ 10, ações: tirar 10 de `dinheiro`, falar, some do mundo, entra na party.

**Capítulos da história**
- Quando o jogador termina uma parte, o NPC daquela parte soma +1 em `progresso` (numa opção ou numa fala alternativa).
- Os outros NPCs ganham **Falas alternativas** com `progresso` ≥ 1, ≥ 2...

**Recompensa no fim da trilha**
- Um baú com **Recipiente de Coração** aumenta a vida máxima. Guarde para depois de um desafio.

## 18. Problemas comuns

| Problema | O que fazer |
|---|---|
| O site mostra a versão antiga | aperte **Ctrl+F5** |
| "Avisos do projeto" mostra mensagens em vermelho | leia: dizem exatamente o que está errado (ex.: tile desconhecido, item que não existe) |
| Não consigo passar de uma sala para a outra | confira se os buracos nas paredes estão **na mesma linha** nas duas salas |
| O jogo não começa | precisa de pelo menos 1 herói na party; confira os **Avisos do projeto** |
| O texto da placa está na placa errada | a ordem é de cima para baixo, da esquerda para a direita |
| Excluí algo sem querer | **↶** (Ctrl+Z) desfaz |
| Fechei o navegador sem salvar | abra o editor e clique em **↺ Continuar de onde parei** |
| Salvar baixa um arquivo novo toda vez | você está no Firefox ou Safari; use Chrome ou Edge |
| O NPC ou inimigo não aparece no mapa | na janela 👥, use **🖌 Pintar no mapa** e clique na sala |

## 19. Glossário

| Palavra | Quer dizer |
|---|---|
| **Tile** | um quadradinho de 16×16 do mapa (chão, parede, objeto) |
| **Sala** | uma tela do jogo, com 16×11 tiles |
| **Party** | o grupo de heróis (até 4). Só o da frente aparece agindo, os outros seguem atrás |
| **Líder** | o herói da frente, que o jogador controla |
| **Variável** | um número que o jogo guarda: dinheiro, progresso, ou uma que você criou |
| **Habilidade** | o que o herói faz com o botão de habilidade (pular, quebrar, gancho...) |
| **Jeito / traço** | algo que o herói faz sempre, sem botão (nadar, empurrar) |
| **NPC** | personagem que fala e não luta |
| **Drop** | o que cai de um inimigo derrotado |
| **Asset** | um arquivo seu (imagem, som ou música) dentro do jogo |
| **Sprite** | o desenho de um personagem, em quadros |
| **`.json`** | o arquivo do jogo. Guarda tudo: salas, personagens, textos e assets |
| **Playtest** | jogar para testar (botão ▶ Testar) |
