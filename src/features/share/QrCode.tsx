import qrcode from 'qrcode-generator'

/** The invite as a QR code, made on the device. Always dark on white: cameras need it. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const code = qrcode(0, 'M')
  code.addData(text)
  code.make()
  const size = code.getModuleCount()
  let path = ''
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`
  return (
    <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label={label} shapeRendering="crispEdges" className="w-40 shrink-0 rounded-base bg-paper">
      <path d={path} fill="var(--color-on-accent)" />
    </svg>
  )
}
