// Instalação do mimemora como app (PWA): funciona no Chrome/Edge (computador e Android) com um botão; no iPhone e em outros
// navegadores o site só consegue explicar o caminho pelo menu. Não é um APK: não passa por loja nem baixa arquivo.
import { supabase } from './supabase'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallEvent | null = null
let offered = false   // o navegador já liberou a instalação nesta visita (o botão continua aparecendo mesmo depois de usado)
let installedNow = false
const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())

if (typeof window !== 'undefined') {
  // O navegador avisa uma única vez que dá para instalar; guardamos o aviso para usar quando a pessoa tocar no botão.
  // (Sem preventDefault: o convite nativo do navegador continua aparecendo como antes.)
  window.addEventListener('beforeinstallprompt', (e) => { deferred = e as InstallEvent; offered = true; tell() })
  window.addEventListener('appinstalled', () => { deferred = null; installedNow = true; tell(); void send('instalou') })
  // Registra o service worker cedo (é ele que torna o site instalável e recebe os avisos).
  if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined) })
  window.addEventListener('load', () => reportAppOpen(false))
}

export const isInstalled = () =>
  installedNow || (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches

export const canPrompt = () => deferred !== null
export const wasOffered = () => offered || deferred !== null
export const isIosDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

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
  if (isIosDevice()) return /CriOS|FxiOS|EdgiOS/.test(ua)
    ? 'No iPhone, abra o mimemora no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.'
    : 'Toque em Compartilhar (o quadrado com a seta) e depois em “Adicionar à Tela de Início”.'
  if (/android/i.test(ua)) return 'Abra o menu do navegador (⋮) e toque em “Instalar app” ou “Adicionar à tela inicial”.'
  if (/firefox/i.test(ua)) return 'O Firefox no computador não instala apps. Abra o mimemora no Chrome ou no Edge e use este botão por lá.'
  if (/safari/i.test(ua) && !/chrome|chromium|crios|edg/i.test(ua)) return 'No Safari do Mac, abra o menu Arquivo e escolha “Adicionar ao Dock”.'
  return 'O navegador não liberou o botão agora (acontece, por exemplo, se o app já estiver instalado). Use o ícone de instalar ao lado do endereço ou o menu ⋮ → “Instalar”.'
}

// ---------- contagem anônima de instalações ----------
// Cada aparelho gera um código aleatório (sem dado pessoal). Conta quando o navegador avisa que instalou (Chrome/Edge/Android)
// e quando o app instalado é aberto (é assim que o iPhone entra na conta, já que o Safari não avisa).
const DEVICE_KEY = 'mimemora:aparelho'
function deviceId(): string | null {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(DEVICE_KEY, id) }
    return id
  } catch { return null }
}
function platformName(): string {
  const ua = navigator.userAgent
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  if (/windows/i.test(ua)) return 'windows'
  if (/macintosh|mac os/i.test(ua)) return 'mac'
  if (/linux|cros/i.test(ua)) return 'linux'
  return 'outro'
}
async function send(source: 'instalou' | 'abriu_app') {
  try {
    const id = deviceId()
    if (id) await supabase.rpc('log_app_install', { p_device: id, p_platform: platformName(), p_source: source })
  } catch { /* a contagem é opcional: nunca atrapalha o site */ }
}
// Chamado ao abrir o site (sem login) e de novo depois do login (para ligar o aparelho à conta). Só conta se for o app instalado.
export function reportAppOpen(logged: boolean) {
  if (!isInstalled()) return
  const key = logged ? 'mimemora:inst-conta' : 'mimemora:inst-anon'
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1') } catch { /* ok */ }
  void send('abriu_app')
}
