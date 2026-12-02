import { useEffect, useState } from 'react'
import type { EnvelopeColor, Gift, Profile, TreeData } from '../types'
import { Sheet } from './ui'
import { MAX_BOXES } from '../events/natal-2026/Tree'
import { TreeFlip } from '../events/natal-2026/TreeFlip'
import { ENV_COLORS, MAX_ENVELOPES, boxRibbon } from '../events/natal-2026/envelopes'
import { SendEnvelopeSheet } from './EnvelopeSheets'
import { fetchCatalog, sendGift } from '../lib/mimos'
import { envelopeRoom } from '../lib/envelopes'
import type { CatalogItem } from '../lib/mimos'
import { errText } from '../lib/api'
import { useMimos } from '../lib/mimosContext'
import { nowMs } from '../lib/clock'

const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
const KIND = { brilho: 'Brilho Mágico', misterioso: 'Presente Misterioso' }
const who = (g: Gift) => (g.from ? `@${g.from}` : 'alguém (oculto)')

// Enviar presentes a um amigo (comprados com mimos, além do enfeite tradicional).
// Regras: um Brilho Mágico por vez em cada árvore; até 5 Presentes Misteriosos por árvore (1 por pessoa).
// boxesOpen=false (a partir de 25/12): o Presente Misterioso não pode mais ser enviado; o Brilho Mágico segue até o fim do evento.
export function SendGiftPanel({ me, tree, onSent, onNotify, boxesOpen = true }: { me: Profile; tree: TreeData; onSent: () => void; onNotify: (m: string) => void; boxesOpen?: boolean }) {
  const { balance, refresh } = useMimos()
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [ask, setAsk] = useState<'brilho' | 'misterioso' | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [envOpen, setEnvOpen] = useState(false)
  const [bcolor, setBcolor] = useState<EnvelopeColor>('rubi')   // cor da caixa do Presente Misterioso
  const [bstep, setBstep] = useState<1 | 2>(1)                  // Presente Misterioso: 1 = cor, 2 = posição no pé da árvore
  const [bslot, setBslot] = useState<number | null>(null)       // posição escolhida (0 a 4)
  const [room, setRoom] = useState(true)
  useEffect(() => { fetchCatalog().then(setCatalog).catch(() => undefined) }, [])
  useEffect(() => { if (tree.id) envelopeRoom(tree.id).then(setRoom).catch(() => setRoom(true)) }, [tree.id, tree.envelopes?.length])
  const sentEnv = !!tree.envelopes?.some((e) => e.from === me.username)
  const price = (k: 'brilho' | 'misterioso' | 'envelope') => catalog.find((c) => c.id === `gift:${k}`)?.price ?? 0
  const glow = tree.gifts?.find((g) => g.kind === 'brilho' && g.expiresAt && new Date(g.expiresAt).getTime() > nowMs())
  const boxes = tree.gifts?.filter((g) => g.kind === 'misterioso').length ?? 0
  const sentBox = !!tree.gifts?.some((g) => g.kind === 'misterioso' && g.from === me.username)
  // posições do pé da árvore: as ocupadas por caixas de outras pessoas e a prévia da caixa que está sendo enviada
  const boxGifts = (tree.gifts ?? []).filter((g) => g.kind === 'misterioso')
  const freeBox = Array.from({ length: MAX_BOXES }, (_, i) => i).filter((i) => !boxGifts.some((g) => g.slot === i))
  const shownBoxes: Gift[] = [...boxGifts, ...(bslot !== null ? [{ id: 'preview', kind: 'misterioso' as const, from: me.username, createdAt: '', expiresAt: null, openedAt: null, color: bcolor, slot: bslot }] : [])]
  const openAsk = (k: 'brilho' | 'misterioso') => { setErr(''); setBstep(1); setBslot(null); setAsk(k) }

  const confirm = async () => {
    if (!ask || !tree.id) return
    if (ask === 'misterioso' && bslot === null) return
    setBusy(true); setErr('')
    try {
      await sendGift(tree.id, ask, bcolor, bslot ?? undefined)
      await refresh(true)
      onNotify(ask === 'brilho' ? 'Brilho Mágico enviado! ✦' : 'Presente Misterioso enviado! A caixa já está na árvore.')
      setAsk(null); onSent()
    } catch (e) {
      setErr(errText(e))
      if ((e as { message?: string } | null)?.message === 'slot_taken') setBslot(null)   // alguém ocupou esse lugar: escolha outro
      onSent()
    } finally { setBusy(false) }
  }

  const card = (k: 'brilho' | 'misterioso', title: string, text: string, disabled: boolean, status: string) => (
    <button key={k} onClick={() => openAsk(k)} disabled={disabled} className="card p-3 text-left disabled:opacity-60">
      <b className="block font-display text-lg">{title}</b>
      <span className="text-xs text-cream/75">{text}</span>
      <span className="mt-1 block text-sm font-bold text-gold">{status}</span>
    </button>
  )
  const enough = (balance ?? 0) >= (ask ? price(ask) : 0)
  return (
    <div className="space-y-2 text-left">
      <p className="text-center text-xs uppercase tracking-widest text-cream/60">presentes especiais · além do seu enfeite</p>
      <div className="grid grid-cols-2 gap-2">
        {card('brilho', 'Brilho Mágico', 'Envolve a árvore (frente e verso) com uma luz por 3 dias. Seu nome aparece num selo.', !!glow,
          glow ? `já tem um brilho ativo até ${fmt(glow.expiresAt!)} (de ${who(glow)})` : `${price('brilho')} mimos`)}
        {card('misterioso', 'Presente Misterioso', 'Uma caixa no pé da árvore. Só abre na revelação, com surpresa.', sentBox || boxes >= MAX_BOXES || !boxesOpen,
          !boxesOpen ? 'o envio terminou em 25/12' : sentBox ? 'já enviado ✓' : boxes >= MAX_BOXES ? `o pé da árvore está cheio (${boxes}/${MAX_BOXES})` : `${price('misterioso')} mimos · ${boxes}/${MAX_BOXES} caixas`)}
      </div>
      <button onClick={() => { setErr(''); setEnvOpen(true) }} disabled={sentEnv || !room || !boxesOpen} className="card w-full p-3 text-left disabled:opacity-60">
        <b className="block font-display text-lg">Envelope: envie uma imagem!</b>
        <span className="text-xs text-cream/75">Um envelope colorido na árvore, com a sua imagem e uma legenda curta. Só abre no dia 25.</span>
        <span className="mt-1 block text-sm font-bold text-gold">{!boxesOpen ? 'o envio terminou em 25/12' : sentEnv ? 'já enviado ✓' : !room ? 'a árvore já está cheia de envelopes' : `${price('envelope')} mimos`}</span>
      </button>
      <SendEnvelopeSheet open={envOpen} onClose={() => setEnvOpen(false)} me={me} tree={tree} price={price('envelope')} onSent={onSent} onNotify={onNotify} />
      <p className="text-center text-[11px] text-cream/50">Cada árvore tem um Brilho Mágico por vez e comporta até {MAX_BOXES} presentes misteriosos e até {MAX_ENVELOPES} envelopes (um de cada por pessoa).</p>
      <Sheet open={!!ask} onClose={() => setAsk(null)} title={ask ? KIND[ask] : ''}>
        {ask === 'misterioso' && bstep === 2 ? (
          <div className="space-y-3">
            <p className="text-sm text-cream/70">Toque em um retângulo dourado no pé da árvore para colocar a sua caixa. Depois de enviada, ela não muda de lugar.</p>
            <TreeFlip side="frente" model={tree.model} lights={tree.lights} topper={tree.topper} scene={tree.scene} backdrop sealed={false}
              ornaments={tree.ornaments} gifts={shownBoxes} boxSlots={{ free: freeBox.filter((i) => i !== bslot), onPick: setBslot }}
              className="mx-auto w-full max-w-[360px]" style={{ maxHeight: '46dvh' }} />
            <p className="text-center text-sm font-bold text-gold" role="status">{err || (bslot === null ? 'Escolha uma posição livre' : 'Posição escolhida. Confirme para enviar.')}</p>
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <button className="rounded-full px-4 font-bold text-gold" onClick={() => { setErr(''); setBstep(1) }}>← Voltar</button>
              <button className="cta disabled:opacity-50" disabled={busy || bslot === null || !enough} onClick={confirm}>{busy ? 'Enviando…' : 'Confirmar envio'}</button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-center">
            <p className="text-sm text-cream/85">
              {ask === 'brilho'
                ? `O Brilho Mágico envolve a árvore de @${tree.owner.username}, na frente e no verso, por 3 dias e mostra um selo com o seu nome. Só um brilho fica ativo por vez: se outra pessoa enviar antes, você precisa esperar ele terminar. Não muda a aparência da árvore.`
                : `O Presente Misterioso fica numa caixa no pé da árvore de @${tree.owner.username}, com o seu nome, na posição que você escolher. Ninguém vê o conteúdo: ele só abre na revelação. Se a pessoa já tiver o item, ganha mimos no lugar.`}
            </p>
            {ask === 'misterioso' && (
              <div className="space-y-2">
                <svg viewBox="-4 -14 38 44" className="mx-auto h-20" aria-hidden="true">
                  {(() => { const c = ENV_COLORS.find((x) => x.key === bcolor) ?? ENV_COLORS[0], r = boxRibbon(bcolor); return (<>
                    <rect width="30" height="24" rx="2" fill={c.body} stroke="#fff" strokeOpacity=".35" /><rect x="12" width="6" height="24" fill={r} /><rect y="9" width="30" height="5" fill={r} opacity=".9" />
                    <path d="M15 0c-7-8-13-1-6 0zM15 0c7-8 13-1 6 0z" fill="none" stroke={r} strokeWidth="2" />
                  </>) })()}
                </svg>
                <div role="radiogroup" aria-label="Cor da caixa" className="flex flex-wrap justify-center gap-2">
                  {ENV_COLORS.map((c) => (
                    <button key={c.key} role="radio" aria-checked={bcolor === c.key} aria-label={c.name} title={c.name} onClick={() => setBcolor(c.key)}
                      className={`h-9 w-9 rounded-full border-2 ${bcolor === c.key ? 'border-gold scale-110' : 'border-white/20'}`} style={{ background: c.body }} />
                  ))}
                </div>
              </div>
            )}
            <p className="text-sm">Custa <b className="text-gold">{ask ? price(ask) : 0} mimos</b> · seu saldo: {balance ?? 0}</p>
            {ask === 'misterioso'
              ? <button className="cta disabled:opacity-50" disabled={!enough} onClick={() => { setErr(''); setBslot(null); setBstep(2) }}>{enough ? 'Escolher a posição →' : 'Mimos insuficientes'}</button>
              : <button className="cta disabled:opacity-50" disabled={busy || !enough} onClick={confirm}>{busy ? 'Enviando…' : enough ? 'Enviar presente' : 'Mimos insuficientes'}</button>}
            <p className="min-h-5 text-sm font-bold text-gold" role="alert">{err}</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}

// Detalhe de um presente (toque na caixa ou no selo): quem enviou e quando.
export function GiftInfoSheet({ gift, onClose }: { gift: Gift | null; onClose: () => void }) {
  return (
    <Sheet open={!!gift} onClose={onClose} title={gift ? KIND[gift.kind] : ''}>
      {gift && (
        <div className="space-y-2 text-center">
          <p className="text-cream/85">Enviado por <b>{who(gift)}</b> em {fmt(gift.createdAt)}.</p>
          {gift.kind === 'misterioso'
            ? <p className="text-sm text-cream/70">{gift.openedAt ? 'Este presente já foi aberto.' : 'O conteúdo é surpresa: ele só pode ser aberto na revelação.'}</p>
            : <p className="text-sm text-cream/70">{gift.expiresAt && new Date(gift.expiresAt).getTime() > nowMs() ? `O brilho segue ativo até ${fmt(gift.expiresAt)}.` : 'O efeito de brilho já terminou, mas o carinho fica registrado aqui.'}</p>}
        </div>
      )}
    </Sheet>
  )
}

// "Presentes recebidos": lista permanente de quem enviou, mesmo depois que o efeito terminar.
export function GiftsReceived({ gifts }: { gifts: Gift[] }) {
  const [open, setOpen] = useState(false)
  if (!gifts.length) return null
  return (
    <>
      <button onClick={() => setOpen(true)} className="font-bold text-gold underline">presentes recebidos ({gifts.length})</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Presentes recebidos">
        <ul className="space-y-2">
          {[...gifts].reverse().map((g) => (
            <li key={g.id} className="card p-3 text-left text-sm">
              <b>{KIND[g.kind]}</b> de <b>{who(g)}</b>
              <span className="block text-xs text-cream/65">
                {fmt(g.createdAt)} · {g.kind === 'brilho' ? (g.expiresAt && new Date(g.expiresAt).getTime() > nowMs() ? 'ativo agora' : 'efeito encerrado') : g.openedAt ? 'aberto' : 'fechado até a revelação'}
              </span>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}
