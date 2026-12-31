import { CONDITION_LABELS, ELEMENT_LABELS } from '../../content/glossary.ts'
import type { Gate } from '../../reveal/index.ts'
import type { Happening, Who } from '../../rules/happenings.ts'
import { monsterLabel, rankLabel, scenarioRooms } from './content.ts'

function name(gate: Gate, who: Who): string {
  if (who.kind === 'named') return who.name
  return `${monsterLabel(gate, who.monsterId)} ${who.rank === 'normal' ? '' : `${rankLabel(who.rank).toLowerCase()} `}${who.standee}`
}

/** One line of "Acabou de acontecer". */
export function happeningText(gate: Gate, scenarioId: string, h: Happening): string {
  switch (h.type) {
    case 'started':
      return `Começou o cenário ${h.scenarioId}`
    case 'round':
      return `Começou a rodada ${h.round}`
    case 'room': {
      const scenario = gate.scenario(scenarioId)
      const room = scenario.locked ? undefined : scenarioRooms(scenario.content, 2).find((r) => r.id === h.room)
      return room ? `Abriram a porta da sala ${room.roomNumber}` : 'Abriram uma porta'
    }
    case 'chest':
      return `Abriram o baú ${h.id}`
    case 'damage':
      return `${name(gate, h.who)} sofreu ${h.amount} de dano`
    case 'heal':
      return `${name(gate, h.who)} recuperou ${h.amount} de vida`
    case 'xp':
      return `${name(gate, h.who)} ganhou ${h.amount} de XP`
    case 'coins':
      return `${name(gate, h.who)} pegou ${h.amount} ${h.amount === 1 ? 'moeda' : 'moedas'}`
    case 'defeated':
      return `${name(gate, h.who)}: derrotado`
    case 'exhausted':
      return `${name(gate, h.who)}: exausto`
    case 'condition':
      return `${name(gate, h.who)} recebeu ${CONDITION_LABELS[h.condition]}`
    case 'summoned':
      return h.by ? `${h.by} invocou ${h.name}` : `${h.name} entrou em jogo`
    case 'arrived':
      return `Entrou em jogo: ${name(gate, h.who)}`
    case 'element':
      return `${ELEMENT_LABELS[h.element]}: forte`
    default:
      return h.outcome === 'victory' ? 'O cenário terminou em vitória' : 'O cenário terminou em derrota'
  }
}
