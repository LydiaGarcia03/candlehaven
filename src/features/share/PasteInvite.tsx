import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { readInviteId } from './text.ts'

/** "Entrar com convite": on the iPhone the link opens in Safari, apart from the installed app, so it is pasted here. */
export function PasteInvite({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [notice, setNotice] = useState('')
  const id = readInviteId(text)
  const paste = async () => {
    try {
      setText(await navigator.clipboard.readText())
      setNotice('')
    } catch {
      setNotice('O aparelho não deixou ler o que foi copiado. Segure o campo abaixo e escolha "Colar".')
    }
  }
  return (
    <Sheet
      title="Entrar com convite"
      onClose={onClose}
      footer={
        <Button
          main
          disabled={!id}
          onClick={() => {
            onClose()
            void navigate(`/convite/${id}`)
          }}
        >
          Abrir convite
        </Button>
      }
    >
      <p className="text-body">Cole aqui o convite que te mandaram.</p>
      <Button variant="secondary" onClick={() => void paste()}>
        Colar convite
      </Button>
      {notice && (
        <p role="status" className="text-support">
          {notice}
        </p>
      )}
      <input
        value={text}
        aria-label="Convite"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink"
      />
      {text.trim() !== '' && !id && <p className="text-support">Isto não parece um convite. Copie o link inteiro.</p>}
    </Sheet>
  )
}
