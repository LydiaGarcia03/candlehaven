import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { backupStatus, deviceSummary, importBackup, parseBackup, summarize, undoImport, type Backup, type BackupSummary } from '../../db/backup.ts'
import { Button } from '../../ui/Button.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ExportBackup } from './ExportBackup.tsx'
import { formatWhen } from './when.ts'

const REFUSED = {
  notBackup: 'Este arquivo não é um backup do Candlehaven. Escolha o arquivo .json que o app exportou.',
  newer: 'Este backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo.',
  damaged: 'Este backup está incompleto ou foi alterado. Nada mudou neste aparelho.',
}

/** Export and import. Importing shows both sides first, and can be undone. */
export function BackupPanel() {
  const input = useRef<HTMLInputElement>(null)
  const status = useLiveQuery(() => backupStatus(), [])
  const here = useLiveQuery(() => deviceSummary(), [])
  const [picked, setPicked] = useState<Backup>()
  const [undoing, setUndoing] = useState(false)
  const [notice, setNotice] = useState('')

  const read = async (file: File) => {
    const parsed = parseBackup(await file.text())
    if (parsed.ok) {
      setNotice('')
      setPicked(parsed.backup)
    } else setNotice(REFUSED[parsed.reason])
  }
  const run = (work: Promise<unknown>, done: string) => {
    setPicked(undefined)
    setUndoing(false)
    work.then(
      () => setNotice(done),
      () => setNotice('Não deu certo, e nada mudou neste aparelho. Tente de novo.'),
    )
  }

  return (
    <Panel className="flex flex-col gap-2">
      <h2 className="font-display text-name font-bold">Backup</h2>
      <p className="text-support text-ink-soft">
        Um arquivo com todas as campanhas, personagens e combates deste aparelho. Guarde fora do celular. Quem abrir o arquivo vê as
        missões pessoais.
      </p>
      <ExportBackup />
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        aria-label="Arquivo de backup"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // The same file can be picked again later.
          event.target.value = ''
          if (file) void read(file)
        }}
      />
      <Button variant="secondary" onClick={() => input.current?.click()}>
        Importar backup
      </Button>
      {notice && (
        <p role="status" className="text-body font-bold">
          {notice}
        </p>
      )}
      {status?.importedAt !== undefined && (
        <Button variant="text" className="self-start" onClick={() => setUndoing(true)}>
          Desfazer a importação
        </Button>
      )}

      {picked && here && (
        <Sheet
          title="Importar backup"
          onClose={() => setPicked(undefined)}
          footer={
            <div className="flex flex-col gap-2">
              <Button main onClick={() => run(importBackup(picked), 'Backup importado.')}>
                Substituir por este arquivo
              </Button>
              <Button variant="secondary" onClick={() => setPicked(undefined)}>
                Cancelar
              </Button>
            </div>
          }
        >
          <p className="text-body">Isto substitui tudo o que está neste aparelho.</p>
          <div className="grid grid-cols-2 gap-2">
            <Side title="No arquivo" when={formatWhen(picked.exportedAt)} summary={summarize(picked)} />
            <Side title="No aparelho" when="Agora" summary={here} />
          </div>
          <p className="text-support text-ink-soft">O app guarda uma cópia do que está aqui, para dar para desfazer.</p>
        </Sheet>
      )}
      {undoing && status?.importedAt !== undefined && (
        <Sheet
          title="Desfazer a importação"
          onClose={() => setUndoing(false)}
          footer={
            <Button main onClick={() => run(undoImport(), 'Importação desfeita.')}>
              Voltar ao que estava antes
            </Button>
          }
        >
          <p className="text-body">
            Volta tudo ao que estava antes de {formatWhen(status.importedAt)}. O que vocês jogaram depois disso se perde: exporte um backup
            antes, se quiser guardar.
          </p>
        </Sheet>
      )}
    </Panel>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function Side({ title, when, summary }: { title: string; when: string; summary: BackupSummary }) {
  return (
    <div className="rounded-base bg-ground p-3">
      <h3 className="text-strong font-bold">{title}</h3>
      <ul className="text-support text-ink-soft">
        <li>{when}</li>
        <li>{plural(summary.campaigns, 'campanha', 'campanhas')}</li>
        <li>{plural(summary.characters, 'personagem', 'personagens')}</li>
        <li>{plural(summary.won, 'cenário vencido', 'cenários vencidos')}</li>
      </ul>
    </div>
  )
}
