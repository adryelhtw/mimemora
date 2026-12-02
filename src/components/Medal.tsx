const PATHS: Record<string, string> = {
  // Um símbolo próprio para cada conquista (a chave é o valor de achievements.icon no banco)
  arvore: 'M12 2.5 8 8.5h2.2L6.2 13.8H9L5 19h14l-4-5.2h2.8L13.8 8.5H16zM12 19v3',
  bola: 'M12 3v3M10.2 9V6.2h3.6V9M12 9a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 12 9zM8.6 14a3.6 3.6 0 0 1 1.8-2.6',
  'arvore-cheia': 'M12 1L12.73 2.89L14.76 3L13.19 4.29L13.7 6.25L12 5.15L10.3 6.25L10.81 4.29L9.24 3L11.27 2.89zM12 7.8 7.6 13.6h2.4L5.6 19.5h12.8L14 13.6h2.4zM12 11.4h.01M9.2 16.6h.01M14.8 16.6h.01M12 22v-2.5',
  casa: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M12 18c-2.6-1.8-3.5-3-3.5-4.2a1.8 1.8 0 0 1 3.5-.6 1.8 1.8 0 0 1 3.5.6c0 1.2-.9 2.4-3.5 4.2z',
  convite: 'M10 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 20c0-3.5 2.7-6 6-6s6 2.5 6 6M19 6v6M16 9h6',
  'mao-coracao': 'M12 11c-2.8-2-3.8-3.2-3.8-4.5a2 2 0 0 1 3.8-.8 2 2 0 0 1 3.8.8c0 1.3-1 2.5-3.8 4.5zM3 15h3v6H3zM6 16.5l3.2-.8h3.6a1.5 1.5 0 0 1 0 3H9.6M12.8 18.7 17.6 17a1.6 1.6 0 0 1 1.5 2.7L14 21.4 6 21',
  globo: 'M12 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM7 18.5l-1 2.5h12l-1-2.5M12 6.8 9.6 11h1.6L9 14.4h6L12.8 11h1.6zM8 8.5h.01M16 8h.01M15.6 12.6h.01',
  coruja: 'M5 9.5V4.5l3.5 2.3c2-.6 5-.6 7 0L19 4.5v5c0 6-1.8 10.5-7 10.5S5 15.5 5 9.5zM9 8.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM15 8.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM11 14.4h2L12 16z',
  varinha: 'M3.5 20.5l10-10M17 2.5L18.26 5.74L21.5 7L18.26 8.26L17 11.5L15.74 8.26L12.5 7L15.74 5.74zM7 5h.01M20.5 15.5h.01M10 3h.01',
  'chuva-estrelas': 'M9.5 8.5L10.79 11.72L14.26 11.95L11.59 14.18L12.44 17.55L9.5 15.7L6.56 17.55L7.41 14.18L4.74 11.95L8.21 11.72zM18 2.8L18.82 4.87L21.04 5.01L19.33 6.43L19.88 8.59L18 7.4L16.12 8.59L16.67 6.43L14.96 5.01L17.18 4.87zM18 15.9L18.68 17.57L20.47 17.7L19.09 18.86L19.53 20.6L18 19.65L16.47 20.6L16.91 18.86L15.53 17.7L17.32 17.57zM4.5 4.5h.01',
  trio: 'M12 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM7 19.5c0-3 2-5 5-5s5 2 5 5M5.5 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM2 18c0-2.3 1.4-4 3.5-4M18.5 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM22 18c0-2.3-1.4-4-3.5-4',
  aviao: 'M21 3 10 14M21 3l-7 18-4-7-7-4z',
  carteiro: 'M2 6.5h12.5V17H2zM14.5 10h4.200l2.800 3.500V17h-7M6.500 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17.500 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 9.500h7v4.500H5zM5 9.500l3.500 2.500L12 9.500',
  'caixa-correio': 'M4 15.5v-4A5.5 5.5 0 0 1 9.5 6h5a5.5 5.5 0 0 1 5.5 5.5v4zM8 11.5h8M12 15.5V22M8.5 22h7M20 9.5h2.5V5H20',
  'pilha-cartas': 'M3 10.5h14v9.5H3zM3 10.5l7 5.2 7-5.2M6.5 7.5H20V17M9.5 4.5H22v8',
  'boneco-neve': 'M12 13.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 7.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 7.5h6M10 7.5V4.3h4v3.2M8.2 17 5 15.5M15.8 17 19 15.5M4 22.7h16M11 10.3h.01M13 10.3h.01',
  prateleira: 'M2 19h20M4 19v3M20 19v3M2.5 19 6 8.5 9.5 19M13 12a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM17.500 19v-5.500h3.500V19M19.250 10.200c.9.900 1 1.700 0 2.400-1-.7-.9-1.500 0-2.400z',
  paisagem: 'M3.5 4.5h17a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM2.500 17.500 8 11l4 4.500 2.500-2.500 7 6M16.500 7.500a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z',
  gorro: 'M5 17c0-6 4-10.5 11-11l3 11zM17 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4.5 17h15a1.75 1.75 0 0 1 0 3.5h-15a1.75 1.75 0 0 1 0-3.5z',
  // Chaves antigas: continuam valendo para conquistas futuras que ainda usem um símbolo genérico
  tree: 'M12 3 7 10h3l-4 6h12l-4-6h3zM12 16v5',
  ornament: 'M12 3v3M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
  star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
  heart: 'M12 20C5 15 3 11 5 8s6-2 7 1c1-3 5-4 7-1s0 7-7 12z',
  gift: 'M4 10h16v4H4zM5 14h14v7H5zM12 10v11M12 10C9 10 8 6 10 6s2 4 2 4zM12 10c3 0 4-4 2-4s-2 4-2 4z',
  moon: 'M20 14A8 8 0 1 1 10 4a6.500 6.500 0 0 0 10 10z',
  sparkle: 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM19 3v3M20.500 4.500h-3',
}

// Medalha de conquista. "secret" = medalha misteriosa (conquista secreta ainda não desbloqueada).
export function Medal({ icon, locked, size = 44 }: { icon: string; locked?: boolean; size?: number }) {
  const secret = icon === 'secret'
  return (
    <span className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: locked ? 'rgba(255,255,255,.08)' : 'linear-gradient(135deg,#ffe9a8,#e0a82e)', border: locked ? '1px dashed rgba(255,255,255,.3)' : '1px solid #fff3c4', boxShadow: locked ? 'none' : '0 0 10px rgba(242,196,109,.45)' }}>
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none" stroke={locked ? 'rgba(255,255,255,.45)' : '#5a3a00'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {secret ? <path d="M9.500 9a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 1-1 1.700M12 17h.01" /> : <path d={PATHS[icon] ?? PATHS.star} />}
      </svg>
    </span>
  )
}
