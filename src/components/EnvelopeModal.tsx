import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CSSProperties, TouchEvent } from 'react'
import type { Envelope } from '../types'
import { envColor } from '../events/natal-2026/envelopes'
import { errText } from '../lib/api'
import { envelopeImageUrl, openEnvelope, readEnvelope } from '../lib/envelopes'
import type { EnvelopeContent } from '../lib/envelopes'
import { Icon } from './Icons'
import { RevealShare } from './RevealShare'

type Phase = 'loading' | 'closed' | 'seal' | 'flap' | 'rise' | 'show' | 'error'
type Props = {
  list: Envelope[]                              // envelopes que dá para percorrer com < >: os já abertos (+ o que está sendo aberto agora), na ordem da árvore
  currentId: string | null                      // null = fechado
  onCurrent: (id: string) => void
  onClose: () => void
  owner: boolean                                // quem está vendo é o dono da árvore
  ownerName: string
  canOpen: boolean                              // dono e já passou de 25/12 00:00
  onOpened: (id: string, iso: string) => void   // este envelope acabou de ser aberto pela 1ª vez
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const PARTS = ['✦', '♥', '✿', '✦', '♥', '✧', '✦', '♥', '✿', '✧', '✦', '♥']
const burst = PARTS.map((c, i) => {
  const a = (i / PARTS.length) * Math.PI * 2
  return { c, dx: Math.round(Math.cos(a) * (70 + (i % 3) * 22)), dy: Math.round(Math.sin(a) * (60 + (i % 2) * 26) - 36), r: (i % 2 ? 1 : -1) * (40 + i * 9), gold: i % 3 !== 1 }
})
const preload = (url: string) => new Promise<void>((res) => { const im = new Image(); im.onload = () => res(); im.onerror = () => res(); im.src = url })

// Janela do Envelope. Só o dono abre, e só tocando no envelope da árvore: a 1ª abertura tem uma animação própria (selo quebra, aba abre,
// a imagem sobe com uma chuva de brilhos) e marca o envelope como aberto no servidor. As setas < > só passam pelos envelopes JÁ abertos.
export function EnvelopeModal({ list, currentId, onCurrent, onClose, owner, ownerName, canOpen, onOpened }: Props) {
  const index = currentId ? list.findIndex((e) => e.id === currentId) : -1
  const cur = index >= 0 ? list[index] : null
  const [phase, setPhase] = useState<Phase>('loading')
  const [data, setData] = useState<EnvelopeContent | null>(null)
  const [url, setUrl] = useState('')
  const [full, setFull] = useState(false)
  const [err, setErr] = useState('')
  const [imgFail, setImgFail] = useState(false)
  const timers = useRef<number[]>([])
  const touch = useRef<{ x: number; y: number } | null>(null)
  const cbs = useRef({ owner, canOpen, onOpened })
  useEffect(() => { cbs.current = { owner, canOpen, onOpened } })
  const curId = cur?.id

  useEffect(() => {
    if (!curId) return
    let alive = true
    const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [] }
    clear()
    setData(null); setUrl(''); setErr(''); setFull(false); setImgFail(false); setPhase('loading')
    const run = async () => {
      const c = cbs.current
      const d = c.owner && c.canOpen ? await openEnvelope(curId) : await readEnvelope(curId)   // dono: registra a 1ª abertura no servidor
      if (d.first && d.openedAt) c.onOpened(curId, d.openedAt)
      let u = ''
      try { u = await envelopeImageUrl(d.imagePath); await preload(u) } catch { u = '' }
      return { d, u }
    }
    run().then(({ d, u }) => {
      if (!alive) return
      setData(d); setUrl(u); setImgFail(!u)
      if (d.first && !reduced()) {
        setFull(true); setPhase('closed')
        timers.current.push(window.setTimeout(() => alive && setPhase('seal'), 700))
        timers.current.push(window.setTimeout(() => alive && setPhase('flap'), 1200))
        timers.current.push(window.setTimeout(() => alive && setPhase('rise'), 1800))
        timers.current.push(window.setTimeout(() => alive && setPhase('show'), 3000))
      } else setPhase('show')
    }).catch((e) => { if (alive) { setErr(errText(e)); setPhase('error') } })
    return () => { alive = false; clear() }
  }, [curId])

  const prev = index > 0 ? list[index - 1].id : null
  const next = index >= 0 && index < list.length - 1 ? list[index + 1].id : null
  const open = !!cur

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft' && prev) onCurrent(prev)
      else if (e.key === 'ArrowRight' && next) onCurrent(next)
    }
    window.addEventListener('keydown', k)
    const was = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = was }
  }, [open, prev, next, onClose, onCurrent])

  if (!cur) return null
  const from = cur.from ? `@${cur.from}` : 'alguém'
  const c = envColor(cur.color)
  const onStart = (e: TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY } }
  const onEnd = (e: TouchEvent) => {
    const s = touch.current; touch.current = null
    if (!s) return
    const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0 && next) onCurrent(next)
    else if (dx > 0 && prev) onCurrent(prev)
  }
  const animating = phase === 'closed' || phase === 'seal' || phase === 'flap' || phase === 'rise'
  const skip = () => { if (animating) { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; setPhase('show') } }
  const stage = phase === 'loading' || animating
  const cls = [phase === 'loading' || phase === 'closed' ? 'is-bob' : '', phase === 'seal' ? 'is-seal' : '', phase === 'flap' || phase === 'rise' ? 'is-open' : '', phase === 'rise' ? 'is-rise' : ''].join(' ')

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Envelope de ${from}`}>
      <button aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" tabIndex={-1} />
      <div className="sheet relative flex max-h-[90dvh] w-full max-w-sm flex-col rounded-3xl border border-white/10 bg-night-2 p-4 shadow-2xl" onTouchStart={onStart} onTouchEnd={onEnd}>
        <header className="flex items-center justify-between gap-2">
          <div className="min-w-0 leading-tight">
            <p className="truncate font-bold">Envelope de {from}</p>
            <p className="text-xs text-cream/60">na árvore de @{ownerName}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar envelope" autoFocus className="rounded-full p-2 hover:bg-white/10"><Icon name="close" /></button>
        </header>

        <div className="min-h-[280px] flex-1 overflow-y-auto overflow-x-hidden py-3" aria-live="polite">
          {phase === 'error' && <p className="py-16 text-center text-sm font-bold text-gold" role="alert">{err}</p>}
          {stage && (
            <div className={`xenv ${cls}`} style={{ '--eb': c.body, '--es': c.shade, '--ef': c.flap } as CSSProperties} onClick={skip} role="presentation">
              <div className="xenv-glow" /><div className="xenv-back" />
              <div className="xenv-photo">{url && <img src={url} alt="" />}</div>
              <div className="xenv-front" /><div className="xenv-flap" /><div className="xenv-seal">♥</div>
              {phase === 'rise' && (
                <div className="xenv-burst" aria-hidden="true">
                  {burst.map((b, i) => <i key={i} style={{ '--dx': `${b.dx}px`, '--dy': `${b.dy}px`, '--r': `${b.r}deg`, color: b.gold ? '#f5d98a' : '#ff9fb8', animationDelay: `${(i % 4) * 40}ms` } as CSSProperties}>{b.c}</i>)}
                </div>
              )}
            </div>
          )}
          {stage && full && <p className="text-center text-xs text-cream/50">toque para pular</p>}
          {phase === 'show' && data && (
            <article key={cur.id} className={`letter-card xenv-polaroid ${full ? '' : 'simple'}`}>
              {imgFail ? <p className="grid min-h-[140px] place-items-center rounded bg-[#e9dfc8] px-3 text-center text-sm">Não consegui carregar a imagem agora. Feche e abra de novo.</p> : <img src={url} alt={data.note || `Imagem enviada por ${from}`} onError={() => setImgFail(true)} />}
              <p className="mt-2 font-hand text-2xl leading-none text-[#8a3a48]">{from}{data.note ? ' escreveu:' : ' enviou uma imagem'}</p>
              {data.note && <p className="mt-1 whitespace-pre-wrap break-words text-base leading-snug">{data.note}</p>}
              <p className="mt-2 text-[11px] text-[#3a2a14]/60">{owner ? 'Este envelope já está aberto na sua árvore.' : `Aberto por @${ownerName}.`}</p>
            </article>
          )}
          {phase === 'show' && data && owner && url && !imgFail && <RevealShare card={{ kind: 'envelope', owner: ownerName, from: cur.from, note: data.note, imageUrl: url, color: cur.color }} />}
        </div>

        <footer className="flex items-center justify-between gap-2 pt-1">
          <button onClick={() => prev && onCurrent(prev)} disabled={!prev} aria-label="Envelope anterior" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 disabled:opacity-30"><Icon name="prev" /></button>
          <span className="text-xs text-cream/60">{index + 1} de {list.length} abertos</span>
          <button onClick={() => next && onCurrent(next)} disabled={!next} aria-label="Próximo envelope" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 disabled:opacity-30"><Icon name="next" /></button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
