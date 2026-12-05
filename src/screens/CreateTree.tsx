import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Bulb, LIGHTS, MODELS, TOPPERS, TopperArt, Tree, bulbHalo } from '../events/natal-2026/Tree'
import { SCENES } from '../events/natal-2026/scenes'
import type { LightsKey, Look, Profile, SceneKey, TopperKey, TreeModel } from '../types'
import { DEFAULT_LOOK, loadDraft, saveDraft } from '../lib/treeStore'
import { Sheet } from '../components/ui'
import { Link } from 'react-router-dom'
import { fetchCatalog } from '../lib/mimos'
import type { CatalogItem } from '../lib/mimos'
import { evYear } from '../lib/currentEvent'

type Props = { eventYear: number; me: Profile; confirmed: Look | null; justCreated: boolean; onConfirm: (l: Look) => Promise<string | null>; onFinish: () => void }

const Group = ({ title, hint, children }: { title: string; hint: string; children: ReactNode }) => (
  <div className="card p-4"><h2 className="font-display text-lg">{title}</h2><p className="mb-3 text-xs text-cream/60">{hint}</p>{children}</div>
)
const opt = (on: boolean) => `rounded-2xl border p-2 text-center text-xs font-bold ${on ? 'border-gold bg-gold/15 ring-2 ring-gold' : 'border-white/10 bg-white/5 hover:bg-white/10'}`

export function CreateTree({ eventYear, me, confirmed, justCreated, onConfirm, onFinish }: Props) {
  const key = me.id ?? me.username
  const [restored] = useState(() => loadDraft(key))
  const [look, setLook] = useState<Look>(restored ?? DEFAULT_LOOK)
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (!confirmed) saveDraft(key, look) }, [look, confirmed, key])
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  useEffect(() => { fetchCatalog().then(setCatalog).catch(() => undefined) }, [])
  // Itens especiais da loja só podem ser usados a partir do ano indicado (Natal 2027); o banco também confere.
  const priceOf = (kind: string, k: string) => { const it = catalog.find((c) => c.kind === kind && c.key === k); return it && it.tier !== 'inicial' && (it.min_event_year ?? 0) > eventYear ? (it.min_event_year ?? 0) : 0 }
  // itens com cadeado (só a partir de anos futuros) vão para o fim de cada grupo; a ordem original é mantida dentro de cada parte
  const lockedLast = <T,>(kind: string, items: T[], keyOf: (t: T) => string): T[] => [...items.filter((t) => !priceOf(kind, keyOf(t))), ...items.filter((t) => priceOf(kind, keyOf(t)))]
  const lockBadge = (kind: string, k: string) => (priceOf(kind, k) > 0 ? <span className="block text-[10px] text-gold">🔒 Natal {priceOf(kind, k)}</span> : null)
  useEffect(() => {
    setLook((l) => ({ model: priceOf('model', l.model) ? DEFAULT_LOOK.model : l.model, lights: priceOf('lights', l.lights) ? DEFAULT_LOOK.lights : l.lights, topper: priceOf('topper', l.topper) ? DEFAULT_LOOK.topper : l.topper, scene: priceOf('scene', l.scene) ? DEFAULT_LOOK.scene : l.scene }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog])
  const confirm = async () => {
    setBusy(true); setErr('')
    const e = await onConfirm(look)
    setBusy(false)
    if (e) setErr(e); else setAsk(false)
  }

  if (confirmed && justCreated) {
    return (
      <section className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="relative w-64">
          <div className="glow" />
          <Tree model={confirmed.model} lights={confirmed.lights} topper={confirmed.topper} scene={confirmed.scene} backdrop className="pop relative w-full" />
        </div>
        <p className="font-hand text-3xl text-gold">Pronto, @{me.username}!</p>
        <h1 className="font-display text-3xl leading-tight">Sua árvore de Natal {evYear()} foi criada</h1>
        <p className="text-cream/80">Ela é a sua árvore oficial neste Natal e não poderá ser alterada. Agora é só chamar os amigos para enfeitar.</p>
        <p className="text-sm text-cream/70">Convide amigos e ganhe mimos quando eles criarem a árvore: <Link to="/loja?aba=indicacoes" className="font-bold text-gold underline">ver indicações</Link></p>
        <button className="cta" onClick={onFinish}>Ver minha árvore</button>
      </section>
    )
  }

  const set = (p: Partial<Look>) => setLook((l) => ({ ...l, ...p }))
  return (
    <div className="relative z-10 mx-auto max-w-5xl px-4 pb-32 pt-4">
      <header className="mb-4 text-center lg:text-left">
        <p className="font-hand text-2xl leading-none text-gold">Natal {evYear()} · @{me.username}</p>
        <h1 className="font-display text-3xl">Monte a sua árvore de Natal</h1>
        <p className="text-sm text-cream/70">Escolha com carinho: depois de criada, ela não poderá ser trocada.{restored && ' Continuamos de onde você parou.'}</p>
      </header>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[1fr_1.1fr]">
        <div className="sticky top-2 z-20 rounded-3xl border border-white/10 bg-night-2 p-2 lg:top-6 lg:self-start">
          <div className="relative">
            <div className="glow" style={{ background: `radial-gradient(closest-side, ${MODELS[look.model].glow}55, transparent 70%)` }} />
            <Tree model={look.model} lights={look.lights} topper={look.topper} scene={look.scene} backdrop className="relative mx-auto max-h-[34dvh] w-full lg:max-h-[68dvh] lg:max-w-[420px]" />
          </div>
        </div>
        <div className="space-y-4">
          <Group title="Modelo" hint="Forma e cores da árvore">
            <div className="grid grid-cols-3 gap-2">
              {lockedLast('model', Object.keys(MODELS) as TreeModel[], (m) => m).map((m) => (
                <button key={m} onClick={() => !priceOf('model', m) && set({ model: m })} aria-pressed={look.model === m} className={`${opt(look.model === m)} ${priceOf('model', m) ? 'opacity-60' : ''}`}>
                  <Tree model={m} animated={false} base={false} className="mx-auto h-24" />{MODELS[m].name}{lockBadge('model', m)}
                </button>
              ))}
            </div>
          </Group>
          <Group title="Luzes" hint="A cor do pisca-pisca">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {lockedLast('lights', Object.keys(LIGHTS) as LightsKey[], (k) => k).map((k) => (
                <button key={k} onClick={() => !priceOf('lights', k) && set({ lights: k })} aria-pressed={look.lights === k} className={`${opt(look.lights === k)} ${priceOf('lights', k) ? 'opacity-60' : ''}`}>
                  <svg viewBox="0 -12 72 22" className="mx-auto mb-1 h-6" aria-hidden="true">{LIGHTS[k].colors.slice(0, 3).map((c, i) => <g key={c}>{bulbHalo(LIGHTS[k].shape, 12 + i * 24, 0, c, c)}<Bulb shape={LIGHTS[k].shape} x={12 + i * 24} y={0} c={c} i={i} anim={false} delay="0s" /></g>)}</svg>{LIGHTS[k].name}{lockBadge('lights', k)}
                </button>
              ))}
            </div>
          </Group>
          <Group title="Enfeite do topo" hint="O que fica na ponta da árvore">
            <div className="grid grid-cols-3 gap-2">
              {lockedLast('topper', TOPPERS, (t) => t.key).map((t) => (
                <button key={t.key} onClick={() => !priceOf('topper', t.key) && set({ topper: t.key as TopperKey })} aria-pressed={look.topper === t.key} className={`${opt(look.topper === t.key)} ${priceOf('topper', t.key) ? 'opacity-60' : ''}`}>
                  <svg viewBox="105 0 90 75" className="mx-auto h-14" aria-hidden="true"><TopperArt kind={t.key} glow="#ffcf6a" starFill="#f4b93a" /></svg>{t.name}{lockBadge('topper', t.key)}
                </button>
              ))}
            </div>
          </Group>
          <Group title="Cenário" hint="O fundo, o chão e os presentes ao redor da árvore">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {lockedLast('scene', Object.keys(SCENES) as SceneKey[], (k) => k).map((k) => (
                <button key={k} onClick={() => !priceOf('scene', k) && set({ scene: k })} aria-pressed={look.scene === k} className={`${opt(look.scene === k)} ${priceOf('scene', k) ? 'opacity-60' : ''}`}>
                  <Tree model={look.model} lights={look.lights} topper={look.topper} scene={k} backdrop animated={false} className="mx-auto mb-1 h-28" />{SCENES[k].name}{lockBadge('scene', k)}
                </button>
              ))}
            </div>
          </Group>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-night-2 p-3">
        <div className="mx-auto max-w-md"><button className="cta" onClick={() => setAsk(true)}>Criar minha árvore</button></div>
      </div>
      <Sheet open={ask} onClose={() => setAsk(false)} title="Criar a sua árvore?">
        <div className="space-y-4 text-center">
          <Tree model={look.model} lights={look.lights} topper={look.topper} scene={look.scene} backdrop animated={false} className="mx-auto h-48" />
          <p className="text-cream/80">Depois de criada, a árvore fica definida para o Natal {evYear()} e <b>não poderá ser alterada</b>.</p>
          <button className="cta disabled:opacity-50" disabled={busy} onClick={confirm}>{busy ? 'Criando…' : 'Criar minha árvore'}</button>
          <p className="min-h-5 text-sm font-bold text-gold" role="alert">{err}</p>
          <button className="font-bold text-gold" onClick={() => setAsk(false)}>Voltar e ajustar</button>
        </div>
      </Sheet>
    </div>
  )
}
