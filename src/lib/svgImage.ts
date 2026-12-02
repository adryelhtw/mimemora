// Ferramentas para virar um SVG em imagem PNG (cartões de compartilhamento e download da árvore).

// Um SVG usado como imagem não enxerga as fontes da página: elas precisam ir dentro dele. Baixamos do Google Fonts (as mesmas do site,
// só o recorte "latin", que cobre o português) e embutimos como data URI. Se der qualquer erro, o desenho cai para Georgia / sans-serif.
const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,600;1,6..72,400&family=Nunito:wght@600&family=Caveat:wght@500&display=swap'

const toBase64 = (buf: ArrayBuffer) => {
  const bytes = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

async function loadFonts(): Promise<string> {
  const css = await (await fetch(FONTS_URL)).text()
  const latin = css.split(/(?=\/\*\s*[\w-]+\s*\*\/\s*@font-face)/).filter((b) => /^\/\*\s*latin\s*\*\//.test(b.trim()))
  const out: string[] = []
  for (const block of latin) {
    const m = block.match(/url\((https:[^)]+)\)/)
    if (!m) continue
    const res = await fetch(m[1])
    if (!res.ok) continue
    out.push(block.replace(m[0], `url(data:font/woff2;base64,${toBase64(await res.arrayBuffer())})`))
  }
  return out.join('\n')
}

let fontsCache: Promise<string> | null = null
export function embeddedFonts(): Promise<string> {
  if (!fontsCache) {
    fontsCache = loadFonts().catch(() => '')
    fontsCache.then((css) => { if (!css) fontsCache = null })   // falhou (ex.: sem internet): tenta de novo da próxima vez
  }
  return fontsCache
}

export async function svgToPng(markup: string, w: number, h: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error('Falha ao gerar a imagem')
    ctx.drawImage(img, 0, 0, w, h)                     // 1º desenho: aquece as fontes embutidas (alguns navegadores só as aplicam depois)
    await new Promise((r) => setTimeout(r, 80))
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao gerar a imagem'))), 'image/png'))
  } finally { URL.revokeObjectURL(url) }
}

export function saveBlob(b: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(b)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
