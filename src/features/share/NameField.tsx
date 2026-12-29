/** How the others will see this person. */
export function NameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-strong font-bold">Como a mesa te chama?</span>
      <input
        value={value}
        maxLength={40}
        autoComplete="nickname"
        placeholder="Seu nome"
        onChange={(event) => onChange(event.target.value)}
        className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink placeholder:text-ink-soft"
      />
    </label>
  )
}
