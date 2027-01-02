# Design: luz de velas

Direção visual aprovada. As imagens em `docs/telas/` são a referência: em dúvida, siga a imagem; em conflito, siga este texto.
Foram desenhadas em 390 × 844. Os dados nelas são exemplos.

| Tela | Imagem |
|---|---|
| Combate | `telas/1-combate.png` |
| Baú fechado (e qualquer revelação) | `telas/2-bau-fechado.png` |
| Campanha | `telas/3-campanha.png` |
| Personagem | `telas/4-personagem.png` |
| Regras | `telas/5-regras.png` |
| Configurações | `telas/6-configuracoes.png` |
| Compartilhar | `telas/7-compartilhar.png` |
| Convite recebido | `telas/8-convite.png` |
| Acompanhando ao vivo | `telas/9-acompanhando.png` |

## Ideia central

A mesa é escura e o app é a luz de velas sobre ela. A vela é o único enfeite, e sempre informa algo:

| Uso | Inteira, acesa | Pela metade, acesa | Toco apagado |
|---|---|---|---|
| Elemento | Forte | Enfraquecendo | Inerte |
| Marca de objetivo (vantagem adicional) | Conquistada | não se aplica | Falta conquistar |
| Conexão | Ao vivo (chama verde) | não se aplica | Sem internet |

Só um bloco por tela usa a cor de destaque como fundo: a figura do turno, o cenário em andamento, a ficha aberta.

## Tokens (`src/ui/theme.css`)

```css
@theme {
  --color-ground: #2A1D36;      /* fundo */
  --color-surface: #3D2C4C;     /* blocos */
  --color-sunken: #1F1529;      /* campo de texto */
  --color-line: #5C4870;        /* divisória interna, só decorativa */
  --color-outline: #8D7499;     /* contorno de botão e campo, toco de vela */
  --color-ink: #F6ECDD;         /* texto, cera */
  --color-ink-soft: #DCCDE3;    /* texto secundário */
  --color-accent: #F2B84B;      /* trocado pela opção "Cor da vela" */
  --color-on-accent: #2A1D36;   /* texto sobre destaque ou cera */
  --color-elite: #E9C97A;       /* monstro de elite */
  --color-poison: #35592F;
  --color-on-poison: #F4FBEF;
  --color-live: #A9D18B;        /* chama "ao vivo" */
  --color-on: #5E8F55;          /* chave ligada */

  --color-fire: #FF7A4D;  --color-water: #8FD6F5;  --color-air: #D5DDE6;
  --color-earth: #A6CF6E; --color-light: #FFE06B;  --color-dark: #B58BF0;

  --font-display: 'Grenze Gotisch', serif;
  --font-body: 'Alegreya Sans', sans-serif;

  --radius-base: 6px;
  --radius-hero: 6px 6px 28px 6px;
}
```

- As quatro cores de vela passam de 7:1 com `--color-on-accent`. Cor nova só entra se passar de 4,5:1.
- `--color-line` não tem contraste para indicar algo sozinha: use só em divisória.
- Sem sombras, gradientes, texturas ou emojis. Profundidade vem da diferença entre fundo e superfície.

## Tipografia

Tamanhos em `rem`, para o ajuste de tamanho funcionar mudando só a raiz: menor 14,5 px, médio 16 px, maior 18,5 px.
Valores abaixo no tamanho médio, como tamanho/altura da linha.

| Papel | Fonte e peso | Tamanho |
|---|---|---|
| Vida da figura do turno | display 700 | 76/64 |
| Título de revelação ("Baú 7") | display 500 | 60/58 |
| Nome na ficha | display 700 | 48/46 |
| Título de tela | display 500 | 38–40/40 |
| Nome em bloco de destaque | display 700 | 36–40/38 |
| Vida em bloco comum | display 700 | 36–42/38 |
| Nome em bloco comum | display 500 | 25–27/28 |
| Botão principal | body 800 | 20/24 |
| Botão, marcador, rótulo forte | body 700 | 17–18/22 |
| Texto corrido | body 500 | 18–19/25 |
| Texto de apoio | body 500 | 16–17/21 |
| Nome do elemento, menu inferior | body 700 | 14/17 |

- Nada abaixo de 14 px. Só a primeira letra das frases em maiúscula; sem texto todo em caixa alta.
- A fonte display nunca aparece em frases, só em nomes, títulos curtos e números.
- A opção "Fonte" troca `--font-display` e `--font-body` juntas:
  Gótica (Grenze Gotisch + Alegreya Sans), Clássica (Alegreya nas duas), Simples (Alegreya Sans nas duas),
  Fácil de ler (Atkinson Hyperlegible nas duas).

## Espaço e toque

- Margem lateral da tela 18 px. Entre blocos, 12–14 px. Dentro do bloco, 14–16 px. Entre botões vizinhos, 8 px.
- Toque mínimo 48 × 48 px. Vida da figura do turno: botões de 60 px. Botão principal: 54–58 px. Segurar para revelar: 76 px.
- Botão principal sempre no fim da tela, largura toda, canto `--radius-hero` com 22 px. Some a área segura do iPhone (`env(safe-area-inset-bottom)`).
- Acima de 480 px de largura, centralize o conteúdo com no máximo 480 px.

## Componentes (`src/ui/`)

**`Candle`**: `state: 'strong' | 'waning' | 'inert'`, `color`, `label`. É a peça principal.

```tsx
const TOP = { strong: 36, waning: 66, inert: 86 }
const lit = state !== 'inert'
const y = TOP[state]
<svg viewBox="0 0 44 104" aria-hidden="true">
  {lit && (
    <g transform={`translate(0 ${y - 3})`}>
      <path d="M22 -28C28 -19 31 -14 31 -9a9 9 0 0 1-18 0c0-5 4-9 9-19z" fill={color} />
      <path d="M22 -14c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 2-4 4-8z" fill="#FFF6E0" />
    </g>
  )}
  <path d={`M11 98V${y + 3}q0-3 3-3h16q3 0 3 3v${lit ? 14 : 2}q0 3-3 3V98z`} fill={lit ? 'var(--color-ink)' : 'var(--color-outline)'} />
  <rect x="6" y="98" width="32" height="5" rx="2" fill="var(--color-outline)" />
</svg>
```

- Elemento: 44 × 104 px, nome embaixo, a coluna toda é o botão. No rodapé do combate, no tamanho de conexão. Marca: 36 × 76 px, sem nome. Conexão: 26 × 54 px.
- Toque no elemento: inerte → forte → enfraquecendo → inerte. Fim da rodada enfraquece todos juntos.
- `aria-label` com nome e estado: "Fogo: forte".

**`HeroPanel`**: fundo `accent`, texto `on-accent`, `--radius-hero`. **`Panel`**: fundo `surface`, raio 6 px.

**`HpControl`**: − à esquerda, vida e máximo ("8 / 10"), + à direita. Botões redondos cor `ground`. Segurar repete a ação.
Em 0, o número continua visível e o bloco oferece "Exausto" ou "Derrotado".

**`FoeTile`**: grade de 2 por linha, todos do mesmo tamanho, com ou sem condição. Fundo `ink` (normal) ou `elite` (elite), texto `on-accent`. Mostra "Elite 2" ou "Normal 4" e a
vida; as condições vão em símbolos de 22 px, numa linha embaixo, com espaço sempre reservado (cabem 5; mais que isso, 4 e "+N"). A lateral
esquerda inteira tira 1 de vida (−) e a direita inteira cura 1 (+): 48 px de largura, acendem por completo ao toque, e segurar repete. Tocar ou
segurar no meio abre o menu: dano e cura exatos, condições, atributos completos e o lápis ao lado do nome, que troca o número da miniatura.
Toques seguidos no mesmo monstro contam como uma ação só no Desfazer. Em 0, fica apagado, com "Derrotado", até o fim do turno: os outros não
mudam de lugar debaixo do dedo. Invocado por outro monstro: "Não age ainda" na rodada em que entra (só "Não age" ao lado de condições) e, em 0, "Sem moeda".

**`Chip`**: 48 px de altura, raio 6 px. Ligado: preenchido com `ink`. Desligado: só contorno de 2 px.

**`ConditionIcon`**: símbolo e cor da condição no jogo (`--color-cond-*`), sem o losango, num quadrado de raio 6 px. Símbolo em `ink`; em Abençoar e
Fortalecer, `on-accent`, pelo contraste. O nome vai sempre no `aria-label` ou ao lado. **`ConditionRow`**: símbolos de 38 px com área de toque de
48 px, alinhados à esquerda do bloco e em quantas linhas precisar. Toque abre a explicação, com o botão de remover.

**`StatIcon`**: símbolo do jogo para cada atributo de monstro, na cor do texto, sem o nome escrito (só no leitor de tela). Uma faixa de símbolos de 26 px com o
número ao lado; o alcance de Retaliar vem depois dele, menor. Embaixo, o que não tem número: Voo, as condições que o ataque aplica e os efeitos da carta.

**`ConditionTiles`**: as 10 condições, símbolo de 38 px em cima e nome embaixo, 5 por linha (menos quando a letra é grande). Ligada: preenchida com `ink`.

**`Button`**: principal (fundo `accent` ou `ink`), secundário (contorno `outline` de 2 px), texto (cor `accent`, sem fundo).

**`HoldToReveal`**: botão de 76 px, segurar por 800 ms. O fundo preenche da esquerda para a direita enquanto segura; soltar antes cancela.
Leitor de tela e teclado: um toque abre a pergunta "Revelar?" com confirmar e cancelar.

**`BackLink`**: volta à tela anterior, no canto superior esquerdo. Sempre com a seta antes do texto.

**`CoinIcon`**: moeda de traço, sempre ao lado do preço.

**`CheckMark`**: marcado é um círculo cheio em `accent` com um check de traço arredondado; vazio, só o círculo em `outline`. Vale em tudo o que se marca;
nunca o caractere ✓, que muda com a fonte do aparelho. **`CheckRow`**: linha inteira para marcar, com o `CheckMark`, nome e uma linha de apoio. **`Notice`**: o que acabou de acontecer, com "Desfazer".

**`BottomNav`**: Campanha, Personagens, Combate, Regras. Bloco `surface` com 4 colunas; o item atual tem fundo `accent`. Ícones de traço de 2 px.
Some na tela de combate de quem joga, para dar lugar ao "Encerrar turno". Volta-se à campanha pelo título da rodada.

**`Toggle`**, **`Segmented`** (tamanho, papel do convite), **`Swatch`** (cor da vela): seleção sempre com contorno claro, não só cor.

## Telas

**Combate**, de cima para baixo:
1. "Rodada 3", cenário e nível; à direita, desfazer e regras. Em campanha compartilhada, também a vela da conexão e, abaixo, uma linha fixa com
   a última mudança dos outros ("Ana: Bruto sofreu 2 de dano"), que abre "Acabou de acontecer". Se algo vai mal, um `Panel` diz o quê.
2. Figura do turno em `HeroPanel`: nome, iniciativa, vida, XP e moedas lado a lado e, abaixo, as condições.
3. Os próximos na ordem de iniciativa, em `Panel`. Quem já jogou vai para o fim, mais apagado.
4. Seis velas dos elementos.
5. "Encerrar turno do Bruto". No último turno, vira "Encerrar rodada". Com todos os heróis fora, "Encerrar com derrota".
   Sem inimigos em jogo, quando o objetivo é só matá-los, um aviso acima do botão: "Sem inimigos, mas ainda há salas fechadas" ou
   "Objetivo cumprido: joguem o resto da rodada". Cumprido, o último turno vira "Encerrar com vitória", com "Ainda há monstro: encerrar só
   a rodada" abaixo, em texto. Fica no rodapé, e não no topo, para a lista não descer sob o dedo.

A lista rola; velas e botão ficam fixos embaixo, separados da lista por uma linha `line`. Antes de cada rodada, uma tela pede a iniciativa de cada figura.
Heróis que não estão no turno encolhem para uma linha com nome, iniciativa e vida; tocar no nome abre o painel do herói.
No bloco do turno, ao lado do nome, o ícone de pessoa abre a ficha e ⋯ abre as opções; embaixo, só XP e moedas e condições ativas. Não há
botão de atacar. O título do grupo de monstros traz, por tipo em jogo, ataque, escudo e retaliação, em símbolos de 20 px com o número. Fora do turno, o ícone de pessoa fica no topo do menu do herói.

**Combate sem partida em andamento**: "Onde vai ser?". A campanha mais recente em destaque com "Iniciar combate"; as outras em blocos `surface`;
embaixo, "Combate avulso", que diz ser o modo casual do manual, com "Montar combate avulso". Campanha que a pessoa só acompanha não oferece começar. Sem campanha, o avulso é o destaque.
Ao montar, um bloco só: em cima, onde vai ser e se vale para a campanha ou só para a partida, apenas para ler; embaixo, o cenário, com "Trocar". A linha
inteira abre o painel "Escolher cenário": tocar num deles escolhe e fecha; "Liberar cenário pelo número" só aparece ali. Para mudar de campanha, volta-se. Durante o combate, a bandeira com o
nome da campanha, ou as espadas com "Combate avulso (modo casual)", fica abaixo do cenário. No avulso, "Usar personagem das campanhas" abre a lista por campanha:
o herói vai com nível, itens e cartas da ficha. Nada do combate volta para ela, a não ser que a mesa aplique no fim.

**Ficha no combate**: painel alto por cima da luta, só para consultar. Três passos, cada um com o próprio voltar; ✕ fecha tudo.
1. Ficha: nível, XP, vida, cartas na mão, ouro, itens levados, vantagens adicionais marcadas e missão pessoal, com "Segure para ver".
2. Cartas da mão, por iniciativa: número, nome e o resumo das duas metades. Herói novo de combate avulso: as cartas de nível 1 e X da classe;
   acima do nível 1, também as de cada nível até o dele, em grupos, e quantas levar. A ficha lista as vantagens adicionais que ele pode escolher.
3. Uma carta por vez, como a impressa: metade de cima, iniciativa no meio, metade de baixo, borda na cor da classe. A carta ocupa a altura toda.
   Deslizar passa para a próxima, que aparece na borda; para ir a uma distante, volta-se à lista. As cartas só lembram: não se escolhe nem se gasta carta aqui.

**Objetivo do cenário** (no painel da rodada): o texto do livro de cenários, com "Modificar" ao lado do título. Modificado, mostra o da mesa, o do
livro em texto de apoio e "Voltar ao do livro". Sem o texto do livro, "Escrever". Quem só acompanha apenas lê.

**Salas do cenário** (no mesmo painel): um bloco por sala, sempre inteiro, com porta, "Sala N" e os monstros. Aberta: fundo `line`. Dá para abrir agora:
fundo `ground`, porta em `accent` e "Abrimos a porta" em `ink`. Atrás de outra: só contorno, sem botão, com o que falta: "Abram a sala 3 ou a 6 primeiro".
"A porta fica na sala 2" só aparece quando as portas que dá para abrir estão em salas diferentes. O círculo no botão é a letra ou o número que o livro
põe na porta; "Sala N" é do app. Baú: ícone, número e "fechado" ou "aberto", sem a palavra "Baú". Em sala fechada é só aviso, em `ink-soft`; em
sala aberta, uma faixa `ground` com "Abrir", que leva à tela do baú, ou "Ver" depois de aberto.

**Ícones**: ações secundárias podem ser só ícone de traço de 2 px num botão redondo de 48 px, sempre com `aria-label`: ✕ fecha painel,
⋯ abre mais opções, lixeira remove, ⌫ apaga a última carta. Ações que mudam o jogo continuam com texto.

**Calcular ataque (modo com cálculo)**: fica no menu de quem sofre o ataque. Quem ataca já vem pela vez: o herói (ou suas invocações) contra
monstros; contra herói, a miniatura do grupo que está agindo, com o ataque dela preenchido. Um painel só: ataque, escudo, o dano em destaque com a
conta e as 9 cartas comuns; modificadores adicionais, bônus, perfurar e condições ficam recolhidos. O próximo alvo na mesma vez já abre com o mesmo ataque.

**Menu da figura**: painel que abre ao tocar no meio do monstro ou no nome do herói. Monstro: nome, "Elite 2" embaixo com o lápis ao lado, a faixa de atributos, divisória, vida
com botões de 60 px, "Dano", "Cura" e "Derrotado" numa linha só, as condições e o efeito das que estão ativas. Herói e invocação seguem a mesma ordem, sem a faixa.
Monstro que invoca: "+ Invocar", em `ink`, acima das condições. Abre o painel "Invocar" com quem vem, Normal ou Elite e o número da miniatura (as que já
estão em jogo ficam apagadas), tudo preenchido com os dados do jogo, e "Colocar em jogo". Se ele pode invocar mais de um tipo, os nomes viram opções no topo.
Para trazer outro, toca-se em "+ Invocar" de novo. O bloco de quem invocou diz "Entrou em jogo: ..." até o fim da rodada. Tipo que só tem invocados
novos mostra "Age na rodada 4" no lugar da iniciativa.
O clique do toque que abre um painel nunca vale para o que apareceu debaixo do dedo (`dropStrayClick`).

**Iniciativa**: uma linha por herói, com duas caixas de número (a primeira marcada, é a que vale) e o botão "99" do descanso longo;
uma linha por tipo de monstro, com uma caixa.

**Revelação**: baú de vela acesa, número, uma frase e `HoldToReveal`. Depois de abrir: conteúdo em `HeroPanel` e o botão "Aplicar à campanha".
O baú abre junto com o botão: enquanto segura, treme, a tampa sobe e sai luz; soltar antes fecha. Depois, fica aberto e menor.
Mesma tela para classe, envelope e recompensa de cenário, trocando desenho e texto.

**Campanha**: cenário em andamento em destaque; personagens; prosperidade; reputação; compartilhar.
Engrenagem de configurações no topo, com ⋯ ao lado (renomear e apagar). Sem combate, o destaque mostra os cenários para jogar.
Prosperidade e reputação têm o mesmo desenho (`Tracks.tsx`): nome, valor em `accent` e lápis na primeira linha; uma régua de barras com a atual em `accent`; embaixo, o que
aquilo dá. São só para ler: o lápis mostra − e + de 60 px com o número no meio, e "Pronto" esconde de novo. Nada muda ao arrastar ou rolar a tela.
Prosperidade: nível no título, "4 de 6 marcas" à direita, régua de 1 a 9, sem velas. Reputação: régua com a diferença no preço da loja, de +5 a −5, e a frase diz com quanto
o preço cai. A régua não marca os números que abrem envelope.

**Campanhas**: a mais recente em destaque com "Abrir"; as outras em blocos `surface`; "Nova campanha" embaixo.
**Nova campanha**: nome do grupo e a lista de quem joga, até 4. Cada linha tem o símbolo da classe, a pessoa, o personagem com a classe e um lápis; tocar abre o painel
"Pessoa N": quem joga, nome do personagem, as classes em botões com símbolo (a que já é de outra pessoa fica apagada), "Pronto" e "Tirar do grupo". "Adicionar pessoa" abre o
painel vazio, e quem sair dele em branco não fica na lista. O botão diz quantos entram ("Criar com 3 personagens"). Quem ficou sem classe é citado acima dele e não entra. Tudo
pode ficar em branco: sem nome de personagem, vale o da classe.
**Campos de texto e escolhas**: um campo por linha, na largura toda, para caber nome comprido. Nunca a lista nativa do celular (`<select>`) nem controle de arrastar.

**Cenários da campanha**: grupos "Para jogar", "Vencidos" e "Bloqueados", com número, nome, de onde veio e uma seta. Bloqueado diz só
"Falta cumprir um requisito". Tocar abre um painel com o objetivo e "Começar combate"; no vencido, "Jogar no modo casual", que monta um combate avulso com ele.
Com um combate em andamento, o botão leva a ele. Quem só acompanha vê o objetivo, sem botão. Embaixo, fixo, "Liberar cenário pelo número": teclado e `HoldToReveal`, com "Desfazer" depois.

**Personagem**: nome, nível e barra de XP em destaque; vida, cartas na mão e ouro; "Cartas", com dois blocos iguais
(monte de cartas desenhado, nome e duas linhas): "Cartas da mão" e "Modificadores"; vantagens adicionais em velas; itens com "Ir à loja";
missão pessoal tracejada, com "Segure para ver"; sem missão, o mesmo bloco pede o número da carta, com "Desfazer" depois.

**De quem é a personagem**: no destaque, embaixo do XP, uma linha de 14 px com toque de 48 px: "É o seu personagem?" ou, marcada, o check e "Seu personagem". Tocar
de novo desfaz. Na própria, a missão vira "Sua missão pessoal", com um olho, e abre com um toque, sem aviso, também na ficha do combate. Fica só no aparelho.

Quando o XP chega ao próximo nível, o destaque ganha "Subir para o nível N" (nova vida máxima e uma carta nova; a vantagem se
marca depois). Subir de nível pede a carta e em seguida a vantagem. O que ficou para trás aparece em "Falta escolher", na ficha e nas cartas da mão. As velas das vantagens são as marcas de objetivo, 3 por vantagem. Abaixo da prosperidade, um bloco oferece ir ao nível dela.

**Baralho de modificadores** (na ficha, em "Cartas"): bloco "Modificadores" com o total de cartas, o número do jogador (1 a 4) e o
que mudou. Tocar abre a lista: cartas da classe com seus efeitos, depois as do baralho base, com "eram 5" em `accent` onde mudou. Sai sozinho das
vantagens marcadas; não se edita carta por carta. Ao marcar ou desmarcar uma vantagem, um bloco `ink` fixo no topo diz que cartas tirar e pôr no
baralho da mesa. Número de outro personagem ativo da campanha fica desligado, com o nome de quem usa. É só acompanhamento: não entra no combate.

**Loja** (de um personagem): ouro em destaque; um botão "Mostrar: todos os itens" que abre as opções por lugar do corpo; uma linha por item com nome, duas linhas do efeito e o preço com
a moeda, em `ink` quando dá para comprar. Senão, "Já tem", "faltam N" ou "sem cópias". Tocar abre a carta completa, a conta do preço e
"Comprar por N" ou "Vender por N". Depois, aviso com "Desfazer". Embaixo, sempre visível acima do menu, "Liberar item pelo número".

**Fim do cenário na campanha**: sem o menu inferior, botão principal fixo embaixo.
1. "Vitória": por herói, XP, bônus, ouro e o objetivo de batalha ("Não cumpriu", "1 marca", "2 marcas"). Botão "Ver recompensas".
2. "Recompensas": o que o cenário deu em destaque; "Na mesa" (envelopes, eventos); "Vocês escolhem"; os baús abertos no combate, com
   "Quem abriu?". "Aplicar à campanha" fica desligado e diz quantas escolhas faltam.
3. "Campanha atualizada": o que mudou, novos cenários e "Exportar backup". "Ir para a campanha" ou "Desfazer: ainda não terminou".

Derrota é uma tela só, sem bônus, recompensas nem marcas. Enquanto não aplicar, a campanha mostra "Aplicar à campanha" no destaque.

**Fim do combate avulso**: o resultado, e o botão principal é "Novo combate": por padrão nada vai para a campanha. Se foram personagens de campanha, um `Panel`
"Aplicar a uma campanha?" traz um botão por campanha, com quem recebe. Ele abre o fim da campanha acima, só com os personagens dela, com "Não aplicar" no topo. Se a campanha
já venceu o cenário ou ainda não pode jogá-lo, vale o modo casual: uma tela só, que diz o motivo, sem as recompensas do cenário. Depois, "Desfazer: não aplicar" devolve tudo.

**Backup** (em Configurações): data do último, "Exportar backup" e "Importar backup". A importação compara o arquivo com o aparelho antes de
"Substituir por este arquivo" e deixa "Desfazer a importação".

**Compartilhar**: antes, o que vai para a internet e o que fica no aparelho, com o nome de quem joga. Depois, papel do convite, código QR,
"Enviar convite", "Copiar", quem está na campanha e "Parar de compartilhar". Na campanha, um bloco mostra a vela verde "Ao vivo" ou "Sem internet".
**Convite**: nome da campanha, papel e nome da pessoa. "Entrar com convite" fica na lista de campanhas, para colar o link no app instalado.

**Acompanhando**: uma linha por turno (nome, iniciativa e condições; à direita a vida ou quantos monstros em jogo). Tocar abre os detalhes, sem
botões de alterar. Enquanto a mesa escolhe as cartas, mostra só quem já escolheu. A navegação fica visível, porque não há botão fixo.

**Concordar em encerrar**: em campanha compartilhada, depois que alguém que joga junto pede, um botão com contorno `ink` acima do botão fixo do combate: "Concordar em
encerrar", o resultado e quem pediu, com a contagem "1/3" à direita. Quem concordou vê o botão cheio e quem falta; tocar de novo retira. Quem criou a campanha tem
também "Encerrar agora, sem esperar". Para quem acompanha, fica acima do menu inferior.

**Itens que leva**: painel com caixas de marcar, aberto pela ficha ou ao começar o combate. O que não cabe fica desligado e diz por quê.
No combate, o painel do herói lista os itens levados.

**Baús da campanha**: grupos "Falta aplicar", "Abertos neste combate", "Fechados" e "Abertos", só com número e cenário. Aberto o baú, pergunta
quem abriu, mostra o que muda e só então "Aplicar à campanha".

**Eventos**: na campanha, um bloco leva à lista: "Evento de cidade" e "Evento de estrada" abrem o teclado do número; embaixo, "Falta aplicar",
"Vale no próximo cenário" e "Já resolvidos", só com número e opção. A carta é um bloco `ink` com `--radius-hero`, como a da mesa: tipo, número, texto e
as duas opções com contorno; a escolhida fica escura. Embaixo dela, "Quem está no grupo agora". No rodapé, `HoldToReveal` com a opção escolhida.
Depois, a carta diz "Vocês escolheram B", com o que valeu e por quê; o que não valeu da mesma opção fica recolhido, e da outra opção nada aparece. Seguem
"O que muda", as perguntas em blocos tracejados (quem paga, como dividir, quem fica com o item), "Fica guardado para o próximo cenário" e "Na mesa".
"Aplicar à campanha" espera as escolhas. Ao montar o combate, "Vale neste cenário" mostra o que ficou guardado, com a chave que já põe dano e condições nos heróis.

**Na cidade**: entre dois cenários, um bloco na campanha, abaixo do destaque, diz o que falta. A tela abre com o evento de cidade em destaque ("Digitar o
número da carta"); resolvido, vira uma linha com vela acesa. Depois "Doar ao santuário" (vela acesa quando alguém doou), "Loja" e "Subir de nível", com uma
linha por personagem. "Seguir para o próximo cenário" fica embaixo e vira o botão principal quando o evento está resolvido.

**Santuário**: uma vela por personagem, acesa por quem doou nesta visita, com "Doar 10" ou "Desfazer". Bloco `ink` com as Bênçãos que cada um põe no baralho.
O total diz que o que ele libera só aparece quando acontecer. "Acertar o total" serve para as doações de antes do app.

**Antes do próximo cenário** (ao montar o combate): evento de estrada em destaque, com "Pular". Cenário repetido ou vinculado ao anterior: só uma frase dizendo
que não há evento. Ler a carta volta para cá, com o mesmo cenário. As doações entram em "Vale neste cenário".

**Novo personagem**: três passos com barra de progresso: classe (só as reveladas), nome, jogador (um por linha) e nível (até a prosperidade), e o
número da carta de missão pessoal, sem mostrar o texto. O jogador se escolhe em botões com os nomes da campanha, mais "Outra pessoa"; "Já aposentou"
já vem contado e pode ser corrigido.

**Cartas da mão**: lista para marcar, por iniciativa, filtro "Todas / Na mão / Fora" e o contador fixo embaixo. O círculo escolhe; tocar no nome
abre a carta grande. O nível da carta (1 a 9 ou X) fica à direita do nome, aqui e na ficha do combate.

**Regras**: busca no topo e, embaixo, a lista dos 8 assuntos (nome e uma linha de apoio), no lugar dos botões da imagem. Digitar troca a
lista pelas regras encontradas; quando a busca bate com outro nome, a linha diz "Também: desarme". Sem resultado, oferece os assuntos.
A regra aberta tem o nome, os textos curtos, a tabela se houver, "Veja também" e a página do manual. Condição tem o símbolo à esquerda do nome, nas listas e
na regra aberta, que vem em bloco com a cor dela no jogo (`--color-cond-*`) e texto `on-cond` (`on-cond-light` em Ferimento, Abençoar e Fortalecer). Voltar cai no mesmo ponto da lista ou da busca.
No combate, o livro no topo abre as regras em painel alto por cima da luta, que continua como estava. Entre a busca e os assuntos, "Agora neste
combate": condições em jogo e em quem, dano da armadilha e quem faz descanso longo. O painel tem o próprio voltar; ✕ fecha tudo. A regra aberta
diz o que vale agora ("Agora com esta condição: Bruto"), e a tabela do nível marca a linha deste cenário. Tocar numa condição oferece "Ver a regra
completa". Quem só acompanha tem o mesmo painel; o descanso longo só aparece para essa pessoa depois que a rodada começa.

**Configurações, Compartilhar, Convite, Acompanhando**: como nas imagens. Comportamento em `CLAUDE.md` e `docs/compartilhamento.md`.

**Caixas e envelopes**: na campanha, um bloco diz quantos há "para abrir". A lista tem "Para abrir" e "Já abertos", com o símbolo da caixa ou a letra do
envelope num quadrado `ink`; o que ainda não pode ser aberto não aparece nem é contado. A tela de cada um mostra o lado de fora, por que abrir e o
`HoldToReveal`. Aberta a caixa: a classe em `HeroPanel` e "Na mesa". Aberto o envelope: o texto fica no papel, com atalhos para liberar item e cenário pelo
número. O que já estava aberto e o que só acrescenta eventos não revelam nada: "Já fizemos". "Desfazer: ainda não abrimos" em todos. "Abrimos outra caixa"
escolhe pelo símbolo.

**Aposentadoria**: chega-se pela cidade ou pela missão pessoal ("Missão cumprida: aposentar"). Bloco `ink` com a pergunta, painel com o que muda e
`HoldToReveal`. Depois: em destaque a caixa ou o envelope que a missão manda abrir (segue para "Caixas e envelopes"), "Na mesa", "Criar o próximo
personagem" e "Desfazer a aposentadoria". Os aposentados ficam no fim da lista de personagens.

## Movimento

Só em resposta a um toque ou mudança real: vela acende ou diminui (250 ms), número de vida troca (150 ms), `HoldToReveal` preenche e o baú abre com ele.
A chama não fica piscando. Com `prefers-reduced-motion`, a troca é imediata.

## Texto da interface

- Frases curtas, em voz ativa: "Abrimos a porta", "Encerrar turno do Bruto". O botão diz o que acontece.
- Os termos do jogo seguem o glossário de `docs/regras.md`.
- Tela vazia convida a agir: "Nenhum personagem ainda. Crie o primeiro." Erro diz o que houve e como resolver.

## Nome e ícone

O app se chama **Candlehaven**, igual embaixo do ícone (`short_name`). No topo das telas aparece o nome da campanha, não o do app.

Vela branca com chama âmbar e base lilás, sobre `#3D2C4C`. Os arquivos já estão prontos em `docs/icone/`; copie para `public/`:

| Arquivo | Uso |
|---|---|
| `icon.svg` | Favicon |
| `icon-192.png`, `icon-512.png` | Manifesto, `purpose: any` |
| `icon-maskable-512.png` | Manifesto, `purpose: maskable` |
| `apple-touch-icon.png` | Tela de início do iPhone |

No manifesto, `theme_color` e `background_color` são `#2A1D36`. O ícone não muda com a opção "Cor da vela".
