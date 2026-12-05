import { useId } from 'react'
import type { SVGProps } from 'react'
import type { Envelope, Gift, LightsKey, Ornament, SceneKey, Side, TopperKey, TreeModel } from '../../types'
import { OrnamentArt, starPath } from './ornaments'
import { ENV_H, ENV_SLOTS, ENV_W, EnvelopeArt, boxColor, boxRibbon, layoutEnvelopes } from './envelopes'
import { Gifts, SceneBackdrop, SceneGround } from './scenes'
import { nowMs } from '../../lib/clock'

type Pal = { name: string; g: [string, string, string]; edge: 'scallop' | 'spike' | 'straight'; snow?: boolean; trim?: string; lights: string[]; glow: string }

export const MODELS: Record<TreeModel, Pal> = {
  classica: { name: 'Clássica', g: ['#3fa56a', '#1f7048', '#0f4a30'], edge: 'scallop', lights: ['#ffd36b', '#ff8a7a', '#fff2b8'], glow: '#ffcf6a' },
  nevada: { name: 'Nevada', g: ['#4aa0a8', '#2a727e', '#164a58'], edge: 'spike', snow: true, lights: ['#cfeaff', '#ffffff', '#ffe9a8'], glow: '#bfe3ff' },
  elegante: { name: 'Esmeralda', g: ['#1f8a68', '#0f6149', '#08402f'], edge: 'straight', trim: '#f2c46d', lights: ['#fff1c1', '#f2c46d', '#ffffff'], glow: '#f2c46d' },
  rosa: { name: 'Algodão-doce', g: ['#f2b4cd', '#d77aa0', '#9d4a70'], edge: 'scallop', lights: ['#ffffff', '#ffe0ee', '#fff3b0'], glow: '#ffb8d6' },
  'meia-noite': { name: 'Meia-noite', g: ['#4a68a8', '#2b4580', '#17264d'], edge: 'spike', snow: true, trim: '#cfd8ea', lights: ['#cfe3ff', '#ffffff', '#9fc3ff'], glow: '#9fc3ff' },
  dourada: { name: 'Dourada', g: ['#f6d98a', '#d4a13c', '#94661a'], edge: 'scallop', trim: '#fff3c4', lights: ['#ffffff', '#ffe39a', '#ffb347'], glow: '#ffd36b' },
  violeta: { name: 'Ametista', g: ['#b58be0', '#7d4fb8', '#472a78'], edge: 'scallop', lights: ['#ffe9ff', '#ffd6f5', '#fff3b0'], glow: '#d9a8ff' },
  aurora: { name: 'Aurora', g: ['#5de0c0', '#3a8fd8', '#6a3fc0'], edge: 'straight', trim: '#e8fbff', lights: ['#9dfbe8', '#ffffff', '#d6b8ff'], glow: '#8fe9ff' },
  solar: { name: 'Pôr do sol', g: ['#ffb36b', '#ef5a6f', '#7a2a78'], edge: 'scallop', trim: '#ffe9c4', lights: ['#fff1c1', '#ffd0a8', '#ffffff'], glow: '#ff9a6b' },
}

// shape = formato da lâmpada. As quatro primeiras são bolinhas; as outras mudam o desenho (e o movimento) das luzes.
export type BulbShape = 'bola' | 'vela' | 'estrela' | 'coracao' | 'vagalume'
export const LIGHTS: Record<LightsKey, { name: string; colors: string[]; shape: BulbShape }> = {
  douradas: { name: 'Douradas', colors: ['#ffd36b', '#ffe9a8', '#ffb347'], shape: 'bola' },
  brancas: { name: 'Brancas', colors: ['#ffffff', '#f0f6ff', '#fffbe6'], shape: 'bola' },
  coloridas: { name: 'Coloridas', colors: ['#ff6b6b', '#ffd36b', '#6bd6ff', '#7dff9a'], shape: 'bola' },
  geladas: { name: 'Geladas', colors: ['#cfeaff', '#9fd0ff', '#ffffff'], shape: 'bola' },
  vagalumes: { name: 'Vagalumes', colors: ['#d8ff6a', '#fff59d', '#b8ff9a'], shape: 'vagalume' },
  velinhas: { name: 'Velinhas', colors: ['#ffb347', '#ffd36b', '#ff8a4a'], shape: 'vela' },
  estrelinhas: { name: 'Estrelinhas', colors: ['#fff3b0', '#ffd6f5', '#bfe3ff', '#d9ffd0'], shape: 'estrela' },
  coracoes: { name: 'Corações', colors: ['#ff5d7e', '#ff9fb8', '#ffd0dc', '#ff7aa0'], shape: 'coracao' },
}

// Uma lâmpada centrada em (x, y). `anim` liga o movimento (piscar, tremular, flutuar). Só o miolo: o halo vem antes, em Halo.
const SPARK = 'M0-5.2 1.4-1.4 5.2 0 1.4 1.4 0 5.2-1.4 1.4-5.2 0-1.4-1.4Z'
const HEART = 'M0 4.4C-6.4-.4-4-5.6 0-2.4 4-5.6 6.4-.4 0 4.4Z'
export function Bulb({ shape, x, y, c, i, anim, delay }: { shape: BulbShape; x: number; y: number; c: string; i: number; anim: boolean; delay: string }) {
  const st = { animationDelay: delay }
  if (shape === 'vela') return (
    <g>
      <rect x={x - 1.7} y={y} width="3.4" height="5.4" rx=".9" fill="#fff4dc" stroke="#d9c8a0" strokeWidth=".4" />
      <g className={anim ? 'flick' : undefined} style={st}>
        <path d={`M${x} ${y - 0.6}C${x - 3.4} ${y - 3.2} ${x - 1.8} ${y - 6.4} ${x} ${y - 9}C${x + 1.8} ${y - 6.4} ${x + 3.4} ${y - 3.2} ${x} ${y - 0.6}Z`} fill={c} />
        <path d={`M${x} ${y - 1}C${x - 1.5} ${y - 2.4} ${x - 0.8} ${y - 4.2} ${x} ${y - 5.4}C${x + 0.8} ${y - 4.2} ${x + 1.5} ${y - 2.4} ${x} ${y - 1}Z`} fill="#fffbe6" />
      </g>
    </g>
  )
  if (shape === 'estrela') return (
    <g className={anim ? 'twinkle' : undefined} style={st}>
      <path d={SPARK} transform={`translate(${x} ${y}) rotate(${i % 2 ? 0 : 45})`} fill={c} />
      <circle cx={x} cy={y} r="1.1" fill="#fff" />
    </g>
  )
  if (shape === 'coracao') return (
    <g className={anim ? 'twinkle' : undefined} style={st}>
      <path d={HEART} transform={`translate(${x} ${y - 0.4}) scale(${i % 2 ? 1 : 0.86})`} fill={c} stroke="#ffffff" strokeOpacity=".5" strokeWidth=".5" />
      <ellipse cx={x - 1.8} cy={y - 2} rx="1.1" ry=".7" fill="#fff" opacity=".75" transform={`rotate(-30 ${x - 1.8} ${y - 2})`} />
    </g>
  )
  if (shape === 'vagalume') return (
    <g className={anim ? 'drift' : undefined} style={st}>
      <ellipse cx={x - 2.7} cy={y - 1.8} rx="2.7" ry="1.2" fill="#fff" opacity=".6" transform={`rotate(-28 ${x - 2.7} ${y - 1.8})`} />
      <ellipse cx={x + 2.7} cy={y - 1.8} rx="2.7" ry="1.2" fill="#fff" opacity=".6" transform={`rotate(28 ${x + 2.7} ${y - 1.8})`} />
      <circle cx={x} cy={y} r="2.5" fill={c} /><circle cx={x} cy={y + 0.4} r="1.2" fill="#fff" opacity=".9" />
    </g>
  )
  return <g className={anim ? 'twinkle' : undefined} style={st}><circle cx={x} cy={y} r="2.7" fill={c} /><circle cx={x - 0.7} cy={y - 0.8} r="1" fill="#fff" /></g>
}
// brilho suave atrás da lâmpada
export const bulbHalo = (shape: BulbShape, x: number, y: number, c: string, k: string) =>
  shape === 'vagalume' ? <g key={k}><circle cx={x} cy={y} r="11" fill={c} opacity=".1" /><circle cx={x} cy={y} r="6.5" fill={c} opacity=".24" /></g>
  : shape === 'vela' ? <circle key={k} cx={x} cy={y - 4} r="7.5" fill={c} opacity=".28" />
  : <circle key={k} cx={x} cy={y} r={shape === 'bola' ? 6 : 7} fill={c} opacity=".3" />

export const TOPPERS: { key: TopperKey; name: string }[] = [{ key: 'estrela', name: 'Estrela' }, { key: 'laco', name: 'Laço' }, { key: 'floco', name: 'Floco' },
  { key: 'anjo', name: 'Anjinho' }, { key: 'lua', name: 'Lua' }, { key: 'coroa', name: 'Coroa' },
  { key: 'gorro', name: 'Gorro' }, { key: 'cometa', name: 'Cometa' }, { key: 'passaro', name: 'Passarinho-correio' }]

export function TopperArt({ kind, glow, starFill, animated }: { kind: TopperKey; glow: string; starFill: string; animated?: boolean }) {
  if (kind === 'laco') return (
    <g transform="translate(150 38)">
      <path d="M0 4C-22-14-32 8-8 10ZM0 4C22-14 32 8 8 10Z" fill="#c9172f" stroke="#8f0f22" strokeWidth="1" />
      <path d="M-3 10-10 28M3 10 10 28" stroke="#c9172f" strokeWidth="5" strokeLinecap="round" />
      <circle cy="6" r="5" fill="#a3142f" /><circle cx="-1.5" cy="4.5" r="1.5" fill="#fff" opacity=".5" />
    </g>
  )
  if (kind === 'floco') return (
    <g transform="translate(150 40)" stroke="#eaf6ff" strokeWidth="3" strokeLinecap="round" fill="none">
      {[0, 60, 120].map((a) => <g key={a} transform={`rotate(${a})`}><path d="M0-20V20M-5-14 0-9 5-14M-5 14 0 9 5 14" /></g>)}
      <circle r="3" fill="#fff" stroke="none" />
    </g>
  )
  if (kind === 'anjo') return (
    <g transform="translate(150 38)">
      <ellipse cx="-14" cy="3" rx="12" ry="6" transform="rotate(-25 -14 3)" fill="#fff" opacity=".95" />
      <ellipse cx="14" cy="3" rx="12" ry="6" transform="rotate(25 14 3)" fill="#fff" opacity=".95" />
      <path d="M0 5-8 25H8z" fill="#fdfaf2" stroke="#d9c8a0" />
      <circle cy="-1" r="6" fill="#ffd9b3" /><path d="M-6-3q6-7 12 0z" fill="#e8c36a" />
      <ellipse cy="-11" rx="7" ry="2.4" fill="none" stroke="#f2c46d" strokeWidth="2" />
    </g>
  )
  if (kind === 'lua') return (
    <g transform="translate(150 38)">
      <path d="M6-18A18 18 0 1 0 6 18A14 14 0 1 1 6-18Z" fill="#f6d46f" stroke="#c99414" strokeWidth="1.2" strokeLinejoin="round" />
      <path d={starPath(12, -4, 5, 2.2)} fill="#fff8d6" />
    </g>
  )
  if (kind === 'coroa') return (
    <g transform="translate(150 42)">
      <path d="M-18 12-20-10-9 0 0-14 9 0 20-10 18 12z" fill="#f2c46d" stroke="#c99414" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="-18" y="8" width="36" height="6" rx="2" fill="#e0a82e" stroke="#c99414" />
      <circle cx="-20" cy="-10" r="2.6" fill="#c9172f" /><circle cy="-14" r="3" fill="#c9172f" /><circle cx="20" cy="-10" r="2.6" fill="#c9172f" />
      <circle cx="-8" cy="11" r="1.6" fill="#6fd6ff" /><circle cx="8" cy="11" r="1.6" fill="#7dff9a" />
    </g>
  )
  if (kind === 'gorro') return (   // a árvore de gorro de Papai Noel: cobre a ponta, com a pontinha tombada e o pompom
    <g transform="translate(150 40)">
      <path d="M-15 10C-15-5-8-17 3-21C12-24 21-19 22-10C18-13 14-12 13-7C12-2 14 4 15 10Z" fill="#c9172f" stroke="#8f0f22" strokeWidth="1" strokeLinejoin="round" />
      <path d="M-9 4C-9-4-5-11 1-15" stroke="#ff6b7d" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".55" />
      <circle cx="22" cy="-7" r="5.2" fill="#fff" stroke="#d9d2c4" strokeWidth=".8" />
      <circle cx="20.6" cy="-8.4" r="1.6" fill="#fff" stroke="#ece4d2" strokeWidth=".6" />
      <rect x="-19" y="7" width="38" height="9" rx="4.5" fill="#fff" stroke="#d9d2c4" strokeWidth=".8" />
      <path d="M-13 11.5H13" stroke="#e7dfd0" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="0 4" />
    </g>
  )
  if (kind === 'cometa') return (   // um cometa que desce do céu e pousa na ponta, deixando o rastro para trás
    <g>
      <path d="M150 40C158 30 172 16 192 4C180 18 168 32 156 46Z" fill="#fff3b0" opacity=".16" />
      <path d="M150 40C157 31 168 20 184 10C174 22 164 33 154 44Z" fill="#fff3b0" opacity=".3" />
      <path d="M150 41C156 34 164 26 174 19C167 28 160 36 153 44Z" fill="#fff8d6" opacity=".6" />
      {[[168, 34, 1.3], [178, 24, 1], [163, 22, 1.1], [186, 22, 0.9]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff8d6" className={animated ? 'twinkle' : undefined} style={{ animationDelay: `${-i * 0.6}s` }} />)}
      <g className={animated ? 'pulse' : undefined}><circle cx="150" cy="42" r="12" fill={glow} opacity=".35" /></g>
      <path d="M150 28 153 39 164 42 153 45 150 56 147 45 136 42 147 39Z" fill="#fff8d6" stroke="#d99a1e" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="150" cy="42" r="6.2" fill={starFill} stroke="#d99a1e" strokeWidth="1" />
      <circle cx="148.4" cy="40.2" r="1.8" fill="#fff" opacity=".85" />
    </g>
  )
  if (kind === 'passaro') return (   // cardeal pousado na ponta, levando um envelope no bico (o carteiro do Natal)
    <g transform="translate(150 40)">
      <g className={animated ? 'tail' : undefined}><path d="M10 1 27-4 26 3 11 8Z" fill="#a3142f" stroke="#7a0f22" strokeWidth=".8" strokeLinejoin="round" /></g>
      <path d="M-3 10-3 14M4 10 4 14" stroke="#7a4a2a" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="2" cy="0" rx="13" ry="10" fill="#d71f3a" stroke="#a3142f" strokeWidth=".8" />
      <ellipse cx="-1" cy="4.5" rx="8" ry="5" fill="#ef6379" opacity=".75" />
      <path d="M-3-3Q9-7 14 3Q6 9-4 4Z" fill="#a3142f" />
      <path d="M-9-15 -5-22 -3-14Z" fill="#d71f3a" stroke="#a3142f" strokeWidth=".6" strokeLinejoin="round" />
      <circle cx="-9" cy="-8" r="7.4" fill="#d71f3a" stroke="#a3142f" strokeWidth=".8" />
      <ellipse cx="-13.6" cy="-7" rx="3.2" ry="3" fill="#3a0d14" opacity=".85" />
      <circle cx="-10.4" cy="-9.4" r="1.5" fill="#fff" /><circle cx="-10.7" cy="-9.4" r=".8" fill="#1b0a0d" />
      <path d="M-15-8.6-20.5-6.2-15-4.4Z" fill="#f5a623" stroke="#c77f10" strokeWidth=".5" strokeLinejoin="round" />
      <g transform="rotate(-10 -24 -4)">
        <rect x="-31" y="-9" width="13" height="9" rx="1.2" fill="#fffaf0" stroke="#d9c8a0" strokeWidth=".7" />
        <path d="M-31-9-24.500-3.500-18-9" fill="none" stroke="#d9c8a0" strokeWidth=".7" strokeLinejoin="round" />
        <path d="M-24.500-4.400c-2.200-1.800-3.600-.2-2 .9l2 1.400 2-1.400c1.600-1.100.2-2.700-2-.9Z" fill="#e0475f" />
      </g>
    </g>
  )
  return (
    <>
      <g transform="translate(150 42)">
        <g className={animated ? 'pulse' : undefined}>
          {Array.from({ length: 8 }, (_, i) => <path key={i} d="M0-25V-33" stroke={glow} strokeWidth="2" strokeLinecap="round" opacity=".7" transform={`rotate(${i * 45})`} />)}
        </g>
      </g>
      <path d={starPath(150, 42, 19, 8)} fill={starFill} stroke="#d99a1e" strokeWidth="1.2" strokeLinejoin="round" />
      <path d={starPath(150, 42, 9, 4)} fill="#fff" opacity=".45" />
    </>
  )
}

const TIERS = [{ t: 52, b: 140, w: 58 }, { t: 100, b: 206, w: 84 }, { t: 160, b: 274, w: 108 }, { t: 222, b: 340, w: 132 }]

// Posições dos enfeites (todos os modelos compartilham a mesma geometria).
export const SLOTS: [number, number][] = [
  [150, 104],
  [116, 160], [184, 160],
  [112, 216], [188, 216],
  [86, 272], [150, 272], [214, 272],
  [54, 328], [118, 328], [182, 328], [246, 328],
]
// 12 posições por lado (24 por árvore). Fileiras a 56 unidades; lado a lado, 62 a 76. Cada slot ocupa de y-33 (topo da etiqueta) a y+21 (base do enfeite), então nada se sobrepõe.
export const SIDE_CAP = SLOTS.length

const AURA_SPARKS: [number, number, number][] = [[24, 60, 1], [276, 90, 0.9], [18, 200, 1], [282, 230, 0.8], [40, 330, 0.9], [262, 340, 1], [150, 14, 1.1], [96, 30, 0.8], [210, 40, 0.9]]
const BOX_X = [150, 112, 188, 74, 226]
export const MAX_BOXES = BOX_X.length   // presentes misteriosos que cabem no pé da árvore
export const BOX_COLORS = ['#c9172f', '#2f6fb5', '#1f8a5b', '#8b5fd6', '#e0a82e']
// Posição de cada caixa no pé da árvore: o remetente escolhe o número (0 a 4). Para navegar nas janelas, as caixas seguem a ordem da esquerda para a direita.
export const boxCenterX = (slot: number) => BOX_X[slot] ?? BOX_X[0]
export const orderBoxes = (gifts: Gift[]): Gift[] =>
  gifts.filter((g) => g.kind === 'misterioso').slice(0, MAX_BOXES).sort((a, b) => boxCenterX(a.slot ?? 0) - boxCenterX(b.slot ?? 0))
// Selo do @ de quem enviou o Brilho Mágico (e a etiqueta "✦ brilhos" das memórias): no céu, à esquerda do topo da árvore, dentro do brilho.
// É o único trecho do céu sem nada: fica longe dos fios dos envelopes (x 27 e 273) e antes do topo da árvore (que começa em y 52).
export const GLOW_TAG_X = 42
export const GLOW_TAG_Y = 15
const SPARKLES: [number, number, number][] = [[44, 112, 1], [258, 160, 0.8], [38, 262, 0.9], [264, 304, 0.7]]

const tierPath = (t: number, b: number, w: number, edge: Pal['edge']) => {
  const n = Math.max(3, Math.round(w / 22)), step = (2 * w) / n
  let d = `M150 ${t}Q${150 + w * 0.62} ${t + (b - t) * 0.5} ${150 + w} ${b}`
  for (let i = 0; i < n; i++) {
    const x = 150 + w - step * (i + 1), m = x + step / 2
    d += edge === 'scallop' ? `Q${m} ${b + 15} ${x} ${b}` : edge === 'spike' ? `L${m} ${b + 12}L${x} ${b}` : `L${x} ${b}`
  }
  return d + `Q${150 - w * 0.62} ${t + (b - t) * 0.5} 150 ${t}Z`
}

const snowCap = (t: number, b: number, w: number) => {
  const y = t + (b - t) * 0.45, h = w * 0.45 * 0.97, s = (2 * h) / 3
  let d = `M150 ${t}L${150 + h} ${y}`
  for (let i = 0; i < 3; i++) { const x = 150 + h - s * i; d += `Q${x - s / 2} ${y + 13} ${x - s} ${y}` }
  return d + 'Z'
}

// galhos caídos: dão volume e textura em cada camada
const branches = (t: number, b: number, w: number) =>
  [0.3, 0.55, 0.8].map((k) => {
    const y = t + (b - t) * k, h = w * k * 0.92
    return `M150 ${y - 6}Q${150 - h * 0.5} ${y - 2} ${150 - h} ${y + 10}M150 ${y - 6}Q${150 + h * 0.5} ${y - 2} ${150 + h} ${y + 10}`
  }).join('')

const swag = (t: number, b: number, w: number) => {
  const y0 = t + (b - t) * 0.5, hw = w * 0.46
  return { y0, hw, pts: [0.08, 0.28, 0.5, 0.72, 0.92].map((k) => ({ x: 150 - hw + 2 * hw * k, y: y0 + 52 * (1 - k) * k })) }
}

type Props = { model: TreeModel; ornaments?: Ornament[]; onPick?: (o: Ornament) => void; animated?: boolean; base?: boolean; sealed?: boolean; lights?: LightsKey; topper?: TopperKey; side?: Side; scene?: SceneKey; backdrop?: boolean; tags?: boolean; gifts?: Gift[]; onGift?: (g: Gift) => void; envelopes?: Envelope[]; onEnvelope?: (e: Envelope) => void; envHint?: boolean; envSlots?: { free: number[]; onPick: (n: number) => void }; boxSlots?: { free: number[]; onPick: (n: number) => void }; attached?: boolean; hint?: boolean; giftHint?: boolean; glowStar?: () => void; openedIds?: Set<string>; slots?: { free: number[]; onPick: (n: number) => void } } & SVGProps<SVGSVGElement>

export function Tree({ model, ornaments = [], onPick, animated = true, base = true, sealed = true, lights, topper = 'estrela', side = 'frente', scene = 'neve', backdrop = false, tags = true, slots, gifts, onGift, envelopes, onEnvelope, envHint = false, envSlots, boxSlots, attached = false, hint = false, giftHint = false, glowStar, openedIds, ...svg }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, ''), p = MODELS[model], u = (s: string) => `url(#${id}${s})`
  const tw = animated ? 'twinkle' : undefined
  const lc = lights ? LIGHTS[lights].colors : p.lights, shape: BulbShape = lights ? LIGHTS[lights].shape : 'bola'
  const now = nowMs()
  const glows = (gifts ?? []).filter((g) => g.kind === 'brilho' && (!g.expiresAt || new Date(g.expiresAt).getTime() > now))   // Brilho Mágico ativo
  const boxes = (gifts ?? []).filter((g) => g.kind === 'misterioso').slice(0, 5)                                                // Presentes Misteriosos
  const placed = layoutEnvelopes(envelopes ?? []).filter((e) => e.side === side)   // envelopes desta face da árvore (frente ou verso)
  const sw = TIERS.map((r) => swag(r.t, r.b, r.w))
  const bulbs = sw.flatMap((s, ti) => s.pts.map((b, i) => ({ ...b, k: `${ti}-${i}`, c: lc[(i + ti) % lc.length], d: { animationDelay: `${-((i * 3 + ti) % 5) * 0.55}s` } })))
  return (
    <svg viewBox="0 0 300 400" role="img" aria-label={`Árvore de Natal ${p.name}`} {...svg}>
      <defs>
        <linearGradient id={id + 'g'} x1="0" x2="1"><stop offset="0" stopColor={p.g[0]} /><stop offset=".55" stopColor={p.g[1]} /><stop offset="1" stopColor={p.g[2]} /></linearGradient>
        <linearGradient id={id + 'v'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".32" /></linearGradient>
        <linearGradient id={id + 't'} x1="0" x2="1"><stop offset="0" stopColor="#7a4a2a" /><stop offset="1" stopColor="#3f2414" /></linearGradient>
        <radialGradient id={id + 's'}><stop offset="0" stopColor="#fff8d6" /><stop offset="1" stopColor="#f4b93a" /></radialGradient>
        <radialGradient id={id + 'o'}><stop offset="0" stopColor={p.glow} stopOpacity=".85" /><stop offset="1" stopColor={p.glow} stopOpacity="0" /></radialGradient>
        <radialGradient id={id + 'au'}><stop offset="0" stopColor="#fff3b0" stopOpacity=".5" /><stop offset=".6" stopColor="#f2c46d" stopOpacity=".18" /><stop offset="1" stopColor="#f2c46d" stopOpacity="0" /></radialGradient>
        <radialGradient id={id + 'og'}><stop offset="0" stopColor="#fff" stopOpacity=".4" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      {backdrop && <SceneBackdrop scene={scene} id={id} attached={attached} />}
      <SceneGround scene={scene} />
      {glows.length > 0 && (
        <g pointerEvents="none">
          <ellipse cx="150" cy="205" rx="152" ry="198" fill={u('au')} className={animated ? 'pulse' : undefined} />
          {AURA_SPARKS.map(([x, y, k], i) => (
            <path key={i} d="M0-7 1.8-1.8 7 0 1.8 1.8 0 7-1.8 1.8-7 0-1.8-1.8Z" transform={`translate(${x} ${y}) scale(${k})`} fill="#fff3b0" className={tw} style={{ animationDelay: `${-i * 0.5}s` }} />
          ))}
        </g>
      )}
      <rect x="134" y="334" width="32" height="38" rx="3" fill={u('t')} />
      {[...TIERS].reverse().map((r) => {
        const d = tierPath(r.t, r.b, r.w, p.edge), br = branches(r.t, r.b, r.w)
        return (
          <g key={r.t}>
            <path d={d} transform="translate(0 7)" fill="#000" opacity=".22" />
            <path d={d} fill={u('g')} stroke={p.trim} strokeWidth={p.trim ? 2.4 : 0} strokeLinejoin="round" />
            <path d={d} fill={u('v')} />
            <path d={br} stroke="#000" strokeOpacity=".2" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d={br} transform="translate(0 -2)" stroke="#fff" strokeOpacity=".13" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <path d={`M150 ${r.t}Q${150 - r.w * 0.62} ${(r.t + r.b) / 2} ${150 - r.w} ${r.b}`} stroke="#fff" strokeOpacity=".22" strokeWidth="2" fill="none" strokeLinecap="round" />
            {p.snow && <path d={snowCap(r.t, r.b, r.w)} fill="#f4f9ff" opacity=".96" />}
          </g>
        )
      })}
      {sw.map((s, ti) => (
        <g key={ti} fill="none">
          {p.trim && <path d={`M${150 - s.hw * 1.04} ${s.y0 - 15}Q150 ${s.y0 + 9} ${150 + s.hw * 1.04} ${s.y0 - 15}`} stroke={p.trim} strokeWidth="3.2" strokeDasharray="0 7" strokeLinecap="round" opacity=".95" />}
          <path d={`M${150 - s.hw} ${s.y0}Q150 ${s.y0 + 26} ${150 + s.hw} ${s.y0}`} stroke="#1c1c1c" strokeOpacity=".55" />
        </g>
      ))}
      <g>{bulbs.map((b) => bulbHalo(shape, b.x, b.y, b.c, b.k))}</g>
      {bulbs.map((b, i) => <Bulb key={b.k} shape={shape} x={b.x} y={b.y} c={b.c} i={i} anim={animated} delay={b.d.animationDelay} />)}
      <circle cx="150" cy="44" r="28" fill={u('o')} className={animated ? 'pulse' : undefined} />
      <TopperArt kind={topper} glow={p.glow} starFill={u('s')} animated={animated} />
      {animated && SPARKLES.map(([x, y, k], i) => (
        <path key={i} d="M0-7 1.8-1.8 7 0 1.8 1.8 0 7-1.8 1.8-7 0-1.8-1.8Z" transform={`translate(${x} ${y}) scale(${k})`} fill="#fff8d6" className="twinkle" style={{ animationDelay: `${-i * 0.9}s` }} />
      ))}
      {base && !boxes.length && <Gifts scene={scene} />}   {/* com presentes de verdade no pé da árvore, os enfeites de chão saem para não sobrepor */}
      {glowStar && (() => {
        const label = '✦ brilhos', w = label.length * 4.8 + 10
        return (
          <g transform={`translate(${GLOW_TAG_X} ${GLOW_TAG_Y})`} style={{ cursor: 'pointer' }} role="button" tabIndex={0} aria-label="Ver quem enviou Brilhos Mágicos"
            onClick={glowStar} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); glowStar() } }}>
            <rect width={w} height="14" rx="7" fill="#0a1a33" fillOpacity=".9" stroke="#f2c46d" strokeOpacity=".7" strokeWidth=".8" />
            <text x={w / 2} y="10" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff3b0" fontFamily="Nunito, system-ui, sans-serif">{label}</text>
          </g>
        )
      })()}
      {envSlots?.free.map((n) => {
        const [x, y] = ENV_SLOTS[n], pickIt = () => envSlots.onPick(n)
        return (
          <g key={'es' + n} role="button" tabIndex={0} aria-label={`Posição livre de envelope ${n + 1}`} style={{ cursor: 'pointer' }} onClick={pickIt}
            onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pickIt() } }}>
            <rect x={x - ENV_W / 2 - 3} y={y - ENV_H / 2 - 3} width={ENV_W + 6} height={ENV_H + 6} fill="transparent" />
            <rect x={x - ENV_W / 2} y={y - ENV_H / 2} width={ENV_W} height={ENV_H} rx="3" fill="rgba(255,255,255,.12)" stroke="#f2c46d" strokeWidth="1.500" strokeDasharray="3.500 3.500" className={animated ? 'slot' : undefined} />
            <path d={`M${x - 5} ${y}H${x + 5}M${x} ${y - 5}V${y + 5}`} stroke="#f2c46d" strokeWidth="2" strokeLinecap="round" />
          </g>
        )
      })}
      {placed.length > 0 && (
        <g>
          {[0, 1].map((col) => {
            const last = placed.filter((e) => e.slot % 2 === col).reduce((m, e) => Math.max(m, ENV_SLOTS[e.slot][1]), -1)
            if (last < 0) return null
            const x = ENV_SLOTS[col][0]
            return (   // fitinha fina que prende os envelopes: começa no topo e só desce até o último envelope (sem buracos)
              <g key={col} pointerEvents="none">
                <path d={`M${x} 6V${last}`} stroke="#f5e6c0" strokeOpacity=".5" strokeWidth=".9" strokeLinecap="round" />
                <circle cx={x} cy="5" r="2.200" fill="#f2c46d" stroke="#a9791a" strokeWidth=".6" />
              </g>
            )
          })}
          {placed.map((e) => {
            const [x, y] = ENV_SLOTS[e.slot], act = onEnvelope ? () => onEnvelope(e) : undefined
            const isOpen = !!e.openedAt, invite = !!act && envHint && !isOpen
            return (
              <g key={e.id} transform={`translate(${x - ENV_W / 2} ${y - ENV_H / 2})`} role={act ? 'button' : undefined} tabIndex={act ? 0 : undefined}
                aria-label={`Envelope de ${e.from ? '@' + e.from : 'alguém'}${isOpen ? ' (aberto)' : ''}`} style={{ cursor: act ? 'pointer' : undefined }} onClick={act}
                onKeyDown={act ? (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act() } } : undefined}>
                <rect x="-4" y="-14" width={ENV_W + 8} height={ENV_H + 18} fill="transparent" />
                <g className={animated ? 'env-sway' : undefined} style={{ animationDelay: `${-(e.slot % 6) * 0.8}s` }}>
                  <rect x={ENV_W / 2 - 2} y="-5" width="4" height="7" rx="1.200" fill="#c99a52" stroke="#7a5418" strokeWidth=".5" />
                  <EnvelopeArt color={e.color} opened={isOpen} from={e.from} id={e.id} />
                  {invite && <rect x="-2.500" y="-2.500" width={ENV_W + 5} height={ENV_H + 5} rx="5" fill="none" stroke="#f5d98a" strokeWidth="1.500" className="orn-hint" pointerEvents="none" />}
                </g>
              </g>
            )
          })}
        </g>
      )}
      {boxSlots?.free.map((n) => {
        const x = boxCenterX(n) - 15, pickBox = () => boxSlots.onPick(n)
        return (
          <g key={'bs' + n} role="button" tabIndex={0} aria-label={`Posição livre de presente ${n + 1}`} style={{ cursor: 'pointer' }} onClick={pickBox}
            onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pickBox() } }}>
            <rect x={x - 3} y={351} width={36} height={30} fill="transparent" />
            <rect x={x} y={354} width={30} height={24} rx="2" fill="rgba(255,255,255,.12)" stroke="#f2c46d" strokeWidth="1.500" strokeDasharray="3.500 3.500" className={animated ? 'slot' : undefined} />
            <path d={`M${x + 10} 366H${x + 20}M${x + 15} 361V371`} stroke="#f2c46d" strokeWidth="2" strokeLinecap="round" />
          </g>
        )
      })}
      {boxes.map((g, i) => {
        const act = onGift ? () => onGift(g) : undefined
        const sender = g.from ? `@${g.from}` : '@oculto'
        const shortSender = sender.length > 7 ? `${sender.slice(0, 6)}…` : sender
        const isOpened = !!g.openedAt, color = boxColor(g.color) ?? BOX_COLORS[i % BOX_COLORS.length], ribbon = boxRibbon(g.color)
        return (
          <g key={g.id} transform={`translate(${boxCenterX(g.slot ?? i) - 15} 354)`} style={{ cursor: act ? 'pointer' : undefined }} role={act ? 'button' : undefined} tabIndex={act ? 0 : undefined}
            aria-label={`Presente misterioso de ${g.from ? '@' + g.from : 'alguém'}${isOpened ? ' (aberto)' : ''}`} onClick={act} onKeyDown={act ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act() } } : undefined}>
            {giftHint && !isOpened && (
              <g className={animated ? 'gift-beam' : undefined} pointerEvents="none" aria-hidden="true">
                <polygon points="3,0 27,0 44,-56 -14,-56" fill="#fff3b0" fillOpacity=".2" />
                <polygon points="9,0 21,0 28,-44 2,-44" fill="#fff3b0" fillOpacity=".38" />
              </g>
            )}
            {isOpened ? (
              <>
                <polygon points="2,6 28,6 25,-10 5,-10" fill={color} stroke="#fff" strokeOpacity=".35" />
                <polygon points="12,6 18,6 17.4,-10 12.6,-10" fill={ribbon} />
                <rect y="7" width="30" height="17" rx="2" fill={color} stroke="#fff" strokeOpacity=".35" />
                <rect x="12" y="7" width="6" height="17" fill={ribbon} />
                <rect x="1.5" y="5" width="27" height="5" rx="1.5" fill="#1b1209" />
                <rect x="4" y="6.2" width="22" height="1.6" rx=".8" fill="#fff3b0" opacity=".85" />
              </>
            ) : (
              <>
                <rect width="30" height="24" rx="2" fill={color} stroke="#fff" strokeOpacity=".35" />
                <rect x="12" width="6" height="24" fill={ribbon} /><rect y="9" width="30" height="5" fill={ribbon} opacity=".9" />
              </>
            )}
            <g transform={`translate(15 ${isOpened ? 15 : 12})`}>
              <rect x="-13.5" y="-4.5" width="27" height="9" rx="3" fill="#0a1a33" fillOpacity=".82" stroke="#f2c46d" strokeOpacity=".65" strokeWidth=".5" />
              <text x="0" y="1.8" textAnchor="middle" fontSize="5.2" fontWeight="700" fill="#fff3b0" fontFamily="Nunito, system-ui, sans-serif">{shortSender}</text>
            </g>
            {!isOpened && <path d="M15 0c-7-8-13-1-6 0zM15 0c7-8 13-1 6 0z" fill="none" stroke={ribbon} strokeWidth="2" />}
          </g>
        )
      })}
      {tags && glows.slice(0, 1).map((g) => {   // só existe um Brilho Mágico ativo por vez em cada árvore
        const label = `✦ ${g.from ? '@' + g.from : 'oculto'}`, w = label.length * 4.8 + 10
        return (
          <g key={g.id} transform={`translate(${GLOW_TAG_X} ${GLOW_TAG_Y})`} style={{ cursor: onGift ? 'pointer' : undefined }} onClick={onGift ? () => onGift(g) : undefined}>
            <rect width={w} height="14" rx="7" fill="#0a1a33" fillOpacity=".9" stroke="#f2c46d" strokeOpacity=".7" strokeWidth=".8" />
            <text x={w / 2} y="10" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff3b0" fontFamily="Nunito, system-ui, sans-serif">{label}</text>
          </g>
        )
      })}
      {slots?.free.map((n) => {
        const [x, y] = SLOTS[n], pickSlot = () => slots.onPick(n)
        return (
          <g key={'s' + n} role="button" tabIndex={0} aria-label={`Posição livre ${n + 1}`} style={{ cursor: 'pointer' }} onClick={pickSlot}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickSlot() } }}>
            <circle cx={x} cy={y} r="27" fill="transparent" />
            <circle cx={x} cy={y} r="17" fill="rgba(255,255,255,.12)" stroke="#f2c46d" strokeWidth="1.6" strokeDasharray="3.5 3.5" className={animated ? 'slot' : undefined} />
            <path d={`M${x - 5} ${y}H${x + 5}M${x} ${y - 5}V${y + 5}`} stroke="#f2c46d" strokeWidth="2" strokeLinecap="round" />
          </g>
        )
      })}
      {ornaments.filter((o) => o.side === side).map((o) => {
        const [x, y] = SLOTS[o.slot] ?? SLOTS[0], s = 0.95
        const label = o.from ? `@${o.from.length > 12 ? o.from.slice(0, 11) + '…' : o.from}` : 'oculto', w = label.length * 4.8 + 9
        const act = onPick ? () => onPick(o) : undefined
        const isOpen = !!openedIds?.has(o.id)   // carta já aberta: sem lacre nem brilho de convite
        return (
          <g key={o.id}>
            <circle cx={x} cy={y} r="25" fill={u('og')} />
            {act && hint && !isOpen && <circle cx={x} cy={y} r="27" fill="none" stroke="#f5d98a" strokeWidth="1.6" className="orn-hint" pointerEvents="none" />}
            <g transform={`translate(${x - 20 * s} ${y - 26 * s}) scale(${s})`}>
              <g
                className={[animated ? 'sway' : '', act && hint ? 'orn-btn' : ''].join(' ').trim() || undefined}
                style={{ animationDelay: `${-(o.slot % 7) * 0.6}s`, cursor: act ? 'pointer' : undefined }}
                role={act ? 'button' : undefined}
                tabIndex={act ? 0 : undefined}
                aria-label={act ? `Enfeite de @${o.from}` : undefined}
                onClick={act}
                onKeyDown={act ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act() } } : undefined}
              >
                <OrnamentArt type={o.type} />
                {sealed && !isOpen && (
                  <g transform="translate(29 36)">
                    <circle r="4.8" fill="#a3142f" stroke="#f5d98a" strokeWidth=".9" />
                    <path d="M-2.3-1.2 0 .9 2.3-1.2" stroke="#fff" strokeWidth=".9" fill="none" strokeLinecap="round" />
                  </g>
                )}
              </g>
            </g>
            {tags && (
              <g transform={`translate(${x} ${y - 26 * s - 2})`} onClick={act} style={{ cursor: act ? 'pointer' : undefined }}>
                <rect x={-w / 2} y="-7" width={w} height="14" rx="7" fill="#0a1a33" fillOpacity=".9" stroke="#f2c46d" strokeOpacity=".6" strokeWidth=".8" />
                <text textAnchor="middle" y="3.2" fontSize="8.6" fontWeight="700" fill="#fbf3e4" fontFamily="Nunito, system-ui, sans-serif">{label}</text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}
