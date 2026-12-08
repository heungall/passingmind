import { currentText } from './thoughtStore'
import type { Thought } from './types'

/** 점으로 그릴 단어가 나온 생각 수의 최소치. 한 번만 나온 단어는 그리지 않는다. */
export const MIN_COUNT = 2

/** 선을 그을 두 단어가 함께 나온 생각 수의 최소치. 우연히 한 번 같이 나온 건 잇지 않는다. */
export const MIN_LINK = 2

/** 연결 화면에 그릴 단어(점) 수의 최대치. 휴대폰 화면에서 알아볼 수 있는 만큼만 그린다. */
export const MAX_NODES = 40

export interface GraphNode {
  word: string
  /** 이 단어가 든 생각의 수 */
  count: number
  x: number
  y: number
  vx: number
  vy: number
  /** 점 반지름 */
  r: number
  /** 끌고 있는 동안은 손가락 자리에 붙어 있다 */
  fixed?: boolean
}

export interface GraphLink {
  a: number // nodes의 순서
  b: number
  /** 두 단어가 함께 나온 생각의 수 */
  weight: number
}

export interface Graph {
  nodes: GraphNode[]
  links: GraphLink[]
  /** 아직 단어를 못 뽑은 생각 수 */
  pending: number
}

export const GRAPH_SIZE = { width: 400, height: 400 }
const PAD = { x: 28, y: 20 }

/**
 * 생각 하나의 단어. 취소선 내용은 빼고, 지금 내용과 덧붙인 내용의 단어를 합친다.
 * 단어를 못 뽑은 글은 건너뛰고, 하나라도 건너뛰었으면 missing이 true다.
 */
export function thoughtWords(thought: Thought): { words: Set<string>; missing: boolean } {
  const words = new Set<string>()
  let missing = false
  const lastRevision = thought.revisions.at(-1)
  const parts = [lastRevision ? lastRevision.words : thought.words, ...thought.appended.map((a) => a.words)]
  for (const list of parts) {
    if (!list) missing = true
    else for (const w of list) words.add(w)
  }
  return { words, missing }
}

/** 이 단어가 든 생각들(최신순은 부르는 쪽에서 정한다) */
export function thoughtsWithWord(thoughts: Thought[], word: string): Thought[] {
  return thoughts.filter((t) => thoughtWords(t).words.has(word))
}

/** 점 크기: 한 번 나온 단어는 5, 가장 많이 나온 단어는 24 (반지름). 횟수 차이가 눈에 보이게 한다. */
export function nodeRadius(count: number, max: number): number {
  const t = max > 1 ? (count - 1) / (max - 1) : 0
  return 5 + 19 * Math.pow(t, 0.8)
}

/** 처음 자리: 나선으로 퍼뜨린다(같은 생각이면 늘 같은 모양에서 시작한다). */
function spread(nodes: GraphNode[]) {
  nodes.forEach((node, i) => {
    const angle = i * 2.399963 // 황금각
    const r = 14 * Math.sqrt(i + 1) * 2.4
    node.x = GRAPH_SIZE.width / 2 + Math.cos(angle) * r
    node.y = GRAPH_SIZE.height / 2 + Math.sin(angle) * r
  })
}

/**
 * 점이 서로 밀어내고 선이 당기는 계산을 한 걸음 진행한다. 화면이 그릴 때마다 부른다.
 * alpha는 움직이는 힘(0~1)이다. 아주 작게 남겨 두고, time으로 점마다 살짝 흔들어 계속 떠다니게 한다.
 */
export function stepGraph(graph: Graph, alpha: number, time: number) {
  const { nodes, links } = graph
  const n = nodes.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = nodes[i].x - nodes[j].x
      const dy = nodes[i].y - nodes[j].y
      const d = Math.max(Math.hypot(dx, dy), 1)
      const gap = nodes[i].r + nodes[j].r + 14 // 점끼리 겹치지 않게
      const push = (2200 / (d * d) + (d < gap ? (gap - d) * 0.3 : 0)) * alpha
      const fx = (dx / d) * push
      const fy = (dy / d) * push
      nodes[i].vx += fx
      nodes[i].vy += fy
      nodes[j].vx -= fx
      nodes[j].vy -= fy
    }
  }
  for (const { a, b, weight } of links) {
    const dx = nodes[b].x - nodes[a].x
    const dy = nodes[b].y - nodes[a].y
    const d = Math.max(Math.hypot(dx, dy), 1)
    const rest = nodes[a].r + nodes[b].r + 36
    const pull = (d - rest) * 0.02 * Math.min(weight, 3) * Math.max(alpha, 0.3)
    nodes[a].vx += (dx / d) * pull
    nodes[a].vy += (dy / d) * pull
    nodes[b].vx -= (dx / d) * pull
    nodes[b].vy -= (dy / d) * pull
  }
  nodes.forEach((node, i) => {
    // 가운데로 모으고, 점마다 다른 박자로 살짝 흔든다
    node.vx += (GRAPH_SIZE.width / 2 - node.x) * 0.004 + Math.sin(time / 1300 + i * 1.7) * 0.05
    node.vy += (GRAPH_SIZE.height / 2 - node.y) * 0.004 + Math.cos(time / 1700 + i * 2.3) * 0.05
    if (node.fixed) {
      node.vx = 0
      node.vy = 0
      return
    }
    node.vx *= 0.82
    node.vy *= 0.82
    node.x += node.vx
    node.y += node.vy
    // 그림 칸 밖으로 나가지 않게 한다 (이름 글자 자리까지)
    const px = PAD.x + node.r * 0.5
    node.x = Math.min(GRAPH_SIZE.width - px, Math.max(px, node.x))
    node.y = Math.min(GRAPH_SIZE.height - PAD.y - node.r - 10, Math.max(PAD.y + node.r, node.y))
  })
}

/**
 * 전체 기간의 단어 그래프: 단어가 점, 같은 생각에 함께 나온 단어끼리 선.
 * 두 번 이상 나온 단어만 점으로, 두 번 이상 함께 나온 단어끼리만 선으로 그린다.
 */
export function buildGraph(thoughts: Thought[], hidden: ReadonlySet<string> = new Set()): Graph {
  const counts = new Map<string, number>()
  const perThought: string[][] = []
  let pending = 0
  for (const t of thoughts) {
    const { words: all, missing } = thoughtWords(t)
    if (missing) pending++
    const words = [...all].filter((w) => !hidden.has(w)) // 뺀 단어는 점으로 그리지 않는다
    perThought.push(words)
    for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1)
  }

  const top = [...counts]
    .filter(([, count]) => count >= MIN_COUNT)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .slice(0, MAX_NODES)
  const index = new Map(top.map(([word], i) => [word, i]))
  const maxCount = top[0]?.[1] ?? 1
  const nodes: GraphNode[] = top.map(([word, count]) => ({
    word,
    count,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: nodeRadius(count, maxCount),
  }))

  const pairs = new Map<string, GraphLink>()
  for (const words of perThought) {
    const ids = words.map((w) => index.get(w)).filter((i): i is number => i !== undefined).sort((a, b) => a - b)
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const key = `${ids[i]}-${ids[j]}`
        const link = pairs.get(key)
        if (link) link.weight++
        else pairs.set(key, { a: ids[i], b: ids[j], weight: 1 })
      }
    }
  }
  const links = [...pairs.values()].filter((l) => l.weight >= MIN_LINK)
  spread(nodes)
  return { nodes, links, pending }
}

/** 목록에 쓸 지금 내용 */
export { currentText }
