import type { ReactNode } from 'react'
import type { SceneKey } from '../../types'
import { starPath } from './ornaments'

type Scene = { name: string; bg: [string, string]; gifts: [string, string, string, string, string, string] }

// Cada cenário muda o fundo, o chão (base da árvore) e os presentes. Escolhido uma única vez, junto com a árvore.
export const SCENES: Record<SceneKey, Scene> = {
  neve: { name: 'Noite de neve', bg: ['#173f75', '#08162e'], gifts: ['#c9172f', '#f2c46d', '#2f6fb5', '#ffffff', '#f2c46d', '#c9172f'] },
  lareira: { name: 'Sala aconchegante', bg: ['#5a2420', '#240d10'], gifts: ['#1f6b3f', '#f2c46d', '#c9172f', '#fff3d6', '#8a5a2b', '#f2c46d'] },
  floresta: { name: 'Floresta nevada', bg: ['#14524c', '#071f21'], gifts: ['#7a1f2b', '#e8d9b0', '#2e5d4a', '#f2c46d', '#e8d9b0', '#7a1f2b'] },
  aurora: { name: 'Aurora boreal', bg: ['#0b1d44', '#050c1f'], gifts: ['#2fc2a5', '#ffffff', '#8b5fd6', '#ffd6f5', '#ffffff', '#2fc2a5'] },
  praia: { name: 'Natal na praia', bg: ['#6a4fb8', '#ff8a6b'], gifts: ['#ff7a59', '#fff3c4', '#1fa6b8', '#ffffff', '#ffd24a', '#ff7a59'] },
  doces: { name: 'Mundo de doces', bg: ['#ffc7de', '#ff9ec4'], gifts: ['#ff5d93', '#ffffff', '#5fd3b5', '#ff5d93', '#ffffff', '#8b5fd6'] },
  vila: { name: 'Vila iluminada', bg: ['#2a2f6b', '#10122e'], gifts: ['#c9172f', '#f2c46d', '#2f6fb5', '#ffffff', '#f2c46d', '#1f8a5b'] },
  espaco: { name: 'Natal no espaço', bg: ['#1a0f3d', '#04030f'], gifts: ['#7b6cff', '#5df2c0', '#ff7ad9', '#ffffff', '#ffd36b', '#7b6cff'] },
  lanternas: { name: 'Noite das lanternas', bg: ['#0d2b3e', '#d98a3d'], gifts: ['#c9172f', '#ffd36b', '#1fa6b8', '#fff3c4', '#ffd36b', '#8b5fd6'] },
}

const dots = (n: number) => Array.from({ length: n }, (_, i) => ({ x: (i * 97 + 13) % 300, y: (i * 53 + 7) % 260, r: 0.8 + (i % 3) * 0.6 }))
const pine = (x: number, y: number, k: number, c: string) => (
  <path key={`${x}-${y}`} d={`M${x} ${y - 70 * k}L${x - 22 * k} ${y - 30 * k}H${x - 12 * k}L${x - 30 * k} ${y}H${x + 30 * k}L${x + 12 * k} ${y - 30 * k}H${x + 22 * k}Z`} fill={c} />
)
const stars = (n: number, o = 0.55) => dots(n).map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="#fff" opacity={o} />)

function decor(scene: SceneKey, id: string): ReactNode {
  switch (scene) {
    case 'lareira': return (
      <>
        <circle cx="30" cy="390" r="170" fill="#ff8a2a" opacity=".28" /><circle cx="30" cy="390" r="100" fill="#ffb34a" opacity=".25" />
        <path d="M-10 26Q75 62 160 26Q245 62 310 26" stroke="#2e6b3f" strokeWidth="7" fill="none" />
        <path d="M-10 26Q75 62 160 26Q245 62 310 26" stroke="#d7263d" strokeWidth="5" strokeDasharray="0 16" strokeLinecap="round" fill="none" />
        <rect x="222" y="70" width="58" height="84" rx="4" fill="#102a52" stroke="#3a1f10" strokeWidth="5" />
        <path d="M251 70V154M222 112H280" stroke="#3a1f10" strokeWidth="3" />
        {[[232, 84], [262, 96], [240, 130], [268, 138]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.6" fill="#fff" opacity=".8" />)}
      </>
    )
    case 'floresta': return (
      <>
        {stars(18, 0.5)}
        <circle cx="238" cy="62" r="30" fill="#fff8d6" opacity=".18" /><circle cx="238" cy="62" r="16" fill="#fff8d6" opacity=".9" />
        {[15, 70, 115, 185, 230, 285].map((x) => pine(x, 330, 0.9, '#0e3c3a'))}
        {[30, 95, 205, 270].map((x) => pine(x, 372, 1.1, '#082726'))}
      </>
    )
    case 'aurora': return (
      <>
        {stars(30)}
        {[[44, 0.2], [26, 0.3], [10, 0.5]].map(([w, o]) => <path key={w} d="M-10 130C50 40 120 170 190 90S280 90 310 50" stroke={`url(#${id}rb)`} strokeWidth={w} fill="none" opacity={o} strokeLinecap="round" />)}
        <path d="M0 340Q80 310 150 336T300 326V400H0Z" fill="#0f2f5a" />
      </>
    )
    case 'praia': return (
      <>
        <circle cx="70" cy="292" r="44" fill="#ffe08a" opacity=".95" />
        <rect y="300" width="300" height="100" fill="#1b5f9a" />
        <path d="M45 304H95M52 314H88M58 324H82" stroke="#ffe08a" strokeWidth="3" opacity=".6" />
        {[0, 1, 2, 3].map((i) => <path key={i} d={`M${30 + i * 60} ${316 + i * 10}q15-6 30 0t30 0`} stroke="#8fd0f0" strokeWidth="2" fill="none" opacity=".6" />)}
        <path d="M268 400Q258 350 270 296" stroke="#2a1f3d" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M270 296q-28-22-54-2M270 296q-6-34-30-40M270 296q22-26 46-14M270 296q8-30 32-30" stroke="#24304f" strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    )
    case 'doces': return (
      <>
        {dots(34).map((d, i) => <circle key={i} cx={d.x} cy={d.y * 1.4} r={d.r * 2.2} fill="#fff" opacity=".45" />)}
        {[0, 1].map((k) => (
          <g key={k} transform={k ? 'translate(300 0) scale(-1 1)' : undefined}>
            <path d="M26 190V120a13 13 0 0 1 26 0" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" />
            <path d="M26 190V120a13 13 0 0 1 26 0" stroke="#ff4d7e" strokeWidth="9" strokeDasharray="6 7" fill="none" />
          </g>
        ))}
        <path d="M262 268V318" stroke="#fff" strokeWidth="3" /><circle cx="262" cy="250" r="16" fill="#ff9ec4" stroke="#8b5fd6" strokeWidth="5" /><circle cx="262" cy="250" r="6" fill="#fff" />
        <path d="M0 340Q70 310 140 336T300 326V400H0Z" fill="#ffd9ea" />
      </>
    )
    case 'vila': return (
      <>
        {stars(24, 0.5)}
        <circle cx="62" cy="64" r="34" fill="#fff3c8" opacity=".14" /><circle cx="62" cy="64" r="20" fill="#fff3c8" opacity=".92" /><circle cx="68" cy="58" r="20" fill="#2a2f6b" opacity=".16" />
        <path d="M0 304Q70 268 140 296T300 286V400H0Z" fill="#1a2150" />
        {[[2, 292, 38, 34], [4, 336, 30, 26], [260, 286, 38, 36], [266, 334, 30, 28]].map(([x, y, w, h], i) => (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} fill="#3a2a52" />
            <path d={`M${x - 4} ${y}L${x + w / 2} ${y - 17}L${x + w + 4} ${y}Z`} fill="#c9172f" /><path d={`M${x - 4} ${y}L${x + w / 2} ${y - 17}L${x + w + 4} ${y}Q${x + w / 2} ${y - 7} ${x - 4} ${y}Z`} fill="#fff" />
            <rect x={x + w * 0.2} y={y + 9} width="7" height="8" rx="1" fill="#ffd36b" /><rect x={x + w * 0.6} y={y + 9} width="7" height="8" rx="1" fill="#ffd36b" />
            <circle cx={x + w * 0.2 + 3.5} cy={y + 13} r="9" fill="#ffd36b" opacity=".15" />
          </g>
        ))}
        <rect x="284" y="270" width="5" height="16" fill="#3a2a52" /><circle cx="287" cy="264" r="3" fill="#fff" opacity=".3" /><circle cx="290" cy="256" r="4" fill="#fff" opacity=".2" />
        <path d="M0 346Q80 326 150 344T300 336V400H0Z" fill="#2a3570" />
      </>
    )
    case 'espaco': return (
      <>
        {stars(46, 0.75)}
        <ellipse cx="232" cy="88" rx="44" ry="9" transform="rotate(-18 232 88)" fill="none" stroke="#ffd9a8" strokeWidth="3" opacity=".55" />
        <circle cx="232" cy="88" r="25" fill="#ff9a6b" /><path d="M208 80Q232 90 256 78M209 96Q232 104 255 94" stroke="#ffd0a8" strokeWidth="4" opacity=".55" fill="none" />
        <circle cx="44" cy="168" r="13" fill="#5fb0ff" /><path d="M34 164Q44 170 54 162" stroke="#c9ecff" strokeWidth="3" opacity=".6" fill="none" /><circle cx="39" cy="163" r="4" fill="#fff" opacity=".35" />
        <path d="M280 20L236 52" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".5" /><circle cx="236" cy="52" r="2.4" fill="#fff" />
        <path d="M0 338Q60 316 130 334T300 322V400H0Z" fill="#3a3560" />
        {[[40, 372, 18], [110, 384, 12], [252, 376, 16], [200, 390, 10]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.32} fill="#2a2548" />)}
        <g transform="translate(30 296) rotate(-14)"><path d="M0-16Q7-6 6 10H-6Q-7-6 0-16Z" fill="#f5f5ff" /><circle cy="-2" r="3" fill="#5fb0ff" /><path d="M-6 6-12 14H-6zM6 6 12 14H6z" fill="#ff5d6c" /><path d="M-3 10H3L0 18Z" fill="#ffb347" /></g>
      </>
    )
    case 'lanternas': return (
      <>
        {stars(14, 0.45)}
        <path d="M0 300L50 248L96 294L168 232L240 292L300 256V400H0Z" fill="#103a52" opacity=".85" />
        <path d="M0 330Q70 312 150 328T300 318V400H0Z" fill="#0a2236" />
        {[[40, 62, 1], [252, 44, 1.1], [74, 150, 0.8], [236, 132, 0.9], [22, 232, 1], [280, 214, 0.85], [112, 36, 0.7], [196, 80, 0.7]].map(([x, y, k], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
            <circle r="24" fill="#ffb347" opacity=".2" /><circle r="13" fill="#ffc861" opacity=".3" />
            <path d="M-8-10Q-11 0-8 11H8Q11 0 8-10Z" fill="#ffd36b" stroke="#ff9a3d" strokeWidth="1" />
            <rect x="-8" y="-12" width="16" height="3.200" rx="1" fill="#7a3b12" /><rect x="-7" y="10" width="14" height="3.200" rx="1" fill="#7a3b12" />
            <path d="M0-9V10" stroke="#ff9a3d" strokeWidth=".8" opacity=".7" />
          </g>
        ))}
        {[[60, 352], [236, 358], [150, 366]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="14" ry="2.600" fill="#ffc861" opacity=".4" />)}
      </>
    )
    default: return (
      <>
        {stars(26)}
        <path d="M0 330Q60 296 120 322T240 316T300 320V400H0Z" fill="#1d4278" /><path d="M0 350Q80 326 150 348T300 340V400H0Z" fill="#26508c" />
      </>
    )
  }
}

// attached = a base do cenário é reta, porque o chão das decorações (SceneFloor) continua logo abaixo
const TOP_ROUND = 'M0 400V18Q0 0 18 0H282Q300 0 300 18V400Z'
export function SceneBackdrop({ scene, id, attached = false }: { scene: SceneKey; id: string; attached?: boolean }) {
  const s = SCENES[scene]
  return (
    <g>
      <defs>
        <linearGradient id={id + 'bg'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.bg[0]} /><stop offset="1" stopColor={s.bg[1]} /></linearGradient>
        <linearGradient id={id + 'rb'} x1="0" x2="1"><stop offset="0" stopColor="#5df2c0" /><stop offset=".55" stopColor="#7b6cff" /><stop offset="1" stopColor="#ff7ad9" /></linearGradient>
        <clipPath id={id + 'cp'}>{attached ? <path d={TOP_ROUND} /> : <rect width="300" height="400" rx="18" />}</clipPath>
      </defs>
      <g clipPath={`url(#${id}cp)`}>
        <rect width="300" height="400" fill={`url(#${id}bg)`} />
        {decor(scene, id)}
      </g>
      {attached ? <path d="M0 400V18Q0 0 18 0H282Q300 0 300 18V400" fill="none" stroke="rgba(255,255,255,.14)" /> : <rect width="300" height="400" rx="18" fill="none" stroke="rgba(255,255,255,.14)" />}
    </g>
  )
}

const E = (a: string, b: string) => (<><ellipse cx="150" cy="374" rx="144" ry="16" fill={a} /><ellipse cx="150" cy="371" rx="134" ry="12" fill={b} /></>)

export function SceneGround({ scene }: { scene: SceneKey }) {
  switch (scene) {
    case 'lareira': return (<>{E('#f2e2c4', '#9b2335')}<ellipse cx="150" cy="372" rx="116" ry="9" fill="none" stroke="#f2c46d" strokeWidth="1.5" strokeDasharray="2 5" /></>)
    case 'praia': return (<>{E('#c99a55', '#f3d9a0')}<path d={starPath(40, 376, 6, 2.6)} fill="#ff7a59" /><path d={starPath(262, 378, 5, 2.2)} fill="#ff9e7a" /></>)
    case 'doces': return (<>{E('#f08cb5', '#ffe7f0')}{[40, 80, 120, 180, 220, 260].map((x, i) => <circle key={x} cx={x} cy={371 + (i % 2 ? 2 : -2)} r="2" fill="#ff5d93" />)}</>)
    case 'vila': return (<>{E('#8d8777', '#cfc9b8')}{[48, 84, 124, 176, 216, 252].map((x, i) => <ellipse key={x} cx={x} cy={371 + (i % 2 ? 2 : -2)} rx="6" ry="2.200" fill="#a79f8c" />)}</>)
    case 'espaco': return (<>{E('#6b6aa0', '#c9c9ec')}{[60, 110, 190, 240].map((x, i) => <ellipse key={x} cx={x} cy={371 + (i % 2 ? 2 : -1)} rx="7" ry="2" fill="#a2a2d4" />)}</>)
    case 'lanternas': return (<>{E('#6b4423', '#b98550')}<path d="M40 371H260M60 367H240M60 375H240" stroke="#7a5230" strokeWidth=".8" opacity=".7" /></>)
    case 'aurora': return E('#7fc4da', '#e6fbff')
    case 'floresta': return E('#a9c6cc', '#eef7f6')
    default: return E('#b9cde2', '#f2f8ff')
  }
}

export function Gifts({ scene }: { scene: SceneKey }) {
  const [b1, r1, b2, r2, b3, r3] = SCENES[scene].gifts
  return (
    <g>
      <rect x="56" y="348" width="38" height="26" rx="2" fill={b1} /><rect x="72" y="348" width="6" height="26" fill={r1} /><rect x="56" y="358" width="38" height="5" fill={r1} opacity=".9" />
      <path d="M75 348c-7-8-13-1-6 0zM75 348c7-8 13-1 6 0z" fill="none" stroke={r1} strokeWidth="2" />
      <rect x="196" y="354" width="30" height="20" rx="2" fill={b2} /><rect x="208" y="354" width="6" height="20" fill={r2} opacity=".9" />
      <rect x="226" y="360" width="22" height="14" rx="2" fill={b3} /><rect x="235" y="360" width="4" height="14" fill={r3} />
    </g>
  )
}
