import { useEffect, useState } from 'react'
import { enablePush, pushState } from '../lib/push'

const KEY = 'push:nudge-until'

// Convite discreto (some por 7 dias se dispensado). O pedido de permissão só aparece depois do toque no botão.
export function PushNudge({ onNotify }: { onNotify: (m: string) => void }) {
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    try { if (Number(localStorage.getItem(KEY) ?? 0) > Date.now()) return } catch { /* ok */ }
    pushState().then((s) => { if (alive && s === 'off') setShow(true) })
    return () => { alive = false }
  }, [])

  if (!show) return null
  const later = () => { try { localStorage.setItem(KEY, String(Date.now() + 7 * 86400000)) } catch { /* ok */ } setShow(false) }
  const yes = async () => {
    setBusy(true)
    try { const s = await enablePush(); if (s === 'on') { setShow(false); onNotify('Avisos ligados! 🔔✨') } else later() } catch { onNotify('Não consegui ligar os avisos agora.') }
    setBusy(false)
  }
  return (
    <div className="card mb-3 flex items-center gap-3 p-3 text-left" role="region" aria-label="Ligar avisos">
      <p className="min-w-0 flex-1 text-sm">Quer um recadinho quando alguém aparecer na sua árvore ou a roleta liberar outro giro? 🔔</p>
      <button className="pill pill-compact" onClick={yes} disabled={busy}>ligar</button>
      <button className="text-xs font-bold text-cream/60 underline" onClick={later}>depois</button>
    </div>
  )
}
