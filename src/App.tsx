import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { APP_NAME, CONTACT_EMAIL } from './config/app'
import type { Look, TreeData } from './types'
import { AuthProvider, useAuth } from './lib/auth'
import { configStatus, configured } from './lib/supabase'
import { createTree, fetchEvent, fetchPublic, isUnique, placeOrnament, toProfile } from './lib/api'
import type { EventRow, PlaceFn } from './lib/api'
import { clearDraft } from './lib/treeStore'
import { publishCard } from './lib/card'
import { Snow, SnowToggle, Toast } from './components/ui'
import { InboxMenu } from './components/InboxMenu'
import { Icon } from './components/Icons'
import type { IconName } from './components/Icons'
import { ErrorBanner, ErrorBoundary } from './components/ErrorBoundary'
import { Logo } from './components/Logo'
import { ShareSheet } from './components/ShareSheet'
import { AdSlot } from './components/AdSlot'
import { MimosProvider, useMimos } from './lib/mimosContext'
import { nowMs, syncClock } from './lib/clock'
import { phaseOf } from './lib/phase'
import { claimReferral } from './lib/mimos'
import { syncPush } from './lib/push'
import { PushNudge } from './components/PushNudge'
import { Home } from './screens/Home'
import { EndedHome, TreeClosed } from './screens/EndedHome'
import { Login, NEXT_KEY } from './screens/Login'
import { Welcome } from './screens/Welcome'
import { setCurrentEvent } from './lib/currentEvent'
import { reportAppOpen } from './lib/install'
import { forgetAll } from './lib/cache'

// Telas carregadas sob demanda: o primeiro acesso baixa menos JavaScript. Logo depois que a página abre,
// o navegador baixa as demais em segundo plano (ver "prefetch" abaixo), então ao tocar nas abas elas já estão prontas.
const loadShop = () => import('./screens/Shop').then((m) => ({ default: m.Shop }))
const loadAchievements = () => import('./screens/Achievements').then((m) => ({ default: m.Achievements }))
const loadCreateTree = () => import('./screens/CreateTree').then((m) => ({ default: m.CreateTree }))
const loadDecorate = () => import('./screens/Decorate').then((m) => ({ default: m.Decorate }))
const loadMemories = () => import('./screens/Memories').then((m) => ({ default: m.Memories }))
const loadEvents = () => import('./screens/Events').then((m) => ({ default: m.Events }))
const loadProfile = () => import('./screens/Profile').then((m) => ({ default: m.ProfileScreen }))
const loadPublicTree = () => import('./screens/PublicTree').then((m) => ({ default: m.PublicTree }))
const loadResetPassword = () => import('./screens/ResetPassword').then((m) => ({ default: m.ResetPassword }))
const Shop = lazy(loadShop)
const Achievements = lazy(loadAchievements)
const CreateTree = lazy(loadCreateTree)
const Decorate = lazy(loadDecorate)
const Memories = lazy(loadMemories)
const Events = lazy(loadEvents)
const ProfileScreen = lazy(loadProfile)
const PublicTree = lazy(loadPublicTree)
const ResetPassword = lazy(loadResetPassword)
const PREFETCH = [loadMemories, loadEvents, loadProfile, loadDecorate, loadShop, loadAchievements, loadPublicTree, loadCreateTree, loadResetPassword]

// Quem chega por um link de árvore (/u/...) já começa a baixar essa tela antes mesmo do login/evento carregarem.
if (typeof window !== 'undefined' && window.location.pathname.startsWith('/u/')) loadPublicTree().catch(() => undefined)

const Spinner = () => <div className="grid place-items-center py-28" role="status" aria-label="Carregando"><Logo className="h-10 animate-pulse text-cream/80" /></div>

const TABS: [string, IconName, string][] = [['/', 'tree', 'Árvore'], ['/enfeitar', 'gift', 'Enfeitar'], ['/memorias', 'heart', 'Memórias'], ['/eventos', 'cal', 'Eventos'], ['/perfil', 'user', 'Perfil']]
// Evento aberto: tudo. A partir de 25/12 não há mais o que enfeitar. Depois de 01/01 o evento acabou: início, memórias, eventos e perfil.
const TABS_REVEAL = TABS.filter(([to]) => to !== '/enfeitar')
const TABS_ENDED: [string, IconName, string][] = [['/', 'tree', 'Início'], ['/memorias', 'heart', 'Memórias'], ['/eventos', 'cal', 'Eventos'], ['/perfil', 'user', 'Perfil']]

const SNOW_KEY = 'neve:ligada'
// Neve ligada por padrão; a escolha feita no botão fica salva.
const loadSnow = () => {
  try { const v = localStorage.getItem(SNOW_KEY); if (v !== null) return v === '1' } catch { /* sem armazenamento */ }
  return true
}

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

const Notice = ({ title, children }: { title: string; children: string }) => (
  <div className="mx-auto max-w-md space-y-2 py-20 text-center"><h1 className="font-display text-2xl text-gold">{title}</h1><p className="text-cream/80">{children}</p></div>
)

function AppRoutes() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { ready, session, profile: db, profileError, reloadProfile, signOut } = useAuth()
  const { balance, refresh: refreshMimos } = useMimos()
  const [event, setEvent] = useState<EventRow | null | undefined>(undefined) // undefined = carregando
  const [, setTick] = useState(0)   // reavalia a fase do evento sem precisar recarregar a página (ex.: virada para 25/12 e para 01/01)
  useEffect(() => { const i = setInterval(() => setTick((n) => n + 1), 15000); return () => clearInterval(i) }, [])
  const [eventErr, setEventErr] = useState('')
  const [mineBox, setMineBox] = useState<{ user: string; ev: string; tree: TreeData | null } | null>(null)
  const [justCreated, setJustCreated] = useState(false)
  const [share, setShare] = useState(false)
  const [toast, setToast] = useState('')
  const [snow, setSnow] = useState(loadSnow)
  const username = db?.username ?? null
  const me = db && db.username ? toProfile(db) : null
  // undefined = ainda carregando a árvore deste usuário (evita redirecionar para "criar árvore" por engano)
  const mine: TreeData | null | undefined = !username ? null : mineBox?.user === username && mineBox.ev === event?.id ? mineBox.tree : undefined
  const setMine = (t: TreeData | null) => { if (username) setMineBox({ user: username, ev: event?.id ?? '', tree: t }) }

  // Primeira revelação gravada no servidor: o estado local acompanha (a introdução não volta e o Home mostra a árvore direto).
  const onRevealed = (iso: string) => { if (mine && !mine.revealedAt) setMine({ ...mine, revealedAt: iso }) }
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(''), 4500) }
  const switchSnow = () => {
    const next = !snow
    setSnow(next)
    try { localStorage.setItem(SNOW_KEY, next ? '1' : '0') } catch { /* sem armazenamento */ }
  }

  useEffect(() => {
    if (!configured) { setEvent(null); return }
    fetchEvent().then((e) => { setCurrentEvent(e); setEvent(e); if (!e) setEventErr('a consulta funcionou, mas não voltou nenhuma linha (o evento não foi inserido ou a leitura está bloqueada)') })
      .catch((e) => { setEvent(null); setEventErr((e as { message?: string })?.message ?? String(e)) })
  }, [])

  // Virada do ano: depois de 01/01 a edição fica encerrada; quando chega o início da próxima (1º de novembro) o site busca a nova edição sozinho.
  const lastRoll = useRef(0)
  useEffect(() => {
    if (!event?.next_starts_at || nowMs() < new Date(event.next_starts_at).getTime() || Date.now() - lastRoll.current < 30000) return
    lastRoll.current = Date.now()
    fetchEvent().then((e) => { if (e && e.id !== event.id) { setCurrentEvent(e); setEvent(e) } }).catch(() => undefined)
  })   // sem lista de dependências de propósito: reavalia a cada atualização (a tela já atualiza a cada 15 s)

  const loadMine = useCallback(async () => {
    if (!event || !username) return null
    return (await fetchPublic(username, event.id))?.tree ?? null
  }, [event, username])

  useEffect(() => {
    if (!username || !event) return
    let alive = true
    fetchPublic(username, event.id)
      .then((r) => alive && setMineBox({ user: username, ev: event.id, tree: r?.tree ?? null }))
      .catch(() => alive && setMineBox({ user: username, ev: event.id, tree: null }))
    return () => { alive = false }
  }, [username, event])

  // Ao voltar para a aba, atualiza os enfeites recebidos.
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible') loadMine().then((t) => t && setMine(t)).catch(() => undefined) }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [loadMine])

  useEffect(() => { syncClock() }, [])
  // Pré-carrega as outras telas quando o navegador está ocioso (não atrapalha o carregamento da tela atual).
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (saveData) return
    const run = () => PREFETCH.forEach((load) => { load().catch(() => undefined) })
    if ('requestIdleCallback' in window) { const id = window.requestIdleCallback(run, { timeout: 4000 }); return () => window.cancelIdleCallback(id) }
    const t = setTimeout(run, 2000)
    return () => clearTimeout(t)
  }, [])
  // Ao sair da conta, esquece o que estava guardado em memória para a próxima pessoa.
  useEffect(() => { if (!session) forgetAll() }, [session])
  // Se o aparelho já liberou avisos, mantém a inscrição ligada à conta que está logada.
  useEffect(() => { if (session && username) { syncPush(); reportAppOpen(true) } }, [session, username])
  // Indicação: o link /entrar?ref=usuario (ou a visita a uma árvore) guarda o código; vale ao escolher o username, antes de criar a árvore.
  useEffect(() => {
    if (!session || !username) return
    try {
      const ref = localStorage.getItem('ref')
      if (!ref) return
      localStorage.removeItem('ref')
      claimReferral(ref).catch(() => undefined)
    } catch { /* ok */ }
  }, [session, username])

  // Mantém a imagem de compartilhamento (prévia do link) atualizada com a árvore e os enfeites recebidos.
  useEffect(() => {
    if (!db?.id || !username || !mine) return
    const key = `v2|${mine.model}|${mine.lights}|${mine.topper}|${mine.scene}|${mine.ornaments.map((o) => o.id).sort().join(',')}|g:${(mine.gifts ?? []).map((g) => `${g.id}${g.openedAt ? 'o' : ''}`).sort().join(',')}|e:${(mine.envelopes ?? []).map((e) => `${e.id}${e.openedAt ? 'o' : ''}`).sort().join(',')}|d:${(mine.decor ?? []).map((d) => `${d.item}@${d.x},${d.y}`).sort().join(',')}`   // v2 = design novo: reenvia a imagem uma vez para todo mundo
    const ls = `card-key:${db.id}`
    try { if (localStorage.getItem(ls) === key) return } catch { /* ok */ }
    const t = setTimeout(() => {
      publishCard(db.id, { username, model: mine.model, lights: mine.lights, topper: mine.topper, scene: mine.scene, ornaments: mine.ornaments, gifts: mine.gifts, envelopes: mine.envelopes, decor: mine.decor }, db.card_url)
        .then(() => { try { localStorage.setItem(ls, key) } catch { /* ok */ } })
        .catch(() => undefined)
    }, 2000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db?.id, username, mine])

  // Quem veio de um link de amigo volta para ele, mas só depois de ter a própria árvore.
  const takeNext = () => {
    try { const n = localStorage.getItem(NEXT_KEY); if (n) { localStorage.removeItem(NEXT_KEY); return n } } catch { /* ok */ }
    return null
  }
  useEffect(() => {
    if (!session || !username || !mine || justCreated) return
    const next = takeNext()
    if (next) navigate(next, { replace: true })
  }, [session, username, mine, justCreated, navigate])

  // A aparência só é definida aqui, uma única vez (INSERT). Depois, o banco bloqueia qualquer alteração.
  const confirmTree = async (l: Look): Promise<string | null> => {
    if (!db?.username || !event) return 'Não foi possível criar a árvore agora.'
    try { await createTree(db.id, event.id, l) } catch (e) {
      const code = (e as { code?: string } | null)?.code
      return isUnique(e) ? 'Você já criou a árvore deste Natal.' : code === '42501' ? 'Não foi possível criar: confira se o período está aberto e se todos os itens escolhidos são seus (itens com cadeado são comprados na loja).' : 'Não consegui criar a árvore agora. Tente de novo.'
    }
    clearDraft(db.id)
    try { setMine(await loadMine()) } catch { setMine(null) }
    refreshMimos()
    setJustCreated(true)
    return null
  }

  const place: PlaceFn = async (...args) => {
    const e = await placeOrnament(...args)
    if (!e) { flash('Enfeite pendurado! A mensagem fica secreta até 25/12 🎄'); refreshMimos() }
    return e
  }

  const bare = ['/entrar', '/bem-vindo', '/criar-arvore', '/redefinir-senha'].includes(pathname)
  const loading = !ready || event === undefined || (!!username && mine === undefined)
  const openShare = () => setShare(true)
  const gateUser = (el: ReactElement) => (!session ? <Navigate to="/entrar" replace /> : !username ? <Navigate to="/bem-vindo" replace /> : el)
  const phase = event ? phaseOf(event) : 'live'
  const ended = phase === 'ended', live = phase === 'live'
  // Sem árvore: antes de 25/12 vai criar; de 25/12 a 31/12 vê um aviso; depois de 01/01 cai na nova Home.
  const gate = (el: ReactElement) => (!session ? <Navigate to="/entrar" replace /> : !username ? <Navigate to="/bem-vindo" replace /> : !mine ? (live ? <Navigate to="/criar-arvore" replace /> : ended ? <Navigate to="/" replace /> : <TreeClosed />) : el)
  const look: Look | null = mine?.lights && mine.topper && mine.scene ? { model: mine.model, lights: mine.lights, topper: mine.topper, scene: mine.scene } : null

  let content: ReactElement
  if (!configured) content = <Notice title="Falta configurar o Supabase">{`O site recebeu: VITE_SUPABASE_URL = ${configStatus.url}${configStatus.urlStart ? ` (${configStatus.urlStart}…)` : ''}; VITE_SUPABASE_ANON_KEY = ${configStatus.keyLength} caracteres (precisa de mais de 20). Na Vercel: Settings → Environment Variables e depois Redeploy. No Codespaces: arquivo .env.local e reiniciar o npm run dev.`}</Notice>
  else if (loading) content = <Spinner />
  else if (!event) content = <Notice title="Evento não encontrado">{`O evento de Natal não foi encontrado no banco. Detalhe técnico: ${eventErr || 'sem detalhe'}`}</Notice>
  else content = (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/" element={ended ? <EndedHome loggedIn={!!session} hasUsername={!!username} hasTree={!!mine} /> : gate(<Home me={me!} tree={mine!} event={event} onShare={openShare} onRevealed={onRevealed} onNotify={flash} />)} />
      <Route path="/entrar" element={session ? <Navigate to={username ? '/' : '/bem-vindo'} replace /> : <Login phase={phase} />} />
      <Route path="/bem-vindo" element={!session ? <Navigate to="/entrar" replace /> : username ? <Navigate to="/" replace /> : db ? <Welcome db={db} onDone={reloadProfile} /> : <Notice title="Perfil não encontrado">{`Não consegui carregar o seu perfil. Detalhe técnico: ${profileError || 'sem detalhe'}`}</Notice>} />
      <Route path="/criar-arvore" element={!session ? <Navigate to="/entrar" replace /> : !username ? <Navigate to="/bem-vindo" replace /> : (mine || !live) && !justCreated ? <Navigate to="/" replace /> : <CreateTree me={me!} eventYear={event.year} confirmed={look} justCreated={justCreated} onConfirm={confirmTree} onFinish={() => { setJustCreated(false); navigate(takeNext() ?? '/') }} />} />
      <Route path="/enfeitar" element={live ? gate(<Decorate me={me!} eventId={event.id} onPlace={place} onNotify={flash} />) : <Navigate to="/" replace />} />
      <Route path="/memorias" element={gateUser(<Memories userId={db?.id ?? ''} username={username ?? ''} />)} />
      <Route path="/eventos" element={ended ? <Events tree={null} ended /> : gate(<Events tree={mine!} />)} />
      <Route path="/perfil" element={gate(<ProfileScreen me={me!} tree={mine!} canShare={live} onShare={openShare} onSaved={reloadProfile} onLogout={signOut} onNotify={flash} />)} />
      <Route path="/loja" element={gateUser(<Shop me={me!} onNotify={flash} />)} />
      <Route path="/conquistas" element={gateUser(<Achievements />)} />
      <Route path="/revelacao" element={<Navigate to="/" replace />} />
      <Route path="/redefinir-senha" element={<ResetPassword hasSession={!!session} />} />
      <Route path="/u/:username" element={<PublicTree me={me} eventId={event.id} event={event} onPlace={place} onNotify={flash} />} />
      <Route path="/u/:username/:eventSlug" element={<PublicTree me={me} eventId={event.id} event={event} onPlace={place} onNotify={flash} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )

  return (
    <>
      {snow && <Snow />}
      <div className="absolute right-1 top-1 z-30"><SnowToggle on={snow} onToggle={switchSnow} /></div>
      <ScrollTop />
      {import.meta.env.DEV && <ErrorBanner />}
      {!bare && (
        <header className="relative z-40 mx-auto flex max-w-5xl items-center justify-between gap-2 py-3 pl-3 pr-10 sm:px-4">
          <Link to="/" aria-label="mimemora, página inicial" className="shrink-0 text-cream"><Logo className="h-6 sm:h-7" /></Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {!session && <Link to="/entrar" className="pill">Entrar</Link>}
            {me && <Link to="/loja" aria-label="Seus mimos e a loja" className="rounded-full border border-gold/40 bg-white/5 px-2.5 py-1.5 text-sm font-bold text-gold hover:bg-white/10">✦ {balance ?? '…'}</Link>}
            {me && mine && live && <button className="pill pill-compact" onClick={openShare} aria-label="Compartilhar minha árvore"><Icon name="share" className="h-4 w-4" /><span className="hidden sm:inline">Compartilhar</span></button>}
            {me && <InboxMenu me={me} />}
          </div>
        </header>
      )}
      <main className={bare ? 'relative z-10' : 'relative z-10 mx-auto max-w-5xl px-4 pb-6 pt-2'}>
        {!bare && session && me && mine && <PushNudge onNotify={flash} />}
        <ErrorBoundary key={pathname}>{content}</ErrorBoundary>
      </main>
      {!bare && pathname !== '/perfil' && <AdSlot />}
      <footer className="relative z-0 px-4 pb-28 pt-2 text-center text-[11px] text-cream/35">
        <p className="mb-1">© {new Date().getFullYear()} {APP_NAME}. Todos os direitos reservados.</p>
        <a href={`mailto:${CONTACT_EMAIL}`} className="transition hover:text-cream/70">{CONTACT_EMAIL}</a>
      </footer>
      {!bare && session && me && (mine || ended) && (
        <nav className="fixed bottom-3 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 justify-around rounded-full border border-white/15 bg-night/95 px-2 py-2" aria-label="Navegação principal">
          {(ended ? (mine ? TABS_ENDED : TABS_ENDED.filter(([to]) => to !== '/perfil')) : live ? TABS : TABS_REVEAL).map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 rounded-full px-3 py-1 text-[11px] font-bold ${isActive ? 'bg-gold/20 text-gold' : 'text-cream/70'}`}>
              <Icon name={icon} />{label}
            </NavLink>
          ))}
        </nav>
      )}
      <Toast msg={toast} />
      {me && mine && live && <ShareSheet open={share} onClose={() => setShare(false)} username={me.username} model={mine.model} lights={mine.lights} topper={mine.topper} scene={mine.scene} ornaments={mine.ornaments} gifts={mine.gifts} envelopes={mine.envelopes} decor={mine.decor} />}
    </>
  )
}

// Saldo de mimos e avisos de recompensa para todas as telas.
function MimosGate({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  return <MimosProvider userId={profile?.id ?? null}>{children}</MimosProvider>
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <MimosGate><AppRoutes /></MimosGate>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  )
}
