import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { TreeData } from '../types'
import { errText } from '../lib/api'
import { useMimos } from '../lib/mimosContext'
import { markRevealSeen } from '../lib/mimos'

// Painel da revelação na própria página inicial: boas-vindas (só até a primeira carta ser aberta), progresso,
// e conclusão. As cartas abrem clicando nos enfeites da árvore e os presentes misteriosos clicando nas caixas do pé da árvore (janelas, sem trocar de página).
export function RevealPanel({ tree, eventId, openedIds, onNotify, envLeft = 0 }: { tree: TreeData; eventId: string; openedIds: Set<string>; onNotify: (m: string) => void; envLeft?: number }) {
  const { refresh } = useMimos()
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const total = tree.ornaments.length
  const left = tree.ornaments.filter((o) => !openedIds.has(o.id)).length
  const intro = !tree.revealedAt && total > 0

  const finish = async () => {
    try { await markRevealSeen(eventId); setDone(true); refresh(); onNotify('Revelação concluída! Suas conquistas foram atualizadas.') }
    catch (e) { setErr(errText(e)) }
  }

  return (
    <div className="space-y-3 text-left">
      <div className="card p-4">
        {intro ? (
          <>
            <p className="font-hand text-2xl leading-none text-gold">chegou o dia!</p>
            <b className="font-display text-lg">A revelação já está disponível</b><br />
            <span className="text-sm text-cream/85">Sua árvore está acesa e cada enfeite guarda uma carta. É só clicar nos enfeites para abrir as mensagens.</span>
          </>
        ) : (
          <>
            <b className="font-display text-lg text-gold">Revelação</b><br />
            <span className="text-sm text-cream/80">{!total ? 'Ninguém deixou enfeites nesta edição.' : left > 0 ? `${left} ${left === 1 ? 'carta ainda fechada' : 'cartas ainda fechadas'} · clique nos enfeites para abrir.` : 'Você abriu todas as cartas 💌'}</span>
          </>
        )}
      </div>
      {envLeft > 0 && <p className="card p-3 text-sm text-cream/85">✉ {envLeft} {envLeft === 1 ? 'envelope esperando' : 'envelopes esperando'} por você nas laterais da árvore. Toque neles para abrir.</p>}
      {err && <p className="text-sm font-bold text-gold" role="alert">{err}</p>}

      {!intro && (done
        ? <p className="card p-4 text-center text-gold">Revelação concluída. <Link to="/conquistas" className="underline">Ver conquistas</Link></p>
        : <button className="cta disabled:opacity-50" disabled={left > 0} onClick={finish}>{left > 0 ? 'Abra todas as cartas para concluir' : 'Concluir revelação'}</button>)}
    </div>
  )
}
