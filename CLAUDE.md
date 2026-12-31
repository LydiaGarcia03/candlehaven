# Candlehaven

PWA para acompanhar campanhas e combates de Gloomhaven (1ª edição) no celular, durante a partida.
Uso pessoal, sem fins lucrativos, hospedada no GitHub Pages. O nome do app fica em `src/config/app.ts` (`APP_NAME`). Usa as regras e os dados reais do jogo
e revela cada informação só quando ela é descoberta na mesa. Mapa, miniaturas e livro de cenários continuam físicos.

## Como trabalhar comigo

- Converse em português do Brasil. Interface em pt-BR; código, tipos e nomes de arquivo em inglês.
- Trabalhe em uma fase do roteiro por vez. Antes de cada fase, mostre um plano curto e espere meu ok.
- Uma tarefa só está pronta quando `npm run check` passa.
- Antes de criar ou mudar uma tela, leia `docs/design.md` e abra a imagem dela em `docs/telas/`. Antes de mexer em regra ou termo do
  jogo, leia `docs/regras.md`. Antes de mexer em `src/sync/`, leia `docs/compartilhamento.md`.
- Regra ou dado do jogo vem de `docs/regras.md` ou de `src/data/gh/`. Se não estiver em nenhum dos dois, pergunte; não preencha de memória.
  Se discordarem, vale o manual em português, já resumido em `docs/regras.md`.
- Não adicione dependências fora da stack sem me perguntar e explicar o motivo.
- Ao terminar uma fase, marque-a no roteiro e diga o que devo testar no celular.
- O `README.md` é em inglês e é lido por recrutadores. Ao terminar uma fase, atualize nele o status, o roadmap, os comandos e as imagens.
  Nunca descreva como pronto o que ainda não existe, nem mostre conteúdo do jogo que seja spoiler.

## Revelar só o que já foi descoberto (regra mais importante)

O app conhece o jogo inteiro. Mecânicas, regras e tudo o que já está em jogo aparecem completos, sem censura.
O que ainda não foi descoberto fica bloqueado até eu informar que aconteceu.

Exemplo: o cenário tem o baú 67. O app mostra "Baú 67, fechado". Só depois que eu toco em "Abrimos este baú"
ele mostra o conteúdo e oferece aplicar a recompensa.

| Conteúdo | Antes | O que revela | Depois |
|---|---|---|---|
| Baú | Número, "fechado" | "Abrimos este baú" | Conteúdo e botão para aplicar |
| Cenário | Não aparece na lista | Liberado por outro cenário, baú, evento ou manualmente pelo número | Nome, local, regras especiais e todas as salas, com os monstros de cada uma |
| Recompensa de cenário | "Há recompensa" | Marcar vitória | Recompensas, conquistas e cenários liberados |
| Monstro e chefe | Não aparece | Estar em um cenário liberado | Atributos, ataques e habilidades completos |
| Classe bloqueada | Só o símbolo da caixa | "Abrimos a caixa" | Nome, atributos, cartas, vantagens adicionais |
| Item | Não aparece | Prosperidade, projeto de item ou baú | Carta completa na loja |
| Missão pessoal | Só o dono vê, com toque para mostrar | Cumprir a missão | O que ela libera |
| Evento | Número da carta e as opções | Escolher a opção | Resultado |
| Envelope, conquista | Não aparece | Atingir a condição ou "Abrimos" | Conteúdo |

- As 6 classes iniciais, os itens da prosperidade atual, o cenário 1 e as regras gerais começam revelados.
- Salas não são segredo: montamos o mapa olhando o livro de cenários. Com o cenário liberado, mostre todas as salas e os
  monstros para o nº de jogadores. "Abrimos a porta" é só uma ação de combate, de um toque: põe os monstros daquela sala em jogo.
- Revelar não tem volta para quem leu: use "segure para revelar", nunca um toque simples. Permita desfazer o registro.
- Busca, contadores, mensagens de erro e telas vazias também não vazam nada ("faltam 3 classes", "item bloqueado: X").
- Efeitos em cadeia são automáticos: vencer um cenário libera os seguintes; subir a prosperidade libera itens.
- Em combate avulso (o "modo casual" do manual), as revelações valem só para aquela partida e não alteram a campanha, a não ser que a mesa
  aplique no fim. Cenário já vencido dá de novo só XP, ouro, marcas e baús, nunca as recompensas dele.
- **No chat vale a mesma regra.** Eu também jogo: explique mecânicas à vontade, mas não cite nomes ou conteúdo
  ainda não descobertos em mensagens, planos, commits ou resumos. Use números ou IDs ("baú 67", "cenário 12").
- Não imprima arquivos de `src/data/gh/` no terminal. Para inspecionar, mostre chaves, tipos e contagens.
- Testes usam só conteúdo inicial (cenário 1, classes iniciais) ou dados inventados.

## Dados do jogo

Fonte: repositório `Lurkars/gloomhavensecretariat`, pasta `data/gh/`, commit
`6806ccf9647efa49871504e159c3a1a54d007bd2`.

- `scripts/import-data.mjs` lê um clone local desse commit e gera `src/data/gh/`. Nunca edite os arquivos gerados à mão;
  correções vão em `src/data/overrides.json`, com um comentário do motivo no commit.
- Usar: `character/` (com `deck/`), `monster/` (com `deck/`), `scenarios/`, `sections/`, `items.json`, `treasures.json`,
  `personal-quests.json`, `battle-goals.json`, `events.json`, `base.json`, `campaign.json`.
- Textos em `label/`, `label/spoiler/` e `label/events/`: use `pt_BR.json` e, se faltar a chave, `en.json`.
  O glossário de `docs/regras.md` vence essa tradução. Os textos têm marcações como `%game.damage:1%`; crie um componente que as interprete.
- O script valida tudo com Zod e falha se uma referência não existir (baú, item, monstro ou cenário).
- O objetivo do cenário não está no Secretariat: vem do livro de cenários em português, em `src/data/goals.json`, e a mesa pode modificá-lo
  durante o combate. Falta o do cenário 81, que a mesa escreve.
- Copie dados e imagens, não o código do Secretariat (que é em Angular).

## Licença e créditos

- `LICENSE` (AGPL-3.0) e `NOTICE.md` já existem. Não altere o texto da `LICENSE`. No `package.json`: `"license": "AGPL-3.0-only"`.
- Ao incluir dados, imagens, ícones ou fontes de terceiros, atualize a tabela do `NOTICE.md` no mesmo commit, com origem e licença.
  Sem licença clara, pergunte antes de incluir.
- A tela "Sobre" repete o essencial: projeto de fã, pessoal, não oficial e sem fins lucrativos; Gloomhaven e todas as propriedades,
  imagens e textos relacionados pertencem à Cephalofair Games, com todos os direitos reservados. Inclui o link do código-fonte,
  que a AGPL pede, e os créditos do `NOTICE.md`.
- Inclua `<meta name="robots" content="noindex">`: o app é para nós, não para ser divulgado.

## Stack

| Papel | Escolha | Motivo |
|---|---|---|
| Base | Vite 8 + React 19 + TypeScript 7 (`strict`) | Gera site estático, exigência do GitHub Pages |
| Estilo | Tailwind CSS 4 (`@tailwindcss/vite`) | Rápido para layout de celular |
| Rotas | React Router 8, com `createHashRouter` | O Pages não redireciona rotas; com `#` não há erro 404 |
| Dados | Dexie 4 (IndexedDB) + `dexie-react-hooks` | Salva no aparelho e funciona offline |
| Validação | Zod 4 | Confere backups e os dados do jogo |
| PWA | `vite-plugin-pwa` 2 | Instalação e uso offline |
| Testes | Vitest 5, Testing Library, jsdom | Regras e componentes |
| Lint | oxlint | Já vem no modelo do Vite |
| Compartilhar | Firebase 13: Firestore + login anônimo | Tempo real, plano gratuito, sem servidor próprio |
| Testar as regras do Firestore | `firebase-tools` e `@firebase/rules-unit-testing` | Emulador local. Só em desenvolvimento, não entram no app |
| QR do convite | `qrcode-generator` | Gera o código no aparelho |
| Fontes | pacotes `@fontsource/*` | Vão junto do app e funcionam offline |
| Deploy | GitHub Actions → GitHub Pages | Gratuito em repositório público |

Node 22.12 ou mais novo. Sem servidor próprio, cadastro, analytics, biblioteca de estado global ou kit de componentes.

## Comandos

`npm run dev`, `npm run build`, `npm run preview` e `npm run check`: `oxlint && vitest run && tsc -b && vite build`.
`npm run test:rules`: testa `firestore.rules` no emulador (pede Java 25 ou mais novo). Rode ao mudar as regras.

## Decisões de arquitetura

- `src/data/gh/`: dados gerados. **Só `src/reveal/` pode importá-los** (regra `no-restricted-imports` no oxlint).
- `src/reveal/`: única porta para o conteúdo. Recebe o ID e as revelações da campanha e devolve o conteúdo ou
  `{ locked: true, id }`, sem mais nada. A tela não tem como vazar o que não recebeu. Tem teste para cada linha da tabela.
- Carregue os dados com `import()` dinâmico, mas inclua tudo no precache: precisa funcionar offline.
- `src/rules/`: funções puras, sem React nem Dexie. Toda regra e tabela do jogo mora aqui e tem teste.
- `src/db/`: esquema, migrações e as únicas funções que gravam no banco.
- `src/sync/`: único lugar que importa o Firebase, sempre com `import()` dinâmico. Quem não compartilha nunca o carrega.
- `src/features/<campaign|character|scenario|reference|settings|share>/`: telas. `src/ui/`: componentes comuns. `src/content/`: textos das regras gerais.
- O Dexie é a única fonte de verdade, inclusive em campanha compartilhada: a sincronização lê e grava nele. Leia com `useLiveQuery`; não duplique dados em estado do React.
- Cada toque grava na hora. Fechar o app no meio do combate não pode perder nada.
- Toda gravação do combate guarda o estado anterior, para o botão **Desfazer** (últimas 50 ações por cenário).
- Mudou o esquema: nova versão do Dexie com migração. Nunca apague dados do usuário para migrar.
- Nome do banco: `candlehaven`. `base` do Vite igual ao nome do repositório: `/candlehaven/`.
- Service worker com `registerType: 'prompt'`: atualiza só quando o usuário aceita, nunca no meio da partida.
- Peça `navigator.storage.persist()` ao criar a primeira campanha.
- Backup: exportar e importar JSON com `schemaVersion`, validado com Zod. A importação mostra um resumo e pede
  confirmação antes de substituir. Sugira exportar ao encerrar um cenário.

## Modelo de dados

No banco ficam só o progresso e IDs. O conteúdo vem sempre de `src/data/gh/`.

- **Campaign**: nome, reputação, prosperidade, doações, conquistas globais e do grupo, anotações.
- **Reveal**: campanha, tipo (`chest`, `scenario`, `class`, `item`, `event`, `envelope`...), ID do conteúdo, data, origem.
- **Character**: campanha, jogador, nome, classe, nível, XP, ouro, vantagens adicionais (perks) e marcas, itens, cartas escolhidas,
  missão pessoal, anotações, situação (`active` | `retired`). PV e tamanho da mão vêm da classe e do nível.
- **ScenarioProgress**: ID do cenário, situação (`available` | `completed` | `blocked`), anotações.
- **ScenarioRun**: combate em andamento. `campaignId` é opcional, para o combate avulso (modo casual). Guarda nível, nº de jogadores,
  salas abertas, rodada, elementos, participantes e histórico para desfazer.
- **Combatant** (dentro do run): herói, monstro ou invocação; ID do conteúdo, PV, condições, iniciativa, número da
  miniatura, normal ou elite, XP e moedas da partida.
- **Settings**: preferências do aparelho (abaixo). Nunca são sincronizadas nem entram na campanha.

## Identidade visual: luz de velas

A direção está aprovada e detalhada em `docs/design.md`: cores, tipografia, componentes e cada tela. O essencial:

- A vela é a linguagem do app: inteira é forte, pela metade é enfraquecendo, toco apagado é inerte. Marcas de objetivo também são velas.
- Cores, fontes e tamanhos saem das variáveis de `src/ui/theme.css`, nunca fixos em componente.
- Só um bloco por tela usa a cor de destaque como fundo. Sem sombras, gradientes ou emojis.
- Tela sem desenho: proponha com os componentes existentes e espere meu ok.

## Configurações do aparelho

| Opção | Valores |
|---|---|
| Fonte | Gótica (padrão), Clássica (Alegreya), Simples (Alegreya Sans), Fácil de ler (Atkinson Hyperlegible) |
| Tamanho do texto | Menor, médio (padrão), maior. Nenhuma tela pode quebrar ou cortar no maior |
| Cor da vela | Âmbar `#F2B84B`, rosa `#F29CB0`, verde `#A9D18B`, azul `#8FC9EC` |
| Tela sempre ligada no combate | Sim (padrão) ou não |
| Vibrar ao mudar a vida | Sim ou não (padrão). Esconder onde o aparelho não tiver suporte |

A mudança vale na hora, com uma prévia no topo da tela. Backup (exportar e importar) também fica aqui.

## Interface

- Projete para 360–430 px, uso com uma mão. Alvos de toque com pelo menos 48 px; ações frequentes na metade de baixo.
- Tema escuro por padrão, contraste AA. Não dependa só de cor para distinguir condições ou elite.
- PV, condições, XP, moedas e elementos: no máximo 1 toque no combate. Sem diálogo de confirmação em ações que dá para desfazer. Confirme só exclusão, importação e revelação.
- Navegação inferior: Campanha, Personagens, Combate, Regras. Com combate aberto, o app abre direto nele.
- Consulta de regras abre em painel por cima do combate, com busca que ignora acentos. Tocar em uma condição explica o efeito.
- Evite digitação: botões − e +, seletores e valores já preenchidos com os dados do jogo.

## Roteiro

- [x] **0. Fundação**: projeto Vite, Tailwind, rotas, PWA, tema, componentes de `docs/design.md`, configurações, script `check`, tela "Sobre", workflow de deploy.
  Pronto quando: abre pelo endereço do Pages, instala no celular e abre em modo avião.
- [x] **1. Dados e revelação**: `import-data.mjs`, tipos, `src/reveal/` com testes e a regra de lint.
  Pronto quando: um teste prova que nenhum conteúdo bloqueado sai de `src/reveal/`.
- [ ] **2. Combate**: escolher cenário e personagens; monstros preenchidos por sala, nível e nº de jogadores; PV, condições com
  prazo, iniciativa, rodada, elementos, baús, XP, moedas, desfazer. Pronto quando: jogamos um cenário inteiro sem papel.
  Andamento: código pronto e no ar (2a–2d e o redesenho das telas). Falta a partida completa na mesa para marcar.
- [x] **3. Campanha e personagens**: ficha, evolução, loja, cenários liberados, encerrar cenário aplicando recompensas, backup.
  Andamento: 3a a 3e prontas (3e: encerrar cenário aplicando recompensas e os baús do combate, e backup).
  Em aberto: confirmar a recompensa `battleGoal` dos baús, lida como marcas de objetivo.
- [x] **4. Compartilhar**: convite por link e QR, acompanhar ao vivo, jogar junto. Siga `docs/compartilhamento.md`.
  Pronto quando: um toque em um celular aparece no outro, e os testes das regras de segurança passam.
  Andamento: 4a (regras de segurança testadas, banco versão 5, diferença e junção das mudanças),
  4b (convite por link e QR, entrar, remover, parar, mudanças ao vivo), 4c (acompanhar sem botões de alterar, "Acabou de acontecer")
  e 4d (jogar junto: Desfazer só do próprio toque, recompensas aplicadas uma vez só, avisos de envio parado e de limite do dia) prontas.
- [x] **5. Regras rápidas**: consulta com busca e atalhos a partir do combate.
  Andamento: 5a (nomes do manual no app inteiro e textos das regras em `src/content/rules.ts`), 5b (aba Regras: assuntos,
  busca, regra aberta e tabelas) e 5c (painel por cima do combate, com "Agora neste combate") prontas.
- [x] **6. Ficha e cartas no combate**: o app facilita o jogo físico, não o repete. As cartas só lembram; cartas de habilidade dos monstros ficam na mesa.
  Andamento: 6a (condições em símbolos, ficha por cima do combate, lista e carta grande), 6b (− e + no bloco do monstro;
  sem "Atacar"; "Calcular ataque" no menu de quem sofre) e 6c (baralho de modificadores na ficha,
  com o número do jogador, só para acompanhar: não entra na conta do ataque) prontas.
- [x] **7. Cidade e estrada**: eventos, doações, envelopes, aposentadoria.
  Andamento: 7a (eventos de cidade e de estrada, com o que vale no próximo cenário) e 7b (visita à cidade, doação e lembrete do evento
  de estrada), 7c (caixas de classe e envelopes) e 7d (aposentadoria) prontas.
- [ ] **8. Ajustes**: o que incomodou nas partidas reais, e melhorar cartas de habilidade.
- [ ] **9. Tela grande**: aproveitar a largura de tablet e computador em vez da coluna de 480 px no centro. Por exemplo, combate
  em colunas (turno e ordem de um lado, monstros do outro), campanha e ficha lado a lado. O layout do celular não muda.
  Proposta de layout antes de codificar. Pronto quando: cada tela usa bem 768 px e 1280 px sem quebrar a de 360 px.

Fora de escopo por enquanto: contas com senha, chat, notificações, outras edições, movimento automático de monstros, mapa.
