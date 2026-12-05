import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { EnvelopeColor, OrnamentType } from '../types'
import { LogoGlyphs } from './Logo'
import { Icon } from './Icons'
import { OrnamentArt } from '../events/natal-2026/ornaments'
import { envColor } from '../events/natal-2026/envelopes'
import { evYear } from '../lib/currentEvent'
import { embeddedFonts, saveBlob, svgToPng } from '../lib/svgImage'

// Imagem de compartilhamento de uma abertura (enfeite, envelope ou presente misterioso). Só o DONO da árvore vê o botão:
// ele escolhe se quer encaminhar aquele momento. O conteúdo já era dele; nada novo sai do servidor.
export type RevealCard = { owner: string; year?: number } & (
  | { kind: 'envelope'; from: string; note: string; imageUrl: string; color: EnvelopeColor }
  | { kind: 'enfeite'; from: string; body: string; type: OrnamentType }
  | { kind: 'presente'; from: string; title: string; sub: string; color: string }
)

const W = 1080, H = 1350
const INK = '#0b1930', PAPER = '#ece4d2', CHAMP = '#cdb98f', CARD = '#fbf3e4', BROWN = '#3a2a14'
const SERIF = "'Newsreader', Georgia, serif", SANS = "'Nunito', system-ui, sans-serif", HAND = "'Caveat', cursive"

// quebra de linha simples (o SVG não quebra sozinho): palavras gulosas, com corte de palavra gigante
function wrap(text: string, max: number): string[] {
  const out: string[] = []
  for (const para of text.replace(/\r/g, '').split('\n')) {
    let line = ''
    for (let w of para.split(/\s+/).filter(Boolean)) {
      while (w.length > max) { if (line) { out.push(line); line = '' } out.push(w.slice(0, max)); w = w.slice(max) }
      if ((line + ' ' + w).trim().length > max) { out.push(line); line = w } else line = (line + ' ' + w).trim()
    }
    out.push(line)
  }
  return out
}
// maior fonte em que o texto cabe na caixa (w x h)
function fit(text: string, w: number, h: number, sizes = [46, 40, 35, 31, 28, 25, 22]) {
  for (const fs of sizes) {
    const lines = wrap(text, Math.floor(w / (fs * 0.5)))
    if (lines.length * fs * 1.32 <= h) return { fs, lines }
  }
  const fs = sizes[sizes.length - 1], max = Math.floor(w / (fs * 0.5)), lines = wrap(text, max).slice(0, Math.floor(h / (fs * 1.32)))
  return { fs, lines }
}
const Lines = ({ lines, x, y, fs, anchor = 'middle', fill, family = SANS, weight = 600 }: { lines: string[]; x: number; y: number; fs: number; anchor?: 'start' | 'middle'; fill: string; family?: string; weight?: number }) => (
  <text x={x} y={y} fontSize={fs} fill={fill} fontFamily={family} fontWeight={weight} textAnchor={anchor}>
    {lines.map((l, i) => <tspan key={i} x={x} dy={i ? fs * 1.32 : 0}>{l}</tspan>)}
  </text>
)

function Frame({ kicker, owner, year, children }: { kicker: string; owner: string; year: number; children: ReactNode }) {
  const stars = Array.from({ length: 26 }, (_, i) => ({ x: (i * 337) % W, y: (i * 211) % H, r: 1 + (i % 3) * 0.6, o: 0.16 + (i % 4) * 0.05 }))
  return (
    <>
      <defs>
        <linearGradient id="rbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10223f" /><stop offset=".5" stopColor={INK} /><stop offset="1" stopColor="#08131f" /></linearGradient>
        <radialGradient id="rgl" cx="540" cy="700" r="720" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={CHAMP} stopOpacity=".2" /><stop offset="1" stopColor={CHAMP} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#rbg)" />
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={PAPER} opacity={s.o} />)}
      <rect width={W} height={H} fill="url(#rgl)" />
      <rect x="22" y="22" width={W - 44} height={H - 44} rx="22" fill="none" stroke="rgba(222,208,176,.16)" strokeWidth="2" />
      <g transform={`translate(${540 - 113 * 0.95 + 4} 70) scale(.95)`}><LogoGlyphs color={PAPER} /></g>
      <text x="540" y="186" textAnchor="middle" fill={CHAMP} fontFamily={HAND} fontWeight="500" fontSize="50">Natal {year} · @{owner}</text>
      <text x="540" y="246" textAnchor="middle" fill={CHAMP} fontFamily={SANS} fontWeight="600" fontSize="24" letterSpacing="5">{kicker}</text>
      {children}
      <text x="540" y={H - 62} textAnchor="middle" fill={PAPER} opacity=".6" fontFamily={SANS} fontWeight="600" fontSize="26">mimemora.com.br</text>
    </>
  )
}

function ReceivedCard({ c, fonts, img }: { c: RevealCard; fonts: string; img: { data: string; w: number; h: number } | null }) {
  const year = c.year ?? evYear(), from = c.from ? `@${c.from}` : 'alguém'
  let body: ReactNode = null, kicker = ''
  if (c.kind === 'envelope' && img) {
    kicker = 'ENVELOPE ABERTO'
    const k = Math.min(840 / img.w, 640 / img.h), iw = img.w * k, ih = img.h * k
    const note = c.note ? fit(c.note, 760, 150, [44, 38, 33, 29]) : null
    const ph = ih + 60 + (note ? note.lines.length * note.fs * 1.32 + 70 : 120), py = 290 + Math.max(0, (840 - ph) / 2)
    const tape = envColor(c.color)
    body = (
      <g transform={`rotate(-1.6 540 ${py + ph / 2})`}>
        <rect x={540 - iw / 2 - 30 + 6} y={py + 10} width={iw + 60} height={ph} rx="6" fill="#000" opacity=".35" />
        <rect x={540 - iw / 2 - 30} y={py} width={iw + 60} height={ph} rx="6" fill={CARD} />
        <image href={img.data} x={540 - iw / 2} y={py + 30} width={iw} height={ih} preserveAspectRatio="xMidYMid meet" />
        <rect x={540 - 70} y={py - 18} width="140" height="40" rx="4" fill={tape.body} opacity=".85" transform={`rotate(2 540 ${py})`} />
        <text x="540" y={py + ih + 30 + 64} textAnchor="middle" fill="#8a3a48" fontFamily={HAND} fontWeight="500" fontSize="54">{from}{note ? ' escreveu:' : ' enviou uma imagem'}</text>
        {note && <Lines lines={note.lines} x={540} y={py + ih + 30 + 64 + 50} fs={note.fs} fill={BROWN} />}
      </g>
    )
  } else if (c.kind === 'enfeite') {
    kicker = 'ENFEITE ABERTO'
    const t = fit(c.body, 770, 520)
    const ch = Math.max(330, t.lines.length * t.fs * 1.32 + 190), cy = 700 + (480 - ch) / 2
    body = (
      <>
        <g transform="translate(440 276) scale(5)"><OrnamentArt type={c.type} /></g>
        <rect x="90" y={cy + 30} width="900" height={ch} rx="26" fill="#000" opacity=".3" />
        <rect x="90" y={cy} width="900" height={ch} rx="26" fill={CARD} />
        <text x="540" y={cy + 84} textAnchor="middle" fill="#8a3a48" fontFamily={HAND} fontWeight="500" fontSize="56">{from} escreveu:</text>
        <Lines lines={t.lines} x={540} y={cy + 150} fs={t.fs} fill={BROWN} />
      </>
    )
  } else if (c.kind === 'presente') {
    kicker = 'PRESENTE MISTERIOSO ABERTO'
    const t = fit(c.title, 820, 220, [76, 66, 58, 50, 42]), sub = c.sub ? fit(c.sub, 800, 120, [32, 28, 25]) : null
    body = (
      <>
        <polygon points="450,600 630,600 840,260 240,260" fill="#fff3b0" opacity=".14" />
        <g transform="translate(300 330) scale(4.8)">
          <rect x="10" y="46" width="100" height="48" rx="5" fill={c.color} stroke="#fff" strokeOpacity=".35" />
          <rect x="54" y="46" width="12" height="48" fill="#f2c46d" /><rect x="10" y="62" width="100" height="10" fill="#f2c46d" opacity=".9" />
          <rect x="14" y="46" width="92" height="6" rx="2" fill="#1b1209" />
          <g transform="translate(-6 -26) rotate(-14 60 40)">
            <rect x="4" y="30" width="112" height="18" rx="5" fill={c.color} stroke="#fff" strokeOpacity=".35" /><rect x="54" y="30" width="12" height="18" fill="#f2c46d" />
          </g>
        </g>
        <text x="540" y="860" textAnchor="middle" fill={CHAMP} fontFamily={HAND} fontWeight="500" fontSize="62">Presente de {from}</text>
        <text x="540" y="950" textAnchor="middle" fill={PAPER} fontFamily={SANS} fontWeight="600" fontSize="30" opacity=".8">e eu ganhei</text>
        <Lines lines={t.lines} x={540} y={1040} fs={t.fs} fill={PAPER} family={SERIF} />
        {sub && <Lines lines={sub.lines} x={540} y={1040 + (t.lines.length - 1) * t.fs * 1.32 + 70} fs={sub.fs} fill={PAPER} />}
      </>
    )
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
      {fonts ? <style dangerouslySetInnerHTML={{ __html: fonts }} /> : null}
      <Frame kicker={kicker} owner={c.owner} year={year}>{body}</Frame>
    </svg>
  )
}

const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b) })

export async function revealCardBlob(c: RevealCard): Promise<Blob> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const fonts = await embeddedFonts()
  let img: { data: string; w: number; h: number } | null = null
  if (c.kind === 'envelope') {
    const res = await fetch(c.imageUrl)
    if (!res.ok) throw new Error('imagem indisponível')
    const blob = await res.blob(), bmp = await createImageBitmap(blob)
    img = { data: await toDataUrl(blob), w: bmp.width, h: bmp.height }
    bmp.close()
  }
  return svgToPng(renderToStaticMarkup(<ReceivedCard c={c} fonts={fonts} img={img} />), W, H)
}

const canShareFiles = () => {
  try { return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'a.png', { type: 'image/png' })] }) } catch { return false }
}
const LABEL: Record<RevealCard['kind'], string> = { envelope: 'este envelope', enfeite: 'este enfeite', presente: 'este presente' }

// Botão "Compartilhar" da janela de abertura. Só o dono da árvore recebe isto (quem renderiza decide). A imagem é preparada antes
// do toque, porque o compartilhamento nativo do celular exige que o arquivo já esteja pronto.
export function RevealShare({ card }: { card: RevealCard }) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [fail, setFail] = useState(false)
  const [note, setNote] = useState('')
  const key = card.kind === 'envelope' ? `${card.imageUrl}|${card.note}` : card.kind === 'enfeite' ? card.body : card.title
  useEffect(() => {
    let alive = true
    setBlob(null); setFail(false)
    revealCardBlob(card).then((b) => alive && setBlob(b)).catch(() => alive && setFail(true))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, card.owner, card.year])
  const name = `mimemora-${card.kind}-${card.owner}.png`
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(''), 4000) }
  const share = async () => {
    if (!blob) return
    const file = new File([blob], name, { type: 'image/png' })
    if (canShareFiles() && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Mimemora', text: `Abri ${LABEL[card.kind]} na minha árvore de Natal 🎄` }); return }
      catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return }
    }
    saveBlob(blob, name); flash('Imagem salva! Agora é só enviar para quem você quiser.')
  }
  if (fail) return <p className="mt-2 text-center text-xs text-cream/50">Não consegui preparar a imagem para compartilhar agora.</p>
  const native = canShareFiles()
  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <button onClick={share} disabled={!blob} className="card flex flex-1 items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-60">
          <Icon name={native ? 'share' : 'download'} className="h-4 w-4" />{!blob ? 'Preparando imagem…' : native ? 'Compartilhar' : 'Salvar imagem para compartilhar'}
        </button>
        {native && <button onClick={() => { if (blob) { saveBlob(blob, name); flash('Imagem salva!') } }} disabled={!blob} aria-label="Baixar imagem" className="card grid w-11 place-items-center disabled:opacity-60"><Icon name="download" className="h-4 w-4" /></button>}
      </div>
      <p className="mt-1 min-h-4 text-center text-xs font-bold text-gold" role="status">{note}</p>
    </div>
  )
}
