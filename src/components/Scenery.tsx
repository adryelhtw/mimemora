import type { ReactNode } from 'react'
import type { Decor, SceneKey } from '../types'
import { SceneFloor } from '../events/natal-2026/decor'

// O cenário completo: a árvore (que gira) + o CHÃO das decorações emendado logo abaixo, com a mesma largura.
// O chão fica fora da parte que vira, então as decorações aparecem dos dois lados. A largura é calculada pela altura da árvore
// (vh), assim a árvore continua do mesmo tamanho no celular e o chão só acrescenta altura no fim (a página rola).
export function Scenery({ scene, decor, show, maxW = 440, vh, onFloor, emptyHint, children }: {
  scene?: SceneKey; decor: Decor[]; show: boolean; maxW?: number; vh?: number; onFloor?: () => void; emptyHint?: string; children: ReactNode
}) {
  const width = `min(100%, ${maxW}px${vh ? `, calc(${vh}dvh * 0.75)` : ''})`
  const floor = <SceneFloor scene={scene ?? 'neve'} decor={decor} />
  return (
    <div className="mx-auto [&_svg]:block" style={{ width }}>
      {children}
      {show && (onFloor ? (
        <button type="button" onClick={onFloor} className="relative block w-full text-left" aria-label="Decorar o chão do cenário">
          {floor}
          {!decor.length && emptyHint && <span className="absolute inset-0 grid place-items-center text-sm font-bold text-[#3a1500]/80">{emptyHint}</span>}
        </button>
      ) : floor)}
    </div>
  )
}
