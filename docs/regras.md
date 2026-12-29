# Regras do jogo (1ª edição)

Referência para `src/rules/` e para a consulta rápida do app. Toda tabela e fórmula daqui tem teste.

## Glossário

Termos do manual em português, os mesmos da nossa caixa. O app usa sempre estes. O ID é o nome usado em `src/data/gh/`.

| ID | No app | ID | No app |
|---|---|---|---|
| `poison` | Veneno | `fire` | Fogo |
| `wound` | Ferimento | `ice` | Água |
| `immobilize` | Imobilizar | `air` | Ar |
| `disarm` | Desarme | `earth` | Terra |
| `stun` | Atordoar | `light` | Luz |
| `muddle` | Confusão | `dark` | Trevas |
| `curse` | Amaldiçoado | elemento *strong* | Forte |
| `bless` | Abençoado | elemento *waning* | Diminuindo |
| `invisible` | Invisível | elemento *inert* | Inerte |
| `strengthen` | Fortalecimento | *perk* | Privilégio |
| `shield` | Escudo | *personal quest* | Missão pessoal |
| `retaliate` | Retaliação | *battle goal* | Objetivo de batalha |
| `pierce` | Perfurar | *rolling modifier* | Modificador de rolagem |
| `push` / `pull` | Empurrar / Puxar | *enhancement* | Aprimoramento |
| *loot* | Saquear | *retirement* | Aposentadoria |

Classes iniciais: Bruto (`brute`), Engenhoqueiro (`tinkerer`), Tece-Mágicas (`spellweaver`), Malandra (`scoundrel`),
Alma Estilhaçado (`cragheart`), Ladrão Mental (`mindthief`). Monstro do cenário 1: Bandido Guardião (`bandit-guard`).

- O `pt_BR.json` da fonte de dados usa outra tradução (por exemplo, "Sangramento" para `wound`). O glossário vence:
  fica em `src/content/glossary.ts` e substitui os rótulos na importação, inclusive dentro de textos de itens e cartas.
- Nomes de monstros, itens e classes também podem divergir da caixa. Quando eu apontar um, corrija em `src/data/overrides.json`.

## Regras

**Nível do cenário**: média dos níveis dos personagens ÷ 2, arredondada para cima.
Fácil −1, difícil +1, muito difícil +2. Entre 0 e 7. Solo: +1 só no nível dos monstros e no dano de armadilha.

| Nível | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| Ouro por moeda | 2 | 2 | 3 | 3 | 4 | 4 | 5 | 6 |
| Dano de armadilha | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| XP bônus (vitória) | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 |

Terreno perigoso: metade do dano de armadilha, arredondada para baixo.

**Rodada**: escolher 2 cartas ou descanso longo → revelar iniciativa → turnos, da menor para a maior → limpeza.
- Descanso longo tem iniciativa 99. Empate entre herói e monstro: herói primeiro. Entre heróis: compara a segunda carta;
  se persistir, os jogadores decidem. Entre tipos de monstro: os jogadores decidem.
- Monstros do mesmo tipo agem juntos: elites primeiro, depois normais, em ordem de número.
- Limpeza: elementos forte → diminuindo → inerte; quem comprou "nulo" ou "2x" reembaralha o deck de modificadores.

**Descansos**
- Curto (na limpeza, com 2+ cartas descartadas): perde 1 carta descartada ao acaso e recupera as outras.
  Pode sofrer 1 de dano para sortear outra, uma vez.
- Longo (ocupa o turno): escolhe 1 descartada para perder, recupera as outras, Cura 2 em si e recupera itens gastos.

**Exaustão**: PV abaixo de 1, ou sem 2 cartas para jogar e sem poder descansar. Todos exaustos: cenário perdido.

**Condições**
- Veneno: ataques contra a figura têm +1. Uma cura remove o veneno em vez de recuperar PV.
- Ferimento: 1 de dano no início de cada turno. Uma cura remove, e ainda recupera PV (se não houver veneno).
- Imobilizar (não se move), Desarme (não ataca), Atordoar (não age nem usa itens; só pode fazer descanso longo),
  Confusão (desvantagem nos ataques), Invisível (inimigos não podem mirar), Fortalecimento (vantagem nos ataques): terminam no fim do próximo turno da figura.
  Não se acumulam; reaplicar renova a duração. O app deve controlar esse prazo, inclusive se aplicada no próprio turno.
- Amaldiçoado e Abençoado: carta nula ou 2x embaralhada no deck de modificadores; sai do deck quando comprada.
  No máximo 10 cartas de maldição no deck dos monstros e 10 em cada deck de personagem.

**Elementos**: o elemento criado vira forte no fim do turno. Não dá para criar e consumir o mesmo no mesmo turno.

**Deck de modificadores padrão (20 cartas)**: seis +0, cinco +1, cinco −1, um +2, um −2, um nulo, um 2x.
Vantagem: compra 2 e usa a melhor. Desvantagem: compra 2 e usa a pior. As duas juntas se anulam.
Modificadores de rolagem: compre outra até sair uma sem rolagem e some todas. Com vantagem, some o de rolagem à outra carta; se as duas
forem de rolagem, siga comprando e some tudo. Com desvantagem, ignore os de rolagem e use só a última sem rolagem.

**Ataque** (pesquisado: manual, FAQ e respostas do autor do jogo)
- Cada alvo é resolvido separadamente, com a própria carta de modificador e a própria defesa. Um bônus para a ação inteira vale para todos os alvos.
- Ordem, para cada alvo:
  1. Valor do ataque: o da carta (ou dos atributos do monstro) mais os bônus de quem ataca (cartas ativas, itens) e +1 se o alvo estiver com Veneno.
  2. Modificador: soma o número da carta. 2x e Abençoado dobram o valor; Nulo e Amaldiçoado zeram o dano.
     O 2x dobra o valor já com os bônus do passo 1 (ataque 3 + 2 de bônus, com 2x, = 10).
     Com cartas de rolagem, soma tudo. Se no mesmo passo houver soma e 2x, quem joga escolhe a ordem; o app soma antes de dobrar,
     que é o melhor para quem ataca. Para ataques de monstros as fontes não dizem quem escolhe: o app usa a mesma ordem.
  3. Defesa: subtrai o Escudo do alvo (vários escudos se somam). Perfurar X ignora até X de escudo, só neste ataque; o que sobrar de Perfurar não vira dano.
     O dano nunca fica abaixo de 0.
  4. Aplica o dano. Depois, nos alvos que sobreviveram, os efeitos do ataque (Empurrar, Puxar, condições), mesmo com 0 de dano ou Nulo.
  5. Retaliação: depois de cada ataque, mesmo com 0 de dano, se quem atacou estiver adjacente (ou dentro do alcance indicado na retaliação)
     e o alvo tiver sobrevivido. Várias retaliações se somam. Retaliação não é ataque: o escudo não reduz, e atinge mesmo quem está Invisível.
- Com vantagem ou desvantagem, compare o resultado real das duas cartas: com vantagem, 2x vence Nulo; com desvantagem, vale o Nulo.
  Em empate ou dúvida, vale a primeira carta comprada.
- Escudo não reduz dano de armadilha, de retaliação, de Ferimento nem outro dano que não seja de ataque.
- Ferimento causa o dano no início do turno, antes da cura do descanso longo.

**Invocações** (pesquisado: manual e FAQ)
- A invocação tem vida e atributos da própria carta. Age logo antes de quem a invocou, na mesma iniciativa, separada do turno dele;
  com várias, na ordem em que foram invocadas.
- Não age na rodada em que foi invocada.
- Segue as regras automáticas de movimento dos monstros e ataca com o deck de modificadores de quem a invocou.
- Continua agindo quando quem a invocou faz descanso longo: age logo antes da iniciativa 99.
- Sai do mapa ao chegar a 0 de vida, quando a carta que a criou sai da área ativa, e quando quem a invocou fica exausto.
- Empate de foco dos monstros: a invocação é escolhida antes de quem a invocou.

**Fim do cenário**: XP e ouro obtidos ficam, mesmo na derrota. XP bônus, recompensas e marcas de objetivo de batalha,
só na vitória. Moedas não coletadas são perdidas.
- Herói exausto também recebe tudo se o grupo vencer: XP, ouro, recompensas e objetivo de batalha (pesquisado: Dized).
- Ouro e XP de recompensa são para cada personagem, a menos que ela diga que é do grupo. Item de recompensa: o grupo decide quem
  fica; se a pessoa já tem, ou não sobrou cópia, vale a venda na hora, como nos baús.
- Perder prosperidade nunca baixa o nível: as marcas param no mínimo do nível atual (pesquisado: Dized).
- Conquista global com tipo ("Tipo: nome"): só uma de cada tipo; a nova substitui a antiga. Sem tipo, pode se repetir, e há
  requisito que pede mais de uma (pesquisado: Dized). Vale a ordem das vitórias.

**Evolução**
- XP total por nível, do 2 ao 9: 45, 95, 150, 210, 275, 345, 420, 500. Só se sobe de nível na cidade.
- Cada nível dá 1 carta, 1 privilégio e mais PV máximo. O tamanho da mão não muda.
- 3 marcas = 1 privilégio, até 6 por esse caminho.
- Personagem novo pode começar em qualquer nível até a prosperidade, com ouro = 15 × (nível + 1).
- Subir de nível (pesquisado: manual): só na cidade, ao atingir o XP total do nível. O XP não zera. A carta nova é da classe,
  de nível igual ou menor que o novo nível. Privilégio com várias caixas pode ser marcado várias vezes, uma caixa por privilégio.
- Começar acima do nível 1 (pesquisado: manual): passa por cada subida em ordem, do 2 até o nível escolhido (uma carta e um
  privilégio por nível), e começa com o XP mínimo do nível.
- Prosperidade subiu (pesquisado: manual): personagem com nível abaixo da prosperidade pode subir na hora até ela, seguindo cada
  subida em ordem, e o XP passa ao mínimo do novo nível (se já tiver mais, o app mantém: o ajuste só sobe o XP).
- Limites (pesquisado: manual): o XP nunca fica abaixo do mínimo do nível atual, o ouro nunca fica negativo, e não se perde uma
  marca de objetivo de batalha que custaria um privilégio já ganho.
- Missão pessoal (pesquisado: manual): o personagem novo compra 2 cartas de missão, fica com 1 e devolve a outra ao baralho.
  Sem cartas no baralho, fica sem missão.
- Aposentadoria: ao cumprir a missão pessoal. Itens voltam à loja, ouro se perde, prosperidade +1, e os próximos
  personagens do jogador começam com 1 privilégio extra (cumulativo).

**Cidade**: doação de 10 de ouro, uma vez por visita e por personagem, põe 2 cartas de Abençoado no deck para o próximo cenário.
Reputação vai de −20 a +20 e altera preços: ±3 a 6 = 1 de ouro; ±7 a 10 = 2; ±11 a 14 = 3; ±15 a 18 = 4; ±19 a 20 = 5
(positiva dá desconto, negativa encarece).
Marcas totais para prosperidade do 2 ao 9: 4, 9, 15, 22, 30, 39, 50, 64. Vender item: metade do preço, arredondada para baixo.

**Itens** (pesquisado: manual)
- A loja começa com os itens da prosperidade 1. Cada nível de prosperidade libera os seus (vem dos dados: `unlockProsperity`).
  Os demais entram por projeto de item, baú ou outra recompensa. Item de personagem aposentado volta à loja.
- Comprar e vender só na cidade. Um personagem não pode ter duas cópias do mesmo item. Não se troca ouro nem item entre jogadores.
- Itens equipados: 1 de cabeça, 1 de corpo, 1 de pernas, até 2 de uma mão ou 1 de duas mãos, e itens pequenos até a metade
  do nível, arredondada para cima.
- Antes de cada cenário, o jogador escolhe quais dos seus itens leva, dentro desses limites. A escolha não muda durante o cenário
  (pesquisado: Dized). Só item equipado põe as suas cartas −1 no baralho. Entre cenários, todos os itens se renovam.
- Item achado em baú só pode ser equipado a partir do próximo cenário (pesquisado: fontes secundárias, sem o texto do manual).
- Item de baú que a pessoa já tem: ela recebe na hora o valor de venda e a cópia vai para a loja. Vale o mesmo quando não sobrou cópia.
  Não passa para outro jogador (pesquisado: FAQ oficial e Dized).
- Projeto de item: todas as cópias entram na loja. Projeto aleatório: compra-se 1 carta do baralho de projetos; se acabou, não há
  efeito (pesquisado: Dized). Item achado em baú traz só aquela cópia.

**Baús**: ouro, XP, marca e item vão para quem abriu. Dano e condição valem só no combate. A recompensa `battleGoal` dos dados é
lida como marcas de objetivo de batalha (dedução nossa, a confirmar).

**Objetivo de batalha** (pesquisado: manual): cada personagem recebe 2 cartas e fica com 1, em segredo. Só na vitória, cumprido o
objetivo, ganha as marcas da carta. Sobra de marcas conta para o próximo privilégio.
