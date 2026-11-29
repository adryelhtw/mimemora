// Utilidades de envio de Web Push (arquivos com "_" no nome não viram rotas na Vercel).
import webpush from 'web-push'
import { timingSafeEqual } from 'node:crypto'

const clean = (v) => String(v ?? '').trim().replace(/^["']+|["']+$/g, '')
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const cfg = () => ({
  base: clean(process.env.VITE_SUPABASE_URL).replace(/\/+$/, '').replace(/\/(rest|auth|storage)\/v1.*$/, ''),
  serviceKey: clean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  vapidPublic: clean(process.env.VITE_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY),
  vapidPrivate: clean(process.env.VAPID_PRIVATE_KEY),
  subject: clean(process.env.VAPID_SUBJECT) || 'mailto:mimemora.contato@gmail.com',
  pushSecret: clean(process.env.PUSH_SECRET),
  cronSecret: clean(process.env.CRON_SECRET),
})

export const sameSecret = (a, b) => {
  const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? ''))
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y)
}

export const pick = (list) => list[Math.floor(Math.random() * list.length)]

// Chamada ao Supabase com a chave de serviço (só existe aqui no servidor; nunca no navegador).
export async function db(path, init = {}) {
  const { base, serviceKey } = cfg()
  const r = await fetch(`${base}${path}`, { ...init, headers: { apikey: serviceKey, ...(serviceKey.startsWith('eyJ') ? { Authorization: `Bearer ${serviceKey}` } : {}), 'Content-Type': 'application/json', ...(init.headers || {}) } })
  if (!r.ok) throw new Error(`supabase ${r.status}: ${(await r.text()).slice(0, 200)}`)
  const t = await r.text()
  return t ? JSON.parse(t) : null
}

let ready = false
function setup() {
  if (ready) return
  const c = cfg()
  if (!c.vapidPublic || !c.vapidPrivate) throw new Error('chaves VAPID ausentes')
  webpush.setVapidDetails(c.subject, c.vapidPublic, c.vapidPrivate)
  ready = true
}

// Envia para todos os aparelhos da pessoa. Inscrições mortas (404/410) são apagadas.
export async function sendToUser(userId, { title, body, url = '/', tag }, ttl = 86400) {
  if (!UUID.test(String(userId))) return { sent: 0, removed: 0 }
  setup()
  const subs = await db(`/rest/v1/push_subscriptions?user_id=eq.${userId}&select=endpoint,p256dh,auth_key`)
  const payload = JSON.stringify({ title: String(title).slice(0, 80), body: String(body).slice(0, 200), url: String(url).startsWith('/') ? url : '/', tag: tag ? String(tag).slice(0, 40) : undefined })
  let sent = 0, removed = 0
  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, payload, { TTL: ttl, urgency: 'normal' })
      sent++
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) {
        removed++
        await db(`/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' }).catch(() => undefined)
      }
    }
  }))
  return { sent, removed }
}
