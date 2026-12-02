import { useEffect, useMemo, useState } from 'react'
import { Medal } from '../components/Medal'
import { Sheet } from '../components/ui'
import { errText } from '../lib/api'
import { fetchAchievements, setFeaturedAchievements } from '../lib/mimos'
import { useAuth } from '../lib/auth'
import { peek, remember } from '../lib/cache'
import type { AchievementRow } from '../lib/mimos'

const EVENTS: Record<string, string> = { natal: 'Natal', _: 'Em todos os eventos' }
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')
const MAX = 3

// Coleção de conquistas, organizada por evento, com a "vitrine do perfil" no topo: é onde a pessoa escolhe (até 3) as conquistas
// que aparecem no perfil. Conquistas secretas só mostram uma medalha misteriosa até serem desbloqueadas
// (o nome e o requisito nem chegam ao navegador antes disso).
export function Achievements() {
  const uid = useAuth().session?.user.id ?? ''
  const [rows, setRows] = useState<AchievementRow[] | null>(() => peek<AchievementRow[]>(`achievements:${uid}`) ?? null)
  const [err, setErr] = useState('')
  const [pick, setPick] = useState<AchievementRow | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  useEffect(() => {
    let alive = true
    fetchAchievements().then((r) => { remember(`achievements:${uid}`, r); if (alive) setRows(r) }).catch(() => { if (alive) setErr('Não consegui carregar as conquistas agora.') })
    return () => { alive = false }
  }, [uid])
  useEffect(() => { if (rows) remember(`achievements:${uid}`, rows) }, [rows, uid])   // mantém o cache igual ao que está na tela (ex.: depois de escolher a vitrine)

  const groups = useMemo(() => {
    const m = new Map<string, AchievementRow[]>()
    ;(rows ?? []).forEach((r) => m.set(r.event_kind ?? '_', [...(m.get(r.event_kind ?? '_') ?? []), r]))
    return [...m.entries()]
  }, [rows])
  const byId = useMemo(() => new Map((rows ?? []).map((r) => [r.id, r])), [rows])
  const saved = useMemo(() => (rows ?? []).filter((r) => r.unlocked && r.featured_rank).sort((a, b) => (a.featured_rank ?? 0) - (b.featured_rank ?? 0)).map((r) => r.id), [rows])
  const total = rows?.length ?? 0
  const got = rows?.filter((r) => r.unlocked).length ?? 0
  const dirty = draft.join('|') !== saved.join('|')
  const shown = editing ? draft : saved

  const startEdit = () => { setDraft(saved); setNote(''); setErr(''); setEditing(true) }
  const cancel = () => { setEditing(false); setNote('') }
  const toggle = (id: string) => {
    setErr('')
    if (draft.includes(id)) { setDraft(draft.filter((x) => x !== id)); setNote(''); return }
    if (draft.length >= MAX) { setNote(`Você já escolheu ${MAX}. Toque em uma escolhida para trocar.`); return }
    setDraft([...draft, id]); setNote('')
  }
  const save = async () => {
    setBusy(true); setErr('')
    try {
      await setFeaturedAchievements(draft)
      setRows((cur) => (cur ?? []).map((r) => ({ ...r, featured_rank: draft.includes(r.id) ? draft.indexOf(r.id) + 1 : null })))
      setEditing(false)
      setNote(draft.length ? 'Vitrine atualizada ✨' : 'Vitrine esvaziada. O seu perfil mostra só o total de conquistas.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) { setErr(errText(e)) }
    setBusy(false)
  }

  return (
    <section className="space-y-4">
      <div><h1 className="font-display text-3xl">Conquistas</h1><p className="text-cream/70">{rows ? `${got} de ${total} desbloqueadas` : 'Carregando…'}</p></div>
      {err && !editing && <p className="text-sm font-bold text-gold" role="alert">{err}</p>}

      {rows && (
        <div className={`card p-4 ${editing ? 'sticky top-2 z-20 shadow-2xl' : ''}`} style={editing ? { background: 'rgba(10,26,51,.97)' } : undefined}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-xl">Vitrine do perfil</h2>
              <p className="text-xs text-cream/65">
                {editing ? `Toque nas conquistas desbloqueadas abaixo para escolher até ${MAX}. A ordem é a da escolha.` : `As conquistas que aparecem no seu perfil para quem visita (até ${MAX}). As outras ficam só com você; os outros veem apenas quantas você tem.`}
              </p>
            </div>
            {!editing && got > 0 && <button type="button" className="pill pill-compact shrink-0" onClick={startEdit}>{saved.length ? 'editar' : 'escolher'}</button>}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {Array.from({ length: MAX }, (_, i) => {
              const r = shown[i] ? byId.get(shown[i]) : undefined
              if (!r) return (
                <div key={i} className="grid min-h-[5.5rem] place-items-center rounded-xl border border-dashed border-white/20 p-2 text-center text-[11px] text-cream/45">
                  {!editing && !got ? 'desbloqueie conquistas' : 'espaço livre'}
                </div>
              )
              return editing ? (
                <button key={r.id} type="button" onClick={() => toggle(r.id)} aria-label={`Tirar ${r.name} da vitrine`} className="relative flex min-h-[5.5rem] flex-col items-center gap-1 rounded-xl border border-gold bg-gold/15 p-2 text-center text-[11px] font-bold">
                  <Medal icon={r.icon} size={40} /><span className="line-clamp-2">{r.name}</span>
                  <span aria-hidden="true" className="absolute right-1 top-1 text-xs text-cream/60">✕</span>
                </button>
              ) : (
                <button key={r.id} type="button" onClick={() => setPick(r)} className="flex min-h-[5.5rem] flex-col items-center gap-1 rounded-xl border border-gold/50 bg-gold/10 p-2 text-center text-[11px] font-bold">
                  <Medal icon={r.icon} size={40} /><span className="line-clamp-2">{r.name}</span>
                </button>
              )
            })}
          </div>

          {editing && (
            <div className="mt-3 space-y-2">
              <p className="text-xs font-bold text-cream/70" aria-live="polite">{draft.length}/{MAX} escolhidas</p>
              {note && <p className="text-xs font-bold text-gold" role="status">{note}</p>}
              {err && <p className="text-xs font-bold text-gold" role="alert">{err}</p>}
              <div className="flex items-center gap-3">
                <button type="button" onClick={cancel} disabled={busy} className="text-sm font-bold text-cream/70 underline">cancelar</button>
                <button type="button" onClick={save} disabled={busy || !dirty} className="cta disabled:opacity-50">{busy ? 'Salvando…' : 'Salvar vitrine'}</button>
              </div>
            </div>
          )}
          {!editing && note && <p className="mt-3 text-sm font-bold text-gold" role="status">{note}</p>}
        </div>
      )}

      {editing ? (
        <div className="space-y-4">
          {groups.map(([ev, list]) => {
            const open = list.filter((r) => r.unlocked)
            if (!open.length) return null
            return (
              <div key={ev}>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-cream/60">{EVENTS[ev] ?? ev}</h3>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {open.map((r) => {
                    const n = draft.indexOf(r.id), on = n >= 0
                    return (
                      <button key={r.id} type="button" aria-pressed={on} onClick={() => toggle(r.id)} className={`relative flex flex-col items-center gap-1 rounded-xl border p-2 text-center text-xs font-bold ${on ? 'border-gold bg-gold/15' : 'border-white/10 bg-white/5'}`}>
                        <Medal icon={r.icon} size={52} />{r.name}
                        {on && <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-gold text-[11px] font-extrabold text-[#0a1a33]">{n + 1}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        groups.map(([ev, list], gi) => {
          const unlocked = list.filter((r) => r.unlocked), progress = list.filter((r) => !r.unlocked && !r.secret), secret = list.filter((r) => !r.unlocked && r.secret)
          return (
            <details key={ev} open={gi === 0} className="card p-4">
              <summary className="cursor-pointer font-display text-xl">{EVENTS[ev] ?? ev} <span className="text-sm text-cream/60">· {unlocked.length}/{list.length}</span></summary>
              <div className="mt-3 space-y-4">
                {!!unlocked.length && (
                  <div><h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-cream/60">desbloqueadas</h3>
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                      {unlocked.map((r) => (
                        <button key={r.id} onClick={() => setPick(r)} className="relative flex flex-col items-center gap-1 text-center text-xs font-bold">
                          <Medal icon={r.icon} size={52} />{r.name}
                          {saved.includes(r.id) && <span title="Na vitrine do perfil" aria-label="Na vitrine do perfil" className="absolute right-1 top-0 text-sm text-gold">★</span>}
                        </button>
                      ))}
                    </div></div>
                )}
                {!!progress.length && (
                  <div><h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-cream/60">em progresso</h3>
                    <div className="space-y-2">
                      {progress.map((r) => (
                        <button key={r.id} onClick={() => setPick(r)} className="flex w-full items-center gap-3 rounded-xl bg-black/20 p-2 text-left">
                          <Medal icon={r.icon} locked size={40} />
                          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{r.name}</b>
                            <span className="meter mt-1 block"><span style={{ width: `${Math.round(((r.progress ?? 0) / (r.target ?? 1)) * 100)}%` }} /></span></span>
                          <span className="text-xs text-cream/70">{r.progress}/{r.target}</span>
                        </button>
                      ))}
                    </div></div>
                )}
                {!!secret.length && (
                  <div><h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-cream/60">secretas · {secret.length}</h3>
                    <div className="flex flex-wrap gap-2">{secret.map((r) => <button key={r.id} onClick={() => setPick(r)} aria-label="Conquista secreta"><Medal icon="secret" locked size={44} /></button>)}</div></div>
                )}
              </div>
            </details>
          )
        })
      )}

      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick?.name ?? 'Conquista secreta'}>
        {pick && (
          <div className="space-y-3 text-center">
            <div className="flex justify-center"><Medal icon={pick.icon} locked={!pick.unlocked} size={72} /></div>
            {pick.name === null
              ? <p className="text-cream/80">Esta conquista é secreta. Continue explorando e ela se revela quando você a desbloquear.</p>
              : <>
                  <p className="text-cream/85">{pick.description}</p>
                  {pick.unlocked ? <p className="text-sm text-gold">Desbloqueada em {pick.unlocked_at ? day(pick.unlocked_at) : ''}{pick.event_kind ? ` · ${EVENTS[pick.event_kind] ?? pick.event_kind}` : ''}</p>
                    : <p className="text-sm text-cream/70">Progresso: {pick.progress}/{pick.target}</p>}
                  {!!pick.reward_mimos && <p className="text-xs text-cream/60">Recompensa: {pick.reward_mimos} mimos</p>}
                  {pick.unlocked && saved.includes(pick.id) && <p className="text-xs text-cream/60">★ Está na vitrine do seu perfil</p>}
                </>}
          </div>
        )}
      </Sheet>
    </section>
  )
}
