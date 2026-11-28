import { supabase } from './supabase'

// Avisos pelo navegador (Web Push). A chave pública VAPID é pública por design; a privada fica só no servidor (Vercel).
const VAPID = ((import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '').trim()

export type PushState = 'unconfigured' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on'
export type PushPrefs = { social: boolean; roulette: boolean; event: boolean }

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches
const hasPushApi = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function registration() {
  await navigator.serviceWorker.register('/sw.js')
  return navigator.serviceWorker.ready
}

export async function pushState(): Promise<PushState> {
  if (!VAPID) return 'unconfigured'
  if (isIos() && !isStandalone()) return 'ios-install'   // no iPhone/iPad só funciona com o site adicionado à tela de início
  if (!hasPushApi()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'
  try {
    const sub = await (await registration()).pushManager.getSubscription()
    return sub ? 'on' : 'off'
  } catch { return 'off' }
}

// Guarda (ou renova) a inscrição deste aparelho para a conta atual.
async function save(sub: PushSubscription) {
  const j = sub.toJSON()
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) throw new Error('inscrição incompleta')
  const { error } = await supabase.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 200) })
  if (error) throw error
}

// Chamado pelo botão (precisa de um toque do usuário para o navegador pedir permissão).
export async function enablePush(): Promise<PushState> {
  const before = await pushState()
  if (before === 'unsupported' || before === 'ios-install' || before === 'unconfigured' || before === 'denied') return before
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off'
  const reg = await registration()
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    const opts = { userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }
    try { sub = await reg.pushManager.subscribe(opts) }
    catch { sub = await reg.pushManager.subscribe(opts) }   // 2ª tentativa: o navegador às vezes falha na 1ª
  }
  await save(sub)
  return 'on'
}

export async function disablePush(): Promise<void> {
  if (!hasPushApi()) return
  const sub = await (await registration()).pushManager.getSubscription()
  if (!sub) return
  const endpoint = sub.endpoint
  await sub.unsubscribe()
  await supabase.rpc('remove_push_subscription', { p_endpoint: endpoint })
}

// Ao entrar na conta: se o aparelho já deu permissão, mantém a inscrição ligada a esta conta (e recria se o navegador a perdeu).
export async function syncPush(): Promise<void> {
  try {
    if (!VAPID || !hasPushApi() || Notification.permission !== 'granted' || (isIos() && !isStandalone())) return
    const reg = await registration()
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }))
    await save(sub)
  } catch { /* sem rede ou sem suporte: tenta de novo no próximo acesso */ }
}

// Aviso local só para o usuário ver como fica no aparelho (não passa pelo servidor).
export async function testNotification() {
  const reg = await registration()
  await reg.showNotification('mimemora ✨', { body: 'tudo certo por aqui! os avisos vão chegar assim 🎄', icon: '/icon-192.png', tag: 'teste' })
}

export async function getPushPrefs(): Promise<PushPrefs> {
  const { data, error } = await supabase.rpc('my_push_prefs')
  if (error) throw error
  const d = (data ?? {}) as Partial<PushPrefs>
  return { social: d.social !== false, roulette: d.roulette !== false, event: d.event !== false }
}

export async function setPushPrefs(p: PushPrefs) {
  const { error } = await supabase.rpc('set_push_prefs', { p_social: p.social, p_roulette: p.roulette, p_event: p.event })
  if (error) throw error
}
