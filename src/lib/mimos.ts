import { supabase } from './supabase'
import type { EnvelopeColor, Gift } from '../types'

export type CatalogItem = { id: string; kind: string; key: string; name: string; tier: 'inicial' | 'especial' | 'exclusivo'; price: number; event_kind: string | null; available_from: string | null; available_until: string | null; duration_days: number | null; description: string; sort: number; min_event_year: number | null }
export type OwnedItem = { item_id: string; expires_at: string | null }
export type LedgerRow = { id: number; amount: number; reason: string; created_at: string }
export type Prize = { id: number; label: string; kind: 'mimos' | 'item' | 'category'; category?: 'perfil' | 'decoracao' | 'arvore' | null; amount: number; rarity: 'comum' | 'incomum' | 'raro'; chance: number }
export type SpinResult = { prize_id: number; kind: 'mimos' | 'item'; amount: number; item_id: string | null; label: string; rarity: string; converted?: boolean; balance?: number }
export type RouletteStatus = { can_spin: boolean; next_at: string; last: SpinResult | null; prizes: Prize[] }
export type AchievementRow = { id: string; event_kind: string | null; name: string | null; description: string | null; icon: string; secret: boolean; unlocked: boolean; unlocked_at: string | null; progress: number | null; target: number | null; reward_mimos: number | null; featured_rank: number | null }
export type ReferralRow = { username: string; display_name: string | null; avatar_url: string | null; completed: boolean; created_at: string }
export type RewardRule = { code: string; amount: number; description: string }
export type MemoryGift = { id: string; kind: 'brilho' | 'misterioso'; sender: string; createdAt: string; expiresAt: string | null; openedAt: string | null; rewardLabel: string | null; rewardMimos: number | null; isOwner: boolean; color: EnvelopeColor | null; slot: number | null }
export type GlowGiver = { username: string; displayName: string | null; avatarUrl: string | null; total: number; firstAt: string; lastAt: string }
export type LetterResult = { body: string; first_time?: boolean; revealed_at?: string | null }

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

export async function fetchBalance(uid: string): Promise<number> {
  const { data, error } = await supabase.from('wallets').select('balance').eq('user_id', uid).maybeSingle()
  if (error) throw error
  return data?.balance ?? 0
}
export async function fetchLedger(uid: string, limit = 20): Promise<LedgerRow[]> {
  const { data, error } = await supabase.from('ledger').select('id,amount,reason,created_at').eq('user_id', uid).order('id', { ascending: false }).limit(limit)
  if (error) throw error
  return (data ?? []) as LedgerRow[]
}
// Extrato paginado: 10 por página, mais o total para montar a numeração (1, 2, 3...)
export const LEDGER_PAGE = 10
export async function fetchLedgerPage(uid: string, page: number): Promise<{ rows: LedgerRow[]; total: number }> {
  const from = page * LEDGER_PAGE
  const { data, error, count } = await supabase.from('ledger').select('id,amount,reason,created_at', { count: 'exact' }).eq('user_id', uid).order('id', { ascending: false }).range(from, from + LEDGER_PAGE - 1)
  if (error) throw error
  return { rows: (data ?? []) as LedgerRow[], total: count ?? 0 }
}
export async function fetchCatalog(): Promise<CatalogItem[]> {
  const { data, error } = await supabase.from('items').select('*').order('sort')
  if (error) throw error
  return (data ?? []) as CatalogItem[]
}
export async function fetchInventory(uid: string): Promise<OwnedItem[]> {
  await supabase.rpc('settle_decor')   // decorações usadas num evento que já terminou saem do inventário (idempotente)
  const { data, error } = await supabase.from('user_items').select('item_id,expires_at').eq('user_id', uid)
  if (error) throw error
  const now = Date.now()
  return ((data ?? []) as OwnedItem[]).filter((o) => !o.expires_at || new Date(o.expires_at).getTime() > now)
}
export async function fetchRewardRules(): Promise<RewardRule[]> {
  const { data, error } = await supabase.from('reward_rules').select('code,amount,description').order('code')
  if (error) throw error
  return (data ?? []) as RewardRule[]
}

export const buyItem = (id: string) => rpc<{ item: string; expires_at: string | null }>('buy_item', { p_item: id })
export const equipItem = (kind: 'frame' | 'effect', key: string) => rpc<void>('equip_item', { p_kind: kind, p_key: key })
export const rouletteStatus = () => rpc<RouletteStatus>('roulette_status')
export const spinRoulette = () => rpc<SpinResult>('spin_roulette')
export const sendGift = (participationId: string, kind: 'brilho' | 'misterioso', color?: EnvelopeColor, slot?: number) =>
  rpc<string>('send_gift', { p_participation_id: participationId, p_kind: kind, p_color: kind === 'misterioso' ? color ?? null : null, p_slot: kind === 'misterioso' ? slot ?? null : null })
// Resultado de um presente já aberto: qualquer pessoa que veja a árvore pode ver (o servidor confere a visibilidade). null = ainda fechado.
export type GiftResult = { itemName: string | null; itemKind: string | null; itemDescription: string | null; mimos: number | null }
export async function giftResult(id: string): Promise<GiftResult | null> {
  const rows = await rpc<{ item_name: string | null; item_kind: string | null; item_description: string | null; mimos: number | null }[]>('gift_result', { p_gift: id })
  const r = rows?.[0]
  return r ? { itemName: r.item_name, itemKind: r.item_kind, itemDescription: r.item_description, mimos: r.mimos } : null
}
export const openGift = (id: string) => rpc<{ item_id: string | null; name: string | null; mimos: number; converted?: boolean }>('open_gift', { p_gift: id })
export const claimReferral = (code: string) => rpc<boolean>('claim_referral', { p_code: code })
export const fetchReferrals = () => rpc<ReferralRow[]>('my_referrals')
export const fetchAchievements = () => rpc<AchievementRow[]>('my_achievements')
export const fetchPublicAchievements = (userId: string) => rpc<{ id: string; name: string; icon: string; unlocked_at: string }[]>('public_achievements', { p_user: userId })
export const markRevealSeen = (eventId: string) => rpc<void>('mark_reveal_seen', { p_event: eventId })

export async function fetchCosmetics(userId: string): Promise<{ frame: string | null; effect: string | null }> {
  const rows = await rpc<{ frame: string | null; effect: string | null }[]>('profile_cosmetics', { p_user: userId })
  return rows?.[0] ?? { frame: null, effect: null }
}

type GiftRow = { id: string; kind: 'brilho' | 'misterioso'; color: string | null; slot: number | null; created_at: string; expires_at: string | null; opened_at: string | null; sender: { username: string } | null }
export async function fetchGifts(participationId: string): Promise<Gift[]> {
  const { data, error } = await supabase.from('gifts').select('id,kind,color,slot,created_at,expires_at,opened_at,sender:profiles!gifts_sender_id_fkey(username)').eq('participation_id', participationId).order('created_at')
  if (error) throw error
  return ((data ?? []) as unknown as GiftRow[]).map((g) => ({ id: g.id, kind: g.kind, from: g.sender?.username ?? '', createdAt: g.created_at, expiresAt: g.expires_at, openedAt: g.opened_at, color: (g.color as EnvelopeColor | null) ?? null, slot: g.slot ?? null }))
}

// Memórias: presentes recebidos e quem enviou Brilho Mágico (registros reais de public.gifts; o servidor confere a privacidade da memória).
type MemoryGiftRow = { id: string; kind: 'brilho' | 'misterioso'; sender: string; created_at: string; expires_at: string | null; opened_at: string | null; reward_label: string | null; reward_mimos: number | null; is_owner: boolean; color: string | null; slot: number | null }
export async function fetchMemoryGifts(participationId: string): Promise<MemoryGift[]> {
  const rows = await rpc<MemoryGiftRow[]>('memory_gifts', { p_participation: participationId })
  return (rows ?? []).map((g) => ({ id: g.id, kind: g.kind, sender: g.sender, createdAt: g.created_at, expiresAt: g.expires_at, openedAt: g.opened_at, rewardLabel: g.reward_label, rewardMimos: g.reward_mimos, isOwner: g.is_owner, color: (g.color as EnvelopeColor | null) ?? null, slot: g.slot ?? null }))
}
type GlowRow = { username: string; display_name: string | null; avatar_url: string | null; total: number; first_at: string; last_at: string }
export async function fetchGlowGivers(participationId: string): Promise<GlowGiver[]> {
  const rows = await rpc<GlowRow[]>('memory_glow_givers', { p_participation: participationId })
  return (rows ?? []).map((g) => ({ username: g.username, displayName: g.display_name, avatarUrl: g.avatar_url, total: g.total, firstAt: g.first_at, lastAt: g.last_at }))
}

// Cartas: o texto nunca é lido direto da tabela. O dono abre pela função open_letter (registra a abertura) e os visitantes
// leem pela read_letter (não registra nada); as duas conferem permissão e datas no servidor.
export const openLetter = (id: string) => rpc<LetterResult>('open_letter', { p_contribution: id })
export const readLetter = (id: string) => rpc<LetterResult>('read_letter', { p_contribution: id })
export const setMemoryPublic = (participationId: string, isPublic: boolean) => rpc<void>('set_memory_visibility', { p_participation: participationId, p_public: isPublic })
// Cartas que o dono já abriu neste evento (só ele enxerga as próprias linhas).
export async function fetchOpenedIds(eventId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from('ornament_opens').select('decoration_id').eq('event_id', eventId)
  if (error) throw error
  return new Set((data ?? []).map((r) => r.decoration_id as string))
}

export const fetchAchievementCount = (userId: string) => rpc<number>('achievement_count', { p_user: userId })
export const setFeaturedAchievements = (ids: string[]) => rpc<void>('set_featured_achievements', { p_ids: ids })

// Almofada de coração: resgate de quem seguiu @mimemoraapp no X. true = entregou agora; false = a pessoa já tinha resgatado.
export const claimXFollow = () => rpc<boolean>('claim_x_follow')
