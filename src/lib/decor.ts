import { supabase } from './supabase'
import { fetchInventory } from './mimos'
import type { Decor } from '../types'
import { decorDef, decorId, decorKey } from '../events/natal-2026/decor'

// Decorações do cenário. Quem grava é a função save_decor (o banco confere dono, itens comprados, limite, chão e sobreposição).
export type DecorRow = { item_id: string; x: number; y: number }
export const toDecor = (r: DecorRow): Decor => ({ item: decorKey(r.item_id), x: r.x, y: r.y })

export async function fetchDecor(participationId: string): Promise<Decor[]> {
  const { data, error } = await supabase.from('decorations').select('item_id,x,y').eq('participation_id', participationId)
  if (error) throw error
  return ((data ?? []) as DecorRow[]).map(toDecor).filter((d) => !!decorDef(d.item))
}

export async function saveDecor(participationId: string, items: Decor[]): Promise<void> {
  const { error } = await supabase.rpc('save_decor', { p_participation_id: participationId, p_items: items.map((d) => ({ item: decorId(d.item), x: Math.round(d.x), y: Math.round(d.y) })) })
  if (error) throw error
}

// chaves das decorações que esta pessoa comprou (permanentes)
export async function fetchOwnedDecor(uid: string): Promise<string[]> {
  const inv = await fetchInventory(uid)
  return inv.filter((o) => o.item_id.startsWith('decor:')).map((o) => decorKey(o.item_id)).filter((k) => !!decorDef(k))
}
