// Avisos agendados (Vercel Cron): ?job=roulette | ?job=natal. A Vercel envia "Authorization: Bearer CRON_SECRET".
import { cfg, db, pick, sameSecret, sendToUser } from './_lib/push.js'

const ROULETTE = [
  { title: 'a roleta girou de novo 🎡', body: 'seu giro de hoje já está liberado. vem ver o que o dia guardou ✨' },
  { title: 'roleta liberada 🍀', body: 'um novo giro te espera. quem sabe hoje vem algo raro? 🎡' },
  { title: 'tem giro novo te esperando 🎡', body: 'a roleta de mimos resetou. passa por aqui quando puder 💫' },
]
const NATAL = {
  gifts: [
    { title: 'o Natal chegou 🎄', body: 'tem presente esperando para ser aberto na sua árvore 🎁' },
    { title: 'feliz Natal! 🎅', body: 'seus presentes já podem ser abertos. vem ver o que chegou ✨' },
  ],
  ornaments: [
    { title: 'o Natal chegou 🎄', body: 'as mensagens da sua árvore já podem ser abertas 💌' },
    { title: 'feliz Natal! ✨', body: 'chegou a hora de ler os recados que ficaram guardados 🤫' },
  ],
  envelopes: [
    { title: 'o Natal chegou 🎄', body: 'tem envelope esperando por você na sua árvore ✉️' },
    { title: 'feliz Natal! ✨', body: 'seus envelopes já podem ser abertos. toca neles para ver a imagem que chegou 💌' },
  ],
  both: [
    { title: 'o Natal chegou 🎄', body: 'tem presente e envelope esperando para ser aberto na sua árvore 🎁✉️' },
    { title: 'feliz Natal! 🎅', body: 'seus presentes e envelopes já podem ser abertos. vem ver o que chegou ✨' },
  ],
  none: [
    { title: 'o Natal chegou 🎄', body: 'passa por aqui e dá uma olhada na sua árvore ✨' },
  ],
}

// processa em lotes pequenos para não estourar o tempo da função
async function inBatches(items, size, fn) {
  const out = []
  for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(fn)))
  return out
}

export default async function handler(req, res) {
  const c = cfg()
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!c.cronSecret || !sameSecret(auth, c.cronSecret)) return res.status(401).json({ error: 'unauthorized' })
  const job = String(req.query.job || '')
  try {
    if (job === 'roulette') {
      const rows = await db('/rest/v1/rpc/push_targets_roulette', { method: 'POST', body: '{}' })
      const r = await inBatches(rows || [], 20, (u) => { const m = pick(ROULETTE); return sendToUser(u.user_id, { ...m, url: '/', tag: 'roleta' }, 6 * 3600).catch(() => ({ sent: 0 })) })
      return res.status(200).json({ job, users: (rows || []).length, sent: r.reduce((n, x) => n + (x.sent || 0), 0) })
    }
    if (job === 'natal') {
      // só age no dia em que as mensagens abrem (events.opens_at nas últimas 24 h)
      const now = Date.now()
      const evs = await db(`/rest/v1/events?opens_at=lte.${new Date(now).toISOString()}&opens_at=gte.${new Date(now - 86400000).toISOString()}&select=id,slug&limit=1`)
      if (!evs || !evs.length) return res.status(200).json({ job, skipped: 'sem evento abrindo hoje' })
      const rows = await db('/rest/v1/rpc/push_targets_natal', { method: 'POST', body: JSON.stringify({ p_event: evs[0].id }) })
      const r = await inBatches(rows || [], 20, (u) => {
        const m = pick(u.envelopes > 0 && u.gifts > 0 ? NATAL.both : u.envelopes > 0 ? NATAL.envelopes : u.gifts > 0 ? NATAL.gifts : u.ornaments > 0 ? NATAL.ornaments : NATAL.none)
        return sendToUser(u.user_id, { ...m, url: '/', tag: 'natal' }, 24 * 3600).catch(() => ({ sent: 0 }))
      })
      return res.status(200).json({ job, event: evs[0].slug, users: (rows || []).length, sent: r.reduce((n, x) => n + (x.sent || 0), 0) })
    }
    return res.status(400).json({ error: 'job desconhecido' })
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e).slice(0, 200) })
  }
}
