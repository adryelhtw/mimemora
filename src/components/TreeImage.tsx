import { useState } from 'react'
import type { Decor, Envelope, Gift, LightsKey, Ornament, SceneKey, Side, TopperKey, TreeModel } from '../types'
import { Tree } from '../events/natal-2026/Tree'
import { SceneFloor } from '../events/natal-2026/decor'
import { Icon } from './Icons'
import { LogoGlyphs } from './Logo'
import { evYear } from '../lib/currentEvent'
import { embeddedFonts, saveBlob, svgToPng } from '../lib/svgImage'

// A cena inteira, do jeito que aparece no site agora: árvore (enfeites, presentes, brilho, envelopes) + chão com as decorações.
// Serve para o botão "Baixar imagem da árvore" e para os cartões de compartilhamento.
export type SceneProps = {
  model: TreeModel; lights?: LightsKey; topper?: TopperKey; scene?: SceneKey
  ornaments: Ornament[]; gifts?: Gift[]; envelopes?: Envelope[]; decor?: Decor[]
  side?: Side; tags?: boolean
}

// 300 de largura; 400 de altura da árvore + 100 do chão (o chão só existe quando há decoração colocada)
export const sceneHeight = (decor?: Decor[]) => ((decor?.length ?? 0) > 0 ? 500 : 400)

export function SceneArt({ decor = [], scene = 'neve', x = 0, y = 0, width, ...t }: SceneProps & { x?: number; y?: number; width: number }) {
  const H = sceneHeight(decor), k = width / 300, hasFloor = decor.length > 0
  return (
    <svg x={x} y={y} width={width} height={H * k} viewBox={`0 0 300 ${H}`}>
      <Tree {...t} scene={scene} backdrop attached={hasFloor} animated={false} x={0} y={0} width={300} height={400} />
      {hasFloor && <SceneFloor scene={scene} decor={decor} x={0} y={400} width={300} height={100} style={{ width: 300, height: 100 }} />}
    </svg>
  )
}

// Faixa de cabeçalho da imagem baixada: logo da mimemora e "Natal 2026 · @dono", acima da cena.
const HEAD = 66
const PAPER = '#ece4d2', CHAMP = '#cdb98f'

// PNG da árvore completa: cabeçalho (logo + Natal ANO · @dono) e, abaixo, um "print" da cena. Fundo azul-tinta do site. 3x para ficar nítida.
export async function treeImageBlob(p: SceneProps & { username: string; year?: number }): Promise<Blob> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const fonts = await embeddedFonts()
  const H = sceneHeight(p.decor), S = 3, T = H + HEAD, k = 0.5, logoW = 226 * k
  const { username, year, ...scene } = p
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 300 ${T}`} width={300 * S} height={T * S}>
      {fonts ? <style dangerouslySetInnerHTML={{ __html: fonts }} /> : null}
      <rect width="300" height={T} fill="#0b1930" />
      <g transform={`translate(${150 - logoW / 2 + 2 * k} ${9 + 9 * k}) scale(${k})`}><LogoGlyphs color={PAPER} /></g>
      <text x="150" y="58" textAnchor="middle" fill={CHAMP} fontFamily="'Caveat', cursive" fontWeight="500" fontSize="17">Natal {year ?? evYear()} · @{username}</text>
      <path d="M96 63H204" stroke={CHAMP} strokeOpacity=".3" strokeWidth=".6" />
      <SceneArt {...scene} y={HEAD} width={300} />
    </svg>,
  )
  return svgToPng(svg, 300 * S, T * S)
}

// Botão direto: baixa a face da árvore que está na tela (frente ou verso), com tudo o que há nela agora.
export function TreeDownloadButton({ username, side, year, ...scene }: SceneProps & { username: string; side: Side; year?: number }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const go = async () => {
    if (busy) return
    setBusy(true); setErr('')
    try { saveBlob(await treeImageBlob({ ...scene, side, tags: true, username, year }), `mimemora-arvore-${username || 'natal'}-${side}.png`) }
    catch { setErr('Não consegui gerar a imagem agora. Tente de novo.') }
    finally { setBusy(false) }
  }
  return (
    <div className="mx-auto w-full max-w-sm">
      <button onClick={go} disabled={busy} className="card flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-60">
        <Icon name="download" className="h-4 w-4" />{busy ? 'Gerando a imagem…' : `Baixar imagem da árvore · ${side}`}
      </button>
      {err && <p className="mt-1 text-center text-xs font-bold text-gold" role="alert">{err}</p>}
    </div>
  )
}
