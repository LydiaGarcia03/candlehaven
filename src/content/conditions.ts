import type { ConditionId } from './glossary.ts'

/** What each condition does (docs/regras.md, "Condições"). Shown when a condition chip is tapped. */
export const CONDITION_EFFECTS: Record<ConditionId, string> = {
  poison: 'Ataques contra a figura têm +1. Uma cura remove o veneno em vez de recuperar vida.',
  wound: 'Sofre 1 de dano no início de cada turno. Uma cura remove o ferimento e ainda recupera vida, se não houver veneno.',
  immobilize: 'Não pode se mover.',
  disarm: 'Não pode atacar.',
  stun: 'Não pode agir nem usar itens. Só pode fazer descanso longo.',
  muddle: 'Tem desvantagem nos ataques.',
  invisible: 'Inimigos não podem mirar nesta figura.',
  strengthen: 'Tem vantagem nos ataques.',
  curse: 'Uma carta nula vai para o deck de modificadores e sai dele quando comprada.',
  bless: 'Uma carta 2x vai para o deck de modificadores e sai dele quando comprada.',
}

/** In "só marcação", conditions are only reminders: the table does the math. */
export const TRACKING_REMINDER = 'No modo só marcação, o app não muda nenhum número por causa desta condição.'
