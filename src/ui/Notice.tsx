import { Button } from './Button.tsx'

/** What just happened, with "Desfazer" when it can be taken back. */
export function Notice({ text, onUndo }: { text: string; onUndo?: (() => void) | undefined }) {
  return (
    <div role="status" className="flex items-center gap-2 rounded-base border-2 border-outline px-4 py-2">
      <p className="min-w-0 flex-1 text-support">{text}</p>
      {onUndo && (
        <Button variant="text" onClick={onUndo}>
          Desfazer
        </Button>
      )}
    </div>
  )
}
