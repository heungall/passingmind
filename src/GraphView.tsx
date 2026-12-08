import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import HiddenList from './HiddenList'
import { buildGraph, GRAPH_SIZE, stepGraph, thoughtsWithWord } from './graph'
import { formatDayHeading, formatTime, formatWhen } from './formatDate'
import { currentText } from './thoughtStore'
import { dayKey } from './search'
import type { Thought } from './types'

/** 전체 기간의 단어를 점으로, 같은 생각에 함께 나온 단어를 선으로 보여준다. 점을 누르면 그 단어가 든 생각이 아래에 나온다. */
interface GraphViewProps {
  thoughts: Thought[]
  /** 뺀 단어 */
  hidden: string[]
  onHide: (word: string) => void
  onShow: (word: string) => void
}

export default function GraphView({ thoughts, hidden, onHide, onShow }: GraphViewProps) {
  const graph = useMemo(() => buildGraph(thoughts, new Set(hidden)), [thoughts, hidden])
  const [picked, setPicked] = useState<string | null>(null)
  const pickedIndex = graph.nodes.findIndex((n) => n.word === picked)

  // 그림은 React가 다시 그리지 않고, 매 프레임 점과 선의 자리만 바로 옮긴다.
  const svgRef = useRef<SVGSVGElement>(null)
  const alphaRef = useRef(1)
  const dragRef = useRef<{ index: number; moved: boolean; startX: number; startY: number } | null>(null)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || graph.nodes.length === 0) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dots = svg.querySelectorAll<SVGCircleElement>('.graph-dot')
    const hits = svg.querySelectorAll<SVGCircleElement>('.graph-hit')
    const labels = svg.querySelectorAll<SVGTextElement>('.graph-node text')
    const lines = svg.querySelectorAll<SVGLineElement>('.graph-link')

    function draw() {
      graph.nodes.forEach((n, i) => {
        dots[i].setAttribute('cx', String(n.x))
        dots[i].setAttribute('cy', String(n.y))
        hits[i].setAttribute('cx', String(n.x))
        hits[i].setAttribute('cy', String(n.y))
        labels[i].setAttribute('x', String(n.x))
        labels[i].setAttribute('y', String(n.y + n.r + 14))
      })
      graph.links.forEach((l, i) => {
        lines[i].setAttribute('x1', String(graph.nodes[l.a].x))
        lines[i].setAttribute('y1', String(graph.nodes[l.a].y))
        lines[i].setAttribute('x2', String(graph.nodes[l.b].x))
        lines[i].setAttribute('y2', String(graph.nodes[l.b].y))
      })
    }

    alphaRef.current = 1
    if (still) {
      // 움직임을 줄인 설정이면 자리만 잡고 멈춘다.
      for (let i = 0; i < 300; i++) stepGraph(graph, Math.max(1 - i / 200, 0), 0)
      draw()
      return
    }
    let frame = 0
    const loop = (time: number) => {
      stepGraph(graph, alphaRef.current, time)
      alphaRef.current = Math.max(alphaRef.current * 0.985, 0.06) // 가라앉아도 조금은 계속 떠다닌다
      draw()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [graph])

  /** 화면 좌표를 그림 좌표로 */
  function toSvg(e: React.PointerEvent): { x: number; y: number } {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }

  function onDown(e: React.PointerEvent, index: number) {
    const p = toSvg(e)
    dragRef.current = { index, moved: false, startX: p.x, startY: p.y }
    graph.nodes[index].fixed = true
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  }

  function onMove(e: React.PointerEvent) {
    const drag = dragRef.current
    if (!drag) return
    const p = toSvg(e)
    if (!drag.moved && Math.hypot(p.x - drag.startX, p.y - drag.startY) > 4) drag.moved = true
    if (!drag.moved) return
    const n = graph.nodes[drag.index]
    n.x = p.x
    n.y = p.y
    alphaRef.current = Math.max(alphaRef.current, 0.4) // 끌면 이어진 점들이 따라온다
  }

  function onUp(word: string) {
    const drag = dragRef.current
    dragRef.current = null
    if (!drag) return
    graph.nodes[drag.index].fixed = false
    if (!drag.moved) setPicked((cur) => (cur === word ? null : word)) // 끌지 않고 눌렀으면 고른다
  }

  const found = useMemo(
    () =>
      picked === null
        ? []
        : thoughtsWithWord(thoughts, picked).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [thoughts, picked],
  )

  return (
    <section aria-label="연결">
      <h2>생각 속 단어들이 이렇게 이어졌어요.</h2>
      <p className="summary">전체 기간의 생각이에요. 두 번 이상 나온 단어만 보여요. 점이 클수록 자주 나온 단어예요. 점을 누르면 그 단어가 든 생각을 볼 수 있고, 끌어서 옮길 수도 있어요.</p>

      {graph.nodes.length === 0 ? (
        <p className="empty">
          {graph.pending > 0
            ? '단어를 아직 뽑는 중이에요. 잠시 뒤에 다시 와 주세요.'
            : hidden.length > 0
              ? '보여 줄 단어가 없어요. 뺀 단어를 다시 보이게 할 수도 있어요.'
              : '아직 두 번 이상 나온 단어가 없어요. 생각이 쌓이면 이어진 모습이 보여요.'}
        </p>
      ) : (
        <div className="graph">
          <svg ref={svgRef} viewBox={`0 0 ${GRAPH_SIZE.width} ${GRAPH_SIZE.height}`} role="group" aria-label="단어 연결 그림">
            {graph.links.map((l) => (
              <line
                key={`${l.a}-${l.b}`}
                className={`graph-link${l.a === pickedIndex || l.b === pickedIndex ? ' on' : ''}`}
                x1={graph.nodes[l.a].x}
                y1={graph.nodes[l.a].y}
                x2={graph.nodes[l.b].x}
                y2={graph.nodes[l.b].y}
              />
            ))}
            {graph.nodes.map((n, i) => {
              const on = n.word === picked
              return (
                <g
                  key={n.word}
                  className={`graph-node${on ? ' selected' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  aria-label={`${n.word}, ${n.count}개의 생각`}
                  onPointerDown={(e) => onDown(e, i)}
                  onPointerMove={onMove}
                  onPointerUp={() => onUp(n.word)}
                  onPointerCancel={() => {
                    dragRef.current = null
                    n.fixed = false
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setPicked(on ? null : n.word)
                    }
                  }}
                >
                  <circle className="graph-hit" cx={n.x} cy={n.y} r={Math.max(n.r, 16)} />
                  <circle className="graph-dot" cx={n.x} cy={n.y} r={n.r} />
                  <text x={n.x} y={n.y + n.r + 14} textAnchor="middle">
                    {n.word}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      )}

      {graph.nodes.length > 0 && graph.pending > 0 && (
        <p className="summary">단어를 아직 뽑지 못한 생각이 {graph.pending}개 있어요. 뽑으면 여기에 더해져요.</p>
      )}

      {picked !== null && (
        <>
          <p className="summary">
            '{picked}'가 든 생각이 {found.length}개 있어요.
          </p>
          <button
            type="button"
            className="more graph-hide"
            onClick={() => {
              onHide(picked)
              setPicked(null)
            }}
          >
            이 단어 뺄래요
          </button>
          <ul className="list">
            {found.map((t, i) => (
              <Fragment key={t.id}>
                {(i === 0 || dayKey(t.createdAt) !== dayKey(found[i - 1].createdAt)) && (
                  <li className="day-head">
                    <h3>{formatDayHeading(t.createdAt)}</h3>
                  </li>
                )}
                <li className="card">
                  <div className="card-meta">
                    <time dateTime={t.createdAt}>{formatTime(t.createdAt)}</time>
                  </div>
                  <div className="card-body">
                    <p>{currentText(t)}</p>
                  </div>
                  {t.appended.length > 0 && (
                    <ul className="appended">
                      {t.appended.map((a, j) => (
                        <li key={j}>
                          <time dateTime={a.createdAt}>{formatWhen(a.createdAt, t.createdAt)}에 덧붙였어요</time>
                          <p>{a.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              </Fragment>
            ))}
          </ul>
        </>
      )}
      <HiddenList words={hidden} onShow={onShow} />
    </section>
  )
}
