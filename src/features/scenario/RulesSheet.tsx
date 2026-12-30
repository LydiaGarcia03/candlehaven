import { useLayoutEffect, useRef, useState } from 'react'
import { BookIcon } from '../../ui/icons.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { Rows, RuleRows, RuleView, SearchField, SearchResults, TopicRows } from '../reference/RuleParts.tsx'
import { ruleById, rulesOf, searchRules, topicById } from '../reference/search.ts'
import { useCombat } from './combat-context.ts'
import { fightNote, fightRules } from './fight-rules.ts'

type View = { kind: 'home' } | { kind: 'topic' | 'rule'; id: string }

const HOME: View = { kind: 'home' }

/**
 * The rules over the fight, which stays as it was underneath. Starts with what applies now.
 * It keeps its own way back instead of using addresses. `ruleId`: opens straight on that rule.
 */
export function RulesSheet({ ruleId, onClose }: { ruleId?: string; onClose: () => void }) {
  const { state, gate, following } = useCombat()
  const [views, setViews] = useState<readonly View[]>(ruleId === undefined ? [HOME] : [HOME, { kind: 'rule', id: ruleId }])
  const [query, setQuery] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  /** Where each view was when another opened over it. */
  const places = useRef<number[]>([])

  const depth = views.length
  const shown = useRef(depth)
  useLayoutEffect(() => {
    if (shown.current === depth) return
    shown.current = depth
    if (!scroll.current) return
    scroll.current.scrollTop = places.current[depth - 1] ?? 0
    // What was tapped is gone: without this the focus would leave the panel.
    scroll.current.closest<HTMLElement>('[role=dialog]')?.focus({ preventScroll: true })
  }, [depth])

  const open = (view: View) => {
    places.current[depth - 1] = scroll.current?.scrollTop ?? 0
    places.current[depth] = 0
    setViews([...views, view])
  }
  const openRule = (id: string) => open({ kind: 'rule', id })
  const openTopic = (id: string) => open({ kind: 'topic', id })

  const nameOf = (view: View | undefined): string => {
    if (view?.kind === 'topic') return topicById(view.id)?.title ?? 'Regras'
    if (view?.kind === 'rule') return ruleById(view.id)?.title ?? 'Regras'
    return query.trim() ? 'Busca' : 'Regras'
  }
  const view = views.at(-1) ?? HOME
  const rule = view.kind === 'rule' ? ruleById(view.id) : undefined
  const topic = view.kind === 'topic' ? topicById(view.id) : undefined
  const now = fightRules(state, gate, following)
  const note = rule && fightNote(rule.id, state, gate, following)

  return (
    <Sheet
      tall
      scrollRef={scroll}
      title={view.kind === 'home' ? 'Regras' : nameOf(view)}
      onClose={onClose}
      {...(depth > 1 ? { back: { label: nameOf(views.at(-2)), onClick: () => setViews(views.slice(0, -1)) } } : {})}
    >
      {rule && (
        <RuleView
          rule={rule}
          heading="h2"
          onOpen={openRule}
          {...(note === undefined ? {} : { now: note })}
          {...(rule.table === 'scenarioLevel' ? { current: state.level } : {})}
        />
      )}
      {topic && (
        <>
          <h2 className="font-display text-hero-name font-bold break-words">{topic.title}</h2>
          <RuleRows inset label={topic.title} rules={rulesOf(topic.id)} onOpen={openRule} />
        </>
      )}
      {view.kind === 'home' && (
        <>
          <SearchField value={query} onChange={setQuery} />
          {query.trim() ? (
            <SearchResults inset query={query} hits={searchRules(query)} onOpen={openRule} onTopic={openTopic} />
          ) : (
            <>
              {now.length > 0 && (
                <>
                  <h3 className="text-support font-bold text-ink-soft">Agora neste combate</h3>
                  <Rows inset label="Agora neste combate" rows={now.map((r) => ({ id: r.ruleId, title: ruleById(r.ruleId)?.title ?? '', line: r.line, condition: ruleById(r.ruleId)?.condition }))} onOpen={openRule} />
                </>
              )}
              <h3 className="text-support font-bold text-ink-soft">Assuntos</h3>
              <TopicRows inset onOpen={openTopic} />
            </>
          )}
        </>
      )}
    </Sheet>
  )
}

/** The book at the top of the fight. */
export function RulesButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" aria-label="Regras" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex size-touch shrink-0 items-center justify-center rounded-full bg-surface text-ink">
        <BookIcon />
      </button>
      {open && <RulesSheet onClose={() => setOpen(false)} />}
    </>
  )
}
