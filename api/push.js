// Recebe o pedido do banco (pg_net) e envia o aviso. Protegido por segredo compartilhado (PUSH_SECRET).
import { cfg, sameSecret, sendToUser } from './_lib/push.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  const c = cfg()
  if (!c.pushSecret || !sameSecret(req.headers['x-push-secret'], c.pushSecret)) return res.status(401).json({ error: 'unauthorized' })
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  if (!b.user_id || !b.title) return res.status(400).json({ error: 'bad_request' })
  try {
    const r = await sendToUser(b.user_id, { title: b.title, body: b.body || '', url: b.url || '/', tag: b.tag })
    return res.status(200).json(r)
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e).slice(0, 200) })
  }
}
