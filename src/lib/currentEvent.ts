import type { EventRow } from './api'

// Edição (ano) do Natal em andamento. O App guarda aqui assim que a carrega, para os textos do site
// (ano, data de abertura, próximo Natal) nunca ficarem presos a um ano fixo.
let cur: EventRow | null = null
export const setCurrentEvent = (e: EventRow | null) => { cur = e }

const TZ = 'America/Sao_Paulo'
export const evYear = () => cur?.year ?? new Date().getFullYear()
export const evSlug = () => cur?.slug ?? `natal-${evYear()}`
export const evName = () => cur?.name ?? `Natal ${evYear()}`
export const nextYear = () => cur?.next_year ?? evYear() + 1
export const nextStartIso = () => cur?.next_starts_at ?? ''
export const opensIso = () => cur?.opens_at ?? `${evYear()}-12-25T03:00:00Z`

// 25/12/2026
export const fmtDay = (iso?: string | null) => (iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso)) : '')
export const opensDay = () => fmtDay(opensIso())

// 1º de novembro de 2027
export function fmtLong(iso?: string | null): string {
  if (!iso) return ''
  const p = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(new Date(iso))
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? ''
  return `${g('day') === '1' ? '1º' : g('day')} de ${g('month')} de ${g('year')}`
}
