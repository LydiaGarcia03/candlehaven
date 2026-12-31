import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Candle } from './Candle.tsx'
import { ElementCandle } from './ElementCandle.tsx'
import { FoeTile, type FoeTileProps } from './FoeTile.tsx'
import { HoldToReveal, REVEAL_HOLD_MS } from './HoldToReveal.tsx'
import { HpControl } from './HpControl.tsx'
import { Segmented } from './Segmented.tsx'
import { Toggle } from './Toggle.tsx'
import { HOLD_MS, REPEAT_MS } from './usePress.ts'

const press = (element: Element) => fireEvent.pointerDown(element, { button: 0, pointerType: 'touch' })
const release = (element: Element) => {
  fireEvent.pointerUp(element, { button: 0, pointerType: 'touch' })
  fireEvent.click(element, { detail: 1 })
}
const tap = (element: Element) => {
  press(element)
  release(element)
}

describe('Candle', () => {
  it('is decorative without a label and an image with one', () => {
    const { container } = render(<Candle state="inert" />)
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    render(<Candle state="strong" label="Marca conquistada" />)
    expect(screen.getByRole('img', { name: 'Marca conquistada' })).toBeInTheDocument()
  })

  it('shows the flame only when lit', () => {
    const { container, rerender } = render(<Candle state="waning" />)
    expect(container.querySelector('[data-part="flame"]')).toHaveAttribute('opacity', '1')
    rerender(<Candle state="inert" />)
    expect(container.querySelector('[data-part="flame"]')).toHaveAttribute('opacity', '0')
  })
})

describe('ElementCandle', () => {
  it('names the element and its state', () => {
    const onTap = vi.fn()
    render(<ElementCandle element="fire" state="strong" onTap={onTap} />)
    fireEvent.click(screen.getByRole('button', { name: 'Fogo: forte' }))
    expect(onTap).toHaveBeenCalledOnce()
  })

  it('uses the glossary names', () => {
    render(<ElementCandle element="ice" state="waning" onTap={() => {}} />)
    expect(screen.getByRole('button', { name: 'Gelo: enfraquecendo' })).toBeInTheDocument()
  })
})

describe('with fake timers', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  describe('HpControl', () => {
    it('changes 1 per tap, without counting the click that follows the touch', () => {
      const onChange = vi.fn()
      render(<HpControl name="Bruto" value={7} max={10} onChange={onChange} />)
      tap(screen.getByRole('button', { name: 'Tirar 1 de vida de Bruto' }))
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(onChange).toHaveBeenLastCalledWith(-1)
      tap(screen.getByRole('button', { name: 'Somar 1 de vida a Bruto' }))
      expect(onChange).toHaveBeenLastCalledWith(1)
      expect(onChange).toHaveBeenCalledTimes(2)
    })

    it('repeats while held', () => {
      const onChange = vi.fn()
      render(<HpControl name="Bruto" value={7} max={10} onChange={onChange} />)
      const minus = screen.getByRole('button', { name: 'Tirar 1 de vida de Bruto' })
      press(minus)
      act(() => vi.advanceTimersByTime(HOLD_MS + REPEAT_MS * 3))
      release(minus)
      expect(onChange).toHaveBeenCalledTimes(4)
      act(() => vi.advanceTimersByTime(REPEAT_MS * 5))
      expect(onChange).toHaveBeenCalledTimes(4)
    })

    it('does nothing when the touch turns into a scroll', () => {
      const onChange = vi.fn()
      render(<HpControl name="Bruto" value={7} max={10} onChange={onChange} />)
      const minus = screen.getByRole('button', { name: 'Tirar 1 de vida de Bruto' })
      press(minus)
      fireEvent.pointerCancel(minus)
      act(() => vi.advanceTimersByTime(HOLD_MS * 2))
      expect(onChange).not.toHaveBeenCalled()
    })

    it('works from the keyboard', () => {
      const onChange = vi.fn()
      render(<HpControl name="Bruto" value={7} max={10} onChange={onChange} />)
      fireEvent.click(screen.getByRole('button', { name: 'Somar 1 de vida a Bruto' }), { detail: 0 })
      expect(onChange).toHaveBeenCalledWith(1)
    })

    it('keeps the number at 0 and offers the choice', () => {
      render(
        <HpControl name="Bruto" value={0} max={10} onChange={() => {}} atZero={<button type="button">Exausto</button>} />,
      )
      expect(screen.getByText('0')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Exausto' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Tirar 1 de vida de Bruto' })).toBeDisabled()
    })
  })

  describe('FoeTile', () => {
    const foe = (props: Partial<FoeTileProps> = {}) => <FoeTile number={2} rank="elite" hp={7} maxHp={9} onChange={() => {}} onOpen={() => {}} {...props} />

    it('takes 1 on the left, gives 1 on the right, repeats while held, and opens from the middle', () => {
      const onChange = vi.fn()
      const onOpen = vi.fn()
      render(foe({ conditions: ['poison'], onChange, onOpen }))
      expect(screen.getByRole('group', { name: 'Elite 2, 7 de vida, Veneno' })).toBeInTheDocument()
      const minus = screen.getByRole('button', { name: 'Tirar 1 de vida de Elite 2' })
      tap(minus)
      tap(screen.getByRole('button', { name: 'Somar 1 de vida a Elite 2' }))
      expect(onChange.mock.calls).toEqual([[-1], [1]])
      press(minus)
      act(() => vi.advanceTimersByTime(HOLD_MS + REPEAT_MS * 2))
      release(minus)
      expect(onChange).toHaveBeenCalledTimes(5)
      expect(onOpen).not.toHaveBeenCalled()
      tap(screen.getByRole('button', { name: 'Mais de Elite 2' }))
      expect(onOpen).toHaveBeenCalledOnce()
    })

    it('does not go below 0 or above the maximum, and still opens', () => {
      const onOpen = vi.fn()
      const { rerender } = render(foe({ hp: 9 }))
      expect(screen.getByRole('button', { name: 'Somar 1 de vida a Elite 2' })).toBeDisabled()
      rerender(foe({ hp: 0, conditions: ['wound'], onOpen }))
      expect(screen.getByRole('button', { name: 'Tirar 1 de vida de Elite 2' })).toBeDisabled()
      expect(screen.getByRole('group', { name: 'Elite 2, derrotado' })).toBeInTheDocument()
      tap(screen.getByRole('button', { name: 'Mais de Elite 2' }))
      expect(onOpen).toHaveBeenCalledOnce()
    })

    it('counts the conditions that do not fit in the line, and names them all', () => {
      render(foe({ conditions: ['poison', 'wound', 'stun', 'muddle', 'curse', 'disarm'] }))
      expect(screen.getByText('+2')).toBeInTheDocument()
      expect(screen.getByRole('group', { name: /Veneno, Ferimento, Atordoar, Confundir, Maldição, Desarmar$/ })).toBeInTheDocument()
    })

    it('says that a summoned one does not act yet, next to its conditions, and that it drops no coin', () => {
      const { rerender } = render(foe({ summoned: 'now' }))
      expect(screen.getByRole('group', { name: 'Elite 2, 7 de vida, não age nesta rodada' })).toBeInTheDocument()
      expect(screen.getByText('Não age ainda')).toBeInTheDocument()
      rerender(foe({ summoned: 'now', conditions: ['poison', 'wound', 'stun'] }))
      expect(screen.getByText(/^Não age/)).toHaveTextContent('Não age+2')
      rerender(foe({ summoned: 'before', hp: 0 }))
      expect(screen.getByRole('group', { name: 'Elite 2, derrotado, sem moeda' })).toBeInTheDocument()
      expect(screen.getByText('Sem moeda')).toBeInTheDocument()
      rerender(foe({ summoned: 'before' }))
      expect(screen.getByRole('group', { name: 'Elite 2, 7 de vida' })).toBeInTheDocument()
    })

    it('lifting the finger after a hold does not click what opened under it', () => {
      const under = vi.fn()
      render(
        <>
          {foe()}
          <button type="button" onClick={under}>
            Menu
          </button>
        </>,
      )
      const menu = screen.getByRole('button', { name: 'Menu' })
      const middle = screen.getByRole('button', { name: 'Mais de Elite 2' })
      press(middle)
      act(() => vi.advanceTimersByTime(HOLD_MS))
      fireEvent.pointerUp(middle, { button: 0, pointerType: 'touch' })
      fireEvent.click(menu, { detail: 1 })
      expect(under).not.toHaveBeenCalled()
      tap(menu)
      expect(under).toHaveBeenCalledOnce()
    })

    it('a tap that opens the menu does not click the condition that came up under the finger', () => {
      const under = vi.fn()
      const opened = vi.fn()
      const Board = () => {
        const [open, setOpen] = useState(false)
        return (
          <>
            {foe({
              onOpen: () => {
                opened()
                setOpen(true)
              },
            })}
            {open && (
              <button type="button" onClick={under}>
                Veneno
              </button>
            )}
          </>
        )
      }
      render(<Board />)
      const middle = screen.getByRole('button', { name: 'Mais de Elite 2' })
      press(middle)
      fireEvent.pointerUp(middle, { button: 0, pointerType: 'touch' })
      // The menu is already open when the browser sends the click, and a slow phone sends it late.
      const condition = screen.getByRole('button', { name: 'Veneno' })
      act(() => vi.advanceTimersByTime(300))
      fireEvent.click(condition, { detail: 1 })
      expect(under).not.toHaveBeenCalled()
      tap(condition)
      expect(under).toHaveBeenCalledOnce()
      // The dropped click is not still expected: the keyboard opens the menu at the first try.
      expect(opened).toHaveBeenCalledOnce()
      fireEvent.click(middle, { detail: 0 })
      expect(opened).toHaveBeenCalledTimes(2)
    })

    it('says elite or normal in words', () => {
      render(<FoeTile number={4} rank="normal" hp={3} maxHp={6} onChange={() => {}} onOpen={() => {}} />)
      expect(screen.getByText('Normal 4')).toBeInTheDocument()
    })
  })

  describe('HoldToReveal', () => {
    it('reveals only after holding for 800 ms', () => {
      const onReveal = vi.fn()
      render(<HoldToReveal label="Segure para abrir" onReveal={onReveal} />)
      const button = screen.getByRole('button', { name: 'Segure para abrir' })
      press(button)
      act(() => vi.advanceTimersByTime(REVEAL_HOLD_MS - 1))
      expect(onReveal).not.toHaveBeenCalled()
      act(() => vi.advanceTimersByTime(1))
      release(button)
      expect(onReveal).toHaveBeenCalledOnce()
    })

    it('lifting the finger after revealing does not click what replaced the button', () => {
      const apply = vi.fn()
      const Chest = () => {
        const [open, setOpen] = useState(false)
        return open ? (
          <button type="button" onClick={apply}>
            Aplicar
          </button>
        ) : (
          <HoldToReveal label="Segure para abrir" onReveal={() => setOpen(true)} />
        )
      }
      render(<Chest />)
      press(screen.getByRole('button', { name: 'Segure para abrir' }))
      act(() => vi.advanceTimersByTime(REVEAL_HOLD_MS))
      const button = screen.getByRole('button', { name: 'Aplicar' })
      release(button)
      expect(apply).not.toHaveBeenCalled()
      tap(button)
      expect(apply).toHaveBeenCalledOnce()
    })

    it('cancels when released early, and a single tap never reveals', () => {
      const onReveal = vi.fn()
      render(<HoldToReveal label="Segure para abrir" onReveal={onReveal} />)
      const button = screen.getByRole('button', { name: 'Segure para abrir' })
      press(button)
      act(() => vi.advanceTimersByTime(REVEAL_HOLD_MS / 2))
      release(button)
      act(() => vi.advanceTimersByTime(REVEAL_HOLD_MS * 2))
      tap(button)
      act(() => vi.advanceTimersByTime(REVEAL_HOLD_MS * 2))
      expect(onReveal).not.toHaveBeenCalled()
      expect(screen.getByRole('status')).toHaveTextContent('Segure até a barra encher.')
      expect(screen.queryByRole('group', { name: 'Revelar?' })).not.toBeInTheDocument()
    })

    it('asks to confirm when activated from the keyboard or a screen reader', () => {
      const onReveal = vi.fn()
      render(<HoldToReveal label="Segure para abrir" question="Abrir o baú 7?" onReveal={onReveal} />)
      fireEvent.click(screen.getByRole('button', { name: 'Segure para abrir' }), { detail: 0 })
      expect(onReveal).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
      expect(onReveal).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Segure para abrir' }), { detail: 0 })
      fireEvent.click(screen.getByRole('button', { name: 'Revelar' }))
      expect(onReveal).toHaveBeenCalledOnce()
    })
  })
})

describe('Segmented', () => {
  it('is a radio group whose selection moves with the arrows', () => {
    const onChange = vi.fn()
    render(
      <Segmented
        label="Tamanho do texto"
        value="medium"
        onChange={onChange}
        options={[
          { value: 'small', label: 'Menor' },
          { value: 'medium', label: 'Médio' },
          { value: 'large', label: 'Maior' },
        ]}
      />,
    )
    expect(screen.getByRole('radio', { name: 'Médio' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Médio' }), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith('large')
    fireEvent.click(screen.getByRole('radio', { name: 'Menor' }))
    expect(onChange).toHaveBeenLastCalledWith('small')
  })

  it('the arrows jump over what cannot be chosen', () => {
    const onChange = vi.fn()
    render(<Segmented label="Miniatura" value="1" onChange={onChange} options={['1', '2', '3'].map((value) => ({ value, label: value, disabled: value === '2' }))} />)
    expect(screen.getByRole('radio', { name: '2' })).toBeDisabled()
    fireEvent.keyDown(screen.getByRole('radio', { name: '1' }), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith('3')
  })
})

describe('Toggle', () => {
  it('is a labeled switch', () => {
    const onChange = vi.fn()
    render(<Toggle label="Vibrar ao mudar a vida" checked={false} onChange={onChange} />)
    const toggle = screen.getByRole('switch', { name: 'Vibrar ao mudar a vida' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(toggle)
    expect(onChange).toHaveBeenCalledWith(true)
  })
})
