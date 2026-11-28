// Aplica as pequenas mudanças das notificações nos SEUS arquivos (sem trocar o arquivo inteiro).
// Uso (na raiz do projeto):  node aplicar-avisos.mjs
import fs from 'node:fs'

const log = []
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null)
function edit(p, label, fn) {
  const s = read(p)
  if (s === null) { log.push(`✗ ${p}: arquivo não encontrado (${label})`); return }
  const r = fn(s)
  if (r === 'skip') { log.push(`• ${p}: ${label}: já estava aplicado`); return }
  if (r === null) { log.push(`✗ ${p}: ${label}: NÃO consegui aplicar sozinho (veja "manual" no fim)`); return }
  fs.writeFileSync(p, r); log.push(`✓ ${p}: ${label}`)
}

// ---- index.html
edit('index.html', 'manifest e ícones', (s) => {
  if (s.includes('manifest.webmanifest')) return 'skip'
  const a = '<meta name="theme-color" content="#0a1a33" />'
  if (!s.includes(a)) return null
  return s.replace(a, a + `
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="mimemora" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`)
})

// ---- vercel.json
edit('vercel.json', 'agendamentos (cron) e cabeçalho do sw.js', (s) => {
  const v = JSON.parse(s)
  if (v.crons) return 'skip'
  v.crons = [{ path: '/api/cron?job=natal', schedule: '0 11 * * *' }, { path: '/api/cron?job=roulette', schedule: '0 13 * * *' }]
  v.headers = [...(v.headers || []), { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] }]
  return JSON.stringify(v, null, 2) + '\n'
})

// ---- package.json
edit('package.json', 'dependência web-push', (s) => {
  const v = JSON.parse(s)
  if (v.dependencies?.['web-push']) return 'skip'
  v.dependencies = { ...(v.dependencies || []), 'web-push': '^3.6.7' }
  v.dependencies = Object.fromEntries(Object.entries(v.dependencies).sort(([a], [b]) => a.localeCompare(b)))
  return JSON.stringify(v, null, 2) + '\n'
})

// ---- src/lib/auth.tsx (opcional: pede ao navegador para não apagar o login)
edit('src/lib/auth.tsx', 'proteger o armazenamento do login', (s) => {
  if (s.includes('storage?.persist')) return 'skip'
  const a = '  const uid = session?.user.id\n'
  if (!s.includes(a)) return null
  return s.replace(a, a + '\n  // Pede ao navegador para não apagar os dados do site (o login fica em localStorage).\n  useEffect(() => { if (uid) navigator.storage?.persist?.().catch(() => undefined) }, [uid])\n')
})

// ---- src/App.tsx
edit('src/App.tsx', 'avisos (import, sincronização e convite)', (s) => {
  if (s.includes('PushNudge')) return 'skip'
  let t = s
  const imp = /^import .* from '\.\/lib\/auth'.*$/m
  if (!imp.test(t)) return null
  t = t.replace(imp, (m) => m + "\nimport { syncPush } from './lib/push'\nimport { PushNudge } from './components/PushNudge'")
  const bare = /^(\s*)const bare = /m
  if (!bare.test(t)) return null
  t = t.replace(bare, (m, sp) => `${sp}// Se o aparelho já liberou avisos, mantém a inscrição ligada à conta logada.\n${sp}useEffect(() => { if (session && username) syncPush() }, [session, username])\n\n${m}`)
  const eb = /^(\s*)<ErrorBoundary key=\{pathname\}>/m
  if (!eb.test(t)) return null
  t = t.replace(eb, (m, sp) => `${sp}{!bare && session && me && mine && <PushNudge onNotify={flash} />}\n${m}`)
  return t
})

// ---- src/screens/Profile.tsx
edit('src/screens/Profile.tsx', 'cartão de avisos no perfil', (s) => {
  if (s.includes('NotificationsCard')) return 'skip'
  let t = s
  const last = [...t.matchAll(/^import .*$/gm)].pop()
  if (!last) return null
  t = t.slice(0, last.index + last[0].length) + "\nimport { NotificationsCard } from '../components/NotificationsCard'" + t.slice(last.index + last[0].length)
  const anchor = /^(\s*)<div className="flex flex-col items-center gap-2">\s*\n\s*<button onClick=\{\(\) => setBlocked\(true\)\}/m
  if (!anchor.test(t)) return null
  t = t.replace(anchor, (m, sp) => `${sp}<NotificationsCard onNotify={onNotify} />\n${m}`)
  return t
})

console.log('\n' + log.join('\n'))
if (log.some((l) => l.startsWith('✗'))) {
  console.log(`
Manual (só para os itens com ✗):
- App.tsx: importe { syncPush } de './lib/push' e { PushNudge } de './components/PushNudge'; dentro de AppRoutes chame
    useEffect(() => { if (session && username) syncPush() }, [session, username])
  e antes de <ErrorBoundary key={pathname}> coloque  {!bare && session && me && mine && <PushNudge onNotify={flash} />}
- Profile.tsx: importe { NotificationsCard } de '../components/NotificationsCard' e coloque <NotificationsCard onNotify={onNotify} /> dentro da tela.`)
}
