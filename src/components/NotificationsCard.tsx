import { useCallback, useEffect, useState } from 'react'
import { disablePush, enablePush, getPushPrefs, pushState, setPushPrefs, testNotification } from '../lib/push'
import type { PushPrefs, PushState } from '../lib/push'
import { canPrompt, installHint, isInstalled, onInstallChange, promptInstall } from '../lib/install'

const ROWS: [keyof PushPrefs, string][] = [
  ['social', 'gente nova por perto: seguidores, enfeites, presentes e brilhos'],
  ['roulette', 'a roleta liberou outro giro'],
  ['event', 'o Natal chegou e dá para abrir os presentes'],
]

type Panel = 'avisos' | 'app' | null
const iconBtn = 'text-lg leading-none opacity-50 hover:opacity-100 aria-expanded:opacity-100'

// Fim do perfil: dois ícones discretos. 🔔 abre os avisos; ⬇️ abre a instalação do app. Cada um expande o seu cartão.
export function NotificationsCard({ onNotify }: { onNotify: (m: string) => void }) {
  const [st, setSt] = useState<PushState | null>(null)
  const [prefs, setPrefs] = useState<PushPrefs | null>(null)
  const [busy, setBusy] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [, bump] = useState(0)

  const refresh = useCallback(async () => {
    const s = await pushState()
    setSt(s)
    if (s === 'on') getPushPrefs().then(setPrefs).catch(() => undefined)
  }, [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => onInstallChange(() => bump((n) => n + 1)), [])

  const showBell = !!st && st !== 'unconfigured'
  const showInstall = !isInstalled()
  if (!showBell && !showInstall) return null

  const toggle = (p: Exclude<Panel, null>) => setPanel((cur) => (cur === p ? null : p))
  const turnOn = async () => {
    setBusy(true)
    try { setSt(await enablePush()); await refresh() } catch { onNotify('Não consegui ligar os avisos agora. Tente de novo.') }
    setBusy(false)
  }
  const turnOff = async () => {
    setBusy(true)
    try { await disablePush() } catch { /* ok */ }
    await refresh(); setBusy(false)
  }
  const flip = async (k: keyof PushPrefs) => {
    if (!prefs) return
    const next = { ...prefs, [k]: !prefs[k] }
    setPrefs(next)
    try { await setPushPrefs(next) } catch { setPrefs(prefs); onNotify('Não consegui salvar agora.') }
  }
  const install = async () => {
    setBusy(true)
    try {
      const r = await promptInstall()
      if (r === 'accepted') { onNotify('App instalado! 🎉'); setPanel(null) }
    } catch { onNotify('Não consegui abrir a instalação. Use o menu do navegador.') }
    setBusy(false)
  }

  return (
    <div className="space-y-3 text-center">
      <div className="flex items-center justify-center gap-5">
        {showBell && <button type="button" onClick={() => toggle('avisos')} aria-expanded={panel === 'avisos'} aria-label="Avisos" title="Avisos" className={iconBtn}>🔔</button>}
        {showInstall && <button type="button" onClick={() => toggle('app')} aria-expanded={panel === 'app'} aria-label="Instalar app" title="Instalar app" className={iconBtn}>⬇️</button>}
      </div>

      {panel === 'app' && showInstall && (
        <div className="card space-y-3 p-4 text-left">
          <p className="font-display text-xl">instalar o app ⬇️ <span className="ml-1 align-middle text-xs font-bold text-gold">🔒 seguro</span></p>
          <p className="text-sm text-cream/80">Deixe o mimemora no seu aparelho: ele abre em tela cheia, direto da tela inicial, como um app de verdade.</p>
          <ul className="space-y-1.5 text-sm text-cream/80">
            <li>✓ <b>Instalar é seguro.</b> É o mesmo site de sempre, em janela própria: não baixa arquivo e não passa por loja.</li>
            <li>✓ <b>Fica protegido pelo navegador</b> e usa conexão segura (HTTPS). Ele não acessa seus arquivos, contatos ou fotos sem você escolher.</li>
            <li>✓ <b>Você no controle.</b> Só pede permissão para o que você ativar, como os avisos, e dá para desinstalar a qualquer momento, como qualquer app.</li>
          </ul>
          {canPrompt()
            ? <button className="pill" onClick={install} disabled={busy}>{busy ? 'abrindo…' : 'instalar app'}</button>
            : <p className="text-sm text-cream/80">{installHint()}</p>}
        </div>
      )}

      {panel === 'avisos' && showBell && (
        <div className="card space-y-3 p-4 text-left">
          <p className="font-display text-xl">avisos 🔔</p>
          {st === 'unsupported' && <p className="text-sm text-cream/80">Este navegador não consegue receber avisos. Tente pelo Chrome, Edge, Firefox ou Safari atualizado.</p>}
          {st === 'ios-install' && <p className="text-sm text-cream/80">No iPhone, os avisos só funcionam com o mimemora na tela de início: toque no <b className="text-gold">⬇️</b> ao lado do sino e siga o passo a passo. Abra o app por lá e volte aqui para ligar.</p>}
          {st === 'denied' && <p className="text-sm text-cream/80">Os avisos estão bloqueados neste navegador. Para ligar, libere as notificações deste site nas configurações do navegador e volte aqui.</p>}
          {st === 'off' && (
            <>
              <p className="text-sm text-cream/80">Receba um recadinho quando alguém aparecer na sua árvore, quando a roleta liberar outro giro e quando o Natal chegar 🎄</p>
              <button className="pill" onClick={turnOn} disabled={busy}>{busy ? 'ligando…' : 'ligar avisos'}</button>
            </>
          )}
          {st === 'on' && (
            <>
              <p className="text-sm text-cream/80">Avisos ligados neste aparelho ✨ Escolha o que você quer receber:</p>
              <ul className="space-y-2">
                {ROWS.map(([k, label]) => (
                  <li key={k}>
                    <label className="flex cursor-pointer items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#cdb98f]" checked={prefs ? prefs[k] : true} disabled={!prefs} onChange={() => flip(k)} />
                      <span>{label}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3 text-sm">
                <button className="font-bold text-gold underline" onClick={() => testNotification().catch(() => onNotify('Não consegui mostrar o aviso de teste.'))}>testar aqui</button>
                <button className="font-bold text-cream/70 underline" onClick={turnOff} disabled={busy}>desligar neste aparelho</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
