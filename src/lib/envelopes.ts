import { supabase } from './supabase'
import type { Envelope, EnvelopeColor, Side } from '../types'

// Envelope: imagem + legenda curta. A imagem e a legenda só saem do servidor pelas funções open_envelope (dono, 1ª abertura) e
// read_envelope (quem visita, só depois que o dono abriu). A tabela não deixa ler essas colunas diretamente.
export const NOTE_MAX = 80
export const ENVELOPE_COLS = 'id,color,side,slot,created_at,opened_at,sender:profiles!envelopes_sender_id_fkey(username)'
export type EnvelopeRow = { id: string; color: string; side: string; slot: number; created_at: string; opened_at: string | null; sender: { username: string } | null }
export const toEnvelope = (r: EnvelopeRow): Envelope => ({ id: r.id, color: r.color as EnvelopeColor, side: r.side as Side, slot: r.slot, createdAt: r.created_at, openedAt: r.opened_at, from: r.sender?.username ?? '' })   // '' = remetente oculto (bloqueio)

export type EnvelopeContent = { note: string; imagePath: string; sender: string; color: EnvelopeColor; first: boolean; openedAt: string | null }
type ContentRow = { note: string; image_path: string; sender: string; color: string; first_time: boolean; opened_at: string | null }
const toContent = (r: ContentRow): EnvelopeContent => ({ note: r.note, imagePath: r.image_path, sender: r.sender, color: r.color as EnvelopeColor, first: !!r.first_time, openedAt: r.opened_at })

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

// Envelopes que ESTA pessoa pode ver: o dono vê todos; o remetente vê o próprio; os demais só os já abertos (o banco decide).
export async function fetchEnvelopes(participationId: string): Promise<Envelope[]> {
  const { data, error } = await supabase.from('envelopes').select(ENVELOPE_COLS).eq('participation_id', participationId).order('created_at')
  if (error) throw error
  return ((data ?? []) as unknown as EnvelopeRow[]).map(toEnvelope)
}

export const envelopeRoom = (participationId: string) => rpc<boolean>('envelope_room', { p_participation: participationId })
// Posições já ocupadas (inclusive por envelopes ainda fechados): só lado e posição, nada de quem enviou nem do conteúdo.
export async function envelopeTaken(participationId: string): Promise<{ side: Side; slot: number }[]> {
  const rows = await rpc<{ side: string; slot: number }[]>('envelope_taken', { p_participation: participationId })
  return (rows ?? []).map((r) => ({ side: r.side as Side, slot: r.slot }))
}
export const sendEnvelope = (participationId: string, color: EnvelopeColor, note: string, imagePath: string, side: Side, slot: number) =>
  rpc<string>('send_envelope', { p_participation_id: participationId, p_color: color, p_note: note, p_image_path: imagePath, p_side: side, p_slot: slot })
export const openEnvelope = async (id: string) => toContent(await rpc<ContentRow>('open_envelope', { p_envelope: id }))
export const readEnvelope = async (id: string) => toContent(await rpc<ContentRow>('read_envelope', { p_envelope: id }))

// ---------- imagem ----------
// A foto vira um JPG de no máximo 1280 px no lado maior (cabe nos 2 MB do bucket) antes de subir.
async function fitJpeg(file: File, max: number, quality: number): Promise<Blob> {
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file) } catch { throw new Error('Não consegui ler essa imagem. Tente uma foto em JPG ou PNG.') }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k))
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Seu navegador não conseguiu processar a imagem.')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)   // PNG transparente vira fundo branco no JPG
  ctx.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Não consegui preparar a imagem.'))), 'image/jpeg', quality))
}
export async function prepareEnvelopeImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size > 25_000_000) throw new Error('Escolha uma imagem de até 25 MB.')
  let blob = await fitJpeg(file, 1280, 0.84)
  if (blob.size > 1_900_000) blob = await fitJpeg(file, 1000, 0.72)
  if (blob.size > 1_900_000) throw new Error('Essa imagem ficou pesada demais. Tente outra.')
  return blob
}

const storageText = (m: string) =>
  /bucket not found/i.test(m) ? 'O armazenamento de envelopes não existe no Supabase (rode o SQL 20261206_envelopes).'
  : /row-level security|policy|unauthorized|not allowed/i.test(m) ? 'Sem permissão para enviar a imagem (rode o SQL 20261206_envelopes).'
  : `Falha no envio da imagem: ${m}`

export async function uploadEnvelopeImage(userId: string, blob: Blob): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('envelopes').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600' })
  if (error) throw new Error(storageText(error.message))
  return path
}
export async function removeEnvelopeImage(path: string) {
  await supabase.storage.from('envelopes').remove([path]).catch(() => undefined)   // imagem que não virou envelope (ex.: mimos insuficientes)
}
export async function envelopeImageUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('envelopes').createSignedUrl(path, 3600)
  if (error || !data?.signedUrl) throw new Error('image_unavailable')
  return data.signedUrl
}
