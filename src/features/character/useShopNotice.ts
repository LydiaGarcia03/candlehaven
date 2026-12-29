import { useState } from 'react'
import type { ShopNotice } from './ItemSheet.tsx'

/** The last purchase or sale on this screen, and its "Desfazer". */
export function useShopNotice() {
  const [notice, setNotice] = useState<ShopNotice>()
  const undo = notice?.undo
  return {
    notice: notice && {
      text: notice.text,
      onUndo:
        undo &&
        (() => {
          void undo().then((done) => setNotice({ text: done ? 'Desfeito.' : 'Não dá mais para desfazer: o ouro ou o item já mudou de lugar.' }))
        }),
    },
    setNotice,
  }
}
