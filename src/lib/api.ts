import { supabase } from './supabase'
import { fetchCosmetics, fetchGifts } from './mimos'
import { ENVELOPE_COLS, fetchEnvelopes, toEnvelope } from './envelopes'
import { fetchDecor, toDecor } from './decor'
import type { DecorRow } from './decor'
import type { EnvelopeRow } from './envelopes'
import type { Look, Memory, Ornament, OrnamentType, Profile, Side, TreeData } from '../types'


export type DbProfile = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; music_url?: string | null; card_url?: string | null; about?: string | null; favorite_date?: string | null }
export type EventRow = { id: string; slug: string; name: string; starts_at: string; opens_at: string; ends_at: string; year: number; expectation_at: string | null; next_starts_at?: string | null; next_year?: number | null }
export type TreeCard = { id: string; owner: Profile; look: Look; count: number }
export type PlaceFn = (participationId: string, type: OrnamentType, message: string, side: Side, slot: number) => Promise<string | null>

const MESSAGES: Record<string, string> = {
  slot_taken: 'Alguém acabou de ocupar esse lugar. Escolha outro.',
  already_placed: 'Você já deixou um enfeite nesta árvore.',
  own_tree: 'Você não pode enfeitar a própria árvore.',
  event_closed: 'Essa ação não está mais disponível: o período dela no evento terminou.',
  not_authenticated: 'Entre na sua conta para enfeitar.',
  username_required: 'Escolha seu username antes de enfeitar.',
  invalid_message: 'Escreva uma mensagem de 1 a 500 caracteres.',
  tree_not_found: 'Essa árvore não existe mais.',
  blocked: 'Você não pode interagir com esse usuário.',
  user_not_found: 'Esse usuário não existe mais.',
  insufficient_funds: 'Você não tem mimos suficientes.',
  already_owned: 'Você já tem esse item.',
  not_available: 'Esse item não está disponível agora.',
  not_for_sale: 'Esse item não é vendido na loja.',
  item_not_found: 'Esse item não existe mais.',
  already_spun: 'Você já girou a roleta hoje. Volte amanhã!',
  already_sent: 'Você já enviou esse presente para essa árvore.',
  already_opened: 'Esse presente já foi aberto.',
  not_open_yet: 'Ainda não é hora de abrir. Aguarde a revelação.',
  not_owned: 'Você não tem esse item.',
  roulette_unavailable: 'A roleta está descansando. Volte mais tarde.',
  glow_active: 'Essa árvore já tem um Brilho Mágico ativo. Tente de novo quando ele terminar.',
  gifts_full: 'O pé dessa árvore já está cheio de presentes misteriosos.',
  too_many: 'Escolha no máximo 3 conquistas em destaque.',
  not_owner: 'Só o dono da árvore pode abrir esta carta.',
  not_allowed: 'Você não pode abrir esta carta por aqui.',
  not_revealed: 'As mensagens desta árvore só aparecem depois que o dono fizer a revelação.',
  private_memory: 'Esta memória é privada.',
  letter_not_found: 'Essa carta não existe mais.',
  envelopes_full: 'Essa árvore já está cheia de envelopes.',
  invalid_color: 'Escolha uma das cores de envelope.',
  invalid_note: 'A legenda pode ter no máximo 80 caracteres.',
  decor_overlap: 'Esse lugar já está ocupado por outra decoração. Escolha um espaço livre.',
  decor_bounds: 'A decoração precisa ficar dentro do chão do cenário.',
  decor_full: 'O cenário só comporta 10 decorações.',
  invalid_decor: 'Não consegui salvar o cenário. Atualize a página e tente de novo.',
  invalid_side: 'Escolha frente ou verso.',
  invalid_slot: 'Escolha uma posição livre.',
  invalid_image: 'Não consegui usar essa imagem. Escolha outra e tente de novo.',
  image_unavailable: 'Não consegui carregar a imagem agora.',
  envelope_not_found: 'Esse envelope não existe mais.',
  envelope_not_opened: 'Esse envelope ainda não foi aberto pelo dono da árvore.',
  not_envelope_owner: 'Só o dono da árvore pode abrir este envelope.',
}
export const errText = (e: unknown): string => {
  const x = e as { message?: string; code?: string } | null
  return MESSAGES[x?.message ?? ''] ?? 'Algo deu errado. Tente de novo em instantes.'
}
export const isUnique = (e: unknown) => (e as { code?: string } | null)?.code === '23505'

const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
export const toProfile = (r: DbProfile): Profile => ({ id: r.id, username: r.username ?? '', name: r.display_name || r.username || 'Amigo', hue: hueOf(r.username ?? ''), photo: r.avatar_url ?? undefined, music: r.music_url ?? undefined, about: r.about ?? undefined, favoriteDate: r.favorite_date ?? undefined })

// A edição "atual" é decidida pelo servidor (função current_event): a mais recente que já começou.
// Ele mesmo cria as edições dos próximos anos, então o site nunca fica preso a um ano.
export async function fetchEvent(): Promise<EventRow | null> {
  const { data, error } = await supabase.rpc('current_event')
  if (error) throw error
  return (data as EventRow | null) ?? null
}

// Uma edição específica (links de memórias de anos anteriores: /u/usuario/natal-2026).
export async function fetchEventBySlug(slug: string): Promise<EventRow | null> {
  const { data, error } = await supabase.from('events').select('id,slug,name,starts_at,opens_at,ends_at,year,expectation_at').eq('slug', slug).maybeSingle()
  if (error) throw error
  return data
}

export async function fetchDbProfile(userId: string): Promise<DbProfile | null> {
  const { data, error } = await supabase.from('profiles').select('id,username,display_name,avatar_url,music_url,card_url,about,favorite_date').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

// Se a linha do perfil não existir (ex.: apagada), o banco recria a partir da conta.
export async function ensureProfile() {
  const { error } = await supabase.rpc('ensure_profile')
  if (error) throw error
}
export async function fetchProfileEnsured(userId: string): Promise<DbProfile | null> {
  const p = await fetchDbProfile(userId)
  if (p) return p
  await ensureProfile()
  return fetchDbProfile(userId)
}

export async function usernameTaken(username: string): Promise<boolean> {
  const { count, error } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('username', username)
  if (error) throw error
  return (count ?? 0) > 0
}

export async function saveProfile(userId: string, patch: { username?: string; display_name?: string; avatar_url?: string; music_url?: string | null; about?: string | null; favorite_date?: string | null }) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId)
  if (error) throw error
}

// A foto vira um JPG quadrado de 512 px antes de subir: resolve fotos grandes e formatos diferentes.
async function squareJpeg(file: File, size = 512): Promise<Blob> {
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file) } catch { throw new Error('Não consegui ler essa imagem. Tente uma foto em JPG ou PNG.') }
  const side = Math.min(bmp.width, bmp.height)
  const c = document.createElement('canvas')
  c.width = size; c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Seu navegador não conseguiu processar a imagem.')
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size)
  bmp.close()
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Não consegui preparar a imagem.'))), 'image/jpeg', 0.86))
}
const storageText = (m: string) =>
  /bucket not found/i.test(m) ? 'O armazenamento de fotos não existe no Supabase (rode o SQL do projeto).'
  : /row-level security|policy|unauthorized|not allowed/i.test(m) ? 'Sem permissão para enviar fotos (rode o SQL do projeto).'
  : `Falha no envio da foto: ${m}`

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/') || file.size > 15_000_000) throw new Error('Escolha uma imagem de até 15 MB.')
  const blob = await squareJpeg(file)
  const path = `${userId}/avatar-${Date.now()}.jpg`
  const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(storageText(error.message))
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}

export async function createTree(userId: string, eventId: string, look: Look) {
  const { error } = await supabase.from('participations').insert({ user_id: userId, event_id: eventId, config: look })
  if (error) throw error
}

type CRow = { id: string; item_type: string; side: string; slot: number; sender: { username: string } | null }

// Perfil público + árvore + enfeites (com o username de quem enfeitou). Nunca traz mensagens.
export async function fetchPublic(username: string, eventId: string): Promise<{ owner: Profile; tree: TreeData | null } | null> {
  const { data: p, error } = await supabase.from('profiles').select('id,username,display_name,avatar_url,music_url,about,favorite_date').eq('username', username).maybeSingle()
  if (error) throw error
  if (!p) return null
  const owner = toProfile(p as DbProfile)
  // Estas duas consultas só dependem do perfil: saem juntas (antes eram uma depois da outra).
  const [cos, partRes] = await Promise.all([
    fetchCosmetics(p.id).catch(() => ({ frame: null, effect: null })),
    supabase.from('participations').select('id,config,revealed_at,memory_public').eq('user_id', p.id).eq('event_id', eventId).maybeSingle(),
  ])
  owner.frame = cos.frame ?? undefined
  owner.effect = cos.effect ?? undefined
  const { data: part, error: e2 } = partRes
  if (e2) throw e2
  if (!part) return { owner, tree: null }
  // Enfeites, presentes, decorações e envelopes só dependem da participação: também saem todos juntos.
  const [csRes, gifts, decor, envelopes] = await Promise.all([
    supabase.from('contributions').select('id,item_type,side,slot,sender:profiles!contributions_sender_id_fkey(username)').eq('participation_id', part.id),
    fetchGifts(part.id).catch(() => []),
    fetchDecor(part.id).catch(() => []),
    fetchEnvelopes(part.id).catch(() => []),   // o banco só devolve os que esta pessoa pode ver
  ])
  const { data: cs, error: e3 } = csRes
  if (e3) throw e3
  const cfg = part.config as Look
  const ornaments: Ornament[] = ((cs ?? []) as unknown as CRow[]).map((c) => ({ id: c.id, type: c.item_type as OrnamentType, side: c.side as Side, slot: c.slot, from: c.sender?.username ?? '' }))   // '' = remetente oculto (bloqueio)
  return { owner, tree: { id: part.id, revealedAt: part.revealed_at as string | null, memoryPublic: !!part.memory_public, owner, model: cfg.model, lights: cfg.lights, topper: cfg.topper, scene: cfg.scene, ornaments, gifts, envelopes, decor } }
}

export async function searchTrees(q: string, eventId: string): Promise<TreeCard[]> {
  const prefix = q.toLowerCase().replace(/[^a-z0-9_]/g, '')
  const { data, error } = await supabase
    .from('participations')
    .select('id,config,profiles!inner(id,username,display_name,avatar_url),contributions(count)')
    .eq('event_id', eventId)
    .like('profiles.username', `${prefix}%`)
    .order('created_at', { ascending: false })
    .limit(12)
  if (error) throw error
  return (data ?? []).map((r) => ({ id: r.id, owner: toProfile(r.profiles as unknown as DbProfile), look: r.config as Look, count: (r.contributions as unknown as { count: number }[])?.[0]?.count ?? 0 }))
}

export async function placeOrnament(...[participationId, type, message, side, slot]: Parameters<PlaceFn>): Promise<string | null> {
  const { error } = await supabase.rpc('add_ornament', { p_participation_id: participationId, p_item_type: type, p_message: message, p_side: side, p_slot: slot })
  return error ? errText(error) : null
}


type MRow = { id: string; config: Look; memory_public: boolean; events: { name: string; year: number; slug: string }; contributions: { id: string; item_type: string; side: string; slot: number; sender: { username: string } | null }[]; envelopes: EnvelopeRow[]; decorations: DecorRow[] }

// Memórias de quem está logado: árvores de edições já encerradas. As mensagens são lidas uma a uma (open_letter), nunca em lote.
export async function fetchMemories(userId: string): Promise<Memory[]> {
  const { data, error } = await supabase
    .from('participations')
    .select('id,config,memory_public,events!inner(name,year,slug,ends_at),contributions(id,item_type,side,slot,sender:profiles!contributions_sender_id_fkey(username)),envelopes(' + ENVELOPE_COLS + '),decorations(item_id,x,y)')
    .eq('user_id', userId)
    .lt('events.ends_at', new Date().toISOString())
    .order('created_at', { ascending: false })
  if (error) throw error
  return ((data ?? []) as unknown as MRow[]).map((r) => ({
    participationId: r.id, eventSlug: r.events.slug, isPublic: !!r.memory_public,
    year: r.events.year, eventName: r.events.name, model: r.config.model, lights: r.config.lights, topper: r.config.topper, scene: r.config.scene,
    ornaments: r.contributions.map((c) => ({ id: c.id, type: c.item_type as OrnamentType, side: c.side as Side, slot: c.slot, from: c.sender?.username ?? '' })),
    envelopes: (r.envelopes ?? []).map(toEnvelope),
    decor: (r.decorations ?? []).map(toDecor),
  }))
}

// ---------- seguir ----------
export type PersonRow = { profile: Profile; following: boolean }
export type FollowCard = { owner: Profile; participationId: string | null; look: Look | null; count: number; decorated: boolean }

export async function searchProfiles(q: string, myId: string): Promise<PersonRow[]> {
  const prefix = q.toLowerCase().replace(/[^a-z0-9_]/g, '')
  if (!prefix) return []
  const { data, error } = await supabase.from('profiles').select('id,username,display_name,avatar_url').like('username', `${prefix}%`).neq('id', myId).limit(12)
  if (error) throw error
  const rows = (data ?? []) as DbProfile[]
  if (!rows.length) return []
  const { data: f, error: e2 } = await supabase.from('follows').select('followee_id').eq('follower_id', myId).in('followee_id', rows.map((r) => r.id))
  if (e2) throw e2
  const set = new Set((f ?? []).map((x) => x.followee_id as string))
  return rows.map((r) => ({ profile: toProfile(r), following: set.has(r.id) }))
}

export async function fetchIsFollowing(myId: string, targetId: string): Promise<boolean> {
  const { data, error } = await supabase.from('follows').select('followee_id').eq('follower_id', myId).eq('followee_id', targetId).maybeSingle()
  if (error) throw error
  return !!data
}

export async function setFollow(myId: string, targetId: string, on: boolean) {
  if (on) {
    const { error } = await supabase.from('follows').insert({ follower_id: myId, followee_id: targetId })
    if (error && error.code !== '23505') throw error
  } else {
    const { error } = await supabase.from('follows').delete().eq('follower_id', myId).eq('followee_id', targetId)
    if (error) throw error
  }
}

// Quem eu sigo, com a árvore da edição atual e se eu já enfeitei.
export async function fetchFollowing(myId: string, eventId: string): Promise<FollowCard[]> {
  const { data, error } = await supabase.from('follows').select('followee:profiles!follows_followee_id_fkey(id,username,display_name,avatar_url)').eq('follower_id', myId).order('created_at', { ascending: false })
  if (error) throw error
  const owners = ((data ?? []) as unknown as { followee: DbProfile | null }[]).map((r) => r.followee).filter((x): x is DbProfile => !!x && !!x.username)
  if (!owners.length) return []
  const { data: parts, error: e2 } = await supabase.from('participations').select('id,user_id,config,contributions(count)').eq('event_id', eventId).in('user_id', owners.map((o) => o.id))
  if (e2) throw e2
  const partRows = (parts ?? []) as unknown as { id: string; user_id: string; config: Look; contributions: { count: number }[] }[]
  let done = new Set<string>()
  if (partRows.length) {
    const { data: mine, error: e3 } = await supabase.from('contributions').select('participation_id').eq('sender_id', myId).in('participation_id', partRows.map((p) => p.id))
    if (e3) throw e3
    done = new Set((mine ?? []).map((x) => x.participation_id as string))
  }
  return owners.map((o) => {
    const p = partRows.find((x) => x.user_id === o.id)
    return { owner: toProfile(o), participationId: p?.id ?? null, look: p?.config ?? null, count: p?.contributions?.[0]?.count ?? 0, decorated: !!p && done.has(p.id) }
  })
}

// ---------- bloquear ----------
export async function countExchanged(targetId: string): Promise<number> {
  const { data, error } = await supabase.rpc('count_exchanged', { p_other: targetId })
  if (error) throw error
  return (data as number) ?? 0
}
export async function blockUser(targetId: string): Promise<number> {
  const { data, error } = await supabase.rpc('block_user', { p_target: targetId })
  if (error) throw error
  return (data as number) ?? 0
}
export async function unblockUser(targetId: string) {
  const { error } = await supabase.rpc('unblock_user', { p_target: targetId })
  if (error) throw error
}
export async function fetchBlocked(): Promise<Profile[]> {
  const { data, error } = await supabase.rpc('my_blocked')
  if (error) throw error
  return ((data ?? []) as DbProfile[]).map(toProfile)
}

// ---------- seguindo / seguidores de um perfil ----------
export async function fetchFollowCounts(userId: string): Promise<{ following: number; followers: number }> {
  const [a, b] = await Promise.all([
    supabase.from('follows').select('followee_id', { count: 'exact', head: true }).eq('follower_id', userId),
    supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followee_id', userId),
  ])
  if (a.error) throw a.error
  if (b.error) throw b.error
  return { following: a.count ?? 0, followers: b.count ?? 0 }
}

export async function fetchFollowList(userId: string, kind: 'following' | 'followers'): Promise<Profile[]> {
  const col = kind === 'following' ? 'follower_id' : 'followee_id'
  const fk = kind === 'following' ? 'follows_followee_id_fkey' : 'follows_follower_id_fkey'
  const { data, error } = await supabase.from('follows').select(`p:profiles!${fk}(id,username,display_name,avatar_url)`).eq(col, userId).order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  return ((data ?? []) as unknown as { p: DbProfile | null }[]).map((r) => r.p).filter((x): x is DbProfile => !!x && !!x.username).map(toProfile)
}
