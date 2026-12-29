/**
 * Stat formulas in the game data, such as `8xC` (8 × number of characters) or `2+L` (2 + scenario level).
 * Supported: whole numbers, C, L, +, −, x or *, / and parentheses. Anything else, or a result that is
 * not a whole number, gives `undefined`: the screen then asks for the value instead of guessing.
 */
export interface FormulaContext {
  /** Number of characters in the scenario. */
  C: number
  /** Scenario level. */
  L: number
}

export function evaluateFormula(input: number | string | undefined, context: FormulaContext): number | undefined {
  if (input === undefined) return undefined
  if (typeof input === 'number') return input
  const tokens = tokenize(input)
  if (!tokens) return undefined
  let position = 0

  const peek = () => tokens[position]
  const next = () => tokens[position++]

  // expression := term (('+' | '-') term)*
  const expression = (): number | undefined => {
    let value = term()
    while (value !== undefined && (peek() === '+' || peek() === '-')) {
      const operator = next()
      const right = term()
      if (right === undefined) return undefined
      value = operator === '+' ? value + right : value - right
    }
    return value
  }
  // term := factor (('x' | '/') factor)*
  const term = (): number | undefined => {
    let value = factor()
    while (value !== undefined && (peek() === 'x' || peek() === '/')) {
      const operator = next()
      const right = factor()
      if (right === undefined || (operator === '/' && right === 0)) return undefined
      value = operator === 'x' ? value * right : value / right
    }
    return value
  }
  // factor := number | C | L | '(' expression ')' | '-' factor
  const factor = (): number | undefined => {
    const token = next()
    if (token === undefined) return undefined
    if (token === '(') {
      const value = expression()
      return next() === ')' ? value : undefined
    }
    if (token === '-') {
      const value = factor()
      return value === undefined ? undefined : -value
    }
    if (token === 'C') return context.C
    if (token === 'L') return context.L
    return /^\d+$/.test(token) ? Number(token) : undefined
  }

  const result = expression()
  if (result === undefined || position !== tokens.length || !Number.isInteger(result)) return undefined
  return result
}

function tokenize(input: string): string[] | undefined {
  const tokens = input.replace(/\s+/g, '').replace(/\*/g, 'x').match(/\d+|[CLx+\-/()]|./g) ?? []
  return tokens.every((t) => /^(\d+|[CLx+\-/()])$/.test(t)) ? tokens : undefined
}
