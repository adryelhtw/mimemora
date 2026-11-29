import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Avatar } from './ui'
import { ago, clearInbox, inboxCount, readInbox, restoreInbox } from '../lib/inbox'
import type { InboxItem } from '../lib/inbox'
import type { Profile } from '../types'

const merge = (cur: InboxItem[], back: InboxItem[]) =>
  [...cur, ...back.filter((b) => !cur.some((c) => c.id === b.id))].sort((a, b) => b.created_at.localeCompare(a.created_at))

// Foto do perfil no cabeçalho: pontinho quando há novidade; ao tocar, abre o histórico.
// Abrir tira o pontinho, mas as notificações ficam na lista até serem limpadas (e dá para desfazer a limpeza).
export function InboxMenu({ me }: { me: Profile }) {
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [items, setItems] = useState<InboxItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [undo, setUndo] = useState<InboxItem[] | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const openRef = useRef(false)
  const undoTimer = useRef<number | undefined>(undefined)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const load = useCallback(async () => {
    setFailed(false)
    try { setItems(await readInbox()); setCount(0) } catch { setFailed(true); setItems([]) }
  }, [])
  const close = useCallback(() => { setOpen(false); setItems(null); setUndo(null); window.clearTimeout(undoTimer.current) }, [])
  useEffect(() => { openRef.current = open }, [open])
  useEffect(() => () => window.clearTimeout(undoTimer.current), [])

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

  // limpar: some da lista na hora, com 10 s para desfazer
  const removeItems = (gone: InboxItem[]) => {
    if (!gone.length) return
    setItems((cur) => (cur ?? []).filter((n) => !gone.some((g) => g.id === n.id)))
    setUndo((cur) => [...(cur ?? []), ...gone])
    window.clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => setUndo(null), 10000)
    clearInbox(gone.map((g) => g.id)).catch(() => { setItems((cur) => merge(cur ?? [], gone)); setUndo(null) })
  }
  const undoNow = () => {
    const back = undo
    if (!back?.length) return
    setUndo(null)
    window.clearTimeout(undoTimer.current)
    setItems((cur) => merge(cur ?? [], back))
    restoreInbox(back.map((b) => b.id)).catch(() => undefined)
  }

  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" onClick={toggle} aria-haspopup="true" aria-expanded={open} aria-label={count > 0 ? 'Notificações: há novidades' : 'Notificações'} className="relative block rounded-full">
        <Avatar p={me} size={42} />
        {count > 0 && <span aria-hidden="true" className="absolute right-0 top-0 h-3 w-3 rounded-full bg-[#ff7a9a] ring-2 ring-[#0a1a33]" />}
      </button>
      {open && (
        <div role="dialog" aria-label="Notificações" className="card absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-1.5rem))] p-2 text-left shadow-2xl" style={{ background: 'rgba(10,26,51,.98)' }}>
          <div className="flex items-center justify-between px-2.5 pb-1 pt-0.5">
            <span className="text-xs font-bold text-cream/60">notificações</span>
            {items !== null && items.length > 0 && <button type="button" onClick={() => removeItems(items)} className="text-xs font-bold text-gold underline">limpar tudo</button>}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items === null && <p className="p-3 text-sm text-cream/60">carregando…</p>}
            {items !== null && failed && <p className="p-3 text-sm text-cream/60">não consegui carregar agora. tente de novo em instantes.</p>}
            {items !== null && !failed && items.length === 0 && <p className="p-3 text-sm text-cream/60">{undo?.length ? 'tudo limpo ✨' : 'nada por aqui ✨'}</p>}
            {items?.map((n) => (
              <div key={n.id} className={`flex items-start gap-1 rounded-md hover:bg-white/5 ${n.unread ? '' : 'opacity-70'}`}>
                <button type="button" onClick={() => go(n.url)} className="block min-w-0 flex-1 p-2.5 text-left">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold">{n.unread && <span aria-label="nova" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#ff7a9a]" />}{n.title}</span>
                    <span className="shrink-0 text-[10px] text-cream/45">{ago(n.created_at)}</span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-cream/75">{n.body}</span>
                </button>
                <button type="button" onClick={() => removeItems([n])} aria-label="Remover esta notificação" className="shrink-0 p-2.5 text-xs text-cream/40 hover:text-cream">✕</button>
              </div>
            ))}
          </div>
          {undo && undo.length > 0 && (
            <div className="mt-1 flex items-center justify-between gap-2 rounded-md bg-white/10 px-2.5 py-2 text-xs">
              <span>{undo.length === 1 ? '1 notificação removida' : `${undo.length} notificações removidas`}</span>
              <button type="button" onClick={undoNow} className="font-bold text-gold underline">desfazer</button>
            </div>
          )}
          <Link to="/perfil" onClick={close} className="mt-1 block border-t border-white/10 px-2.5 pt-2 text-xs font-bold text-gold underline">ver meu perfil</Link>
        </div>
      )}
    </div>
  )
}
