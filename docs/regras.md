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

Classes iniciais: Bruto (`brute`), Engenhoqueiro (`tinkerer`), Tece-Mágicas (`spellweaver`), Arruaceira (`scoundrel`),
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

**Fim do cenário**: XP e ouro obtidos ficam, mesmo na derrota. XP bônus, recompensas e marcas de objetivo de batalha,
só na vitória. Moedas não coletadas são perdidas.

**Evolução**
- XP total por nível, do 2 ao 9: 45, 95, 150, 210, 275, 345, 420, 500. Só se sobe de nível na cidade.
- Cada nível dá 1 carta, 1 privilégio e mais PV máximo. O tamanho da mão não muda.
- 3 marcas = 1 privilégio, até 6 por esse caminho.
- Personagem novo pode começar em qualquer nível até a prosperidade, com ouro = 15 × (nível + 1).
- Aposentadoria: ao cumprir a missão pessoal. Itens voltam à loja, ouro se perde, prosperidade +1, e os próximos
  personagens do jogador começam com 1 privilégio extra (cumulativo).

**Cidade**: doação de 10 de ouro, uma vez por visita e por personagem, põe 2 cartas de Abençoado no deck para o próximo cenário.
Reputação vai de −20 a +20 e altera preços: ±3 a 6 = 1 de ouro; ±7 a 10 = 2; ±11 a 14 = 3; ±15 a 18 = 4; ±19 a 20 = 5
(positiva dá desconto, negativa encarece).
Marcas totais para prosperidade do 2 ao 9: 4, 9, 15, 22, 30, 39, 50, 64. Vender item: metade do preço, arredondada para baixo.
