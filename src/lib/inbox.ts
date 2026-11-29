import { supabase } from './supabase'

export type InboxItem = { id: string; kind: string; title: string; body: string; url: string; created_at: string; unread: boolean }

// Quantas notificações novas existem (liga o pontinho na foto).
export async function inboxCount(): Promise<number> {
  const { data, error } = await supabase.rpc('notifications_count')
  return error ? 0 : Number(data) || 0
}

// Histórico recente (vistas e novas). Abrir marca as novas como vistas, mas elas continuam na lista até serem limpas.
export async function readInbox(): Promise<InboxItem[]> {
  const { data, error } = await supabase.rpc('read_notifications')
  if (error) throw error
  return (data ?? []) as InboxItem[]
}

export async function clearInbox(ids: string[]) {
  const { error } = await supabase.rpc('clear_notifications', { p_ids: ids })
  if (error) throw error
}

export async function restoreInbox(ids: string[]) {
  const { error } = await supabase.rpc('restore_notifications', { p_ids: ids })
  if (error) throw error
}

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'agora'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  return `há ${Math.floor(s / 86400)} d`
}
