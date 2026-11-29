// Ciclo anual do Natal: o site passa a usar a edição (ano) vinda do banco, em vez de "Natal 2026" fixo.
// Uso (na raiz do projeto):  node aplicar-ciclo-anual.mjs
import fs from 'node:fs'

const log = []
const warn = []
const addImport = (s, line) => {
  const all = [...s.matchAll(/^import .* from '.*'.*$/gm)]
  const last = all[all.length - 1]
  if (!last) return null
  const end = last.index + last[0].length
  return s.slice(0, end) + '\n' + line + s.slice(end)
}

function patch(file, { marker, imports = [], pairs = [], append = '' }) {
  if (!fs.existsSync(file)) { log.push(`✗ ${file}: arquivo não encontrado`); warn.push(file); return }
  let s = fs.readFileSync(file, 'utf8')
  if (s.includes(marker)) { log.push(`• ${file}: já estava aplicado`); return }
  let miss = 0
  for (const [from, to] of pairs) {
    const found = from instanceof RegExp ? from.test(s) : s.includes(from)
    if (!found) { miss++; continue }
    s = from instanceof RegExp ? s.replace(from, () => to) : s.split(from).join(to)
  }
  for (const imp of imports) { const t = addImport(s, imp); if (t === null) { miss++; break } s = t }
  if (append) s = s.replace(/\s*$/, '\n') + '\n' + append
  if (miss) { log.push(`✗ ${file}: ${miss} trecho(s) não encontrado(s): arquivo NÃO alterado`); warn.push(file); return }
  fs.writeFileSync(file, s)
  log.push(`✓ ${file}`)
}

// ---------- src/lib/api.ts: a edição atual vem do servidor ----------
patch('src/lib/api.ts', {
  marker: 'current_event',
  pairs: [
    ["export const EVENT_SLUG = 'natal-2026'\n", ''],
    ['year: number; expectation_at: string | null }', 'year: number; expectation_at: string | null; next_starts_at?: string | null; next_year?: number | null }'],
    [/export async function fetchEvent\(\): Promise<EventRow \| null> \{[\s\S]*?\n\}\n/, `// A edição "atual" é decidida pelo servidor (função current_event): a mais recente que já começou.
// Ele mesmo cria as edições dos próximos anos, então o site nunca fica preso a um ano.
export async function fetchEvent(): Promise<EventRow | null> {
  const { data, error } = await supabase.rpc('current_event')
  if (error) throw error
  return (data as EventRow | null) ?? null
}

// Uma edição específica (links de memórias de anos anteriores: /u/usuario/natal-2026).
export async function fetchEventBySlug(slug: string): Promise<EventRow | null> {
  const { data, error } = await supabase.from('events').select('id,slug,name,starts_at,opens_at,ends_at,year,expectation_at').eq('slug', slug).maybeSingle()
  if (error) throw error
  return data
}
`],
  ],
})

// ---------- src/App.tsx ----------
patch('src/App.tsx', {
  marker: 'setCurrentEvent',
  imports: ["import { setCurrentEvent } from './lib/currentEvent'"],
  pairs: [
    ["import { useCallback, useEffect, useState } from 'react'", "import { useCallback, useEffect, useRef, useState } from 'react'"],
    ["import { syncClock } from './lib/clock'", "import { nowMs, syncClock } from './lib/clock'"],
    ['fetchEvent().then((e) => { setEvent(e);', 'fetchEvent().then((e) => { setCurrentEvent(e); setEvent(e);'],
    ['useState<{ user: string; tree: TreeData | null } | null>(null)', 'useState<{ user: string; ev: string; tree: TreeData | null } | null>(null)'],
    ['mineBox?.user === username ? mineBox.tree : undefined', 'mineBox?.user === username && mineBox.ev === event?.id ? mineBox.tree : undefined'],
    ['if (username) setMineBox({ user: username, tree: t })', "if (username) setMineBox({ user: username, ev: event?.id ?? '', tree: t })"],
    ['setMineBox({ user: username, tree: r?.tree ?? null })', 'setMineBox({ user: username, ev: event.id, tree: r?.tree ?? null })'],
    ['setMineBox({ user: username, tree: null })', 'setMineBox({ user: username, ev: event.id, tree: null })'],
    ['  const loadMine = useCallback(async () => {', `  // Virada do ano: depois de 01/01 a edição fica encerrada; quando chega o início da próxima (1º de novembro) o site busca a nova edição sozinho.
  const lastRoll = useRef(0)
  useEffect(() => {
    if (!event?.next_starts_at || nowMs() < new Date(event.next_starts_at).getTime() || Date.now() - lastRoll.current < 30000) return
    lastRoll.current = Date.now()
    fetchEvent().then((e) => { if (e && e.id !== event.id) { setCurrentEvent(e); setEvent(e) } }).catch(() => undefined)
  })   // sem lista de dependências de propósito: reavalia a cada atualização (a tela já atualiza a cada 15 s)

  const loadMine = useCallback(async () => {`],
    ['O evento Natal 2026 não foi encontrado no banco.', 'O evento de Natal não foi encontrado no banco.'],
  ],
})

// ---------- memórias de anos anteriores continuam abrindo (/u/usuario/natal-2026) ----------
patch('src/screens/PublicTree.tsx', {
  marker: 'PublicTreeInner',
  pairs: [
    ["import { errText, fetchIsFollowing, fetchPublic, setFollow } from '../lib/api'", "import { errText, fetchEventBySlug, fetchIsFollowing, fetchPublic, setFollow } from '../lib/api'"],
    ['export function PublicTree({ me, eventId, event, onPlace, onNotify }: Props) {', 'function PublicTreeInner({ me, eventId, event, onPlace, onNotify }: Props) {'],
    ["{profileOnly ? 'Perfil' : ended ? 'Memória · Natal 2026' : 'Natal 2026'}", "{profileOnly ? 'Perfil' : ended ? `Memória · ${event.name}` : event.name}"],
    ["{isMe ? 'Sua árvore do Natal 2026 virou uma memória.' : `@${owner.username} compartilhou a memória do Natal 2026.`}", '{isMe ? `Sua árvore do ${event.name} virou uma memória.` : `@${owner.username} compartilhou a memória do ${event.name}.`}'],
    ['Ver memória do Natal 2026</Link>', 'Ver memória do {event.name}</Link>'],
    ['A árvore de Natal 2026 de @${owner.username}', 'A árvore de ${event.name} de @${owner.username}'],
  ],
  append: `// /u/usuario/natal-AAAA de um ano anterior: busca aquela edição e mostra a memória dela (links antigos nunca quebram).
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
`,
})

// ---------- textos que mudam com o ano ----------
patch('src/screens/Home.tsx', {
  marker: 'currentEvent',
  imports: ["import { evName, opensDay } from '../lib/currentEvent'"],
  pairs: [
    ['Natal 2026 · @{me.username}', '{evName()} · @{me.username}'],
    ['Ela só pode ser lida a partir de 25/12/2026, às 00:00', 'Ela só pode ser lida a partir de {opensDay()}, às 00:00'],
  ],
})
patch('src/screens/CreateTree.tsx', {
  marker: 'currentEvent',
  imports: ["import { evYear } from '../lib/currentEvent'"],
  pairs: [
    ['Sua árvore de Natal 2026 foi criada', 'Sua árvore de Natal {evYear()} foi criada'],
    ['Natal 2026 · @{me.username}', 'Natal {evYear()} · @{me.username}'],
    ['para o Natal 2026 e <b>', 'para o Natal {evYear()} e <b>'],
  ],
})
patch('src/components/DecorateSheet.tsx', {
  marker: 'currentEvent',
  imports: ["import { opensDay } from '../lib/currentEvent'"],
  pairs: [['a partir de 25/12/2026, 00:00 (Brasília)', 'a partir de {opensDay()}, 00:00 (Brasília)']],
})
patch('src/components/ShareCard.tsx', {
  marker: 'currentEvent',
  imports: ["import { evYear } from '../lib/currentEvent'"],
  pairs: [['CONVITE · NATAL 2026</text>', 'CONVITE · NATAL {evYear()}</text>']],
})
patch('src/screens/Login.tsx', {
  marker: 'currentEvent',
  imports: ["import { evYear, nextYear } from '../lib/currentEvent'"],
  pairs: [["{ended ? 'uma novidade' : 'natal 2026'}", '{ended ? `natal ${nextYear()}` : `natal ${evYear()}`}']],
})
patch('src/lib/treeStore.ts', {
  marker: 'currentEvent',
  imports: ["import { evSlug } from './currentEvent'"],
  pairs: [['`rascunho-arvore:natal-2026:${uid}`', '`rascunho-arvore:${evSlug()}:${uid}`']],
})

// ---------- telas de "evento encerrado" / "em breve": agora anunciam o próximo Natal ----------
patch('src/screens/Events.tsx', {
  marker: 'currentEvent',
  imports: ["import { evName, fmtLong, nextStartIso, nextYear } from '../lib/currentEvent'"],
  pairs: [
    [/<h2 className="font-display text-xl">Nenhum evento acontecendo agora<\/h2>\s*<p className="mt-1 text-cream\/75">Uma nova experiência está sendo preparada\. Fique de olho!<\/p>/,
`<h2 className="font-display text-xl">Nenhum evento acontecendo agora</h2>
          <p className="mt-1 text-cream/75">{nextStartIso() ? \`O Natal \${nextYear()} começa em \${fmtLong(nextStartIso())}. Prepare-se para montar a sua nova árvore!\` : 'Uma nova experiência está sendo preparada. Fique de olho!'}</p>
          {nextStartIso() && <div className="mt-4"><Countdown compact mode="start" to={nextStartIso()} /></div>}`],
    ['Reviver o Natal 2026 nas Memórias →', 'Rever minhas memórias →'],
    ['<h2 className="font-display text-2xl">Natal 2026</h2>', '<h2 className="font-display text-2xl">{evName()}</h2>'],
  ],
})
patch('src/screens/EndedHome.tsx', {
  marker: 'currentEvent',
  imports: ["import { evName, evYear, fmtLong, nextStartIso, nextYear } from '../lib/currentEvent'", "import { Countdown } from '../events/natal-2026/Countdown'"],
  pairs: [
    ['Uma nova experiência está sendo preparada...', 'Até o próximo Natal...'],
    [/<p className="text-cream\/85">O Natal 2026 chegou ao fim[^<]*<\/p>/,
`<p className="text-cream/85">O {evName()} chegou ao fim, mas a história continua: {nextStartIso() ? \`o Natal \${nextYear()} começa em \${fmtLong(nextStartIso())}\` : 'em breve haverá um novo Natal'}, com uma árvore nova para você montar e enfeitar. Até lá, você pode rever as lembranças que ficaram.</p>`],
    ['<p className="font-hand text-2xl leading-tight text-gold">Enquanto isso, você pode revisitar as lembranças que ficaram.</p>',
`<p className="font-hand text-2xl leading-tight text-gold">Enquanto isso, você pode revisitar as lembranças que ficaram.</p>
        {nextStartIso() && <div className="pt-2"><Countdown mode="start" to={nextStartIso()} /></div>}`],
    ['Você não montou uma árvore no Natal 2026,', 'Você não montou uma árvore no Natal {evYear()},'],
    ['REVIVER NATAL 2026', 'REVER MINHAS MEMÓRIAS'],
  ],
})

console.log('\n' + log.join('\n'))
if (warn.length) console.log('\nAtenção: os arquivos com ✗ não foram alterados (o seu arquivo difere do que eu esperava). Me mande esta lista.')
else console.log('\nPronto. Agora rode o SQL e teste com npm run dev.')
