// Instalação do mimemora como app (PWA): funciona no Chrome/Edge (computador e Android) com um botão; no iPhone e em outros
// navegadores o site só consegue explicar o caminho pelo menu. Não é um APK: não passa por loja nem baixa arquivo.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallEvent | null = null
let installedNow = false
const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())

if (typeof window !== 'undefined') {
  // O navegador avisa uma única vez que dá para instalar; guardamos o aviso para usar quando a pessoa tocar no botão.
  // (Sem preventDefault: o convite nativo do navegador continua aparecendo como antes.)
  window.addEventListener('beforeinstallprompt', (e) => { deferred = e as InstallEvent; tell() })
  window.addEventListener('appinstalled', () => { deferred = null; installedNow = true; tell() })
  // Registra o service worker cedo (é ele que torna o site instalável e recebe os avisos).
  if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined) })
}

export const isInstalled = () =>
  installedNow || (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches

export const canPrompt = () => deferred !== null

export function onInstallChange(fn: () => void): () => void {
  subs.add(fn)
  return () => { subs.delete(fn) }
}

// Abre a janela de instalação do navegador (precisa vir de um toque do usuário).
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable'
  const d = deferred
  deferred = null   // o navegador só deixa usar uma vez
  tell()
  await d.prompt()
  return (await d.userChoice).outcome
}

// Quando o botão automático não existe (iPhone, Safari, Firefox, ou o navegador já mostrou e a pessoa dispensou).
export function installHint(): string {
  const ua = navigator.userAgent
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (ios) return /CriOS|FxiOS|EdgiOS/.test(ua)
    ? 'No iPhone, abra o mimemora no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.'
    : 'Toque em Compartilhar (o quadrado com a seta) e depois em “Adicionar à Tela de Início”.'
  if (/android/i.test(ua)) return 'Abra o menu do navegador (⋮) e toque em “Instalar app” ou “Adicionar à tela inicial”.'
  if (/firefox/i.test(ua)) return 'O Firefox no computador não instala apps. Abra o mimemora no Chrome ou no Edge e use este botão por lá.'
  if (/safari/i.test(ua) && !/chrome|chromium|crios|edg/i.test(ua)) return 'No Safari do Mac, abra o menu Arquivo e escolha “Adicionar ao Dock”.'
  return 'Clique no ícone de instalar na barra de endereço, ou abra o menu (⋮) e escolha “Instalar mimemora”.'
}
