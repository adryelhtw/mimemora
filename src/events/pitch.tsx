import type { ReactNode } from 'react'
import type { Phase } from '../lib/phase'
import { evName, evSlug, opensDay } from '../lib/currentEvent'
import { Tree } from './natal-2026/Tree'

// Cartão "evento atual" da tela de entrada. Aparece enquanto o evento não encerrou (fases live e reveal)
// e some sozinho no fim; o nome e a data vêm do evento atual do banco.
// Para um evento novo (ex.: halloween-2027), basta acrescentar uma linha em PITCHES com a chave = primeira parte do slug.
type Pitch = { art: ReactNode; live: (day: string) => string; reveal: (day: string) => string }

const PITCHES: Record<string, Pitch> = {
  natal: {
    art: <Tree model="classica" animated={false} base={false} className="h-24" />,
    live: (day) => `Crie sua árvore, enfeite a dos amigos e deixe mensagens secretas que só abrem em ${day}, à meia-noite. Depois, é só guardar as memórias. Vem? 🎄✨`,
    reveal: () => 'As mensagens secretas já abriram! Entre para acompanhar a revelação e guardar as memórias deste Natal. 🎄✨',
  },
}

export function EventPitch({ phase }: { phase: Phase }) {
  const pitch = PITCHES[evSlug().split('-')[0]]
  if (!pitch || phase === 'ended') return null
  const day = opensDay().slice(0, 5)   // 25/12
  return (
    <article className="card flex w-full items-center gap-3 p-3 text-left" aria-label="Evento atual">
      <div className="shrink-0">{pitch.art}</div>
      <div className="min-w-0 space-y-1">
        <p className="text-[11px] uppercase tracking-widest text-gold">evento atual</p>
        <h2 className="font-display text-xl leading-tight">{evName()}</h2>
        <p className="text-[13px] leading-snug text-cream/80">{phase === 'live' ? pitch.live(day) : pitch.reveal(day)}</p>
      </div>
    </article>
  )
}
