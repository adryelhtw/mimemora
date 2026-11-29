// Troca a foto do perfil do cabeçalho pelo menu de notificações (pontinho + lista).
// Uso (na raiz do projeto):  node aplicar-inbox.mjs
import fs from 'node:fs'

const p = 'src/App.tsx'
let s = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null
if (s === null) { console.log('✗ src/App.tsx não encontrado. Rode na raiz do projeto.'); process.exit(1) }
if (s.includes('InboxMenu')) { console.log('• src/App.tsx: já estava aplicado'); process.exit(0) }

const header = /\{me && <Link to="\/perfil" aria-label="Meu perfil" className="shrink-0"><Avatar p=\{me\} size=\{42\} \/><\/Link>\}/
if (!header.test(s)) {
  console.log(`✗ Não achei a foto do perfil no cabeçalho do App.tsx.
Manual: importe { InboxMenu } de './components/InboxMenu' e, no <header>, troque o <Link to="/perfil" ...><Avatar .../></Link> por:
  {me && <InboxMenu me={me} />}
(se "Avatar" deixar de ser usado no App.tsx, tire-o do import de './components/ui', senão o build falha)`)
  process.exit(1)
}
s = s.replace(header, '{me && <InboxMenu me={me} />}')

// import novo, logo depois do import de ui
s = s.replace(/^(import \{[^}]*\} from '\.\/components\/ui'.*)$/m, "$1\nimport { InboxMenu } from './components/InboxMenu'")
if (!s.includes("import { InboxMenu }")) { console.log("✗ não consegui inserir o import; adicione: import { InboxMenu } from './components/InboxMenu'"); process.exit(1) }

// o build roda tsc com noUnusedLocals: se Avatar não é mais usado aqui, sai do import
if (!/<Avatar\b/.test(s)) s = s.replace(/^(import \{)([^}]*)(\} from '\.\/components\/ui'.*)$/m, (m, a, names, c) => a + names.split(',').map((x) => x.trim()).filter((x) => x && x !== 'Avatar').join(', ').replace(/^/, ' ') + ' ' + c)

fs.writeFileSync(p, s)
console.log('✓ src/App.tsx: cabeçalho agora usa o menu de notificações')
