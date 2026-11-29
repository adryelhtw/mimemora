import { useEffect, useState } from 'react'
import { nowMs } from '../../lib/clock'
import { fmtDay, opensDay, opensIso } from '../../lib/currentEvent'

const calc = (target: number) => {
  const ms = Math.max(0, target - nowMs()), s = Math.floor(ms / 1000)
  return { done: ms === 0, d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 }
}

// mode "open": contagem até a abertura das mensagens (25/12 do ano da edição). mode "start": até o início do próximo Natal (1º/11).
export function Countdown({ compact = false, to, mode = 'open' }: { compact?: boolean; to?: string; mode?: 'open' | 'start' }) {
  const target = new Date(to ?? opensIso()).getTime()
  const [t, setT] = useState(() => calc(target))
  useEffect(() => {
    setT(calc(target))
    const i = setInterval(() => setT(calc(target)), 1000)
    return () => clearInterval(i)
  }, [target])
  if (t.done) return <p className="countdown text-center font-display text-xl text-gold">{mode === 'start' ? 'O novo Natal chegou! Vá montar a sua árvore 🎄' : 'É Natal! As mensagens já podem ser abertas 🎁'}</p>
  const hint = t.d === 0 ? (mode === 'start' ? 'É hoje!' : 'É hoje, à meia-noite!') : t.d === 1 ? 'Falta só um dia!' : mode === 'start' ? 'Cada dia mais perto da nova árvore' : 'Cada dia mais perto do 25'
  const cells: [string, number][] = [['dias', t.d], ['horas', t.h], ['min', t.m], ['seg', t.s]]
  return (
    <div className="countdown">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-[.25em] text-gold">Faltam</p>
        <p className="font-hand text-xl leading-none text-cream/90">{hint}</p>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-label={`Faltam ${t.d} dias, ${t.h} horas, ${t.m} minutos e ${t.s} segundos`}>
        {cells.map(([label, n]) => (
          <div key={label} className="text-center">
            <div className={`cell ${compact ? 'h-14' : 'h-[4.5rem] sm:h-24'}`}>
              <span key={n} className={`num tick font-display font-bold text-gold ${compact ? 'text-2xl' : 'text-4xl sm:text-5xl'}`}>{label === 'dias' ? n : String(n).padStart(2, '0')}</span>
            </div>
            <div className="mt-1.5 text-[11px] font-bold uppercase tracking-widest text-cream/70">{label}</div>
          </div>
        ))}
      </div>
      {!compact && <p className="mt-3 text-center text-xs text-cream/60">{mode === 'start' ? `A nova árvore abre em ${fmtDay(to)}, às 00:00 (Brasília)` : `As mensagens abrem em ${opensDay()}, às 00:00 (Brasília)`}</p>}
    </div>
  )
}
