import { useId } from 'react'
import type { ReactNode, SVGProps } from 'react'
import type { Decor, SceneKey } from '../../types'
import { starPath } from './ornaments'

// ---------------------------------------------------------------------------------------------------------------------------
// DECORAÇÕES do cenário: itens de Natal que o dono posiciona no CHÃO, logo abaixo da árvore.
// O chão é uma faixa própria (300 x 100). A árvore, os enfeites, os presentes, o brilho e os envelopes ficam todos na parte de
// cima, então uma decoração NUNCA divide espaço com eles. Entre as decorações não pode haver sobreposição (regras abaixo).
// As medidas (w, h) e as regras (MAX_DECOR, margem, folga) são as mesmas do banco: supabase/migrations/20261208000000_decoracoes.sql.
// Posição de cada item = (x, y) = centro dos "pés" do item, em unidades do chão (x 0..300, y 0..100).
// ---------------------------------------------------------------------------------------------------------------------------
export const FLOOR_W = 300
export const FLOOR_H = 100
export const MAX_DECOR = 10      // quantos itens cabem no cenário
const MARGIN = 2                 // folga até a borda do chão
const GAP = 2                    // folga mínima entre dois itens

const OL = { stroke: '#2b1d3a', strokeOpacity: 0.55, strokeWidth: 0.8, strokeLinejoin: 'round' as const }

// event = a que evento a decoração pertence (aba/subcategoria na loja e nos itens). 'geral' = vale para qualquer evento.
export type DecorEvent = 'natal' | 'geral'
export const DECOR_EVENTS: { key: DecorEvent; name: string }[] = [{ key: 'natal', name: 'Natal' }, { key: 'geral', name: 'Todos os eventos' }]   // evento novo: acrescente aqui
export type DecorDef = { key: string; name: string; w: number; h: number; art: ReactNode; event?: DecorEvent }
export const decorEvent = (key: string): DecorEvent => DECOR.find((d) => d.key === key)?.event ?? 'natal'

// ---------- desenhos (origem no canto superior esquerdo da caixa w x h; os pés ficam na base) ----------
const gato = (
  <>
    <path d="M27 29C35 28 35 17 30 18" fill="none" stroke="#2b1d3a" strokeOpacity=".55" strokeWidth="5.200" strokeLinecap="round" />
    <path d="M27 29C35 28 35 17 30 18" fill="none" stroke="#e08a30" strokeWidth="3.800" strokeLinecap="round" />
    <ellipse cx="16" cy="23" rx="10" ry="8.500" fill="#f0a04b" {...OL} />
    <ellipse cx="10.500" cy="30" rx="3.600" ry="2" fill="#fff3e0" {...OL} /><ellipse cx="21.500" cy="30" rx="3.600" ry="2" fill="#fff3e0" {...OL} />
    <path d="M9 10 8.500 3.500 14.500 6.500Z" fill="#f0a04b" {...OL} /><path d="M23 10 23.500 3.500 17.500 6.500Z" fill="#f0a04b" {...OL} />
    <circle cx="16" cy="13.500" r="8" fill="#f0a04b" {...OL} />
    <path d="M9.500 9Q12 1.500 21.500 3.500Q25 4.200 24 9Z" fill="#d7263d" {...OL} />
    <rect x="8.500" y="7.800" width="16" height="3.400" rx="1.700" fill="#fff" {...OL} /><circle cx="23.500" cy="3.200" r="2.300" fill="#fff" {...OL} />
    <circle cx="12.800" cy="14.500" r="1.200" fill="#2b1d3a" /><circle cx="19.200" cy="14.500" r="1.200" fill="#2b1d3a" />
    <path d="M15 16.600h2l-1 1.200Z" fill="#e8708a" />
    <path d="M10 17 6 16.300M10 18 6.200 19M22 17l4-.7M22 18l3.800 1" stroke="#fff" strokeOpacity=".8" strokeWidth=".6" />
  </>
)
const rena = (
  <>
    {[12, 17.500, 27, 32.500].map((x) => <rect key={x} x={x} y="34" width="3.600" height="9.400" rx="1.600" fill="#7a5230" {...OL} />)}
    <path d="M10 27Q5.500 25 7 20" stroke="#a87444" strokeWidth="3.400" strokeLinecap="round" fill="none" />
    <ellipse cx="22" cy="29" rx="13" ry="8.500" fill="#a87444" {...OL} />
    <path d="M29 24 33 14 40 16 36 28Z" fill="#a87444" {...OL} />
    <ellipse cx="35" cy="14" rx="7" ry="6" fill="#b98350" {...OL} />
    <ellipse cx="29.500" cy="10" rx="2" ry="3.200" transform="rotate(-30 29.500 10)" fill="#b98350" {...OL} />
    <path d="M32 9 29.500 2M29.800 3.800 26.500 5M31 6.500 27 6.800M38 8.500 40.500 1.500M40 3 43 4.500M38.800 5.800 42.500 6.800" stroke="#5b3a1c" strokeWidth="1.800" strokeLinecap="round" fill="none" />
    <circle cx="36.500" cy="12" r="1" fill="#2b1d3a" />
    <circle cx="41" cy="16" r="2.600" fill="#e8283d" {...OL} /><circle cx="40.200" cy="15.200" r=".8" fill="#fff" opacity=".8" />
    <path d="M27.500 21.500Q32 27 38 20.500L39 24.500Q32.500 31 26.500 25.500Z" fill="#c9172f" {...OL} />
  </>
)
const papainoel = (
  <>
    <rect x="9" y="40" width="8.500" height="5.600" rx="2" fill="#2b2b3a" /><rect x="20.500" y="40" width="8.500" height="5.600" rx="2" fill="#2b2b3a" />
    <ellipse cx="6.800" cy="31" rx="3.600" ry="8" transform="rotate(8 6.800 31)" fill="#d7263d" {...OL} /><ellipse cx="31.200" cy="31" rx="3.600" ry="8" transform="rotate(-8 31.200 31)" fill="#d7263d" {...OL} />
    <path d="M7 41Q5.500 25 12 21H26Q32.500 25 31 41Z" fill="#d7263d" {...OL} />
    <rect x="6.500" y="38" width="25" height="4" rx="2" fill="#fff" {...OL} />
    <rect x="7" y="30" width="24" height="4" fill="#2b2b3a" /><rect x="16" y="29.400" width="6" height="5.200" rx="1" fill="#f2c46d" {...OL} />
    <circle cx="5.500" cy="37.500" r="3" fill="#fff" {...OL} /><circle cx="32.500" cy="37.500" r="3" fill="#fff" {...OL} />
    <circle cx="19" cy="14" r="7.500" fill="#ffd9b3" {...OL} />
    <path d="M11.500 14Q11 27 19 28.500Q27 27 26.500 14Q19 19.500 11.500 14Z" fill="#fff" {...OL} />
    <path d="M14 15.500Q19 13 24 15.500Q19 18.500 14 15.500Z" fill="#fff" {...OL} />
    <circle cx="16" cy="11.800" r="1" fill="#2b1d3a" /><circle cx="22" cy="11.800" r="1" fill="#2b1d3a" /><circle cx="19" cy="14" r="1.600" fill="#f0a08c" />
    <path d="M11 10Q13 3 22 3Q28 5 27.500 10Z" fill="#d7263d" {...OL} />
    <rect x="10" y="8.200" width="18" height="4" rx="2" fill="#fff" {...OL} /><circle cx="24" cy="3.600" r="2.700" fill="#fff" {...OL} />
  </>
)
const boneco = (
  <>
    <circle cx="16" cy="31" r="10.500" fill="#fff" {...OL} />
    <path d="M9 20 2.500 15.500M23 20 29.500 14" stroke="#6b4423" strokeWidth="1.600" strokeLinecap="round" />
    <circle cx="16" cy="18.500" r="8" fill="#fff" {...OL} />
    <circle cx="16" cy="10.500" r="6.500" fill="#fff" {...OL} />
    <rect x="11" y="1.500" width="10" height="5.500" rx="1" fill="#2b2b3a" /><rect x="8.500" y="6.400" width="15" height="2.200" rx="1.100" fill="#2b2b3a" /><rect x="11" y="4.600" width="10" height="1.600" fill="#d7263d" />
    <circle cx="14" cy="10.500" r=".9" fill="#2b1d3a" /><circle cx="18" cy="10.500" r=".9" fill="#2b1d3a" />
    <path d="M16 11.800 24 13 16 14Z" fill="#ff8a2a" {...OL} />
    <path d="M8.800 16Q16 21.500 23.200 16L23.600 19.500Q16 25 8.400 19.500Z" fill="#c9172f" {...OL} />
    {[24.500, 29.500, 34.500].map((y) => <circle key={y} cx="16" cy={y} r="1.200" fill="#2b1d3a" />)}
  </>
)
const pinguim = (
  <>
    <ellipse cx="9" cy="34.400" rx="4" ry="1.800" fill="#ff9e2c" {...OL} /><ellipse cx="19" cy="34.400" rx="4" ry="1.800" fill="#ff9e2c" {...OL} />
    <path d="M4.200 18Q0.800 24 3.800 30M23.800 18Q27.200 24 24.200 30" stroke="#22314a" strokeWidth="3.400" strokeLinecap="round" fill="none" />
    <ellipse cx="14" cy="21" rx="10.500" ry="14" fill="#22314a" {...OL} />
    <ellipse cx="14" cy="24.500" rx="6.600" ry="9.500" fill="#fff" />
    <circle cx="11" cy="14" r="2.100" fill="#fff" /><circle cx="17" cy="14" r="2.100" fill="#fff" /><circle cx="11.300" cy="14.200" r="1" fill="#2b1d3a" /><circle cx="16.700" cy="14.200" r="1" fill="#2b1d3a" />
    <path d="M12 16.500H16L14 19.500Z" fill="#ff9e2c" {...OL} />
    <path d="M5.500 21Q14 26 22.500 21L22.500 24.500Q14 29.500 5.500 24.500Z" fill="#c9172f" {...OL} />
    <path d="M7.500 9Q9 3 15 3Q20 4.500 20.500 9Z" fill="#d7263d" {...OL} /><rect x="6.500" y="7.800" width="15" height="3" rx="1.500" fill="#fff" {...OL} /><circle cx="19.500" cy="3.600" r="2.200" fill="#fff" {...OL} />
  </>
)
const urso = (
  <>
    <ellipse cx="14" cy="32" rx="5.200" ry="2.400" fill="#f6f9fc" {...OL} /><ellipse cx="28" cy="32" rx="5.200" ry="2.400" fill="#f6f9fc" {...OL} />
    <ellipse cx="9" cy="26" rx="3.400" ry="5" fill="#f6f9fc" {...OL} /><ellipse cx="33" cy="26" rx="3.400" ry="5" fill="#f6f9fc" {...OL} />
    <ellipse cx="21" cy="23" rx="13" ry="10" fill="#f6f9fc" {...OL} />
    <circle cx="13.500" cy="5" r="3.600" fill="#f6f9fc" {...OL} /><circle cx="28.500" cy="5" r="3.600" fill="#f6f9fc" {...OL} /><circle cx="13.500" cy="5.300" r="1.800" fill="#f3c3d2" /><circle cx="28.500" cy="5.300" r="1.800" fill="#f3c3d2" />
    <circle cx="21" cy="12.500" r="9" fill="#f6f9fc" {...OL} />
    <ellipse cx="21" cy="15.500" rx="4.800" ry="3.600" fill="#e3eaf3" /><ellipse cx="21" cy="14" rx="1.900" ry="1.300" fill="#2b1d3a" />
    <path d="M21 15.300v2M18.400 18Q21 19.500 23.600 18" stroke="#2b1d3a" strokeWidth=".8" fill="none" strokeLinecap="round" />
    <circle cx="16.500" cy="10.800" r="1.100" fill="#2b1d3a" /><circle cx="25.500" cy="10.800" r="1.100" fill="#2b1d3a" />
    <path d="M11.500 20Q21 26 30.500 20L31 24Q21 30.500 11 24Z" fill="#2fae78" {...OL} />
    <path d="M15 22.500 14.700 25.800M20 24.600V28M25 24.400 25.400 27.700" stroke="#fff" strokeWidth="1.500" />
  </>
)
const elfo = (
  <>
    <rect x="7.400" y="31" width="3.400" height="9" fill="#fff" {...OL} /><rect x="17.200" y="31" width="3.400" height="9" fill="#fff" {...OL} />
    {[33.500, 36.800].map((y) => <g key={y}><rect x="7.400" y={y} width="3.400" height="1.600" fill="#c9172f" /><rect x="17.200" y={y} width="3.400" height="1.600" fill="#c9172f" /></g>)}
    <ellipse cx="9" cy="40.200" rx="4.600" ry="2.200" fill="#c9172f" {...OL} /><ellipse cx="19" cy="40.200" rx="4.600" ry="2.200" fill="#c9172f" {...OL} />
    <path d="M7.500 22 3.500 28.500M20.500 22 24.500 28.500" stroke="#2f9e5b" strokeWidth="3.400" strokeLinecap="round" />
    <circle cx="3.500" cy="29" r="1.800" fill="#ffd9b3" {...OL} /><circle cx="24.500" cy="29" r="1.800" fill="#ffd9b3" {...OL} />
    <path d="M6 33 7.500 20H20.500L22 33Z" fill="#2f9e5b" {...OL} />
    <rect x="6.700" y="26.600" width="14.600" height="3" fill="#8a4b1f" /><rect x="12.200" y="26.200" width="3.600" height="3.800" fill="#f2c46d" {...OL} />
    <path d="M8 20.500 10 23.500 12 20.500 14 23.500 16 20.500 18 23.500 20 20.500Z" fill="#fff" {...OL} />
    <path d="M7.800 13 3 11 8 16.500ZM20.200 13 25 11 20 16.500Z" fill="#ffd9b3" {...OL} />
    <circle cx="14" cy="13.500" r="6.600" fill="#ffd9b3" {...OL} />
    <path d="M7.400 10.500Q9.500 4.500 20.500 2.500Q18.500 6.500 20.600 10.500Z" fill="#2f9e5b" {...OL} />
    <rect x="6.600" y="9" width="15" height="3" rx="1.500" fill="#c9172f" {...OL} /><circle cx="21" cy="3" r="2" fill="#f2c46d" {...OL} />
    <circle cx="11.600" cy="13.800" r=".9" fill="#2b1d3a" /><circle cx="16.400" cy="13.800" r=".9" fill="#2b1d3a" />
    <path d="M11.500 16.500Q14 18.500 16.500 16.500" stroke="#2b1d3a" strokeWidth=".8" fill="none" strokeLinecap="round" />
    <circle cx="10" cy="16" r="1.100" fill="#ff9fb3" opacity=".7" /><circle cx="18" cy="16" r="1.100" fill="#ff9fb3" opacity=".7" />
  </>
)
const treno = (
  <>
    <rect x="13" y="3.500" width="10" height="10" rx="1" fill="#2f9e5b" {...OL} /><path d="M18 3.500V13.500M13 8.500H23" stroke="#f2c46d" strokeWidth="1.400" />
    <rect x="25" y="6.500" width="9" height="7" rx="1" fill="#2f6fb5" {...OL} /><path d="M29.500 6.500V13.500M25 10H34" stroke="#fff" strokeWidth="1.200" />
    <rect x="35.500" y="8.500" width="7" height="5" rx="1" fill="#ffd24a" {...OL} /><path d="M39 8.500V13.500" stroke="#c9172f" strokeWidth="1.200" />
    <path d="M15 28.500V25M38 28.500V25" stroke="#2b1d3a" strokeOpacity=".55" strokeWidth="3.800" strokeLinecap="round" /><path d="M15 28.500V25M38 28.500V25" stroke="#e8b93e" strokeWidth="2.200" strokeLinecap="round" />
    <path d="M4 32.500Q2 28.500 8 28.500H46Q52 28.500 50.500 21.500" fill="none" stroke="#2b1d3a" strokeOpacity=".55" strokeWidth="4.400" strokeLinecap="round" />
    <path d="M4 32.500Q2 28.500 8 28.500H46Q52 28.500 50.500 21.500" fill="none" stroke="#e8b93e" strokeWidth="2.600" strokeLinecap="round" />
    <path d="M7 26Q7 13 16 13H40Q47 13 49.500 20L46 26Z" fill="#c9172f" {...OL} />
    <path d="M7.500 22H47.500" stroke="#f2c46d" strokeWidth="1.600" />
  </>
)
const casinha = (
  <>
    <rect x="5" y="19" width="36" height="22.500" fill="#c4813f" {...OL} />
    <path d="M1.500 21 23 3 44.500 21Z" fill="#fbf3e4" {...OL} />
    <path d="M5 21.500q3.600 5 7.200 0t7.200 0 7.200 0 7.200 0 7.200 0" fill="#fff" {...OL} />
    <circle cx="13.500" cy="14.500" r="2" fill="#d7263d" {...OL} /><circle cx="23" cy="9.500" r="2" fill="#2fae78" {...OL} /><circle cx="32.500" cy="14.500" r="2" fill="#d7263d" {...OL} />
    <rect x="19" y="29" width="8.400" height="12.500" rx="4.200" fill="#7a3f17" {...OL} /><circle cx="25" cy="35.500" r=".8" fill="#f2c46d" />
    <rect x="9" y="27" width="7" height="7" rx="1" fill="#ffd36b" {...OL} /><path d="M12.500 27V34M9 30.500H16" stroke="#7a3f17" strokeWidth=".7" />
    <rect x="30" y="27" width="7" height="7" rx="1" fill="#ffd36b" {...OL} /><path d="M33.500 27V34M30 30.500H37" stroke="#7a3f17" strokeWidth=".7" />
  </>
)
const pinheirinho = (
  <>
    <rect x="12" y="36" width="4" height="5.600" fill="#6b4423" {...OL} />
    <path d="M14 17 26.500 36H1.500Z" fill="#2f9e5b" {...OL} /><path d="M14 9.500 24.500 25H3.500Z" fill="#2f9e5b" {...OL} /><path d="M14 3.500 22 15H6Z" fill="#2f9e5b" {...OL} />
    <path d="M14 3.500 17 8.500Q14 7 11 8.500Z" fill="#fff" /><path d="M14 9.500 18.800 16.500Q14 14.500 9.200 16.500Z" fill="#fff" /><path d="M14 17 20.200 26Q14 23.500 7.800 26Z" fill="#fff" />
    <path d={starPath(14, 3.200, 3.200, 1.400)} fill="#f2c46d" stroke="#a9791a" strokeWidth=".5" />
    <circle cx="9" cy="31.500" r="1.400" fill="#d7263d" /><circle cx="19.500" cy="30" r="1.400" fill="#f2c46d" /><circle cx="13.500" cy="22.500" r="1.300" fill="#2f6fb5" /><circle cx="16.500" cy="13.500" r="1.200" fill="#d7263d" />
  </>
)
const lampiao = (
  <>
    <circle cx="10" cy="11" r="10.500" fill="#ffe9a8" opacity=".3" />
    <rect x="8.600" y="17.500" width="2.800" height="26" fill="#fff" {...OL} /><path d="M10 18.500V42.500" stroke="#d7263d" strokeWidth="2.800" strokeDasharray="3 3" />
    <rect x="5.500" y="40" width="9" height="4" rx="1.500" fill="#3b3b4a" {...OL} />
    <rect x="4.500" y="5.500" width="11" height="12" rx="2" fill="#ffe08a" {...OL} /><path d="M10 8Q13.300 12 10 15.500Q6.700 12 10 8Z" fill="#ff9e2c" />
    <rect x="3.500" y="16.400" width="13" height="2" rx="1" fill="#2b2b3a" />
    <path d="M3 6 10 1 17 6Z" fill="#2b2b3a" {...OL} />
  </>
)

const almofada = (
  <>
    {/* almofada de coração rosa (34 x 24): costura, botão central e brilho */}
    <path d="M17 22.500C5 15.500 2.500 10 2.500 6.600 2.500 3.200 5.200 1.200 8.200 1.200 11.600 1.200 15 3 17 6 19 3 22.400 1.200 25.800 1.200 28.800 1.200 31.500 3.200 31.500 6.600 31.500 10 29 15.500 17 22.500Z" fill="#f48fb1" {...OL} />
    <path d="M17 19.600C8 14 5.400 9.800 5.400 7.200 5.400 5 7 3.800 8.600 3.800 11 3.800 14 5.600 17 9.400 20 5.600 23 3.800 25.400 3.800 27 3.800 28.600 5 28.600 7.200 28.600 9.800 26 14 17 19.600Z" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".7" strokeDasharray="1.800 1.600" />
    <path d="M7 5.600Q8.400 4.600 10 5.200" stroke="#fff" strokeOpacity=".75" strokeWidth="1.200" strokeLinecap="round" fill="none" />
    <circle cx="17" cy="9.800" r="1.700" fill="#c2185b" {...OL} /><circle cx="16.500" cy="9.300" r=".5" fill="#fff" opacity=".7" />
  </>
)

export const DECOR: DecorDef[] = [
  { key: 'pinheirinho', name: 'Pinheirinho nevado', w: 28, h: 42, art: pinheirinho },
  { key: 'lampiao', name: 'Lampião de Natal', w: 20, h: 44, art: lampiao },
  { key: 'gato', name: 'Gatinho de gorro', w: 34, h: 32, art: gato },
  { key: 'boneco', name: 'Boneco de neve', w: 32, h: 42, art: boneco },
  { key: 'pinguim', name: 'Pinguim de cachecol', w: 28, h: 36, art: pinguim },
  { key: 'elfo', name: 'Elfo ajudante', w: 28, h: 42, art: elfo },
  { key: 'urso', name: 'Urso polar', w: 42, h: 34, art: urso },
  { key: 'rena', name: 'Rena de nariz vermelho', w: 44, h: 44, art: rena },
  { key: 'papainoel', name: 'Papai Noel', w: 38, h: 46, art: papainoel },
  { key: 'casinha', name: 'Casinha de biscoito', w: 46, h: 42, art: casinha },
  { key: 'treno', name: 'Trenó cheio de presentes', w: 54, h: 34, art: treno },
  { key: 'almofada', name: 'Almofada de coração', w: 34, h: 24, art: almofada, event: 'geral' },   // exclusiva: presente de quem segue @mimemoraapp no X
]
export const decorDef = (key: string) => DECOR.find((d) => d.key === key)
export const decorId = (key: string) => `decor:${key}`
export const decorKey = (itemId: string) => itemId.replace(/^decor:/, '')

// ---------- regras de posição (as mesmas do banco) ----------
export const inFloor = (d: DecorDef, x: number, y: number) => x - d.w / 2 >= MARGIN && x + d.w / 2 <= FLOOR_W - MARGIN && y - d.h >= MARGIN && y <= FLOOR_H - MARGIN
const clash = (a: DecorDef, ax: number, ay: number, b: DecorDef, bx: number, by: number) =>
  Math.abs(ax - bx) < (a.w + b.w) / 2 + GAP && ay - a.h < by + GAP && by - b.h < ay + GAP
export const clampToFloor = (d: DecorDef, x: number, y: number) => ({
  x: Math.round(Math.min(FLOOR_W - MARGIN - d.w / 2, Math.max(MARGIN + d.w / 2, x))),
  y: Math.round(Math.min(FLOOR_H - MARGIN, Math.max(MARGIN + d.h, y))),
})
// pode ficar em (x, y) sem sair do chão nem encostar em nenhum outro item da lista?
export function canPlace(list: Decor[], item: Decor): boolean {
  const d = decorDef(item.item)
  if (!d || !Number.isInteger(item.x) || !Number.isInteger(item.y) || !inFloor(d, item.x, item.y)) return false
  return list.every((o) => {
    if (o.item === item.item) return true
    const od = decorDef(o.item)
    return !od || !clash(d, item.x, item.y, od, o.x, o.y)
  })
}
// primeira posição livre (fileira da frente, da esquerda para a direita; depois a de trás). null = não cabe mais.
export function autoPlace(list: Decor[], key: string): { x: number; y: number } | null {
  const d = decorDef(key)
  if (!d || list.length >= MAX_DECOR) return null
  for (let y = FLOOR_H - MARGIN; y >= MARGIN + d.h; y -= 4) {
    for (let x = Math.ceil(MARGIN + d.w / 2); x <= FLOOR_W - MARGIN - d.w / 2; x += 2) {
      if (canPlace(list, { item: key, x, y })) return { x, y }
    }
  }
  return null
}

// ---------- desenho ----------
export function DecorSprite({ def, x, y, state }: { def: DecorDef; x: number; y: number; state?: 'selected' | 'invalid' }) {
  return (
    <g transform={`translate(${x - def.w / 2} ${y - def.h})`} opacity={state === 'invalid' ? 0.6 : 1}>
      <ellipse cx={def.w / 2} cy={def.h - 0.5} rx={def.w * 0.42} ry="2.400" fill="#000" opacity=".25" />
      {def.art}
      {state && <rect x="-2" y="-2" width={def.w + 4} height={def.h + 4} rx="4" fill="none" stroke={state === 'invalid' ? '#ff6b6b' : '#f5d98a'} strokeWidth="1.400" strokeDasharray="3 2.500" pointerEvents="none" />}
    </g>
  )
}

export function DecorIcon({ itemKey, className }: { itemKey: string; className?: string }) {
  const d = decorDef(itemKey)
  if (!d) return null
  return (
    <svg viewBox={`-4 -4 ${d.w + 8} ${d.h + 8}`} className={className} aria-hidden="true">
      <ellipse cx={d.w / 2} cy={d.h - 0.5} rx={d.w * 0.42} ry="2.400" fill="#000" opacity=".25" />
      {d.art}
    </svg>
  )
}

// O chão de cada cenário: a cor de cima é a mesma da base do cenário (sem emenda); a superfície muda com o tema.
const FLOORS: Record<SceneKey, { base: string; top: string; edge: string; mark: string }> = {
  neve: { base: '#26508c', top: '#e3edf8', edge: '#b9cde2', mark: '#b9cde2' },
  lareira: { base: '#240d10', top: '#8a5230', edge: '#5e3219', mark: '#5e3219' },
  floresta: { base: '#071f21', top: '#e8f4f2', edge: '#a9c6cc', mark: '#a9c6cc' },
  aurora: { base: '#0f2f5a', top: '#d6eef6', edge: '#7fc4da', mark: '#a9d3e4' },
  praia: { base: '#1b5f9a', top: '#f0dba5', edge: '#c99a55', mark: '#d9bd7a' },
  doces: { base: '#ffd9ea', top: '#fff0f6', edge: '#f08cb5', mark: '#ff9ec4' },
  vila: { base: '#2a3570', top: '#b9b4a6', edge: '#8d8777', mark: '#8d8777' },
  espaco: { base: '#3a3560', top: '#cfd0e6', edge: '#9a9bc4', mark: '#8f90b8' },
  lanternas: { base: '#0a2236', top: '#a8723f', edge: '#6b4423', mark: '#6b4423' },
}
const WAVE = 'M0 15Q40 5 90 12T180 11T300 9'
const MARKS: [number, number][] = [[40, 42], [92, 70], [150, 48], [212, 82], [262, 52], [24, 86], [132, 90], [280, 90]]

export function FloorBase({ scene, id }: { scene: SceneKey; id: string }) {
  const f = FLOORS[scene]
  return (
    <g>
      <defs>
        <clipPath id={id + 'fc'}><path d={`M0 0H${FLOOR_W}V82Q${FLOOR_W} 100 282 100H18Q0 100 0 82Z`} /></clipPath>
        <linearGradient id={id + 'fg'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".16" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}fc)`}>
        <rect width={FLOOR_W} height={FLOOR_H} fill={f.base} />
        {scene === 'lareira' && <><circle cx="30" cy="-10" r="170" fill="#ff8a2a" opacity=".28" /><circle cx="30" cy="-10" r="100" fill="#ffb34a" opacity=".25" /></>}
        <path d={`${WAVE}V${FLOOR_H}H0Z`} fill={f.top} />
        {(scene === 'lareira' || scene === 'lanternas' || scene === 'vila') && <path d="M0 38H300M0 62H300M0 86H300M70 15V38M190 38V62M110 62V86M240 62V86M40 86V100M170 86V100" stroke={f.mark} strokeWidth="1" opacity=".5" fill="none" />}
        {scene !== 'lareira' && scene !== 'lanternas' && scene !== 'vila' && MARKS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={scene === 'doces' ? 2.4 : 1.2} fill={f.mark} opacity={scene === 'doces' ? 0.7 : 0.55} />)}
        <path d={`${WAVE}V${FLOOR_H}H0Z`} fill={`url(#${id}fg)`} />
        <path d={WAVE} fill="none" stroke={f.edge} strokeWidth="1.600" />
      </g>
      <path d={`M0 0V82Q0 100 18 100H282Q${FLOOR_W} 100 ${FLOOR_W} 82V0`} fill="none" stroke="rgba(255,255,255,.14)" />
    </g>
  )
}

// O chão pronto (sem edição): usado na tela inicial, nas árvores de amigos e nas memórias.
export function SceneFloor({ scene, decor, className, ...svg }: { scene: SceneKey; decor: Decor[] } & SVGProps<SVGSVGElement>) {
  const id = useId().replace(/:/g, '')
  const items = decor.flatMap((d) => { const def = decorDef(d.item); return def ? [{ ...d, def }] : [] }).sort((a, b) => a.y - b.y)   // quem está mais atrás desenha primeiro
  return (
    <svg viewBox={`0 0 ${FLOOR_W} ${FLOOR_H}`} className={`block w-full ${className ?? ''}`} role="img" aria-label={items.length ? `Chão do cenário com ${items.map((i) => i.def.name).join(', ')}` : 'Chão do cenário'} {...svg}>
      <FloorBase scene={scene} id={id} />
      {items.map((i) => <DecorSprite key={i.item} def={i.def} x={i.x} y={i.y} />)}
    </svg>
  )
}
