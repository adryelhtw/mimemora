// 1) Tira "Conquistas em destaque" do Editar perfil (agora fica em Ver coleção).  2) Emoji da Páscoa: 🐣 vira 🐰.
// Uso (na raiz do projeto):  node aplicar-vitrine.mjs
import fs from 'node:fs'

const log = []
function edit(file, steps, marker) {
  if (!fs.existsSync(file)) { log.push(`✗ ${file}: não encontrado`); return }
  let s = fs.readFileSync(file, 'utf8')
  if (marker && !marker(s)) { log.push(`• ${file}: já estava aplicado`); return }
  let miss = 0
  for (const [from, to] of steps) {
    const ok = from instanceof RegExp ? from.test(s) : s.includes(from)
    if (!ok) { miss++; continue }
    s = from instanceof RegExp ? s.replace(from, () => to) : s.split(from).join(to)
  }
  if (miss) { log.push(`✗ ${file}: ${miss} trecho(s) não encontrado(s): arquivo NÃO alterado`); return }
  fs.writeFileSync(file, s); log.push(`✓ ${file}`)
}

edit('src/screens/Profile.tsx', [
  ["import { fetchAchievements, fetchCosmetics, setFeaturedAchievements } from '../lib/mimos'", "import { fetchCosmetics } from '../lib/mimos'"],
  ["import type { AchievementRow } from '../lib/mimos'\n", ''],
  ["import { Medal } from '../components/Medal'\n", ''],
  ["  const [ach, setAch] = useState<AchievementRow[] | null>(null)\n  const [featured, setFeatured] = useState<string[]>([])\n", ''],
  [/  useEffect\(\(\) => \{\n    fetchAchievements\(\)[\s\S]*?\n  \}, \[\]\)\n  const toggle = [^\n]*\n/, ''],
  [/      if \(ach\) \{ try \{ await setFeaturedAchievements\(featured\) \}[^\n]*\n/, ''],
  [/      <div>\n        <span[^>]*>Conquistas em destaque \(até 3\)<\/span>[\s\S]*?\n      <\/div>\n(?=      <label className="block">\n        <span[^>]*>Música do seu perfil)/, ''],
], (s) => s.includes('setFeaturedAchievements'))

edit('src/lib/dates.ts', [["{ key: 'pascoa', label: 'Páscoa', emoji: '🐣' }", "{ key: 'pascoa', label: 'Páscoa', emoji: '🐰' }"]], (s) => s.includes("label: 'Páscoa', emoji: '🐣'"))
edit('src/mocks/data.ts', [["name: 'Páscoa 2027', when: '28 de março de 2027', emoji: '🐣'", "name: 'Páscoa 2027', when: '28 de março de 2027', emoji: '🐰'"]], (s) => s.includes("name: 'Páscoa 2027', when: '28 de março de 2027', emoji: '🐣'"))

console.log('\n' + log.join('\n'))
