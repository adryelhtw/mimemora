import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import type { GlowGiver } from '../lib/mimos'
import { fetchGlowGivers } from '../lib/mimos'
import { toProfile } from '../lib/api'
import { Avatar } from './ui'
import { Icon } from './Icons'

const fmt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })

// Janelinha da estrelinha "brilhos mágicos" da memória: quem enviou Brilho Mágico para esta árvore (registro/histórico).
// Os dados vêm do banco (memory_glow_givers), que só devolve linhas se a memória puder ser vista por quem pede.
export function GlowModal({ open, onClose, participationId, ownerName, owner }: { open: boolean; onClose: () => void; participationId: string; ownerName: string; owner: boolean }) {
  const [givers, setGivers] = useState<GlowGiver[] | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!open) return
    let alive = true
    setGivers(null); setErr('')
    fetchGlowGivers(participationId).then((g) => { if (alive) setGivers(g) }).catch(() => { if (alive) setErr('Não consegui carregar agora.') })
    return () => { alive = false }
  }, [open, participationId])

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    const was = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = was }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Brilhos Mágicos">
      <button aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" tabIndex={-1} />
      <div className="sheet relative flex max-h-[80dvh] w-full max-w-sm flex-col rounded-3xl border border-white/10 bg-night-2 p-4 shadow-2xl">
        <header className="flex items-center justify-between gap-2">
          <div className="min-w-0 leading-tight">
            <p className="font-display text-xl text-gold">✦ Brilhos Mágicos</p>
            <p className="text-xs text-cream/60">{owner ? 'quem iluminou a sua árvore' : `quem iluminou a árvore de @${ownerName}`}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar" autoFocus className="rounded-full p-2 hover:bg-white/10"><Icon name="close" /></button>
        </header>
        <div className="mt-3 min-h-[80px] flex-1 overflow-y-auto" aria-live="polite">
          {err && <p className="text-sm font-bold text-gold" role="alert">{err}</p>}
          {!givers && !err && <p className="text-sm text-cream/70">Carregando…</p>}
          {givers && !givers.length && <p className="text-sm text-cream/70">{owner ? 'Ninguém enviou Brilho Mágico para a sua árvore.' : 'Ninguém enviou Brilho Mágico para esta árvore.'}</p>}
          <ul className="space-y-2">
            {(givers ?? []).map((u) => (
              <li key={u.username} className="card flex items-center gap-3 p-3">
                <Avatar p={toProfile({ id: '', username: u.username, display_name: u.displayName, avatar_url: u.avatarUrl })} size={36} />
                <span className="min-w-0 flex-1 text-sm">
                  <Link to={`/u/${u.username}`} className="font-bold text-gold">@{u.username}</Link>
                  <span className="block text-xs text-cream/65">{u.total} {u.total === 1 ? 'Brilho Mágico' : 'Brilhos Mágicos'} · último em {fmt(u.lastAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  )
}
