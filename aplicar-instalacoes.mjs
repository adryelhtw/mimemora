// Liga a contagem de instalações: depois do login, o aparelho do app instalado passa a ser ligado à conta.
// Uso (na raiz do projeto):  node aplicar-instalacoes.mjs
import fs from 'node:fs'
const p = 'src/App.tsx'
if (!fs.existsSync(p)) { console.log('✗ src/App.tsx não encontrado. Rode na raiz do projeto.'); process.exit(1) }
let s = fs.readFileSync(p, 'utf8')
if (s.includes('reportAppOpen')) { console.log('• src/App.tsx: já estava aplicado'); process.exit(0) }
const eff = 'useEffect(() => { if (session && username) syncPush() }, [session, username])'
const imp = [...s.matchAll(/^import .* from '.*'.*$/gm)].pop()
if (!s.includes(eff) || !imp) {
  console.log(`✗ Não achei o trecho do syncPush no App.tsx. Manual: importe { reportAppOpen } de './lib/install' e,
no mesmo useEffect do syncPush, chame reportAppOpen(true) logo depois de syncPush().`)
  process.exit(1)
}
s = s.replace(eff, 'useEffect(() => { if (session && username) { syncPush(); reportAppOpen(true) } }, [session, username])')
const end = imp.index + imp[0].length
s = s.slice(0, end) + "\nimport { reportAppOpen } from './lib/install'" + s.slice(end)
fs.writeFileSync(p, s)
console.log('✓ src/App.tsx')
