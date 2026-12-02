import { LogoGlyphs } from './Logo'
import { SceneArt, sceneHeight } from './TreeImage'
import type { SceneProps } from './TreeImage'
import { evYear } from '../lib/currentEvent'
import { embeddedFonts, saveBlob, svgToPng } from '../lib/svgImage'

export { saveBlob }
export const SIZE = { link: [1200, 630], post: [1080, 1350], story: [1080, 1920] } as const
export type Fmt = keyof typeof SIZE
export type CardProps = SceneProps & { username: string }

// Identidade atual do site: céu azul-tinta liso, papel off-white, champagne (nada de dourado saturado), Newsreader nos títulos,
// Caveat no @usuário, Nunito no resto. Os valores são os mesmos de src/index.css (--ink, --paper, --champagne).
const INK = '#0b1930', PAPER = '#ece4d2', CHAMP = '#cdb98f'
const SERIF = "'Newsreader', Georgia, serif", SANS = "'Nunito', system-ui, sans-serif", HAND = "'Caveat', cursive"

type Lay = {
  align: 'start' | 'middle'; x: number; kick: number; kfs: number; ty: number[]; tfs: number
  sceneCx: number; sceneY: number | null; sceneMaxH: number            // sceneY null = centraliza na vertical
  user: number; ufs: number; cnt: number; cfs: number; cta: [number, number, number, number]; ctafs: number; logo: [number, number, number]
}
const LAYOUT: Record<Fmt, Lay> = {
  link:  { align: 'start',  x: 80,  kick: 118, kfs: 22, ty: [205, 270, 335], tfs: 58, sceneCx: 900, sceneY: null, sceneMaxH: 540, user: 410,  ufs: 54, cnt: 452,  cfs: 22, cta: [80, 486, 360, 62],   ctafs: 26, logo: [80, 574, 0.6] },
  post:  { align: 'middle', x: 540, kick: 105, kfs: 24, ty: [185, 247, 309], tfs: 60, sceneCx: 540, sceneY: 345,  sceneMaxH: 700, user: 1095, ufs: 70, cnt: 1140, cfs: 26, cta: [290, 1175, 500, 80], ctafs: 32, logo: [472, 1290, 0.6] },
  story: { align: 'middle', x: 540, kick: 220, kfs: 26, ty: [310, 380, 450], tfs: 66, sceneCx: 540, sceneY: 500,  sceneMaxH: 900, user: 1495, ufs: 76, cnt: 1545, cfs: 28, cta: [270, 1590, 540, 88], ctafs: 34, logo: [472, 1795, 0.6] },
}

// Convite em SVG puro: a mesma arte vira prévia na tela e PNG para baixar. Mostra a cena inteira
// (árvore, enfeites, presentes, envelopes e decorações) e nunca inclui mensagens.
export function ShareCardSvg({ username, format, fit, fonts, ...scene }: CardProps & { format: Fmt; fit?: boolean; fonts?: string }) {
  const [w, h] = SIZE[format], L = LAYOUT[format], a = L.align
  const H0 = sceneHeight(scene.decor), k = Math.min(L.sceneMaxH / H0, (format === 'link' ? 440 : 680) / 300), sw = 300 * k, sh = H0 * k
  const sx = L.sceneCx - sw / 2, sy = L.sceneY ?? (h - sh) / 2
  const n = scene.ornaments.length
  const stars = Array.from({ length: 22 }, (_, i) => ({ x: (i * 337) % w, y: (i * 211) % h, r: 1 + (i % 3) * 0.6, o: 0.16 + (i % 4) * 0.05 }))
  const [cx, cy, cw, ch] = L.cta
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} {...(fit ? { className: 'block h-auto w-full' } : { width: w, height: h })}>
      {fonts ? <style dangerouslySetInnerHTML={{ __html: fonts }} /> : null}
      <defs>
        <linearGradient id="cbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10223f" /><stop offset=".48" stopColor={INK} /><stop offset="1" stopColor="#08131f" /></linearGradient>
        <radialGradient id="cgl" gradientUnits="userSpaceOnUse" cx={L.sceneCx} cy={sy + sh / 2} r={Math.max(sw, sh) * 0.8}><stop offset="0" stopColor={CHAMP} stopOpacity=".22" /><stop offset="1" stopColor={CHAMP} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width={w} height={h} fill="url(#cbg)" />
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={PAPER} opacity={s.o} />)}
      <rect width={w} height={h} fill="url(#cgl)" />
      <rect x="22" y="22" width={w - 44} height={h - 44} rx="22" fill="none" stroke="rgba(222,208,176,.16)" strokeWidth="2" />

      <SceneArt {...scene} side="frente" tags={format !== 'link'} x={sx} y={sy} width={sw} />

      <text x={L.x} y={L.kick} fill={CHAMP} fontFamily={SANS} fontWeight="600" fontSize={L.kfs} letterSpacing={L.kfs * 0.22} textAnchor={a}>CONVITE · NATAL {evYear()}</text>
      <text x={L.x} y={L.ty[0]} fill={PAPER} fontFamily={SERIF} fontWeight="600" fontSize={L.tfs} textAnchor={a}>Deixe um enfeite</text>
      <text x={L.x} y={L.ty[1]} fill={PAPER} fontFamily={SERIF} fontWeight="600" fontSize={L.tfs} textAnchor={a}>na minha árvore</text>
      <text x={L.x} y={L.ty[2]} fill={CHAMP} fontFamily={SERIF} fontStyle="italic" fontSize={L.tfs} textAnchor={a}>de Natal</text>
      <text x={L.x} y={L.user} fill={CHAMP} fontFamily={HAND} fontWeight="500" fontSize={L.ufs} textAnchor={a}>@{username}</text>
      <text x={L.x} y={L.cnt} fill={PAPER} opacity=".72" fontFamily={SANS} fontWeight="600" fontSize={L.cfs} textAnchor={a}>
        {n} {n === 1 ? 'enfeite já pendurado' : 'enfeites já pendurados'} · mensagens secretas
      </text>
      <rect x={cx} y={cy} width={cw} height={ch} rx="12" fill={CHAMP} />
      <text x={cx + cw / 2} y={cy + ch / 2 + L.ctafs * 0.35} fill={INK} fontFamily={SANS} fontWeight="600" fontSize={L.ctafs} textAnchor="middle">Deixar meu enfeite →</text>
      <g transform={`translate(${L.logo[0]} ${L.logo[1]}) scale(${L.logo[2]})`} opacity=".85"><LogoGlyphs color={PAPER} /></g>
    </svg>
  )
}

export async function cardBlob(props: CardProps, format: Fmt): Promise<Blob> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const [w, h] = SIZE[format]
  const fonts = await embeddedFonts()
  return svgToPng(renderToStaticMarkup(<ShareCardSvg {...props} format={format} fonts={fonts} />), w, h)
}
