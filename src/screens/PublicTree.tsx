import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import type { Envelope, Gift, Profile, Side, TreeData } from '../types'
import { SIDE_CAP, orderBoxes } from '../events/natal-2026/Tree'
import { SideSwitch, TreeFlip } from '../events/natal-2026/TreeFlip'
import { Countdown } from '../events/natal-2026/Countdown'
import { DecorateSheet } from '../components/DecorateSheet'
import { LetterModal } from '../components/LetterModal'
import { GiftModal } from '../components/GiftModal'
import { EnvelopeModal } from '../components/EnvelopeModal'
import { EnvelopeInfoSheet } from '../components/EnvelopeSheets'
import { countBySide, layoutEnvelopes } from '../events/natal-2026/envelopes'
import { Scenery } from '../components/Scenery'
import { TreeDownloadButton } from '../components/TreeImage'
import { BlockSheet } from '../components/BlockSheet'
import { MusicPlayer } from '../components/MusicPlayer'
import { FollowStats } from '../components/FollowStats'
import { ProfileFx } from '../components/ProfileFx'
import { favLabel } from '../lib/dates'
import { AchievementsStrip } from '../components/AchievementsStrip'
import { GiftInfoSheet, SendGiftPanel } from '../components/GiftSheets'
import { Avatar } from '../components/ui'
import { errText, fetchEventBySlug, fetchIsFollowing, fetchPublic, setFollow } from '../lib/api'
import type { EventRow, PlaceFn } from '../lib/api'
import { nowMs } from '../lib/clock'
import { orderOrnaments } from '../lib/letters'
import type { LetterData } from '../lib/letters'
import { readLetter } from '../lib/mimos'
import { GlowModal } from '../components/GlowModal'

type State = { s: 'loading' } | { s: 'notfound' } | { s: 'notree'; owner: Profile } | { s: 'ok'; tree: TreeData }
type Props = { me: Profile | null; eventId: string; event: EventRow; onPlace: PlaceFn; onNotify: (m: string) => void }

// Página pública /u/:username (perfil + árvore). As mensagens só chegam, uma a uma, pela função read_letter (o servidor confere se o dono já
// fez a revelação ou, encerrado o evento, se a memória é pública). Quem tem bloqueio com o dono não encontra a página.
function PublicTreeInner({ me, eventId, event, onPlace, onNotify }: Props) {
  const { username = '', eventSlug } = useParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [st, setSt] = useState<State>({ s: 'loading' })
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState<Side>('frente')
  const [following, setFollowing] = useState<boolean | null>(null)
  const [blockOpen, setBlockOpen] = useState(false)
  const [giftInfo, setGiftInfo] = useState<Gift | null>(null)
  const [letterIdx, setLetterIdx] = useState<number | null>(null)
  const [boxIdx, setBoxIdx] = useState<number | null>(null)
  const [glowOpen, setGlowOpen] = useState(false)
  const [envId, setEnvId] = useState<string | null>(null)
  const [envInfo, setEnvInfo] = useState<Envelope | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetchPublic(username.toLowerCase(), eventId)
      setSt(!r ? { s: 'notfound' } : r.tree ? { s: 'ok', tree: r.tree } : { s: 'notree', owner: r.owner })
    } catch { setSt({ s: 'notfound' }) }
  }, [username, eventId])

  useEffect(() => { setSt({ s: 'loading' }); load() }, [load])
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [load])

  const owner = st.s === 'ok' ? st.tree.owner : st.s === 'notree' ? st.owner : null
  const t = st.s === 'ok' ? st.tree : null
  const isMe = !!me && !!owner && owner.username === me.username
  useEffect(() => {
    if (!me?.id || !owner?.id || isMe) { setFollowing(null); return }
    let alive = true
    fetchIsFollowing(me.id, owner.id).then((v) => alive && setFollowing(v)).catch(() => alive && setFollowing(null))
    return () => { alive = false }
  }, [me?.id, owner?.id, isMe])

  // Indicação: quem chega por uma árvore e se cadastra depois conta como convidado de quem a compartilhou.
  useEffect(() => {
    if (me || !owner?.username) return
    try { if (!localStorage.getItem('ref')) localStorage.setItem('ref', owner.username) } catch { /* ok */ }
  }, [me, owner?.username])

  if (st.s === 'loading') return <p className="py-20 text-center text-cream/70">Carregando a árvore…</p>
  if (st.s === 'notfound' || !owner || (eventSlug && eventSlug !== event.slug)) return <p className="py-20 text-center text-cream/70">Não encontramos esse usuário. <Link to="/" className="text-gold">Voltar</Link></p>

  const toggleFollow = async () => {
    if (!me?.id || !owner.id || following === null) return
    const next = !following
    setFollowing(next)
    try { await setFollow(me.id, owner.id, next); onNotify(next ? `Agora você segue @${owner.username}.` : `Você deixou de seguir @${owner.username}.`) }
    catch (e) { setFollowing(!next); onNotify(errText(e)) }
  }

  const done = !!me && !!t && t.ornaments.some((o) => o.from === me.username)
  const counts: Record<Side, number> = { frente: t?.ornaments.filter((o) => o.side === 'frente').length ?? 0, verso: t?.ornaments.filter((o) => o.side === 'verso').length ?? 0 }
  const full = counts.frente + counts.verso >= SIDE_CAP * 2
  // Mensagens: só para quem está logado e não é o dono. Em andamento: depois da primeira revelação do dono. Encerrado: se a memória for pública.
  const ended = nowMs() >= new Date(event.ends_at).getTime()
  const opened = nowMs() >= new Date(event.opens_at).getTime()
  // Depois do encerramento, /u/:username é só o perfil; a árvore do Natal 2026 vive em /u/:username/natal-2026 (memória, com a privacidade da memória).
  const profileOnly = ended && !eventSlug
  const canRead = !!t && opened && (ended ? !!t.memoryPublic : !!t.revealedAt)
  const reader = !!me && !isMe && canRead
  const list = t ? orderOrnaments(t.ornaments) : []
  const boxes = orderBoxes(t?.gifts ?? [])
  const pickGift = (g: Gift) => { if (g.kind === 'misterioso') { const i = boxes.findIndex((x) => x.id === g.id); if (i >= 0) setBoxIdx(i) } else setGiftInfo(g) }
  const pickLetter = (o: { id: string }) => { const i = list.findIndex((x) => x.id === o.id); if (i >= 0) setLetterIdx(i) }
  const goLetter = (i: number) => { setLetterIdx(i); const o = list[i]; if (o) setSide(o.side) }
  const readOne = async (o: { id: string }): Promise<LetterData> => ({ body: (await readLetter(o.id)).body, first: false })   // visitante: sempre abertura simples
  // Envelopes: todo mundo que vê a árvore vê os envelopes (fechados, com o @ de quem enviou), como nos presentes misteriosos. A imagem só abre depois que o dono abriu.
  const envs = t?.envelopes ?? []
  const envList = layoutEnvelopes(envs).filter((e) => e.openedAt || e.id === envId)   // < > só passa pelos já abertos
  const pickEnvelope = (e: Envelope) => { if (me && (e.openedAt || (isMe && opened))) setEnvId(e.id); else setEnvInfo(e) }   // sem login ou ainda fechado: só a janelinha de informação
  const goEnvelope = (id: string) => { setEnvId(id); const p = layoutEnvelopes(envs).find((x) => x.id === id); if (p) setSide(p.side) }
  const place = async (...a: [Parameters<PlaceFn>[1], string, Side, number]) => {
    const e = await onPlace(t?.id ?? '', ...a)
    await load()   // atualiza as posições ocupadas (e mostra o novo enfeite)
    return e
  }

  return (
    <section className="relative isolate mx-auto max-w-md space-y-5 text-center">
      <ProfileFx kind={owner.effect} full />
      <div className="flex flex-col items-center gap-1">
        <Avatar p={owner} size={56} />
        <p className="font-display text-sm uppercase tracking-[.3em] text-gold">{profileOnly ? 'Perfil' : ended ? `Memória · ${event.name}` : event.name}</p>
        <h1 className="font-display text-3xl">Árvore de @{owner.username}</h1>
        <p className="text-sm text-cream/70">{owner.name}</p>
        {owner.about && <p className="font-hand text-xl text-cream/90">“{owner.about}”</p>}
        {owner.favoriteDate && <p className="text-xs text-cream/65">data favorita: {favLabel(owner.favoriteDate)}</p>}
        {me && !isMe && <button onClick={toggleFollow} disabled={following === null} className={`mt-1 ${following ? 'rounded-full border border-gold/60 px-4 py-1.5 text-sm font-bold text-gold' : 'pill'}`}>{following ? 'deixar de seguir' : 'seguir'}</button>}
        {me && owner.id && <FollowStats userId={owner.id} refreshKey={following} />}
        {owner.id && <AchievementsStrip userId={owner.id} />}
      </div>

      {profileOnly ? (
        <div className="card space-y-3 p-5 text-cream/85">
          {t ? (
            <>
              <p>{isMe ? `Sua árvore do ${event.name} virou uma memória.` : `@${owner.username} compartilhou a memória do ${event.name}.`}</p>
              <Link to={`/u/${owner.username}/${event.slug}`} className="cta">Ver memória do {event.name}</Link>
            </>
          ) : <p>@{owner.username} não tem memórias públicas por aqui.</p>}
        </div>
      ) : t ? (
        <>
          <div className="relative"><div className="glow" /><Scenery scene={t.scene} decor={t.decor ?? []} show={(t.decor ?? []).length > 0} maxW={380}><TreeFlip side={side} model={t.model} lights={t.lights} topper={t.topper} scene={t.scene} backdrop ornaments={t.ornaments} gifts={t.gifts} onGift={pickGift} giftHint={isMe && opened} envelopes={envs} onEnvelope={pickEnvelope} envHint={isMe && opened} glowStar={ended && t.id && (t.gifts ?? []).some((g) => g.kind === 'brilho') ? () => setGlowOpen(true) : undefined} onPick={reader ? pickLetter : undefined} hint={reader} attached={(t.decor ?? []).length > 0} className="relative w-full" /></Scenery></div>
          <SideSwitch side={side} onSide={setSide} counts={counts} env={countBySide(envs)} />
          <TreeDownloadButton username={owner.username} year={event.year} side={side} model={t.model} lights={t.lights} topper={t.topper} scene={t.scene} ornaments={t.ornaments} gifts={t.gifts} envelopes={envs} decor={t.decor} />
          {reader && <p className="text-sm text-gold">Toque nos enfeites para ler as mensagens ✉️</p>}
          {!me && canRead && <p className="text-sm text-cream/80"><Link to={`/entrar?next=${encodeURIComponent(pathname)}`} className="font-bold text-gold underline">Entre na sua conta</Link> para ler as mensagens dos enfeites.</p>}
          {ended
            ? <p className="text-sm text-cream/70">{t.memoryPublic ? 'Memória somente para leitura.' : ''}</p>
            : <Countdown compact />}
          {opened && !ended && !isMe && <p className="text-sm text-cream/70">O período de enfeites terminou em 25/12. Você ainda pode enviar um Brilho Mágico até 31/12.</p>}
          {!opened && !isMe && !me && <button className="cta" onClick={() => navigate(`/entrar?next=${encodeURIComponent(pathname)}`)}>Entrar para deixar um enfeite</button>}
          {!opened && !isMe && me && <button className="cta disabled:opacity-60" disabled={done || full} onClick={() => setOpen(true)}>{done ? 'Já enfeitou' : full ? 'Esta árvore já está cheia' : 'Deixar um enfeite'}</button>}
          {!ended && me && !isMe && <SendGiftPanel me={me} tree={t} onSent={load} onNotify={onNotify} boxesOpen={!opened} />}
          {ended && t.id && <GlowModal open={glowOpen} onClose={() => setGlowOpen(false)} participationId={t.id} ownerName={t.owner.username} owner={isMe} />}
          {!me && envs.some((e) => e.openedAt) && <p className="text-sm text-cream/80"><Link to={`/entrar?next=${encodeURIComponent(pathname)}`} className="font-bold text-gold underline">Entre na sua conta</Link> para ver os envelopes já abertos.</p>}
          <EnvelopeInfoSheet env={envInfo} onClose={() => setEnvInfo(null)} owner={isMe} ownerName={t.owner.username} canOpen={opened} sender={!!me && envInfo?.from === me.username} loggedIn={!!me} />
          {me && <EnvelopeModal list={envList} currentId={envId} onCurrent={goEnvelope} onClose={() => setEnvId(null)} owner={isMe} ownerName={t.owner.username} canOpen={isMe && opened} onOpened={() => { load() }} />}
          <GiftInfoSheet gift={giftInfo} onClose={() => setGiftInfo(null)} />
          <GiftModal list={boxes} index={boxIdx} onIndex={setBoxIdx} onClose={() => setBoxIdx(null)} owner={isMe} ownerName={t.owner.username} revealed={opened} onOpened={() => { load() }} />
          {!opened && me && <DecorateSheet target={open ? t : null} me={me} onClose={() => setOpen(false)} onPlace={place} />}
          {reader && <LetterModal list={list} index={letterIdx} onIndex={goLetter} onClose={() => setLetterIdx(null)} load={readOne} owner={isMe} ownerName={t.owner.username} />}
        </>
      ) : (
        <p className="card p-6 text-cream/80">{ended ? `A árvore de ${event.name} de @${owner.username} não está disponível: ainda não foi criada ou a memória é privada.` : `@${owner.username} ainda não criou a árvore de Natal.`}</p>
      )}

      {owner.music && <MusicPlayer url={owner.music} owner={owner.username} />}

      {me && !isMe && owner.id && (
        <>
          <button onClick={() => setBlockOpen(true)} className="text-xs text-cream/45 underline hover:text-cream/80">bloquear usuário</button>
          <BlockSheet open={blockOpen} onClose={() => setBlockOpen(false)} target={{ id: owner.id, username: owner.username }}
            onBlocked={(n) => { setBlockOpen(false); onNotify(n ? `Usuário bloqueado. ${n} ${n === 1 ? 'enfeite foi excluído' : 'enfeites foram excluídos'}.` : 'Usuário bloqueado.'); navigate('/', { replace: true }) }} />
        </>
      )}
    </section>
  )
}

// /u/usuario/natal-AAAA de um ano anterior: busca aquela edição e mostra a memória dela (links antigos nunca quebram).
export function PublicTree(props: Props) {
  const { eventSlug } = useParams()
  const isPast = !!eventSlug && eventSlug !== props.event.slug
  const [past, setPast] = useState<EventRow | null | undefined>(undefined)
  useEffect(() => {
    if (!isPast || !eventSlug) return
    let alive = true
    setPast(undefined)
    fetchEventBySlug(eventSlug).then((e) => alive && setPast(e)).catch(() => alive && setPast(null))
    return () => { alive = false }
  }, [isPast, eventSlug])
  if (!isPast) return <PublicTreeInner {...props} />
  if (past === undefined) return <p className="py-20 text-center text-cream/70">Carregando a árvore…</p>
  if (!past) return <p className="py-20 text-center text-cream/70">Não encontramos esse usuário. <Link to="/" className="text-gold">Voltar</Link></p>
  return <PublicTreeInner {...props} event={past} eventId={past.id} />
}
