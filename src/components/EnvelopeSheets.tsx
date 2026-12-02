import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { Envelope, EnvelopeColor, Profile, Side, TreeData } from '../types'
import { Sheet } from './ui'
import { ENV_CAP, ENV_COLORS, EnvelopeIcon, MAX_ENVELOPES } from '../events/natal-2026/envelopes'
import { TreeFlip } from '../events/natal-2026/TreeFlip'
import { errText } from '../lib/api'
import { NOTE_MAX, envelopeTaken, prepareEnvelopeImage, removeEnvelopeImage, sendEnvelope, uploadEnvelopeImage } from '../lib/envelopes'
import { useMimos } from '../lib/mimosContext'
import { opensDay } from '../lib/currentEvent'

type SendProps = { open: boolean; onClose: () => void; me: Profile; tree: TreeData; price: number; onSent: () => void; onNotify: (m: string) => void }
type Taken = { side: Side; slot: number }

// Janela de envio em 2 passos: (1) cor + imagem (obrigatória) + legenda curta (opcional); (2) o remetente ESCOLHE a posição livre na árvore.
export function SendEnvelopeSheet({ open, onClose, me, tree, price, onSent, onNotify }: SendProps) {
  const { balance, refresh } = useMimos()
  const [step, setStep] = useState<1 | 2>(1)
  const [color, setColor] = useState<EnvelopeColor>('rubi')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [preview, setPreview] = useState('')
  const [note, setNote] = useState('')
  const [taken, setTaken] = useState<Taken[]>([])
  const [side, setSide] = useState<Side>('frente')
  const [slot, setSlot] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  useEffect(() => { if (!open) { setBlob(null); setPreview(''); setNote(''); setErr(''); setColor('rubi'); setStep(1); setSlot(null) } }, [open])

  const loadTaken = async () => {
    if (!tree.id) return []
    const t = await envelopeTaken(tree.id).catch(() => [] as Taken[])
    setTaken(t)
    return t
  }
  const freeOf = (s: Side, t: Taken[] = taken) => Array.from({ length: ENV_CAP }, (_, i) => i).filter((i) => !t.some((x) => x.side === s && x.slot === i))

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErr('')
    try { const b = await prepareEnvelopeImage(f); setBlob(b); setPreview(URL.createObjectURL(b)) } catch (x) { setErr((x as Error).message) }
  }
  const toStep2 = async () => {
    setErr('')
    const t = await loadTaken()
    const first: Side = freeOf('frente', t).length ? 'frente' : 'verso'
    setSide(first); setSlot(null); setStep(2)
  }
  const enough = (balance ?? 0) >= price
  const send = async () => {
    if (!blob || !tree.id || !me.id || slot === null) return
    setBusy(true); setErr('')
    let path = ''
    try {
      path = await uploadEnvelopeImage(me.id, blob)
      await sendEnvelope(tree.id, color, note.trim(), path, side, slot)
      await refresh(true)
      onNotify('Envelope enviado! ✉️ Ele já está pendurado na árvore.')
      onClose(); onSent()
    } catch (x) {
      if (path) removeEnvelopeImage(path)   // a imagem não virou envelope: não deixa sobra no armazenamento
      const m = (x as Error).message ?? ''
      setErr(/^[a-z_]+$/.test(m) ? errText(x) : m || errText(x))   // código do banco -> texto amigável; erro de imagem já vem em português
      if (m === 'slot_taken') { await loadTaken(); setSlot(null) }
      onSent()
    } finally { setBusy(false) }
  }

  // o que aparece na árvore da escolha: os envelopes que a pessoa já enxerga, as posições ocupadas por envelopes fechados (genéricos) e a prévia do novo
  const shown: Envelope[] = [
    ...taken.map((t) => tree.envelopes?.find((e) => e.side === t.side && e.slot === t.slot) ?? { id: `t-${t.side}-${t.slot}`, from: '', color: 'marfim' as EnvelopeColor, side: t.side, slot: t.slot, createdAt: '', openedAt: null }),
    ...(slot !== null ? [{ id: 'preview', from: me.username, color, side, slot, createdAt: '', openedAt: null }] : []),
  ]
  const nFree: Record<Side, number> = { frente: freeOf('frente').length, verso: freeOf('verso').length }

  return (
    <Sheet open={open} onClose={onClose} title="Envelope: envie uma imagem!">
      {step === 1 ? (
        <div className="space-y-4 text-center">
          <EnvelopeIcon color={color} from={me.username} className="mx-auto h-24" />
          <p className="text-sm text-cream/85">
            O envelope fica pendurado na árvore de @{tree.owner.username}, com o seu nome no centro. Só abre em {opensDay()}, 00:00, e só @{tree.owner.username} abre. Depois de aberto, quem visitar a árvore também vê a imagem.
          </p>
          <div role="radiogroup" aria-label="Cor do envelope" className="flex flex-wrap justify-center gap-2">
            {ENV_COLORS.map((c) => (
              <button key={c.key} role="radio" aria-checked={color === c.key} aria-label={c.name} title={c.name} onClick={() => setColor(c.key)}
                className={`h-9 w-9 rounded-full border-2 ${color === c.key ? 'border-gold scale-110' : 'border-white/20'}`} style={{ background: c.body }} />
            ))}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          {preview ? (
            <div className="space-y-2">
              <img src={preview} alt="Prévia da imagem escolhida" className="mx-auto max-h-48 rounded-lg border border-white/15 object-contain" />
              <button className="text-sm font-bold text-gold underline" onClick={() => file.current?.click()}>trocar imagem</button>
            </div>
          ) : (
            <button className="w-full rounded-2xl border border-dashed border-gold/60 bg-white/5 px-4 py-6 font-bold text-gold" onClick={() => file.current?.click()}>＋ Escolher uma imagem</button>
          )}
          <label className="block text-left">
            <span className="text-xs uppercase tracking-widest text-cream/60">Legenda (opcional)</span>
            <input value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} placeholder="Uma frase curtinha..." className="mt-1 w-full rounded-xl border border-white/15 bg-black/20 p-3" />
            <span className="text-xs text-cream/50">{note.length}/{NOTE_MAX}</span>
          </label>
          <p className="text-sm">Custa <b className="text-gold">{price} mimos</b> · seu saldo: {balance ?? 0} · cabem até {MAX_ENVELOPES} envelopes por árvore (um por pessoa)</p>
          <button className="cta disabled:opacity-50" disabled={!blob || !enough} onClick={toStep2}>{!blob ? 'Escolha uma imagem' : enough ? 'Escolher a posição →' : 'Mimos insuficientes'}</button>
          <p className="min-h-5 text-sm font-bold text-gold" role="alert">{err}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-cream/70">Toque em um retângulo dourado para pendurar o seu envelope. Depois de enviado, ele não muda de lugar.</p>
          <div className="flex gap-2">
            {(['frente', 'verso'] as Side[]).map((x) => (
              <button key={x} disabled={nFree[x] === 0} onClick={() => { setSide(x); setSlot(null) }} aria-pressed={side === x}
                className={`flex-1 rounded-full px-3 py-2 text-sm font-bold disabled:opacity-40 ${side === x ? 'bg-gold text-[#3a1500]' : 'bg-white/10'}`}>
                {x === 'frente' ? 'Frente' : 'Verso'} · {nFree[x] === 0 ? 'cheio' : `${nFree[x]} livres`}
              </button>
            ))}
          </div>
          <TreeFlip side={side} model={tree.model} lights={tree.lights} topper={tree.topper} scene={tree.scene} backdrop sealed={false}
            ornaments={tree.ornaments} envelopes={shown} envSlots={{ free: freeOf(side).filter((i) => i !== slot), onPick: setSlot }}
            className="mx-auto w-full max-w-[360px]" style={{ maxHeight: '46dvh' }} />
          <p className="text-center text-sm font-bold text-gold" role="status">{err || (slot === null ? 'Escolha uma posição livre' : `Posição escolhida: ${side}, nº ${slot + 1}`)}</p>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button className="rounded-full px-4 font-bold text-gold" onClick={() => setStep(1)}>← Voltar</button>
            <button className="cta disabled:opacity-50" disabled={busy || slot === null || !enough} onClick={send}>{busy ? 'Enviando…' : 'Confirmar envio'}</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

// Envelope que ainda não dá para ver: do dono, antes do dia 25; ou do remetente, esperando o dono abrir.
export function EnvelopeInfoSheet({ env, onClose, owner, ownerName, canOpen, sender = true, loggedIn = true }: { env: Envelope | null; onClose: () => void; owner: boolean; ownerName: string; canOpen: boolean; sender?: boolean; loggedIn?: boolean }) {
  return (
    <Sheet open={!!env} onClose={onClose} title="Envelope">
      {env && (
        <div className="space-y-3 text-center">
          <EnvelopeIcon color={env.color} from={env.from} className="mx-auto h-24" />
          {owner
            ? <p className="text-cream/85">{canOpen ? 'Toque no envelope na árvore para abrir.' : `Um envelope de @${env.from} chegou. A imagem só pode ser vista a partir de ${opensDay()}, às 00:00 (horário de Brasília).`}</p>
            : sender
              ? <p className="text-cream/85">Este é o seu envelope para @{ownerName}. {canOpen ? `Ele aparece para os outros visitantes assim que @${ownerName} abrir.` : `Ele só abre em ${opensDay()}, e só @${ownerName} abre.`}</p>
              : <p className="text-cream/85">{env.from ? `Envelope de @${env.from}` : 'Envelope de alguém'} na árvore de @{ownerName}. {env.openedAt ? (loggedIn ? `@${ownerName} já abriu este envelope.` : `@${ownerName} já abriu este envelope. Entre na sua conta para ver a imagem.`) : `A imagem é surpresa: só abre em ${opensDay()}, e só @${ownerName} abre. Depois disso, quem visitar a árvore também vê.`}</p>}
        </div>
      )}
    </Sheet>
  )
}
