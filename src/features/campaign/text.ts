const WORDS = ['nenhum', 'um', 'dois', 'três', 'quatro'] as const

/** "nenhum cenário vencido", "1 personagem", "4 cenários vencidos". */
export function countLabel(count: number, one: string, many: string): string {
  if (count === 0) return `nenhum ${one}`
  return `${count} ${count === 1 ? one : many}`
}

/** "Dois mercenários, nenhum cenário vencido": the line under the campaign name. */
export function campaignSubtitle(characters: number, won: number): string {
  const people = characters === 0 ? 'Nenhum mercenário' : `${capitalize(WORDS[characters] ?? String(characters))} ${characters === 1 ? 'mercenário' : 'mercenários'}`
  const wins = won === 0 ? 'nenhum cenário vencido' : `${won} ${won === 1 ? 'cenário vencido' : 'cenários vencidos'}`
  return `${people}, ${wins}`
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
