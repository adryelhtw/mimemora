import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Decor, Envelope, Gift, Ornament, Profile, Side, TreeData } from '../types'
import { MODELS, SIDE_CAP, orderBoxes } from '../events/natal-2026/Tree'
import { SideSwitch, TreeFlip } from '../events/natal-2026/TreeFlip'
import { OrnamentIcon } from '../events/natal-2026/ornaments'
import { Countdown } from '../events/natal-2026/Countdown'
import { Sheet } from '../components/ui'
import { ShareButton } from '../components/ShareButton'
import { Roulette } from '../components/Roulette'
import { LetterModal } from '../components/LetterModal'
import { GiftModal } from '../components/GiftModal'
import { EnvelopeModal } from '../components/EnvelopeModal'
import { EnvelopeInfoSheet } from '../components/EnvelopeSheets'
import { countBySide, layoutEnvelopes } from '../events/natal-2026/envelopes'
import { RevealPanel } from '../components/RevealPanel'
import { Scenery } from '../components/Scenery'
import { TreeDownloadButton } from '../components/TreeImage'
import { DecorEditor } from '../components/DecorEditor'
import { MAX_DECOR } from '../events/natal-2026/decor'
import { fetchOwnedDecor } from '../lib/decor'
import { orderOrnaments, useOwnerLetters } from '../lib/letters'
import { GiftInfoSheet, GiftsReceived } from '../components/GiftSheets'
import type { EventRow } from '../lib/api'
import { nowMs } from '../lib/clock'
import { evName, opensDay } from '../lib/currentEvent'

type Props = { me: Profile; tree: TreeData; event: EventRow; onShare: () => void; onRevealed: (iso: string) => void; onNotify: (m: string) => void }

// Fases do evento (o servidor decide a abertura; aqui só mostramos em qual fase estamos).
function PhaseBar({ event }: { event: EventRow }) {
  const t = nowMs(), opens = new Date(event.opens_at).getTime(), expect = event.expectation_at ? new Date(event.expectation_at).getTime() : opens
  const cur = t >= opens ? 3 : t >= expect ? 2 : 1
  const steps = ['criação', 'compartilhamento', 'expectativa', 'revelação']
  const hint = ['', 'convide amigos, enfeite árvores e mande presentes', 'falta pouco: os enfeites aparecem, mas as mensagens seguem secretas', 'abra as cartas e os presentes']
  return (
    <div>
      <ol className="flex flex-wrap items-center justify-center gap-1 text-[11px] lg:justify-start">
        {steps.map((s, i) => <li key={s} className={`rounded-full px-2 py-1 font-bold ${i < cur ? 'bg-gold/20 text-gold' : i === cur ? 'bg-gold text-[#3a1500]' : 'bg-white/5 text-cream/50'}`}>{i < cur ? '✓ ' : ''}{s}</li>)}
      </ol>
      <p className="mt-1 text-xs text-cream/70">{hint[cur]}</p>
    </div>
  )
}

export function Home({ me, tree, event, onShare, onRevealed, onNotify }: Props) {
  const [pick, setPick] = useState<Ornament | null>(null)
  const [letterIdx, setLetterIdx] = useState<number | null>(null)
  const { opened: openedIds, load: loadLetter } = useOwnerLetters(event.id, onRevealed)
  const list = useMemo(() => orderOrnaments(tree.ornaments), [tree.ornaments])
  const [giftInfo, setGiftInfo] = useState<Gift | null>(null)
  const [boxIdx, setBoxIdx] = useState<number | null>(null)
  const [boxOpenedAt, setBoxOpenedAt] = useState<Record<string, string>>({})
  const gifts = useMemo(() => (tree.gifts ?? []).map((g) => (boxOpenedAt[g.id] ? { ...g, openedAt: g.openedAt ?? boxOpenedAt[g.id] } : g)), [tree.gifts, boxOpenedAt])
  const boxes = useMemo(() => orderBoxes(gifts), [gifts])
  const pickGift = (g: Gift) => { if (g.kind === 'misterioso') { const i = boxes.findIndex((x) => x.id === g.id); if (i >= 0) setBoxIdx(i) } else setGiftInfo(g) }
  // Decorações do cenário (chão abaixo da árvore): só o dono posiciona; a posição é escolhida por ele
  const [params, setParams] = useSearchParams()
  const [decorSaved, setDecorSaved] = useState<Decor[] | null>(null)
  const decor = decorSaved ?? tree.decor ?? []
  const [ownedDecor, setOwnedDecor] = useState<string[]>([])
  const [decorOpen, setDecorOpen] = useState(false)
  useEffect(() => { if (me.id) fetchOwnedDecor(me.id).then(setOwnedDecor).catch(() => undefined) }, [me.id])
  useEffect(() => { if (params.get('decorar') && ownedDecor.length) { setDecorOpen(true); setParams({}, { replace: true }) } }, [params, ownedDecor.length, setParams])
  const showFloor = decor.length > 0 || ownedDecor.length > 0
  const [envOpenedAt, setEnvOpenedAt] = useState<Record<string, string>>({})
  const [envId, setEnvId] = useState<string | null>(null)
  const [envInfo, setEnvInfo] = useState<Envelope | null>(null)
  const envelopes = useMemo(() => (tree.envelopes ?? []).map((e) => (envOpenedAt[e.id] ? { ...e, openedAt: e.openedAt ?? envOpenedAt[e.id] } : e)), [tree.envelopes, envOpenedAt])
  const envList = useMemo(() => layoutEnvelopes(envelopes).filter((e) => e.openedAt || e.id === envId), [envelopes, envId])   // < > só passa pelos já abertos
  const envLeft = envelopes.filter((e) => !e.openedAt).length
  const [side, setSide] = useState<Side>('frente')
  const [seenBack, setSeenBack] = useState(false)
  const n = tree.ornaments.length, total = SIDE_CAP * 2
  const counts: Record<Side, number> = { frente: tree.ornaments.filter((o) => o.side === 'frente').length, verso: tree.ornaments.filter((o) => o.side === 'verso').length }
  const other: Side = side === 'frente' ? 'verso' : 'frente'
  const go = (s: Side) => { setSide(s); if (s === 'verso') setSeenBack(true) }
  const opened = nowMs() >= new Date(event.opens_at).getTime()
  const openLetter = (o: Ornament) => { const i = list.findIndex((x) => x.id === o.id); if (i >= 0) setLetterIdx(i) }
  const pickEnvelope = (e: Envelope) => { if (e.openedAt || opened) setEnvId(e.id); else setEnvInfo(e) }   // abrir = tocar no envelope na árvore (a partir de 25/12)
  const goEnvelope = (id: string) => { setEnvId(id); const p = layoutEnvelopes(envelopes).find((x) => x.id === id); if (p) setSide(p.side) }
  const goLetter = (i: number) => { setLetterIdx(i); const o = list[i]; if (o) setSide(o.side) }
  return (
    <>
      <section className="grid items-center gap-6 lg:grid-cols-2">
        <div className="relative">
          <div className="glow" style={{ background: `radial-gradient(closest-side, ${MODELS[tree.model].glow}55, transparent 70%)` }} />
          <Scenery scene={tree.scene} decor={decor} show={showFloor} maxW={440} vh={58} onFloor={ownedDecor.length ? () => setDecorOpen(true) : undefined} emptyHint="Toque para decorar o chão">
            <TreeFlip side={side} model={tree.model} lights={tree.lights} topper={tree.topper} scene={tree.scene} backdrop ornaments={tree.ornaments} gifts={gifts} onGift={pickGift} giftHint={opened} envelopes={envelopes} onEnvelope={pickEnvelope} envHint={opened} onPick={opened ? openLetter : setPick} hint={opened} openedIds={openedIds} attached={showFloor} className="relative w-full" />
          </Scenery>
          {ownedDecor.length > 0 && <button onClick={() => setDecorOpen(true)} className="relative mt-3 w-full rounded-full border border-gold/50 px-4 py-2 text-sm font-bold text-gold">🎄 Decorar o cenário · {decor.length}/{MAX_DECOR}</button>}
          <div className="relative mt-3"><SideSwitch side={side} onSide={go} counts={counts} env={countBySide(envelopes)} nudge={counts.verso > 0 && !seenBack} /></div>
          <div className="relative mt-3"><TreeDownloadButton username={me.username} side={side} model={tree.model} lights={tree.lights} topper={tree.topper} scene={tree.scene} ornaments={tree.ornaments} gifts={gifts} envelopes={envelopes} decor={decor} /></div>
          {counts[other] > 0 && (
            <button onClick={() => go(other)} className="card relative mt-3 w-full p-3 text-left">
              <b className="text-gold">{counts[other]} {counts[other] === 1 ? 'enfeite' : 'enfeites'} no {other}</b><br />
              <span className="text-sm text-cream/80">{opened ? 'Ainda há mensagens esperando por você do outro lado. ' : 'Gire a árvore para ver quem enfeitou do outro lado. '}Toque para virar →</span>
            </button>
          )}
        </div>
        <div className="space-y-5 text-center lg:text-left">
          <div>
            <p className="font-hand text-2xl leading-none text-gold">{evName()} · @{me.username}</p>
            <h1 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">Cada enfeite guarda um segredo</h1>
          </div>
          {opened && <RevealPanel tree={tree} eventId={event.id} openedIds={openedIds} onNotify={onNotify} envLeft={envLeft} />}
          <Countdown />
          <PhaseBar event={event} />
          {!opened && <ShareButton onClick={onShare} />}
          <div className="space-y-2">
            <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={n}><span style={{ width: `${Math.round((n / total) * 100)}%` }} /></div>
            <p className="text-sm text-cream/70">
              {opened ? (n === 0 ? 'Ninguém deixou enfeites nesta edição.' : `${n} ${n === 1 ? 'enfeite recebido' : 'enfeites recebidos'}`) : n === 0 ? 'Sua árvore está esperando o primeiro enfeite. Compartilhe o link!' : `${n} de ${total} lugares ocupados · ${total - n} esperando seus amigos`}
            </p>
          </div>
          {envelopes.length > 0 && <p className="text-sm text-cream/70">✉ {envelopes.length} {envelopes.length === 1 ? 'envelope recebido' : 'envelopes recebidos'}{opened ? ` · ${envLeft} ainda ${envLeft === 1 ? 'fechado' : 'fechados'}` : ' · abrem em ' + opensDay()}</p>}
          <Roulette />
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm lg:justify-start">
            {!opened && <Link to="/enfeitar" className="font-bold text-gold">Enfeitar a árvore de um amigo →</Link>}
            {!opened && <Link to="/loja?aba=indicacoes" className="text-cream/70 underline">convide amigos e ganhe mimos</Link>}
            <GiftsReceived gifts={gifts} />
          </div>
        </div>
      </section>
      <Sheet open={!!pick} onClose={() => setPick(null)} title={`Enfeite de @${pick?.from ?? ''}`}>
        <div className="space-y-3 text-center">
          {pick && <OrnamentIcon type={pick.type} className="mx-auto h-28 w-24" />}
          <p className="font-hand text-3xl text-gold">Uma mensagem secreta</p>
          <p className="text-cream/80">Ela só pode ser lida a partir de {opensDay()}, às 00:00 (horário de Brasília).</p>
          {pick && <p className="text-xs text-cream/60">Pendurado no {pick.side} da árvore</p>}
        </div>
      </Sheet>
      <DecorEditor open={decorOpen} onClose={() => setDecorOpen(false)} tree={tree} decor={decor} owned={ownedDecor} onSaved={setDecorSaved} onNotify={onNotify} />
      <EnvelopeInfoSheet env={envInfo} onClose={() => setEnvInfo(null)} owner ownerName={me.username} canOpen={opened} />
      <EnvelopeModal list={envList} currentId={envId} onCurrent={goEnvelope} onClose={() => setEnvId(null)} owner ownerName={me.username} canOpen={opened} onOpened={(id, iso) => setEnvOpenedAt((m) => ({ ...m, [id]: iso }))} />
      <GiftInfoSheet gift={giftInfo} onClose={() => setGiftInfo(null)} />
      <LetterModal list={list} index={letterIdx} onIndex={goLetter} onClose={() => setLetterIdx(null)} load={loadLetter} owner ownerName={me.username} />
      <GiftModal list={boxes} index={boxIdx} onIndex={setBoxIdx} onClose={() => setBoxIdx(null)} owner ownerName={me.username} revealed={opened} onOpened={(id) => setBoxOpenedAt((m) => ({ ...m, [id]: new Date().toISOString() }))} />
    </>
  )
}
