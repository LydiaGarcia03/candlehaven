import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { backupStatus, createBackup, markExported } from '../../db/backup.ts'
import { Button, type ButtonProps } from '../../ui/Button.tsx'
import { formatWhen } from './when.ts'

/** Hands the browser the file to save. */
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const pad = (n: number) => String(n).padStart(2, '0')

function fileName(at: number): string {
  const d = new Date(at)
  return `candlehaven-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`
}

/** "Exportar backup", with when the last one was made. */
export function ExportBackup({ variant = 'primary' }: { variant?: ButtonProps['variant'] }) {
  const status = useLiveQuery(() => backupStatus(), [])
  const [failed, setFailed] = useState(false)
  const save = async () => {
    try {
      const backup = await createBackup()
      download(fileName(backup.exportedAt), JSON.stringify(backup))
      await markExported(backup.exportedAt)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  return (
    <>
      <p className="text-support text-ink-soft">Último backup: {status?.exportedAt === undefined ? 'nunca' : formatWhen(status.exportedAt)}.</p>
      <Button variant={variant} onClick={() => void save()}>
        Exportar backup
      </Button>
      {failed && (
        <p role="alert" className="text-support">
          Não foi possível criar o arquivo. Tente de novo.
        </p>
      )}
    </>
  )
}
