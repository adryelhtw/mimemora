import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Avatar } from './ui'
import { ago, inboxCount, readInbox } from '../lib/inbox'
import type { InboxItem } from '../lib/inbox'
import type { Profile } from '../types'

// Foto do perfil no cabeçalho: ganha um pontinho quando há novidade; ao tocar, abre a lista (e depois de vista, ela some).
export function InboxMenu({ me }: { me: Profile }) {
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [items, setItems] = useState<InboxItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const openRef = useRef(false)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const load = useCallback(async () => {
    setFailed(false)
    try { setItems(await readInbox()); setCount(0) } catch { setFailed(true); setItems([]) }
  }, [])
  const close = useCallback(() => { setOpen(false); setItems(null) }, [])
  useEffect(() => { openRef.current = open }, [open])

  // pontinho: confere ao abrir o site, a cada minuto, ao voltar para a aba e quando chega um push
  useEffect(() => {
    const refresh = () => { if (openRef.current) load(); else inboxCount().then(setCount) }
    refresh()
    const t = setInterval(refresh, 60000)
    const onVis = () => { if (document.visibilityState === 'visible') refresh() }
    const onMsg = (e: MessageEvent) => { if ((e.data as { type?: string } | null)?.type === 'push') refresh() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', refresh)
    navigator.serviceWorker?.addEventListener('message', onMsg)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', refresh)
      navigator.serviceWorker?.removeEventListener('message', onMsg)
    }
  }, [load])

  useEffect(() => { close() }, [pathname, close])
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) close() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [open, close])

  const toggle = () => { if (open) close(); else { setOpen(true); load() } }
  const go = (url: string) => { close(); navigate(url) }

  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" onClick={toggle} aria-haspopup="true" aria-expanded={open} aria-label={count > 0 ? 'Notificações: há novidades' : 'Notificações'} className="relative block rounded-full">
        <Avatar p={me} size={42} />
        {count > 0 && <span aria-hidden="true" className="absolute right-0 top-0 h-3 w-3 rounded-full bg-[#ff7a9a] ring-2 ring-[#0a1a33]" />}
      </button>
      {open && (
        <div role="dialog" aria-label="Notificações" className="card absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-1.5rem))] p-2 text-left shadow-2xl" style={{ background: 'rgba(10,26,51,.98)' }}>
          <div className="max-h-80 overflow-y-auto">
            {items === null && <p className="p-3 text-sm text-cream/60">carregando…</p>}
            {items !== null && failed && <p className="p-3 text-sm text-cream/60">não consegui carregar agora. tente de novo em instantes.</p>}
            {items !== null && !failed && items.length === 0 && <p className="p-3 text-sm text-cream/60">nada novo por aqui ✨</p>}
            {items?.map((n) => (
              <button key={n.id} type="button" onClick={() => go(n.url)} className="block w-full rounded-md p-2.5 text-left hover:bg-white/5">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold">{n.title}</span>
                  <span className="shrink-0 text-[10px] text-cream/45">{ago(n.created_at)}</span>
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-cream/75">{n.body}</span>
              </button>
            ))}
          </div>
          <Link to="/perfil" onClick={close} className="mt-1 block border-t border-white/10 px-2.5 pt-2 text-xs font-bold text-gold underline">ver meu perfil</Link>
        </div>
      )}
    </div>
  )
}
