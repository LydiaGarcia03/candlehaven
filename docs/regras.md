# Regras do jogo (1ª edição)

Referência para `src/rules/` e para a consulta rápida do app. Toda tabela e fórmula daqui tem teste.

## Glossário

Termos do manual em português (Galápagos, terceira impressão). O app usa sempre estes. Para nomes e regras, o manual vale mais
que a fonte de dados (Gloomhaven Secretariat); depois dele, as fotos das cartas da caixa (Malandra e Bruto, completas);
por último, a fonte de dados. O PDF das cartas iniciais do Bruto é tradução de fã: não use. O ID é o nome usado em `src/data/gh/`.

| ID | No app | ID | No app |
|---|---|---|---|
| `poison` | Veneno | `fire` | Fogo |
| `wound` | Ferimento | `ice` | Gelo |
| `immobilize` | Imobilizar | `air` | Ar |
| `disarm` | Desarmar | `earth` | Terra |
| `stun` | Atordoar | `light` | Luz |
| `muddle` | Confundir | `dark` | Escuridão |
| `curse` | Maldição | elemento *strong* | Forte |
| `bless` | Bênção | elemento *waning* | Enfraquecendo |
| `invisible` | Invisível | elemento *inert* | Inerte |
| `strengthen` | Fortalecer | *perk* | Vantagem adicional |
| `shield` | Escudo | *personal quest* | Missão pessoal |
| `retaliate` | Retaliar | *battle goal* | Objetivo de batalha |
| `pierce` | Perfurar | *rolling modifier* | Modificador adicional |
| `push` / `pull` | Empurrar / Puxar | *enhancement* | Melhoria |
| *loot* | Saquear | *retirement* | Aposentadoria |
| `heal` | Curar | `jump` / `fly` | Salto / Voo |
| `target` | Adicionar alvo | `refreshItem` | Renovar item |

Nos atributos dos monstros, `target` 2 é "Alvos 2" (quantos o ataque atinge) e `range` dentro ou logo depois de `retaliate` é o alcance da retaliação.
`game.custom.advantage` é "Ataques com Vantagem" e `game.custom.disadvantage` é "Atacantes ganham Desvantagem".

Classes iniciais: Bruto (`brute`), Engenhoqueiro (`tinkerer`), Tecelã Arcana (`spellweaver`), Malandra (`scoundrel`),
Coração de Pedra (`cragheart`), Ladra de Mentes (`mindthief`). Monstros do cenário 1: Guarda Bandido (`bandit-guard`),
Arqueira Bandida (`bandit-archer`) e Ossos Vivos (`living-bones`).

- O `pt_BR.json` da fonte de dados usa outra tradução (por exemplo, "Sangramento" para `wound`). O glossário vence:
  fica em `src/content/glossary.ts` e substitui os rótulos na importação, inclusive dentro de textos de itens e cartas.
- Vantagens especiais: "Ignore efeitos negativos de itens" está no manual (pág. 44). "Ignore efeitos negativos de cenário" segue o
  mesmo modelo, a partir do código da fonte de dados.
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
- Limpeza: elementos forte → enfraquecendo → inerte; quem comprou "nulo" ou "2x" reembaralha o deck de modificadores.

**Descansos**
- Curto (na limpeza, com 2+ cartas descartadas): perde 1 carta descartada ao acaso e recupera as outras.
  Pode sofrer 1 de dano para sortear outra, uma vez.
- Longo (ocupa o turno): escolhe 1 descartada para perder, recupera as outras, Curar 2 em si e renova itens gastos.

**Exaustão**: PV abaixo de 1, ou sem 2 cartas para jogar e sem poder descansar. Todos exaustos: cenário perdido.

**Condições**
- Veneno: ataques contra a figura têm +1. Uma cura remove o veneno em vez de recuperar PV.
- Ferimento: 1 de dano no início de cada turno. Uma cura remove, e ainda recupera PV (se não houver veneno).
- Imobilizar (não se move), Desarmar (não ataca), Atordoar (não age nem usa itens; só pode fazer descanso longo),
  Confundir (desvantagem nos ataques), Invisível (inimigos não podem mirar), Fortalecer (vantagem nos ataques): terminam no fim do próximo turno da figura.
  Não se acumulam; reaplicar renova a duração. O app deve controlar esse prazo, inclusive se aplicada no próprio turno.
- Maldição e Bênção: carta nula ou 2x embaralhada no deck de modificadores; sai do deck quando comprada.
  Há 10 cartas de Maldição para os monstros e outras 10 para todos os personagens juntos (manual, pág. 23).

**Elementos**: o elemento criado vira forte no fim do turno. Não dá para criar e consumir o mesmo no mesmo turno.

**Deck de modificadores padrão (20 cartas)**: seis +0, cinco +1, cinco −1, um +2, um −2, um nulo, um 2x.
O ícone 1, 2, 3 ou 4 impresso nas cartas diz de qual baralho base elas são: um por jogador (manual, pág. 11). As cartas que a classe
põe pelas vantagens adicionais têm o símbolo dela e ficam no baralho; as de item ou de efeito de cenário saem no fim do cenário.
Em aberto: se "Ignore efeitos negativos de itens" evita as cartas −1 dos itens. O manual não diz; o app mostra as cartas e deixa a mesa decidir.
Vantagem: compra 2 e usa a melhor. Desvantagem: compra 2 e usa a pior. As duas juntas se anulam.
Modificadores adicionais (*rolling*): compre outra até sair uma carta comum e some todas. Com vantagem, some o adicional à outra carta;
se as duas forem adicionais, siga comprando e some tudo. Com desvantagem, ignore os adicionais e use só a última carta comum.

**Ataque** (pesquisado: manual, FAQ e respostas do autor do jogo)
- Cada alvo é resolvido separadamente, com a própria carta de modificador e a própria defesa. Um bônus para a ação inteira vale para todos os alvos.
- Ordem, para cada alvo:
  1. Valor do ataque: o da carta (ou dos atributos do monstro) mais os bônus de quem ataca (cartas ativas, itens) e +1 se o alvo estiver com Veneno.
  2. Modificador: soma o número da carta. 2x e Bênção dobram o valor; Nulo e Maldição zeram o dano.
     O 2x dobra o valor já com os bônus do passo 1 (ataque 3 + 2 de bônus, com 2x, = 10).
     Com modificadores adicionais, soma tudo. Se no mesmo passo houver soma e 2x, quem joga escolhe a ordem; o app soma antes de dobrar,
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

- Para monstros e invocações, porta fechada é parede. A invocação não faz o saque do fim do turno, e as mortes que causa contam
  para quem a invocou (manual, págs. 14, 26 e 27).

**Turno do personagem** (manual, págs. 17, 18, 25 e 28)
- Ação de cima de uma carta e de baixo da outra, em qualquer ordem. Qualquer carta serve como Ataque 2 (cima) ou Mover 2 (baixo), e então vai para o descarte.
- Pode deixar de fazer partes da ação, menos as que prejudicam a própria figura ou aliados.
- Itens: quantos quiser, a qualquer momento que a carta permita. Se mudar um ataque, antes de comprar o modificador.
- Bônus da rodada ficam até o fim dela; persistentes, até gastar os espaços marcados ou o cenário acabar.
- Dano de qualquer fonte: o personagem pode perder 1 carta da mão ou 2 do descarte e não sofrer nada dele. Os outros efeitos valem.
  As 2 cartas escolhidas para a rodada não servem antes de jogadas.

**Movimento e terreno** (manual, págs. 14, 19 e 22)
- Passa por aliados; não passa por inimigos, obstáculos nem paredes; não termina no hexágono de outra figura.
- Salto ignora figuras e terreno, menos no último hexágono. Voo ignora também no último, mas não termina onde há figura.
- Terreno difícil gasta 2 de movimento por hexágono, exceto em Salto, Voo e movimento forçado.
- Armadilha dispara ao entrar, inclusive empurrado, e sai do mapa. Terreno perigoso fica; só entrar nele causa dano.
- Empurrar e Puxar: cada hexágono afasta ou aproxima; o alvo passa pelos aliados dele, não pelos inimigos.
- Porta: ao entrar nela, a sala é revelada na hora. Os tipos de monstro sem carta compram uma. No fim do turno de quem abriu, agem os
  monstros da sala com iniciativa menor que a dele. Se faltarem peças, entram primeiro os mais próximos. Exaustos contam no nº de jogadores.

**Alcance** (manual, págs. 19 a 21)
- Linha de visão: reta de um canto ao outro sem tocar parede. Só parede bloqueia. Vale para ataques e habilidades com alcance.
- Ataque à distância contra inimigo vizinho tem Desvantagem.
- Cada alvo é um ataque separado. Ninguém é alvo duas vezes da mesma habilidade. Adicionar alvo: mais um, com os mesmos efeitos.

**Monstros** (manual, págs. 29 a 32)
- Foco: quem ele alcança andando menos; depois o mais próximo; depois a menor iniciativa. Descanso longo é o último. Sem Ataque na
  carta, foca como corpo a corpo. Figura Invisível conta como obstáculo.
- Movimento: o mínimo para atacar o foco e o máximo de outros alvos. À distância, perder a Desvantagem vem antes de atingir mais alvos.
- Armadilha e terreno perigoso são obstáculos, a não ser que sejam o único caminho.
- Curam a si ou ao aliado que perdeu mais vida.
- Monstro invocado (pág. 31) entra vizinho a quem o invocou, o mais perto possível de um inimigo, e se comporta como os outros do tipo. Não age na
  rodada em que entra nem deixa moeda. Sem hexágono livre ou sem miniatura, a invocação falha. Carta de monstro comum invoca um; chefe pode invocar dois.
- Monstro trazido por regra do cenário (pág. 34) não é invocado: já age na rodada em que aparece, como numa sala recém-aberta. Se aparecer no fim da
  rodada, age na seguinte. Também não deixa moeda.
- Só saqueiam moedas, e só com a ação; elas se perdem. Bônus da carta valem do turno do monstro até o fim da rodada.
- Opções iguais: os jogadores decidem. Chefe não é normal nem elite.

**Saque e XP** (manual, págs. 20 e 27)
- Saquear X pega moedas e baús a até X hexágonos, com linha de visão. No fim do turno, o personagem pega o que está no seu hexágono (obrigatório).
- XP vem das ações, não de matar monstros.

**Fim do cenário**: cumprida a condição de vitória ou derrota, joga-se o resto da rodada antes de encerrar (manual, pág. 33).
Com todos os heróis fora (exaustos ou com 0 de vida) e monstros em jogo, o app encerra com derrota ao passar o turno do último deles: no resto da
rodada só agiriam monstros sem alvo. Sem monstros em jogo, o objetivo pode ter sido cumprido: quem decide é a mesa.
Quando o objetivo só pede para matar inimigos e não sobra nenhum em jogo, o app avisa, e o último turno da rodada encerra com vitória:
- "Matem todos os inimigos": conta também quem está atrás de porta fechada, então todas as salas precisam estar abertas. O manual não diz
  isso com todas as letras: é dedução nossa, porque outros objetivos falam em "inimigos revelados".
- "Matem o chefe e todos os inimigos revelados": porta fechada não segura a vitória, mas a sala do chefe precisa ter sido aberta.
- Baú fechado não segura a vitória, a não ser que o objetivo peça. Objetivo que pede mais alguma coisa, que a mesa mudou ou que falta no app:
  quem decide é a mesa. Monstro trazido por regra do cenário fica só na mesa: por isso dá para encerrar só a rodada.
XP e ouro obtidos ficam, mesmo na derrota. XP bônus, recompensas e marcas de objetivo de batalha,
só na vitória. Moedas não coletadas são perdidas.
- Herói exausto também recebe tudo se o grupo vencer: XP, ouro, recompensas e objetivo de batalha (pesquisado: Dized).
- Ouro e XP de recompensa são para cada personagem, a menos que ela diga que é do grupo. Item de recompensa: o grupo decide quem
  fica; se a pessoa já tem, ou não sobrou cópia, vale a venda na hora, como nos baús.
- Perder prosperidade nunca baixa o nível: as marcas param no mínimo do nível atual (pesquisado: Dized).
- **Modo campanha e modo casual** (manual, pág. 34). No modo campanha só se joga cenário liberado, com os requisitos cumpridos e ainda
  não vencido. Qualquer outro caso é modo casual: valem XP, ouro, baús, objetivos de batalha e progresso da missão pessoal, mas não o texto
  final do cenário nem as recompensas dele. No app, combate avulso é o modo casual. Se a mesa aplicar o avulso a uma campanha que
  poderia jogar o cenário, ele vale por inteiro, como no modo campanha.
- Visita nova à cidade só vem depois de cenário no modo campanha, vencido ou não (manual, pág. 42). Cenário no modo casual não abre visita.
- Conquista global com tipo ("Tipo: nome"): só uma de cada tipo; a nova substitui a antiga. Sem tipo, pode se repetir, e há
  requisito que pede mais de uma (pesquisado: Dized). Vale a ordem das vitórias.

**Evolução**
- XP total por nível, do 2 ao 9: 45, 95, 150, 210, 275, 345, 420, 500. Só se sobe de nível na cidade.
- Cada nível dá 1 carta, 1 vantagem adicional e mais PV máximo. O tamanho da mão não muda.
- 3 marcas = 1 vantagem adicional, até 6 por esse caminho.
- Só uma cópia de cada classe joga em um cenário (manual, pág. 6): o cadastro do grupo oferece cada classe a uma pessoa só.
- Personagem novo pode começar em qualquer nível até a prosperidade, com ouro = 15 × (nível + 1).
- Subir de nível (pesquisado: manual): só na cidade, ao atingir o XP total do nível. O XP não zera. A carta nova é da classe,
  de nível igual ou menor que o novo nível. Vantagem com várias caixas pode ser marcada várias vezes, uma caixa por vantagem.
- Começar acima do nível 1 (pesquisado: manual): passa por cada subida em ordem, do 2 até o nível escolhido (uma carta e uma
  vantagem por nível), e começa com o XP mínimo do nível.
- Prosperidade subiu (pesquisado: manual): personagem com nível abaixo da prosperidade pode subir na hora até ela, seguindo cada
  subida em ordem, e o XP passa ao mínimo do novo nível (se já tiver mais, o app mantém: o ajuste só sobe o XP).
- Limites (pesquisado: manual): o XP nunca fica abaixo do mínimo do nível atual, o ouro nunca fica negativo, e não se perde uma
  marca de objetivo de batalha que custaria uma vantagem já ganha.
- Missão pessoal (pesquisado: manual): o personagem novo compra 2 cartas de missão, fica com 1 e devolve a outra ao baralho.
  Sem cartas no baralho, fica sem missão.
- Aposentadoria (manual, págs. 48 e 49): ao cumprir a missão pessoal, na cidade; antes dá para fazer o resto da visita, mas não jogar outro
  cenário. Itens voltam à loja, ouro se perde, prosperidade +1, e os próximos personagens do jogador começam com 1 vantagem adicional extra
  (cumulativo). Quem controla dois personagens ao mesmo tempo conta cada linha como um jogador. A missão sempre abre uma caixa ou envelope.
  Na primeira vez que a classe se aposenta, entram os eventos de cidade e de estrada com o número dela (`retireEvent` nos dados).
  Quem não tem missão pessoal nunca se aposenta.

**Cidade** (manual, págs. 41, 42 e 45): uma visita nova pode começar depois de cada cenário jogado no modo campanha, com vitória ou derrota.
Doação de 10 de ouro, uma vez por visita e por personagem, põe 2 cartas de Bênção no deck para o próximo cenário.
- O total de doações abre um envelope (ver "Caixas e envelopes").
- Dedução nossa: se quem doou não for ao próximo cenário, as Bênçãos esperam o próximo em que for.
- Os vínculos entre cenários vêm dos dados (`links`) e valem nos dois sentidos. Vínculo com Gloomhaven e modo casual não estão lá: a mesa pula.
Reputação vai de −20 a +20 e altera preços: ±3 a 6 = 1 de ouro; ±7 a 10 = 2; ±11 a 14 = 3; ±15 a 18 = 4; ±19 a 20 = 5
(positiva dá desconto, negativa encarece).
Marcas totais para prosperidade do 2 ao 9: 4, 9, 15, 22, 30, 39, 50, 64. Vender item: metade do preço, arredondada para baixo.

**Caixas e envelopes** (manual, págs. 38, 48 e 49)
- Abrem por recompensa de cenário, missão pessoal, doações, reputação ou conquistas. As condições da pág. 49 estão em `src/rules/openings.ts`; só mostrar ao atingir.
- Classe liberada: os eventos de cidade e de estrada com o número dela (`unlockEvent` nos dados) entram nos baralhos.
- Mandaram abrir o que já estava aberto: no lugar, 1 projeto de item e 1 cenário secundário ao acaso. Baralho que acabou não dá nada.
- O texto dos envelopes não está nos dados: fica no papel.

**Eventos** (manual, págs. 39, 41 e 42)
- Os baralhos começam com os eventos 01 a 30 de cada tipo. Carta acrescentada: embaralhe. Carta devolvida: vai ao fundo, sem embaralhar.
- Estrada: 1 evento depois de um cenário e antes de começar outro. Não há se for repetir o mesmo cenário, se o novo for vinculado ao
  anterior ou a Gloomhaven, ou no modo casual. Cidade: 1 evento, uma vez por visita.
- Leiam só a frente, escolham juntos uma opção e então leiam o resultado, que não pode mais mudar.
- A opção se lê de cima para baixo, resolvendo todo resultado que se aplica: classe (basta um personagem do grupo), faixa de reputação,
  ouro coletivo (se o grupo tem a quantia, ela é perdida) ou nenhuma condição. "Caso contrário" vale se nenhum anterior valeu.
- "Coletivo" se divide no grupo; "cada" vale para cada personagem. Quem não tem o bastante perde o que tiver, dentro dos limites da Evolução.
- "Item": uma cópia, para um dos personagens. "Tipo de item" (projeto): todas as cópias vão para a loja.
- Dedução nossa: um resultado sem condição não impede o "caso contrário" que vem depois (senão ele nunca valeria).
- Dedução nossa: a reputação de cada resultado é a do começo dele, já com o que os resultados anteriores mudaram.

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
objetivo, ganha as marcas da carta. Sobra de marcas conta para a próxima vantagem.
