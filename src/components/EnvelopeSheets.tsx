import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { Envelope, EnvelopeColor, Profile, TreeData } from '../types'
import { Sheet } from './ui'
import { ENV_COLORS, EnvelopeIcon, MAX_ENVELOPES } from '../events/natal-2026/envelopes'
import { errText } from '../lib/api'
import { NOTE_MAX, prepareEnvelopeImage, removeEnvelopeImage, sendEnvelope, uploadEnvelopeImage } from '../lib/envelopes'
import { useMimos } from '../lib/mimosContext'
import { opensDay } from '../lib/currentEvent'

type SendProps = { open: boolean; onClose: () => void; me: Profile; tree: TreeData; price: number; onSent: () => void; onNotify: (m: string) => void }

// Janela de envio: cor + imagem (obrigatória) + legenda curta (opcional). A posição na árvore é automática, sem buracos.
export function SendEnvelopeSheet({ open, onClose, me, tree, price, onSent, onNotify }: SendProps) {
  const { balance, refresh } = useMimos()
  const [color, setColor] = useState<EnvelopeColor>('rubi')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [preview, setPreview] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  useEffect(() => { if (!open) { setBlob(null); setPreview(''); setNote(''); setErr(''); setColor('rubi') } }, [open])

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErr('')
    try { const b = await prepareEnvelopeImage(f); setBlob(b); setPreview(URL.createObjectURL(b)) } catch (x) { setErr((x as Error).message) }
  }
  const enough = (balance ?? 0) >= price
  const send = async () => {
    if (!blob || !tree.id || !me.id) return
    setBusy(true); setErr('')
    let path = ''
    try {
      path = await uploadEnvelopeImage(me.id, blob)
      await sendEnvelope(tree.id, color, note.trim(), path)
      await refresh(true)
      onNotify('Envelope enviado! ✉️ Ele já está pendurado na árvore.')
      onClose(); onSent()
    } catch (x) {
      if (path) removeEnvelopeImage(path)   // a imagem não virou envelope: não deixa sobra no armazenamento
      const m = (x as Error).message ?? ''
      setErr(/^[a-z_]+$/.test(m) ? errText(x) : m || errText(x))   // código do banco -> texto amigável; erro de imagem já vem em português
      onSent()
    } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Envelope: envie uma imagem!">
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
        <button className="cta disabled:opacity-50" disabled={busy || !blob || !enough} onClick={send}>{busy ? 'Enviando…' : !blob ? 'Escolha uma imagem' : enough ? 'Enviar envelope' : 'Mimos insuficientes'}</button>
        <p className="min-h-5 text-sm font-bold text-gold" role="alert">{err}</p>
      </div>
    </Sheet>
  )
}

// Envelope que ainda não dá para ver: do dono, antes do dia 25; ou do remetente, esperando o dono abrir.
export function EnvelopeInfoSheet({ env, onClose, owner, ownerName, canOpen }: { env: Envelope | null; onClose: () => void; owner: boolean; ownerName: string; canOpen: boolean }) {
  return (
    <Sheet open={!!env} onClose={onClose} title="Envelope">
      {env && (
        <div className="space-y-3 text-center">
          <EnvelopeIcon color={env.color} from={env.from} className="mx-auto h-24" />
          {owner
            ? <p className="text-cream/85">{canOpen ? 'Toque no envelope na árvore para abrir.' : `Um envelope de @${env.from} chegou. A imagem só pode ser vista a partir de ${opensDay()}, às 00:00 (horário de Brasília).`}</p>
            : <p className="text-cream/85">Este é o seu envelope para @{ownerName}. {canOpen ? `Ele aparece para os outros visitantes assim que @${ownerName} abrir.` : `Ele só abre em ${opensDay()}, e só @${ownerName} abre.`}</p>}
        </div>
      )}
    </Sheet>
  )
}
