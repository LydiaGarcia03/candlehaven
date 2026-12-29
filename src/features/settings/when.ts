const FORMAT = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** "29 de dezembro às 21:40", in the device's time zone. */
export const formatWhen = (at: number) => FORMAT.format(at)
