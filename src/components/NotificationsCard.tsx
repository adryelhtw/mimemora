import { useCallback, useEffect, useState } from 'react'
import { disablePush, enablePush, getPushPrefs, pushState, setPushPrefs, testNotification } from '../lib/push'
import type { PushPrefs, PushState } from '../lib/push'

const ROWS: [keyof PushPrefs, string][] = [
  ['social', 'gente nova por perto: seguidores, enfeites, presentes e brilhos'],
  ['roulette', 'a roleta liberou outro giro'],
  ['event', 'o Natal chegou e dá para abrir os presentes'],
]

// Cartão do perfil para ligar/desligar os avisos neste aparelho e escolher quais tipos receber.
export function NotificationsCard({ onNotify }: { onNotify: (m: string) => void }) {
  const [st, setSt] = useState<PushState | null>(null)
  const [prefs, setPrefs] = useState<PushPrefs | null>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  const refresh = useCallback(async () => {
    const s = await pushState()
    setSt(s)
    if (s === 'on') getPushPrefs().then(setPrefs).catch(() => undefined)
  }, [])
  useEffect(() => { refresh() }, [refresh])

  if (!st || st === 'unconfigured') return null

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
  const toggle = async (k: keyof PushPrefs) => {
    if (!prefs) return
    const next = { ...prefs, [k]: !prefs[k] }
    setPrefs(next)
    try { await setPushPrefs(next) } catch { setPrefs(prefs); onNotify('Não consegui salvar agora.') }
  }

  return (
    <div className="space-y-3 text-center">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="avisos" title="avisos" className="text-lg leading-none opacity-50 hover:opacity-100">🔔</button>
      {open && (
    <div className="card space-y-3 p-4 text-left">
      <p className="font-display text-xl">avisos 🔔</p>
      {st === 'unsupported' && <p className="text-sm text-cream/80">Este navegador não consegue receber avisos. Tente pelo Chrome, Edge, Firefox ou Safari atualizado.</p>}
      {st === 'ios-install' && <p className="text-sm text-cream/80">No iPhone, os avisos só funcionam com o mimemora na tela de início: toque em <b className="text-gold">Compartilhar</b> e depois em <b className="text-gold">Adicionar à Tela de Início</b>. Abra o app por lá e volte aqui para ligar.</p>}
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
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#cdb98f]" checked={prefs ? prefs[k] : true} disabled={!prefs} onChange={() => toggle(k)} />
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
