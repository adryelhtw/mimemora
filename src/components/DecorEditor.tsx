import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Decor, TreeData } from '../types'
import { Sheet } from './ui'
import { Tree } from '../events/natal-2026/Tree'
import { DECOR, DecorIcon, DecorSprite, FLOOR_H, FLOOR_W, FloorBase, MAX_DECOR, autoPlace, canPlace, clampToFloor, decorDef } from '../events/natal-2026/decor'
import { errText } from '../lib/api'
import { saveDecor } from '../lib/decor'

type Drag = { key: string; dx: number; dy: number; x: number; y: number }
const same = (a: Decor[], b: Decor[]) => JSON.stringify([...a].sort((p, q) => p.item.localeCompare(q.item))) === JSON.stringify([...b].sort((p, q) => p.item.localeCompare(q.item)))

// Editor do chão do cenário. A pessoa ESCOLHE onde cada decoração fica: toca no item para colocá-lo e arrasta para onde quiser.
// Ele nunca fica fora do chão nem em cima de outro item (a mesma regra que o banco confere ao salvar); se soltar num lugar ocupado, volta.
export function DecorEditor({ open, onClose, tree, decor, owned, onSaved, onNotify }: {
  open: boolean; onClose: () => void; tree: TreeData; decor: Decor[]; owned: string[]; onSaved: (list: Decor[]) => void; onNotify: (m: string) => void
}) {
  const id = useId().replace(/:/g, '')
  const svg = useRef<SVGSVGElement>(null)
  const [list, setList] = useState<Decor[]>(decor)
  const [sel, setSel] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setList(decor); setSel(null); setDrag(null); setMsg('') } }, [open])   // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = !same(list, decor)
  const others = (key: string) => list.filter((d) => d.item !== key)
  const shown = useMemo(() => list.map((d) => (drag && drag.key === d.item ? { ...d, x: drag.x, y: drag.y } : d)).flatMap((d) => { const def = decorDef(d.item); return def ? [{ ...d, def }] : [] }).sort((a, b) => a.y - b.y), [list, drag])
  const dragValid = (dr: Drag) => canPlace(others(dr.key), { item: dr.key, x: dr.x, y: dr.y })

  const toSvg = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * FLOOR_W) / r.width, y: ((e.clientY - r.top) * FLOOR_H) / r.height }
  }
  const down = (e: PointerEvent, d: Decor) => {
    e.stopPropagation(); e.preventDefault()
    const p = toSvg(e)
    svg.current?.setPointerCapture(e.pointerId)
    setSel(d.item); setMsg(''); setDrag({ key: d.item, dx: p.x - d.x, dy: p.y - d.y, x: d.x, y: d.y })
  }
  const move = (e: PointerEvent) => {
    if (!drag) return
    const def = decorDef(drag.key), p = toSvg(e)
    if (def) setDrag({ ...drag, ...clampToFloor(def, p.x - drag.dx, p.y - drag.dy) })
  }
  const up = () => {
    if (!drag) return
    if (dragValid(drag)) setList((l) => l.map((d) => (d.item === drag.key ? { ...d, x: drag.x, y: drag.y } : d)))
    else setMsg('Esse lugar está ocupado. A decoração voltou para onde estava.')
    setDrag(null)
  }

  const put = (key: string) => {
    setMsg('')
    if (list.some((d) => d.item === key)) { setSel(key); return }
    if (list.length >= MAX_DECOR) { setMsg(`O cenário comporta até ${MAX_DECOR} decorações. Tire uma para colocar outra.`); return }
    const spot = autoPlace(list, key)
    if (!spot) { setMsg('Não há espaço livre para essa decoração. Mova ou tire alguma.'); return }
    setList([...list, { item: key, ...spot }]); setSel(key)   // entra no 1º espaço livre; depois é só arrastar para onde quiser
  }
  const nudge = (dx: number, dy: number) => {
    const cur = list.find((d) => d.item === sel), def = cur && decorDef(cur.item)
    if (!cur || !def) return
    const n = { item: cur.item, ...clampToFloor(def, cur.x + dx, cur.y + dy) }
    if (!canPlace(others(cur.item), n)) { setMsg('Não dá para ir mais para lá: tem algo no caminho.'); return }
    setMsg(''); setList(list.map((d) => (d.item === cur.item ? n : d)))
  }
  const remove = () => { if (sel) { setList(list.filter((d) => d.item !== sel)); setSel(null); setMsg('') } }

  const save = async () => {
    if (!tree.id) return
    setBusy(true); setMsg('')
    try { await saveDecor(tree.id, list); onSaved(list); onNotify('Cenário decorado! 🎄'); onClose() } catch (x) { setMsg(errText(x)) } finally { setBusy(false) }
  }

  const ownedDefs = DECOR.filter((d) => owned.includes(d.key))
  const dv = drag ? dragValid(drag) : true
  return (
    <Sheet open={open} onClose={onClose} title="Decorar o cenário">
      <div className="space-y-3">
        <p className="text-sm text-cream/75">Toque numa decoração para colocá-la e arraste para onde quiser no chão. Elas não podem encostar umas nas outras. <b className="text-gold">{list.length}/{MAX_DECOR}</b> no cenário.</p>
        <div className="mx-auto w-full max-w-[420px] [&_svg]:block">
          <Tree model={tree.model} lights={tree.lights} topper={tree.topper} scene={tree.scene} backdrop attached animated={false} tags={false} ornaments={[]} viewBox="0 226 300 174" aria-hidden="true" />
          <svg ref={svg} viewBox={`0 0 ${FLOOR_W} ${FLOOR_H}`} className="w-full select-none" style={{ touchAction: 'none' }} role="application" aria-label="Chão do cenário: arraste as decorações"
            onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <FloorBase scene={tree.scene ?? 'neve'} id={id} />
            {shown.map((d) => (
              <g key={d.item} onPointerDown={(e) => down(e, d)} style={{ cursor: drag?.key === d.item ? 'grabbing' : 'grab' }}>
                <rect x={d.x - d.def.w / 2 - 2} y={d.y - d.def.h - 2} width={d.def.w + 4} height={d.def.h + 4} fill="transparent" />
                <DecorSprite def={d.def} x={d.x} y={d.y} state={drag?.key === d.item && !dv ? 'invalid' : sel === d.item ? 'selected' : undefined} />
              </g>
            ))}
          </svg>
        </div>

        {sel && list.some((d) => d.item === sel) && (
          <div className="card flex items-center justify-between gap-2 p-2" role="group" aria-label={`Mover ${decorDef(sel)?.name}`}>
            <b className="min-w-0 truncate pl-1 text-sm">{decorDef(sel)?.name}</b>
            <div className="flex items-center gap-1">
              {([['←', -4, 0, 'esquerda'], ['↑', 0, -4, 'para cima'], ['↓', 0, 4, 'para baixo'], ['→', 4, 0, 'direita']] as const).map(([t, dx, dy, l]) => (
                <button key={t} onClick={() => nudge(dx, dy)} aria-label={`Mover ${l}`} className="grid h-9 w-9 place-items-center rounded-full border border-white/15 font-bold">{t}</button>
              ))}
              <button onClick={remove} className="ml-1 rounded-full border border-gold/60 px-3 py-1.5 text-sm font-bold text-gold">tirar</button>
            </div>
          </div>
        )}

        {ownedDefs.length ? (
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="list" aria-label="Suas decorações">
            {ownedDefs.map((d) => {
              const placed = list.some((x) => x.item === d.key)
              return (
                <button key={d.key} role="listitem" onClick={() => put(d.key)} aria-pressed={sel === d.key}
                  className={`flex w-[84px] shrink-0 flex-col items-center gap-1 rounded-2xl border p-2 text-center ${sel === d.key ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5'}`}>
                  <DecorIcon itemKey={d.key} className="h-14" />
                  <span className="line-clamp-2 text-[11px] leading-tight">{d.name}</span>
                  <span className="text-[10px] font-bold text-gold">{placed ? 'no cenário ✓' : 'colocar'}</span>
                </button>
              )
            })}
          </div>
        ) : <p className="card p-4 text-center text-sm text-cream/75">Você ainda não tem decorações. <Link to="/loja" className="font-bold text-gold underline">Veja a loja</Link>.</p>}
        {ownedDefs.length > 0 && ownedDefs.length < DECOR.length && <Link to="/loja" className="block text-center text-sm font-bold text-gold underline">Mais decorações na loja →</Link>}

        <p className="min-h-5 text-center text-sm font-bold text-gold" role="status">{msg}</p>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button className="rounded-full px-4 font-bold text-cream/80" onClick={onClose}>Cancelar</button>
          <button className="cta disabled:opacity-50" disabled={busy || !dirty} onClick={save}>{busy ? 'Salvando…' : dirty ? 'Salvar cenário' : 'Sem mudanças'}</button>
        </div>
      </div>
    </Sheet>
  )
}
