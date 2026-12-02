import { useState } from 'react'
import type { Decor, Envelope, Gift, LightsKey, Ornament, SceneKey, Side, TopperKey, TreeModel } from '../types'
import { Tree } from '../events/natal-2026/Tree'
import { SceneFloor } from '../events/natal-2026/decor'
import { Icon } from './Icons'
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

// PNG da árvore completa (sem textos nem marca): um "print" da cena. Fundo azul-tinta do site nos cantos. 3x para ficar nítida.
export async function treeImageBlob(p: SceneProps): Promise<Blob> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const fonts = await embeddedFonts()
  const H = sceneHeight(p.decor), S = 3
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 300 ${H}`} width={300 * S} height={H * S}>
      {fonts ? <style dangerouslySetInnerHTML={{ __html: fonts }} /> : null}
      <rect width="300" height={H} fill="#0b1930" />
      <SceneArt {...p} width={300} />
    </svg>,
  )
  return svgToPng(svg, 300 * S, H * S)
}

// Botão direto: baixa a face da árvore que está na tela (frente ou verso), com tudo o que há nela agora.
export function TreeDownloadButton({ username, side, ...scene }: SceneProps & { username: string; side: Side }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const go = async () => {
    if (busy) return
    setBusy(true); setErr('')
    try { saveBlob(await treeImageBlob({ ...scene, side, tags: true }), `mimemora-arvore-${username || 'natal'}-${side}.png`) }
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
