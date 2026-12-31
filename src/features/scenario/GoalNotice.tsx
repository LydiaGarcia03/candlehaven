/**
 * What it means that no enemy is left in play, for a goal that only asks to defeat them. In the footer of the fight, next to the
 * button it changes: above the list it would push the figures from under the finger.
 */
export function GoalNotice({ standing, last }: { standing: 'met' | 'roomsLeft' | undefined; last: boolean }) {
  if (!standing) return null
  return (
    <div role="status" className="text-support">
      {standing === 'met' ? (
        <>
          <p className="font-bold">{last ? 'Objetivo cumprido: este é o último turno.' : 'Objetivo cumprido: joguem o resto da rodada.'}</p>
          <p className="text-ink-soft">Ainda dá para saquear moedas e baús.</p>
        </>
      ) : (
        <p>Sem inimigos, mas ainda há salas fechadas.</p>
      )}
    </div>
  )
}
