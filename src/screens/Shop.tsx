import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { LightsKey, Profile, SceneKey, TopperKey, TreeModel } from '../types'
import { Tree } from '../events/natal-2026/Tree'
import { OrnamentIcon } from '../events/natal-2026/ornaments'
import { EnvelopeIcon } from '../events/natal-2026/envelopes'
import { DECOR_EVENTS, DecorIcon, decorEvent } from '../events/natal-2026/decor'
import { Avatar, Sheet } from '../components/ui'
import { ProfileFx } from '../components/ProfileFx'
import { XFollowGift, X_USER } from '../components/XFollowGift'
import { errText } from '../lib/api'
import { useMimos } from '../lib/mimosContext'
import { peek, remember } from '../lib/cache'
import { buyItem, equipItem, fetchCatalog, fetchCosmetics, fetchInventory, fetchLedgerPage, LEDGER_PAGE, fetchReferrals, fetchRewardRules } from '../lib/mimos'
import type { CatalogItem, LedgerRow, OwnedItem, ReferralRow, RewardRule } from '../lib/mimos'

type Tab = 'loja' | 'itens' | 'extrato' | 'indicacoes'
const GROUPS: [string, string[], string][] = [
  ['árvores', ['model', 'lights', 'topper', 'scene'], 'usados ao criar a sua árvore de cada evento'],
  ['perfil', ['frame', 'effect'], 'molduras e efeitos para o seu perfil'],
  ['decorações', ['decor'], 'itens para você posicionar no chão do seu cenário, separados por evento'],
  ['presentes', ['gift'], 'enviados pelo perfil de um amigo'],
]
const REASONS: Record<string, string> = {
  tree_created: 'árvore criada', five_ornaments: '5 pessoas enfeitaram a sua árvore', friend_tree: 'enfeite em árvore de amigo',
  referral_1: 'indicação concluída', referral_2: 'indicação concluída', referral_n: 'indicação concluída', roulette: 'roleta diária',
  achievement: 'conquista', purchase: 'compra na loja', gift_brilho: 'brilho mágico enviado', gift_misterioso: 'presente misterioso enviado', gift_envelope: 'envelope enviado', gift_open: 'presente aberto',
}
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

function Preview({ it, me }: { it: CatalogItem; me: Profile }) {
  const k = it.key
  if (it.kind === 'model') return <Tree model={k as TreeModel} animated={false} base={false} tags={false} className="mx-auto h-24" />
  if (it.kind === 'lights') return <Tree model="classica" lights={k as LightsKey} animated={false} base={false} tags={false} className="mx-auto h-24" />
  if (it.kind === 'topper') return <Tree model="classica" topper={k as TopperKey} animated={false} base={false} tags={false} className="mx-auto h-24" />
  if (it.kind === 'scene') return <Tree model="classica" scene={k as SceneKey} backdrop animated={false} base={false} tags={false} className="mx-auto h-24" />
  if (it.kind === 'frame') return <div className="flex h-24 items-center justify-center"><Avatar p={{ ...me, frame: k }} size={56} /></div>
  if (it.kind === 'effect') return <div className="relative isolate h-24 overflow-hidden rounded-xl bg-night-2"><ProfileFx kind={k} /></div>
  if (it.kind === 'decor') return <div className="flex h-24 items-center justify-center"><DecorIcon itemKey={k} className="h-20" /></div>
  if (k === 'envelope') return <div className="flex h-24 items-center justify-center"><EnvelopeIcon color="rubi" from={me.username} className="h-20" /></div>
  return <div className="flex h-24 items-center justify-center"><OrnamentIcon type={k === 'brilho' ? 'estrela' : 'presente'} className="h-20 w-16" /></div>
}

export function Shop({ me, onNotify }: { me: Profile; onNotify: (m: string) => void }) {
  const { balance, refresh } = useMimos()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<Tab>((params.get('aba') as Tab) || 'loja')
  const [catalog, setCatalog] = useState<CatalogItem[] | null>(() => peek<CatalogItem[]>('shop:catalog') ?? null)
  const [inv, setInv] = useState<OwnedItem[]>([])
  const [invReady, setInvReady] = useState(false)   // só convida a seguir no X depois de saber o que a pessoa já tem
  const [eq, setEq] = useState<{ frame: string | null; effect: string | null }>({ frame: null, effect: null })
  const [ledger, setLedger] = useState<{ rows: LedgerRow[]; total: number } | null>(null)
  const [page, setPage] = useState(0)          // página do extrato (10 por vez)
  const [ledgerTick, setLedgerTick] = useState(0)
  const [rules, setRules] = useState<RewardRule[]>(() => peek<RewardRule[]>('shop:rules') ?? [])
  const [refs, setRefs] = useState<ReferralRow[] | null>(null)
  const [buying, setBuying] = useState<CatalogItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const myId = me.id ?? ''
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({})   // seções expandidas (tudo começa recolhido para a página não ficar enorme)
  const toggleSec = (k: string) => setOpenSec((o) => ({ ...o, [k]: !o[k] }))

  const reload = useCallback(() => {
    fetchInventory(myId).then((v) => { setInv(v); setInvReady(true) }).catch(() => undefined)
    fetchCosmetics(myId).then(setEq).catch(() => undefined)
    setLedgerTick((t) => t + 1)
  }, [myId])
  useEffect(() => { fetchLedgerPage(myId, page).then(setLedger).catch(() => undefined) }, [myId, page, ledgerTick])
  useEffect(() => {
    fetchCatalog().then((c) => setCatalog(remember('shop:catalog', c))).catch(() => setErr('Não consegui carregar a loja agora.'))
    fetchRewardRules().then((r) => setRules(remember('shop:rules', r))).catch(() => undefined)
    fetchReferrals().then(setRefs).catch(() => undefined)
    reload()
  }, [reload])

  const owned = new Set(inv.map((o) => o.item_id))
  const confirmBuy = async () => {
    if (!buying) return
    setBusy(true); setErr('')
    try { await buyItem(buying.id); await refresh(true); reload(); onNotify(`${buying.name} agora é seu!`); setBuying(null) }
    catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  const equip = async (kind: 'frame' | 'effect', key: string) => {
    try { await equipItem(kind, key); reload(); onNotify(key ? 'Item equipado! Veja no seu perfil.' : 'Item removido do perfil.') }
    catch (e) { setErr(errText(e)) }
  }

  const tabBtn = (t: Tab, label: string) => (
    <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`flex-1 rounded-full px-2 py-2 text-sm font-bold ${tab === t ? 'bg-gold text-[#3a1500]' : 'text-cream/80'}`}>{label}</button>
  )
  const dur = (it: CatalogItem) => (it.duration_days ? `dura ${it.duration_days} dias` : 'permanente')

  // Seção que expande e recolhe: cabeçalho com o nome da categoria, quantos itens tem e uma setinha
  const section = (id: string, title: string, sub: string, count: number, body: ReactNode) => {
    const open = !!openSec[id]
    return (
      <section key={id} className="card overflow-hidden">
        <button onClick={() => toggleSec(id)} aria-expanded={open} aria-controls={`sec-${id}`} className="flex w-full items-center justify-between gap-3 p-3 text-left">
          <span className="min-w-0"><span className="block font-display text-xl">{title} <span className="text-sm font-bold text-gold">· {count}</span></span><span className="block text-xs text-cream/60">{sub}</span></span>
          <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        {open && <div id={`sec-${id}`} className="border-t border-white/10 p-3">{body}</div>}
      </section>
    )
  }

  // Decorações separadas por evento (Natal, Todos os eventos, e os próximos): cada evento é uma subcategoria que abre e fecha
  const decorKeyOf = (itemId: string) => itemId.replace(/^decor:/, '')
  const byEvent = <T,>(items: T[], keyOf: (t: T) => string, render: (l: T[]) => ReactNode): ReactNode => (
    <div className="space-y-3">
      {DECOR_EVENTS.map((ev) => {
        const l = items.filter((t) => decorEvent(keyOf(t)) === ev.key)
        return l.length ? (
          <details key={ev.key} open className="group">
            <summary className="mb-2 cursor-pointer text-sm font-bold uppercase tracking-widest text-gold">{ev.name} <span className="font-normal text-cream/60">· {l.length}</span></summary>
            {render(l)}
          </details>
        ) : null
      })}
    </div>
  )

  const card = (it: CatalogItem) => {
    const mine = owned.has(it.id), short = (balance ?? 0) < it.price
    return (
      <div key={it.id} className="card flex flex-col gap-2 p-3 text-center">
        <Preview it={it} me={me} />
        <b>{it.name}</b>
        <p className="text-xs text-cream/70">{it.description}</p>
        <p className="text-[11px] text-cream/60">{it.tier === 'exclusivo' ? 'exclusivo · ' : ''}{it.kind === 'gift' ? 'presente' : dur(it)}{it.available_until ? ` · à venda até ${day(it.available_until)}` : ''}{it.min_event_year ? ` · usável a partir do Natal ${it.min_event_year}` : ''}</p>
        {it.kind === 'gift' ? <p className="text-sm font-bold text-gold">{it.price} mimos · envie pelo perfil de um amigo</p>
          : mine ? <p className="text-sm font-bold text-gold">já é seu ✓</p>
          : it.id === 'decor:almofada' ? <p className="text-sm text-cream/70">ganhe seguindo {X_USER} no X (veja o aviso no topo)</p>
          : it.tier === 'exclusivo' ? <p className="text-sm text-cream/70">só na roleta, em presentes e conquistas</p>
          : <button className="pill justify-center disabled:opacity-60" disabled={short} onClick={() => { setErr(''); setBuying(it) }}>{short ? `faltam ${it.price - (balance ?? 0)} mimos` : `comprar · ${it.price} mimos`}</button>}
      </div>
    )
  }

  const link = `${window.location.origin}/entrar?ref=${me.username}`
  const done = refs?.filter((r) => r.completed).length ?? 0
  const amount = (code: string) => rules.find((r) => r.code === code)?.amount ?? 0
  const next = done === 0 ? amount('referral_1') : done === 1 ? amount('referral_2') : amount('referral_n')
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { /* sem permissão */ } }

  return (
    <section className="space-y-5">
      <div className="text-center">
        <p className="font-hand text-2xl leading-none text-gold">seus mimos</p>
        <p className="font-display text-5xl text-gold">{balance ?? '…'}</p>
        <details className="mt-1 text-sm text-cream/75">
          <summary className="cursor-pointer font-bold text-gold">como ganhar mimos</summary>
          <ul className="mx-auto mt-2 max-w-sm space-y-1 text-left">
            <li>· girar a roleta todo dia (na página inicial)</li>
            {rules.filter((r) => r.amount > 0).map((r) => <li key={r.code}>· {r.description}: <b>{r.amount}</b></li>)}
            <li>· desbloquear conquistas</li>
          </ul>
        </details>
        <div className="mt-3">{invReady && <XFollowGift me={me} owned={owned.has('decor:almofada')} onClaimed={reload} onNotify={onNotify} />}</div>
      </div>
      <div className="flex gap-1 rounded-full border border-white/15 bg-black/25 p-1" role="group" aria-label="Seções">
        {tabBtn('loja', 'loja')}{tabBtn('itens', 'meus itens')}{tabBtn('extrato', 'extrato')}{tabBtn('indicacoes', 'indicações')}
      </div>
      {err && <p className="text-center text-sm font-bold text-gold" role="alert">{err}</p>}

      {tab === 'loja' && (
        <div className="space-y-6">
          {!catalog && !err && <p className="text-center text-cream/70">Carregando…</p>}
          {GROUPS.map(([title, kinds, sub]) => {
            const list = (catalog ?? []).filter((c) => kinds.includes(c.kind))
            const grid = (l: CatalogItem[]) => <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{l.map(card)}</div>
            return list.length ? section('loja:' + title, title, sub, list.length, kinds.includes('decor') ? byEvent(list, (c) => c.key, grid) : grid(list)) : null
          })}
          <p className="text-center text-xs text-cream/50">Tudo o que não aparece aqui continua gratuito para todos.</p>
        </div>
      )}

      {tab === 'itens' && (
        <div className="space-y-2">
          {!inv.length && <p className="card p-6 text-center text-cream/70">Você ainda não tem itens especiais. Visite a loja ou gire a roleta!</p>}
          {GROUPS.map(([title, kinds, sub]) => {
            const mine = inv.filter((o) => { const it = catalog?.find((c) => c.id === o.item_id); return !!it && kinds.includes(it.kind) })
            if (!mine.length) return null
            const rows = (l: OwnedItem[]) => (
              <div className="space-y-2">
                {l.map((o) => {
                  const it = catalog?.find((c) => c.id === o.item_id)
                  if (!it) return null
                  const cosmetic = it.kind === 'frame' || it.kind === 'effect'
                  const on = cosmetic && eq[it.kind as 'frame' | 'effect'] === it.key
                  return (
                    <div key={o.item_id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                      <div className="w-20 shrink-0"><Preview it={it} me={me} /></div>
                      <div className="min-w-0 flex-1 text-left"><b className="block">{it.name}</b><span className="text-xs text-cream/65">{it.kind === 'decor' && it.id !== 'decor:almofada' ? 'some do inventário quando o evento termina, se estiver no cenário · ' : ''}{o.expires_at ? `até ${day(o.expires_at)}` : 'permanente'}</span></div>
                      {it.kind === 'decor' && <Link to="/?decorar=1" className="pill">posicionar</Link>}
                      {cosmetic && <button onClick={() => equip(it.kind as 'frame' | 'effect', on ? '' : it.key)} className={on ? 'rounded-full border border-gold/60 px-3 py-1.5 text-sm font-bold text-gold' : 'pill'}>{on ? 'tirar' : 'usar'}</button>}
                    </div>
                  )
                })}
              </div>
            )
            return section('itens:' + title, title, sub, mine.length, kinds.includes('decor') ? byEvent(mine, (o) => decorKeyOf(o.item_id), rows) : rows(mine))
          })}
        </div>
      )}

      {tab === 'extrato' && (() => {
        const pages = Math.max(1, Math.ceil((ledger?.total ?? 0) / LEDGER_PAGE))
        // numeração enxuta: 1 … 4 5 6 … 20 (a atual no meio)
        const nums = Array.from({ length: pages }, (_, i) => i).filter((i) => i === 0 || i === pages - 1 || Math.abs(i - page) <= 1)
        return (
          <div className="space-y-3">
            <ul className="space-y-1">
              {!ledger && <p className="text-center text-cream/70">Carregando…</p>}
              {ledger && !ledger.rows.length && <p className="card p-6 text-center text-cream/70">Nenhuma movimentação ainda.</p>}
              {ledger?.rows.map((r) => (
                <li key={r.id} className="card flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0 text-left">{REASONS[r.reason] ?? r.reason}<span className="block text-xs text-cream/55">{day(r.created_at)}</span></span>
                  <b className={r.amount > 0 ? 'text-gold' : 'text-cream/70'}>{r.amount > 0 ? '+' : ''}{r.amount}</b>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <nav className="flex flex-wrap items-center justify-center gap-1" aria-label="Páginas do extrato">
                {nums.map((i, k) => (
                  <span key={i} className="flex items-center gap-1">
                    {k > 0 && i - nums[k - 1] > 1 && <span className="px-1 text-cream/50" aria-hidden="true">…</span>}
                    <button onClick={() => setPage(i)} aria-current={i === page ? 'page' : undefined} aria-label={`Página ${i + 1}`}
                      className={`h-9 min-w-9 rounded-md px-2 text-sm font-bold ${i === page ? 'bg-gold text-[#3a1500]' : 'border border-white/15 text-cream/80'}`}>{i + 1}</button>
                  </span>
                ))}
              </nav>
            )}
          </div>
        )
      })()}

      {tab === 'indicacoes' && (
        <div className="space-y-3">
          <div className="card space-y-2 p-4 text-center">
            <p className="font-display text-lg">convide amigos</p>
            <p className="text-sm text-cream/75">Você ganha mimos quando um amigo se cadastra pelo seu link <b>e cria a própria árvore</b>. Próxima recompensa: <b className="text-gold">{next} mimos</b>.</p>
            <div className="flex items-center gap-2 rounded-xl bg-black/20 p-2 pl-3 text-left"><span className="min-w-0 flex-1 truncate text-sm">{link}</span><button onClick={copy} className="pill">{copied ? 'Copiado' : 'Copiar'}</button></div>
            <p className="text-xs text-cream/60">{refs?.length ?? 0} {refs?.length === 1 ? 'amigo indicado' : 'amigos indicados'} · {done} {done === 1 ? 'concluída' : 'concluídas'}</p>
          </div>
          {refs?.map((r) => (
            <div key={r.username} className="card flex items-center justify-between px-3 py-2 text-sm">
              <Link to={`/u/${r.username}`} className="hover:underline">@{r.username}</Link>
              <span className={r.completed ? 'font-bold text-gold' : 'text-cream/60'}>{r.completed ? 'árvore criada ✓' : 'ainda não criou a árvore'}</span>
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!buying} onClose={() => setBuying(null)} title="Comprar item">
        {buying && (
          <div className="space-y-3 text-center">
            <Preview it={buying} me={me} />
            <p className="font-display text-xl">{buying.name}</p>
            <p className="text-sm text-cream/80">{buying.description}</p>
            <p className="text-sm">{dur(buying)} · custa <b className="text-gold">{buying.price} mimos</b></p>
            <p className="text-xs text-cream/60">Saldo depois da compra: {(balance ?? 0) - buying.price}</p>
            <button className="cta disabled:opacity-50" disabled={busy} onClick={confirmBuy}>{busy ? 'Comprando…' : 'Confirmar compra'}</button>
            <p className="min-h-5 text-sm font-bold text-gold" role="alert">{err}</p>
          </div>
        )}
      </Sheet>
    </section>
  )
}
