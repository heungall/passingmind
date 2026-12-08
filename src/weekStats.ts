import type { Thought } from './types'

/** 통계 기간: 오늘을 포함해 최근 7일 */
export const STATS_DAYS = 7

/** 통계에 보여줄 단어 수 */
export const STATS_TOP = 10

export interface Count {
  word: string
  count: number
}

export interface WeekStats {
  words: Count[]
  emotions: Count[]
  /** 기간 안의 글 중 아직 단어를 못 뽑은 것의 수 */
  pending: number
}

/** 최근 7일이 시작하는 시각: 6일 전 0시 (이 기기 시간대) */
export function statsStart(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (STATS_DAYS - 1))
}

function ranked(counts: Map<string, number>): Count[] {
  return [...counts]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'ko'))
    .slice(0, STATS_TOP)
}

/**
 * 최근 7일 통계. 취소선이 그어진 예전 내용은 빼고, 지금 내용과 덧붙인 내용만 센다.
 * 글이 쓰인 때를 기준으로 하므로, 고친 내용은 고친 일시, 덧붙인 내용은 덧붙인 일시로 본다.
 * 사용자가 뺀 단어(hidden)는 세지 않는다.
 * 단어는 글 하나에서 한 번만 센다(서버가 글마다 중복 없이 준다).
 */
export function weekStats(thoughts: Thought[], now: Date, hidden: ReadonlySet<string> = new Set()): WeekStats {
  const start = statsStart(now).getTime()
  const inWeek = (iso: string) => new Date(iso).getTime() >= start
  const words = new Map<string, number>()
  const emotions = new Map<string, number>()
  let pending = 0

  const addWords = (list: string[] | undefined) => {
    if (!list) {
      pending++
      return
    }
    for (const w of list) if (!hidden.has(w)) words.set(w, (words.get(w) ?? 0) + 1)
  }

  for (const t of thoughts) {
    if (inWeek(t.createdAt)) for (const e of t.emotions) emotions.set(e, (emotions.get(e) ?? 0) + 1)

    const lastRevision = t.revisions.at(-1)
    if (lastRevision) {
      if (inWeek(lastRevision.at)) addWords(lastRevision.words)
    } else if (inWeek(t.createdAt)) {
      addWords(t.words)
    }
    for (const a of t.appended) if (inWeek(a.createdAt)) addWords(a.words)
  }

  return { words: ranked(words), emotions: ranked(emotions), pending }
}
