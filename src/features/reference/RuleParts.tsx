import { RULE_TOPICS, type Rule, type RuleParagraph } from '../../content/rules.ts'
import { isNegative } from '../../rules/conditions.ts'
import { Button } from '../../ui/Button.tsx'
import { ForwardIcon } from '../../ui/icons.tsx'
import { RuleTableView } from './RuleTables.tsx'
import { ruleById, type RuleHit } from './search.ts'

/** Pieces of the rules lookup. They only say what was tapped, so a screen and a panel can both use them. */

interface Row {
  id: string
  title: string
  line: string
}

/** One tappable line each: a name and a few words. */
function Rows({ label, rows, onOpen }: { label: string; rows: readonly Row[]; onOpen: (id: string) => void }) {
  return (
    <ul aria-label={label} className="divide-y divide-line rounded-base bg-surface px-4">
      {rows.map((row) => (
        <li key={row.id}>
          <button type="button" onClick={() => onOpen(row.id)} className="flex min-h-touch w-full items-center gap-3 py-2 text-left">
            <span className="min-w-0 flex-1">
              <span className="block font-display text-name font-bold break-words">{row.title}</span>
              <span className="block text-support text-ink-soft">{row.line}</span>
            </span>
            <ForwardIcon />
          </button>
        </li>
      ))}
    </ul>
  )
}

export function TopicRows({ onOpen }: { onOpen: (topic: string) => void }) {
  return <Rows label="Assuntos" rows={RULE_TOPICS.map((t) => ({ id: t.id, title: t.title, line: t.hint }))} onOpen={onOpen} />
}

export function RuleRows({ label, rules, onOpen }: { label: string; rules: readonly Rule[]; onOpen: (id: string) => void }) {
  return <Rows label={label} rows={rules.map((r) => ({ id: r.id, title: r.title, line: r.short }))} onOpen={onOpen} />
}

export function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-support text-ink-soft">Buscar</span>
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        placeholder="Ex.: descanso, armadilha"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // The list is already there: closing the keyboard shows it.
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
        className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink placeholder:text-ink-soft"
      />
    </label>
  )
}

/** What the search found, or the topics when nothing matches. */
export function SearchResults({ query, hits, onOpen, onTopic }: { query: string; hits: readonly RuleHit[]; onOpen: (id: string) => void; onTopic: (topic: string) => void }) {
  if (hits.length === 0) {
    return (
      <>
        <p role="status" className="text-body break-words">
          Nenhuma regra com “{query.trim()}”.
        </p>
        <p className="text-support text-ink-soft">Tente uma palavra mais curta, ou abra um assunto:</p>
        <div className="flex flex-wrap gap-2">
          {RULE_TOPICS.map((t) => (
            <Button key={t.id} variant="secondary" onClick={() => onTopic(t.id)}>
              {t.title}
            </Button>
          ))}
        </div>
      </>
    )
  }
  return (
    <>
      <p role="status" className="text-support text-ink-soft">
        {hits.length} {hits.length === 1 ? 'regra' : 'regras'}
      </p>
      <Rows
        label="Regras encontradas"
        rows={hits.map(({ rule, alias }) => ({ id: rule.id, title: rule.title, line: alias ? `${rule.short}. Também: ${alias}` : rule.short }))}
        onOpen={onOpen}
      />
    </>
  )
}

function Paragraph({ lead, text }: RuleParagraph) {
  return (
    <p className="text-body">
      {lead && <b>{lead}: </b>}
      {text}
    </p>
  )
}

/** A rule in full. A condition opens on its own color, like its chip. */
export function RuleView({ rule, heading: Heading = 'h1', onOpen }: { rule: Rule; heading?: 'h1' | 'h2'; onOpen: (id: string) => void }) {
  const [first, ...rest] = rule.body
  const title = <Heading className="font-display text-hero-name font-bold break-words">{rule.title}</Heading>
  const related = (rule.seeAlso ?? []).flatMap((id) => ruleById(id) ?? [])
  return (
    <article className="flex flex-col gap-3">
      {rule.condition ? (
        <div className={`flex flex-col gap-1 rounded-hero p-4 ${isNegative(rule.condition) ? 'bg-poison text-on-poison' : 'bg-ink text-on-accent'}`}>
          {title}
          {first && <Paragraph {...first} />}
        </div>
      ) : (
        <>
          {title}
          {first && <Paragraph {...first} />}
        </>
      )}
      {rule.table && <RuleTableView table={rule.table} title={rule.title} />}
      {rest.map((p) => (
        <Paragraph key={`${p.lead ?? ''}${p.text}`} {...p} />
      ))}
      {related.length > 0 && (
        <section className="flex flex-col gap-2 pt-1">
          <h2 className="text-support font-bold text-ink-soft">Veja também</h2>
          <div className="flex flex-wrap gap-2">
            {related.map((r) => (
              <Button key={r.id} variant="secondary" onClick={() => onOpen(r.id)}>
                {r.title}
              </Button>
            ))}
          </div>
        </section>
      )}
      <p className="text-support text-ink-soft">Manual, página {rule.page}</p>
    </article>
  )
}
