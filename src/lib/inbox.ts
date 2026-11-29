import { supabase } from './supabase'

export type InboxItem = { id: string; kind: string; title: string; body: string; url: string; created_at: string }

// Quantas notificações novas existem (liga o pontinho na foto).
export async function inboxCount(): Promise<number> {
  const { data, error } = await supabase.rpc('notifications_count')
  return error ? 0 : Number(data) || 0
}

// Devolve as novas e as marca como vistas: depois de abertas, não aparecem de novo.
export async function readInbox(): Promise<InboxItem[]> {
  const { data, error } = await supabase.rpc('read_notifications')
  if (error) throw error
  return (data ?? []) as InboxItem[]
}

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'agora'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  return `há ${Math.floor(s / 86400)} d`
}
