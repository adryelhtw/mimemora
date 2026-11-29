// Para quem JÁ rodou a versão anterior do aplicar-ciclo-anual: tira o anúncio/contagem do próximo Natal e volta ao mistério.
// Uso (na raiz do projeto):  node aplicar-misterio.mjs
import fs from 'node:fs'
const log = []
function edit(file, steps) {
  if (!fs.existsSync(file)) { log.push(`✗ ${file}: não encontrado`); return }
  let s = fs.readFileSync(file, 'utf8')
  if (!s.includes('nextStartIso') && !s.includes('nextYear')) { log.push(`• ${file}: já estava sem o anúncio`); return }
  let miss = 0
  for (const [from, to] of steps) {
    const ok = from instanceof RegExp ? from.test(s) : s.includes(from)
    if (!ok) { miss++; continue }
    s = from instanceof RegExp ? s.replace(from, () => to) : s.split(from).join(to)
  }
  if (miss) { log.push(`✗ ${file}: ${miss} trecho(s) não encontrado(s): arquivo NÃO alterado`); return }
  fs.writeFileSync(file, s); log.push(`✓ ${file}`)
}
edit('src/screens/EndedHome.tsx', [
  ['Até o próximo Natal...', 'Uma nova experiência está sendo preparada...'],
  [/<p className="text-cream\/85">O \{evName\(\)\} chegou ao fim, mas a história continua:[\s\S]*?<\/p>/, '<p className="text-cream/85">O {evName()} chegou ao fim, mas essa história não termina aqui. Estamos preparando uma nova experiência. Ainda não podemos revelar o que vem por aí. Fique de olho!</p>'],
  [/\n[ \t]*\{nextStartIso\(\) && <div className="pt-2"><Countdown mode="start" to=\{nextStartIso\(\)\} \/><\/div>\}/, ''],
  ["import { evName, evYear, fmtLong, nextStartIso, nextYear } from '../lib/currentEvent'", "import { evName, evYear } from '../lib/currentEvent'"],
  ["\nimport { Countdown } from '../events/natal-2026/Countdown'", ''],
])
edit('src/screens/Events.tsx', [
  [/<p className="mt-1 text-cream\/75">\{nextStartIso\(\)[\s\S]*?<\/p>\s*\{nextStartIso\(\) && <div className="mt-4">[\s\S]*?<\/div>\}/, '<p className="mt-1 text-cream/75">Uma nova experiência está sendo preparada. Fique de olho!</p>'],
  ["import { evName, fmtLong, nextStartIso, nextYear } from '../lib/currentEvent'", "import { evName } from '../lib/currentEvent'"],
])
edit('src/screens/Login.tsx', [
  ["{ended ? `natal ${nextYear()}` : `natal ${evYear()}`}", "{ended ? 'uma novidade' : `natal ${evYear()}`}"],
  ["import { evYear, nextYear } from '../lib/currentEvent'", "import { evYear } from '../lib/currentEvent'"],
])
console.log('\n' + log.join('\n'))
