import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TouchEvent } from 'react'
import type { Gift } from '../types'
import { BOX_COLORS } from '../events/natal-2026/Tree'
import { errText } from '../lib/api'
import { giftResult, openGift } from '../lib/mimos'
import type { GiftResult } from '../lib/mimos'
import { useMimos } from '../lib/mimosContext'
import { Icon } from './Icons'
import { RevealShare } from './RevealShare'
import { boxColor } from '../events/natal-2026/envelopes'

type Phase = 'loading' | 'closed' | 'shake' | 'open' | 'prize' | 'locked' | 'error'
type Prize = { title: string; sub: string }
type Props = {
  list: Gift[]                            // presentes misteriosos na ordem em que aparecem no pé da árvore
  index: number | null                    // null = fechado
  onIndex: (i: number) => void            // anterior/próximo
  onClose: () => void
  owner: boolean                          // quem está vendo é o dono da árvore
  ownerName: string                       // username do dono
  revealed: boolean                       // já passou da abertura (25/12 00:00)
  onOpened: (id: string) => void          // avisa a página que este presente acabou de ser aberto
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const fromResult = (r: GiftResult): Prize =>
  r.itemName ? { title: r.itemName, sub: r.itemDescription ?? '' }
    : r.mimos ? { title: `${r.mimos} mimos`, sub: '' }
    : { title: 'uma surpresa', sub: '' }

function GiftBoxArt({ color, open, shake, className }: { color: string; open: boolean; shake: boolean; className: string }) {
  return (
    <svg viewBox="0 0 120 100" className={`gbox mx-auto w-auto ${open ? 'is-open' : ''} ${shake ? 'is-shake' : ''} ${className}`} aria-hidden="true">
      <polygon className="gbox-burst" points="26,46 94,46 150,-60 -30,-60" fill="#fff3b0" fillOpacity=".45" />
      <rect x="10" y="46" width="100" height="48" rx="5" fill={color} stroke="#fff" strokeOpacity=".35" />
      <rect x="54" y="46" width="12" height="48" fill="#f2c46d" />
      <rect x="10" y="62" width="100" height="10" fill="#f2c46d" opacity=".9" />
      {open && <rect x="14" y="46" width="92" height="6" rx="2" fill="#1b1209" />}
      <g className="gbox-lid">
        <rect x="4" y="30" width="112" height="18" rx="5" fill={color} stroke="#fff" strokeOpacity=".35" />
        <rect x="54" y="30" width="12" height="18" fill="#f2c46d" />
        <path d="M60 30c-14-16-26-2-12 0zM60 30c14-16 26-2 12 0z" fill="none" stroke="#f2c46d" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  )
}

// Janela do Presente Misterioso (mesma ideia da janela dos enfeites). O dono abre tocando na caixa da árvore: a primeira abertura tem
// animação completa e sorteia o prêmio no servidor (open_gift). Depois de aberto, qualquer pessoa que veja a árvore toca na caixa e vê o que o dono ganhou.
export function GiftModal({ list, index, onIndex, onClose, owner, ownerName, revealed, onOpened }: Props) {
  const cur = index === null ? null : list[index] ?? null
  const { refresh } = useMimos()
  const [phase, setPhase] = useState<Phase>('loading')
  const [prize, setPrize] = useState<Prize | null>(null)
  const [full, setFull] = useState(false)
  const [err, setErr] = useState('')
  const timers = useRef<number[]>([])
  const touch = useRef<{ x: number; y: number } | null>(null)
  const curId = cur?.id
  const cbs = useRef({ owner, revealed, onOpened, refresh })

  useEffect(() => { cbs.current = { owner, revealed, onOpened, refresh } })

  useEffect(() => {
    if (!cur) return
    let alive = true
    const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [] }
    clear()
    setPrize(null); setErr(''); setFull(false); setPhase('loading')
    const g = cur
    const run = async (): Promise<{ prize: Prize; first: boolean } | null> => {
      const c = cbs.current
      if (!g.openedAt && c.owner && c.revealed) {
        try {
          const r = await openGift(g.id)   // o servidor confere dono, data e abertura única, e sorteia o prêmio
          c.onOpened(g.id)
          c.refresh(true).catch(() => undefined)
          const p: Prize = r.item_id
            ? { title: r.name ?? 'um item exclusivo', sub: 'Já está nos seus itens (Loja → meus itens).' }
            : { title: `${r.mimos} mimos`, sub: r.converted ? 'Você já tinha o item, então os mimos vieram no lugar!' : 'Já estão no seu saldo.' }
          return { prize: p, first: true }
        } catch (e) {
          const res = await giftResult(g.id).catch(() => null)   // já aberto em outro lugar: mostra o resultado
          if (res) return { prize: fromResult(res), first: false }
          throw e
        }
      }
      const res = await giftResult(g.id)
      return res ? { prize: fromResult(res), first: false } : null
    }
    run().then((r) => {
      if (!alive) return
      if (!r) { setPhase('locked'); return }
      setPrize(r.prize)
      if (r.first && !reduced()) {
        setFull(true)
        setPhase('closed')
        timers.current.push(window.setTimeout(() => alive && setPhase('shake'), 500))
        timers.current.push(window.setTimeout(() => alive && setPhase('open'), 1250))
        timers.current.push(window.setTimeout(() => alive && setPhase('prize'), 2400))
      } else setPhase('prize')
    }).catch((e) => { if (alive) { setErr(errText(e)); setPhase('error') } })
    return () => { alive = false; clear() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curId])

  const prev = index !== null && index > 0 ? index - 1 : null
  const next = index !== null && index < list.length - 1 ? index + 1 : null
  const open = index !== null

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft' && prev !== null) onIndex(prev)
      else if (e.key === 'ArrowRight' && next !== null) onIndex(next)
    }
    window.addEventListener('keydown', k)
    const was = document.body.style.overflow
    document.body.style.overflow = 'hidden'   // a página atrás não rola: ao fechar, a árvore está exatamente onde estava
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = was }
  }, [open, prev, next, onClose, onIndex])

  if (!cur || index === null) return null

  const from = cur.from ? `@${cur.from}` : 'alguém'
  const color = boxColor(cur.color) ?? BOX_COLORS[index % BOX_COLORS.length]
  const onStart = (e: TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY } }
  const onEnd = (e: TouchEvent) => {
    const s = touch.current; touch.current = null
    if (!s) return
    const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0 && next !== null) onIndex(next)
    else if (dx > 0 && prev !== null) onIndex(prev)
  }
  const animating = phase === 'closed' || phase === 'shake' || phase === 'open'
  const skip = () => { if (animating) { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; setPhase('prize') } }
  const showBox = phase !== 'error'
  const isOpen = phase === 'open' || phase === 'prize'

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Presente de ${from}`}>
      <button aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" tabIndex={-1} />
      <div className="sheet relative flex max-h-[88dvh] w-full max-w-sm flex-col rounded-3xl border border-white/10 bg-night-2 p-4 shadow-2xl" onTouchStart={onStart} onTouchEnd={onEnd}>
        <header className="flex items-center justify-between gap-2">
          <div className="min-w-0 leading-tight">
            <p className="truncate font-bold">Presente de {from}</p>
            <p className="text-xs text-cream/60">no pé da árvore de @{ownerName}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar presente" autoFocus className="rounded-full p-2 hover:bg-white/10"><Icon name="close" /></button>
        </header>

        <div className="min-h-[250px] flex-1 overflow-y-auto py-3" aria-live="polite">
          {phase === 'error' && <p className="py-16 text-center text-sm font-bold text-gold" role="alert">{err}</p>}
          {showBox && (
            <div onClick={skip} role="presentation">
              <GiftBoxArt color={color} open={isOpen} shake={phase === 'shake'} className={phase === 'prize' ? 'mt-10 h-20' : 'mt-14 h-28'} />
            </div>
          )}
          {animating && full && <p className="mt-3 text-center text-xs text-cream/50">toque para pular</p>}
          {phase === 'locked' && (
            <p className="mt-4 text-center text-sm text-cream/75">
              {revealed ? `Ainda fechado. Só @${ownerName} pode abrir este presente.` : 'O conteúdo é surpresa: ele só pode ser aberto na revelação.'}
            </p>
          )}
          {phase === 'prize' && prize && (
            <article key={cur.id} className={`letter-card mt-3 rounded-2xl border border-gold/30 bg-black/25 p-5 text-center ${full ? '' : 'simple'}`}>
              <p className="font-hand text-2xl leading-none text-gold">{owner ? 'Você ganhou' : `@${ownerName} ganhou`}</p>
              <p className="mt-2 font-display text-2xl leading-tight">{prize.title}</p>
              {prize.sub && <p className="mt-1 text-sm text-cream/75">{prize.sub}</p>}
            </article>
          )}
          {phase === 'prize' && prize && owner && <RevealShare card={{ kind: 'presente', owner: ownerName, from: cur.from, title: prize.title, sub: prize.sub, color }} />}
        </div>

        <footer className="flex items-center justify-between gap-2 pt-1">
          <button onClick={() => prev !== null && onIndex(prev)} disabled={prev === null} aria-label="Presente anterior" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 disabled:opacity-30"><Icon name="prev" /></button>
          <span className="text-xs text-cream/60">{index + 1} de {list.length}</span>
          <button onClick={() => next !== null && onIndex(next)} disabled={next === null} aria-label="Próximo presente" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 disabled:opacity-30"><Icon name="next" /></button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
