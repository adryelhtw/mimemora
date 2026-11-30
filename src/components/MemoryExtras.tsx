import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { GlowGiver, MemoryGift } from '../lib/mimos'
import { fetchGlowGivers, fetchMemoryGifts } from '../lib/mimos'
import { toProfile } from '../lib/api'
import { Avatar } from './ui'

const fmt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })

// Seções extras de uma memória (histórico): "Brilhos Mágicos recebidos" e "Quem iluminou esta árvore?". Os Presentes Misteriosos ficam na própria árvore (caixas no pé).
// Tudo vem do banco (funções memory_gifts / memory_glow_givers), que só devolvem linhas se a memória puder ser vista por quem pede.
export function MemoryExtras({ participationId, isOwner }: { participationId: string; isOwner: boolean }) {
  const [gifts, setGifts] = useState<MemoryGift[] | null>(null)
  const [givers, setGivers] = useState<GlowGiver[] | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    try {
      const [g, b] = await Promise.all([fetchMemoryGifts(participationId), fetchGlowGivers(participationId)])
      setGifts(g); setGivers(b); setErr('')
    } catch { setErr('Não consegui carregar os presentes agora.') }
  }, [participationId])
  useEffect(() => { load() }, [load])

  const list = (gifts ?? []).filter((g) => g.kind === 'brilho')

  return (
    <div className="space-y-3 text-left">
      {err && <p className="text-sm font-bold text-gold" role="alert">{err}</p>}

      <div className="rounded-xl bg-black/20 p-3">
        <h3 className="font-display text-lg text-gold">Brilhos Mágicos recebidos</h3>
        {!gifts && !err && <p className="text-sm text-cream/70">Carregando…</p>}
        {gifts && !list.length && <p className="text-sm text-cream/70">Nenhum Brilho Mágico chegou a esta árvore.</p>}
        <ul className="mt-1 space-y-2">
          {list.map((g) => (
            <li key={g.id} className="card p-3 text-sm">
              <b>Brilho Mágico</b> de <Link to={`/u/${g.sender}`} className="font-bold text-gold">@{g.sender}</Link>
              <span className="block text-xs text-cream/65">{fmt(g.createdAt)}</span>
              <span className="mt-1 block text-cream/70">Iluminou a árvore por 3 dias.</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl bg-black/20 p-3">
        <h3 className="font-display text-lg text-gold">Quem iluminou esta árvore?</h3>
        {givers && !givers.length && <p className="text-sm text-cream/70">{isOwner ? 'Ninguém enviou Brilho Mágico para a sua árvore.' : 'Ninguém enviou Brilho Mágico para esta árvore.'}</p>}
        <ul className="mt-1 space-y-2">
          {(givers ?? []).map((u) => (
            <li key={u.username} className="flex items-center gap-3">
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
  )
}
