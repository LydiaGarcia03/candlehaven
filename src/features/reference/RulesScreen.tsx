import { useState } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { BackButton, BackLink } from '../../ui/BackLink.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { RuleRows, RuleView, SearchField, SearchResults, TopicRows } from './RuleParts.tsx'
import { ruleById, rulesOf, searchRules, topicById } from './search.ts'

/** A rule opens at its top, and going back returns to the same place in the list. */
export function RulesLayout() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  )
}

/** Opens rules and topics, remembering the name of the screen it leaves for the way back. */
function useOpen(from: string) {
  const navigate = useNavigate()
  return {
    openRule: (id: string) => void navigate(`/regras/${id}`, { state: { from } }),
    openTopic: (id: string) => void navigate(`/regras/assunto/${id}`),
  }
}

export function RulesScreen() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('busca') ?? '')
  const { openRule, openTopic } = useOpen(query.trim() ? 'Busca' : 'Regras')
  const change = (value: string) => {
    setQuery(value)
    // In the address, so coming back from a rule finds the same search.
    setParams(value.trim() ? { busca: value } : {}, { replace: true, preventScrollReset: true })
  }
  return (
    <Screen title="Regras">
      <SearchField value={query} onChange={change} />
      {query.trim() ? <SearchResults query={query} hits={searchRules(query)} onOpen={openRule} onTopic={openTopic} /> : <TopicRows onOpen={openTopic} />}
    </Screen>
  )
}

export function TopicScreen() {
  const { topicId = '' } = useParams()
  const topic = topicById(topicId)
  const { openRule } = useOpen(topic?.title ?? 'Regras')
  if (!topic) return <NoRule />
  return (
    <Screen title={topic.title} back={{ to: '/regras', label: 'Regras' }}>
      <RuleRows label={topic.title} rules={rulesOf(topic.id)} onOpen={openRule} />
    </Screen>
  )
}

export function RuleScreen() {
  const { ruleId = '' } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const rule = ruleById(ruleId)
  const { openRule } = useOpen(rule?.title ?? 'Regras')
  if (!rule) return <NoRule />
  const from = (state as { from?: string } | null)?.from
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-4">
      {from ? <BackButton label={from} onClick={() => void navigate(-1)} /> : <BackLink to={`/regras/assunto/${rule.topic}`} label={topicById(rule.topic)?.title ?? 'Regras'} />}
      <RuleView rule={rule} onOpen={openRule} />
    </div>
  )
}

function NoRule() {
  return (
    <Screen title="Regra não encontrada" back={{ to: '/regras', label: 'Regras' }}>
      <Panel>
        <p className="text-body">Este endereço não tem uma regra. Procure na lista.</p>
      </Panel>
    </Screen>
  )
}
