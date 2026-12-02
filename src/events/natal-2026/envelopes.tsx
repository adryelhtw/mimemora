import type { Envelope, EnvelopeColor, Side } from '../../types'

// ---------- cores (o remetente escolhe uma ao enviar) ----------
export type EnvColor = { key: EnvelopeColor; name: string; body: string; shade: string; flap: string }
export const ENV_COLORS: EnvColor[] = [
  { key: 'rubi', name: 'Rubi', body: '#c9172f', shade: '#9c1226', flap: '#e04a60' },
  { key: 'ouro', name: 'Ouro', body: '#e2b447', shade: '#b98a1c', flap: '#f4d484' },
  { key: 'esmeralda', name: 'Esmeralda', body: '#1f8a5b', shade: '#146c46', flap: '#43b484' },
  { key: 'safira', name: 'Safira', body: '#2f6fb5', shade: '#235589', flap: '#5b9ae0' },
  { key: 'rosa', name: 'Rosa', body: '#e8719f', shade: '#c24c7c', flap: '#f6a0c0' },
  { key: 'ametista', name: 'Ametista', body: '#8b5fd6', shade: '#6a42b0', flap: '#b090ec' },
  { key: 'marfim', name: 'Marfim', body: '#f4ead2', shade: '#d3c29a', flap: '#fffaf0' },
  { key: 'prata', name: 'Prata', body: '#c3cddb', shade: '#9aa7bb', flap: '#e6ecf5' },
]
export const envColor = (k: string): EnvColor => ENV_COLORS.find((c) => c.key === k) ?? ENV_COLORS[0]

// ---------- espaço na árvore ----------
// Os envelopes ficam no céu, dos dois lados da árvore (coluna esquerda e direita), em posições que nunca encostam nos enfeites
// (os enfeites ocupam o corpo da árvore). 6 fileiras x 2 colunas = 12 por lado, na frente e no verso: 24 por árvore.
export const ENV_ROWS = 6
export const ENV_CAP = ENV_ROWS * 2          // por lado (frente ou verso)
export const MAX_ENVELOPES = ENV_CAP * 2     // por árvore (o banco usa o mesmo número em send_envelope)
export const ENV_W = 46
export const ENV_H = 30
const COL_X = [27, 273]                      // coluna esquerda e direita (centro do envelope)
const ROW_Y0 = 88, ROW_DY = 34               // centro da 1ª fileira e distância entre fileiras
export const ENV_SLOTS: [number, number][] = Array.from({ length: ENV_CAP }, (_, i) => [COL_X[i % 2], ROW_Y0 + ROW_DY * Math.floor(i / 2)])

export type PlacedEnvelope = Envelope

// Cada envelope fica no lado e na posição que o remetente escolheu. A ordem de navegação é frente (por posição) e depois verso.
// Quem visita só recebe os envelopes já abertos; as posições dos outros ficam vazias para essa pessoa.
export function layoutEnvelopes(list: Envelope[]): PlacedEnvelope[] {
  return list
    .filter((e) => e.slot >= 0 && e.slot < ENV_CAP)
    .sort((a, b) => (a.side === b.side ? a.slot - b.slot : a.side === 'frente' ? -1 : 1))
}

export const countBySide = (list: Envelope[]): Record<Side, number> => {
  const p = layoutEnvelopes([...list])
  return { frente: p.filter((e) => e.side === 'frente').length, verso: p.filter((e) => e.side === 'verso').length }
}

// ---------- desenho ----------
const plateW = (label: string) => Math.min(ENV_W - 4, label.length * 3.5 + 6)
const shortName = (from: string) => (from ? `@${from.length > 10 ? from.slice(0, 9) + '…' : from}` : '@oculto')

// Um envelope de 46x30 (origem no canto superior esquerdo). O @usuário fica na etiqueta do CENTRO.
export function EnvelopeArt({ color, opened, from, id }: { color: EnvelopeColor; opened: boolean; from: string; id: string }) {
  const c = envColor(color), label = shortName(from), w = plateW(label), uid = `envg${id.replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <g>
      <defs>
        <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset="1" stopColor="#000" stopOpacity=".16" /></linearGradient>
      </defs>
      <rect x="1" y="2.500" width={ENV_W} height={ENV_H} rx="3" fill="#000" opacity=".28" />
      {opened ? (
        <>
          <path d={`M1 1 ${ENV_W / 2} -8 ${ENV_W - 1} 1Z`} fill={c.flap} stroke={c.shade} strokeWidth=".7" strokeLinejoin="round" />
          <rect x="6" y="-4" width={ENV_W - 12} height="14" rx="1.500" fill="#fbf3e4" stroke="#d9c8a0" strokeWidth=".6" />
          <rect x="9" y="-1.500" width={ENV_W - 18} height="7" rx="1" fill="#c9bb9a" opacity=".55" />
          <path d={`M0 3Q0 0 3 0 ${ENV_W / 2 - 6} 0 ${ENV_W / 2} 14 ${ENV_W / 2 + 6} 0 ${ENV_W - 3} 0 ${ENV_W} 3V${ENV_H - 3}Q${ENV_W} ${ENV_H} ${ENV_W - 3} ${ENV_H}H3Q0 ${ENV_H} 0 ${ENV_H - 3}Z`} fill={c.body} stroke="#fff" strokeOpacity=".4" strokeWidth=".7" />
          <path d={`M0 3Q0 0 3 0 ${ENV_W / 2 - 6} 0 ${ENV_W / 2} 14 ${ENV_W / 2 + 6} 0 ${ENV_W - 3} 0 ${ENV_W} 3V${ENV_H - 3}Q${ENV_W} ${ENV_H} ${ENV_W - 3} ${ENV_H}H3Q0 ${ENV_H} 0 ${ENV_H - 3}Z`} fill={`url(#${uid})`} />
        </>
      ) : (
        <>
          <rect width={ENV_W} height={ENV_H} rx="3" fill={c.body} stroke="#fff" strokeOpacity=".4" strokeWidth=".7" />
          <rect width={ENV_W} height={ENV_H} rx="3" fill={`url(#${uid})`} />
          <path d={`M0.500 ${ENV_H - 0.5}L${ENV_W * 0.4} ${ENV_H * 0.46}M${ENV_W - 0.5} ${ENV_H - 0.5}L${ENV_W * 0.6} ${ENV_H * 0.46}`} stroke={c.shade} strokeWidth=".8" strokeLinecap="round" />
          <path d={`M1.500 1 ${ENV_W / 2} ${ENV_H * 0.58} ${ENV_W - 1.500} 1Z`} fill={c.flap} stroke={c.shade} strokeWidth=".7" strokeLinejoin="round" />
        </>
      )}
      <g transform={`translate(${ENV_W / 2} ${opened ? 17 : 15.500})`}>
        <rect x={-w / 2} y="-5" width={w} height="10" rx="5" fill="#0a1a33" fillOpacity=".9" stroke="#f2c46d" strokeOpacity=".7" strokeWidth=".6" />
        <text textAnchor="middle" y="2.300" fontSize="6.300" fontWeight="700" fill="#fbf3e4" fontFamily="Nunito, system-ui, sans-serif">{label}</text>
      </g>
    </g>
  )
}

// O mesmo envelope como ícone solto (janela de envio, loja).
export function EnvelopeIcon({ color, opened = false, from = '', className }: { color: EnvelopeColor; opened?: boolean; from?: string; className?: string }) {
  return (
    <svg viewBox="-3 -16 52 52" className={className} aria-hidden="true">
      <EnvelopeArt color={color} opened={opened} from={from} id="icon" />
    </svg>
  )
}

// Cor da caixa do Presente Misterioso (mesmas 8 cores do envelope) e da fita que combina com ela
export const boxColor = (k?: string | null): string | null => (k ? envColor(k).body : null)
export const boxRibbon = (k?: string | null): string => (k === 'ouro' || k === 'marfim' || k === 'prata' ? '#c9172f' : '#f2c46d')
