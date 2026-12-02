import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Profile } from '../types'
import { DecorIcon } from '../events/natal-2026/decor'
import { Sheet } from './ui'
import { Icon } from './Icons'
import { errText } from '../lib/api'
import { claimXFollow } from '../lib/mimos'

export const X_URL = 'https://x.com/mimemoraapp'
export const X_USER = '@mimemoraapp'

// ---------- quando lembrar ----------
// O aviso é discreto: aparece um pouquinho depois de entrar na loja, a pessoa pode dispensar e ele só volta depois de um tempo
// que cresce a cada "agora não" (7, 21 e 60 dias). Guardado no navegador, separado por conta. Quem resgatou nunca mais vê.
// Além do aviso, a loja tem sempre uma linha pequena (enquanto a almofada não for resgatada): é por ali que dá para mudar de ideia.
const WAIT_DAYS = [7, 21, 60]
const DAY = 86_400_000
type Snooze = { n: number; until: number }
const key = (uid: string) => `xfollow:${uid}`
const readSnooze = (uid: string): Snooze => {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) ?? 'null') as Snooze | null
    if (v && Number.isFinite(v.n) && Number.isFinite(v.until)) return v
  } catch { /* sem armazenamento: trata como primeira vez */ }
  return { n: 0, until: 0 }
}
const writeSnooze = (uid: string, v: Snooze) => { try { localStorage.setItem(key(uid), JSON.stringify(v)) } catch { /* ok */ } }

type Props = { me: Profile; owned: boolean; onClaimed: () => void; onNotify: (m: string) => void }

// Seguir @mimemoraapp no X dá a decoração exclusiva "Almofada de coração".
// O site não consegue confirmar se a pessoa segue de verdade (o X não libera essa consulta de graça), então o resgate vale pelo toque em
// "seguir no X" ou em "já sigo". É só uma decoração, sem mimos, por isso a confiança é razoável.
export function XFollowGift({ me, owned, onClaimed, onNotify }: Props) {
  const uid = me.id ?? ''
  const [popup, setPopup] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (owned || !uid) { setPopup(false); return }
    if (Date.now() < readSnooze(uid).until) return
    const t = window.setTimeout(() => setPopup(true), 2500)
    return () => window.clearTimeout(t)
  }, [owned, uid])

  const later = () => {
    const s = readSnooze(uid)
    writeSnooze(uid, { n: s.n + 1, until: Date.now() + WAIT_DAYS[Math.min(s.n, WAIT_DAYS.length - 1)] * DAY })
    setPopup(false)
  }
  const claim = async (openX: boolean) => {
    if (busy) return
    if (openX) window.open(X_URL, '_blank', 'noopener,noreferrer')   // dentro do toque, para o navegador não bloquear a aba
    setBusy(true); setErr('')
    try {
      const got = await claimXFollow()
      setPopup(false); setSheet(false)
      onClaimed()
      onNotify(got ? 'Almofada de coração adicionada aos seus itens! 💗' : 'Você já tinha resgatado a almofada.')
    } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }

  if (owned) return null
  return (
    <>
      <button onClick={() => { setErr(''); setSheet(true) }} className="mx-auto flex items-center gap-1.5 text-xs text-cream/65 underline-offset-2 hover:text-cream hover:underline">
        <span aria-hidden="true">💗</span> siga {X_USER} no X e ganhe uma almofada de coração
      </button>

      {popup && !sheet && createPortal(
        <aside className="sheet fixed bottom-[5.25rem] left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-white/15 bg-night-2/95 p-3 shadow-xl backdrop-blur" aria-label={`Seguir ${X_USER} no X`}>
          <div className="flex items-start gap-3">
            <DecorIcon itemKey="almofada" className="h-10 w-12 shrink-0" />
            <div className="min-w-0 flex-1 text-left">
              <p className="text-sm font-bold leading-tight">Siga {X_USER} no X</p>
              <p className="text-xs text-cream/70">e ganhe uma almofada de coração para o seu cenário.</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                <button onClick={() => claim(true)} disabled={busy} className="pill disabled:opacity-60">seguir no X</button>
                <button onClick={() => claim(false)} disabled={busy} className="text-xs font-bold text-gold underline">já sigo</button>
              </div>
            </div>
            <button onClick={later} aria-label="Agora não" className="-mr-1 -mt-1 rounded-full p-1.5 text-cream/60 hover:bg-white/10"><Icon name="close" className="h-4 w-4" /></button>
          </div>
          {err && <p className="mt-2 text-xs font-bold text-gold" role="alert">{err}</p>}
        </aside>,
        document.body,
      )}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Almofada de coração">
        <div className="space-y-3 text-center">
          <DecorIcon itemKey="almofada" className="mx-auto h-24" />
          <p className="text-sm text-cream/85">Siga <b>{X_USER}</b> no X e ganhe a <b>almofada de coração rosa</b>, uma decoração exclusiva para o chão do seu cenário. Ela aparece em <b>meus itens</b> e não é vendida na loja.</p>
          <button onClick={() => claim(true)} disabled={busy} className="cta disabled:opacity-60">{busy ? 'Entregando…' : `Seguir ${X_USER} no X`}</button>
          <button onClick={() => claim(false)} disabled={busy} className="text-sm font-bold text-gold underline disabled:opacity-60">já sigo, resgatar a almofada</button>
          <p className="text-[11px] text-cream/50">Não conseguimos conferir o seguir de forma automática, então confiamos em você 💗</p>
          <p className="min-h-5 text-sm font-bold text-gold" role="alert">{err}</p>
        </div>
      </Sheet>
    </>
  )
}
