# Compartilhar a campanha

Quem criou a campanha manda um link. O amigo abre, diz o nome e passa a ter a campanha no aparelho dele, atualizada ao vivo.

## Papéis

| Papel | Pode |
|---|---|
| `owner` | Tudo: convidar, remover pessoas, parar de compartilhar |
| `player` ("jogar junto") | Ver e alterar a campanha e o combate |
| `viewer` ("acompanhar") | Só ver. A tela mostra os mesmos dados sem botões de alterar, com a lista "Acabou de acontecer" |

O padrão ao convidar é `viewer`.

## Convite

O `owner` tem dois convites, um por papel. O projeto do Firebase fica em `src/config/firebase.ts`. As regras são publicadas com
`npx firebase deploy --only firestore:rules --project candlehaven-2d426`. `vite --mode emulator` usa o emulador no lugar do projeto real.

- Link: `https://<usuario>.github.io/candlehaven/#/convite/<inviteId>`. O `inviteId` tem 128 bits aleatórios (`crypto.getRandomValues`).
- Formas de enviar: `navigator.share`, copiar, ou QR na tela para quem está na mesa.
- **No iPhone, o link abre no Safari, que guarda os dados separado do app instalado.** Por isso a tela do convite tem
  "Copiar convite", e o app instalado tem "Entrar com convite", onde se cola o link. Teste esse caminho em um iPhone real.
- Antes de entrar, a tela mostra só o nome da campanha e o papel do convite. Nada do conteúdo.

## Firestore

Identidade: login anônimo do Firebase, sem e-mail nem senha.

```
invites/{inviteId}                 campaignId, campaignName, role, revoked
campaigns/{campaignId}             ownerUid, name, schemaVersion, sourceId
campaigns/{campaignId}/members/{uid}     name, role, inviteId, joinedAt, seenAt, ending
campaigns/{campaignId}/entities/{id}     type, data, deleted, updatedAt, updatedBy, acks
campaigns/{campaignId}/events/{id}       kind, refs (IDs), createdAt, by   (reservado: hoje o app não usa)
```

Regras de segurança (`firestore.rules`), negando tudo por padrão:

- `campaigns` e subcoleções: ler só quem tem documento em `members`. Escrever em `entities` e `events` só `owner` e `player`.
- `members/{uid}`: a pessoa cria só o próprio documento, e só com um `inviteId` existente, não revogado, da mesma campanha e com o
  mesmo papel. Só o `owner` muda papéis ou remove pessoas.
- `invites`: `get` para quem está autenticado, `list` nunca. Criar e revogar, só o `owner` da campanha.
- Remover alguém também revoga o convite que a pessoa usou e gera outro. Sem isso, ela entraria de novo pelo mesmo link.
- Cada vez que se compartilha, o `campaignId` do servidor é novo. `sourceId` é o ID da campanha nos aparelhos: quem volta com outro
  convite cai na mesma cópia, que dá lugar à da mesa (a missão pessoal fica).
- Cada aparelho acompanha o próprio documento em `members`. Se ele some, a cópia para e a tela avisa.
- Convite revogado e convite que nunca existiu respondem igual: negado.
- Cada regra tem teste de permissão e de negação, com `@firebase/rules-unit-testing` e o emulador do Firebase: `npm run test:rules`
  (pede Java 25 ou mais novo). Roda também antes de publicar.

A configuração web do Firebase não é segredo e pode ficar no repositório público: quem protege os dados são as regras.
Nunca coloque no repositório chave de conta de serviço.

## Sincronização

- O Dexie continua sendo a fonte de verdade. Toda alteração grava nele primeiro.
- O aparelho guarda o último estado que sabe estar no servidor (`shadows`). O que falta enviar é a diferença para ele: nenhum toque
  se perde, mesmo fechando o app. Vai um lote por vez, guardado antes do envio (`outbox`).
- Cada registro leva em `acks` o número do último lote de cada aparelho. Se a resposta se perder, o lote é reconhecido, não somado de novo.
- Sem internet tudo funciona. Quando a conexão volta, a diferença é enviada.
- Listas em que a ordem não importa (itens, cartas, salas abertas, condições, figuras do combate) vão como mapa: dois acréscimos
  ao mesmo tempo valem os dois.
- O que chega passa pelos mesmos esquemas Zod do backup. Registro incompleto fica de fora.
- Aplicar as recompensas do cenário, de um baú ou de um evento, e desfazer isso, exige internet em campanha compartilhada. Uma transação reserva a ação no
  registro (`busy`) e o servidor deixa passar um só aparelho; a reserva de quem sumiu vale 10 minutos.
- A visita à cidade vai no registro da campanha (`visit`), porque combates antigos não vão para quem entra depois. A doação não reserva nada: funciona
  sem internet, e dois aparelhos doando pelo mesmo personagem no mesmo instante cobrariam duas vezes (dá para acertar na ficha).
- Um lote entregue ao Firestore fica com ele até ter resposta, mesmo se a sincronização recomeçar. Nunca o entregue de novo: somaria em dobro.
- Lote sem resposta por 15 segundos: vela apagada, "Envio parado" e aviso no combate. Fim da cota do plano gratuito: "Limite do dia". O Firestore
  não devolve esse erro ao app, só o escreve no log; `src/sync/connection.ts` lê dali. Ao atualizar o Firebase, confira se o texto continua igual.
- Importar um backup tira a cópia importada do compartilhamento, para não sobrescrever a campanha da mesa.
- PV, XP, ouro e moedas vão como diferença (`increment`), para dois toques simultâneos não se anularem.
  Os outros campos seguem "vale a última alteração", campo a campo, pela ordem de chegada ao servidor.
- Agrupe os toques de até 500 ms em um só envio. O plano gratuito tem limite diário de leituras e escritas.
- Assine só a campanha aberta na tela e cancele ao sair.
- Quem só acompanha não muda nada, nem por engano: as telas não têm os controles, e o que chega da mesa vence qualquer diferença local.
- "Acabou de acontecer" é a diferença entre o combate que estava no aparelho e o que chegou (`src/rules/happenings.ts`). Não gasta
  escrita nem leitura a mais. O nome de quem fez aparece ao vivo; depois de um tempo sem internet, as mudanças chegam somadas e sem nome.
- Toques seguidos deste aparelho na vida do mesmo monstro (menos de 1,5 s entre eles) contam como uma ação só no Desfazer.
- **Desfazer** reverte só a última ação feita neste aparelho e envia a reversão como alteração nova (`src/sync/undo.ts`). O que outra pessoa
  mudou depois fica. Se a mesa já passou daquele turno, ou já lutou com o que a ação pôs em jogo, avisa que não deu.
- Encerrar turno e começar rodada só valem se o combate ainda está onde a pessoa via: dois toques ao mesmo tempo não pulam um turno.
- **Encerrar o cenário**: quem criou a campanha encerra direto. Quem joga junto pede, e o combate encerra quando todos com o app aberto (visto há menos
  de 5 minutos) concordarem, inclusive quem só acompanha. Cada um grava só o próprio `ending` em `members` (combate, resultado e quem pediu); é a única
  coisa que o `viewer` escreve. Quem encerra de fato é o aparelho de quem joga, ao ver o último concordar. Se alguém sai e os que ficaram já concordaram, pede um
  toque. `endings`, no combate, conta quantas vezes ele encerrou: voltar ao combate zera a contagem. É combinado de tela: a regra de segurança não impede um
  `player` de encerrar. Exceção: com todos os heróis fora, passar o turno encerra com derrota sem pedir a ninguém, porque é a regra do jogo. O mesmo vale para o
  último turno da rodada em que o objetivo de matar os inimigos foi cumprido: encerra com vitória.
- Quem joga junto vê no combate a vela da conexão e uma linha com a última mudança dos outros; tocar abre a lista.
- Indicador sempre visível: vela verde acesa "Ao vivo", vela apagada nos outros casos, com o motivo.
- Versões diferentes do app: se o `schemaVersion` da campanha for maior que o do aparelho, bloqueie a escrita e peça para atualizar.

## O que nunca sai do aparelho

- Missão pessoal e objetivo de batalha. Remova-os antes de enviar e cubra com teste. Na aposentadoria, os outros veem quem se aposentou
  e o que abriu, nunca qual era a missão. Por isso, aposentar e desfazer só no aparelho que tem a missão.
- Configurações do aparelho.
- Conteúdo do jogo: vão só IDs. Quem recebe lê o conteúdo da cópia do próprio app, passando por `src/reveal/`.

As revelações são da campanha: se a mesa abriu o baú, quem acompanha também vê. Avise isso na tela do convite.

## Parar de compartilhar

O `owner` apaga entidades, eventos, membros e convites do Firestore. Cada pessoa mantém no aparelho uma cópia congelada.
O login anônimo se perde se o app for desinstalado: quem volta entra com um convite novo, e o `owner` restaura o backup e compartilha de novo.
