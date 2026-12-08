import { currentText } from './thoughtStore'
import type { Thought } from './types'

/** 이 기기 시간대 기준 날짜 키. 예: "2026-12-08" */
export function dayKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/** 그날 쓴 생각인지. 덧붙인 날이 아니라 처음 쓴 날로 본다. */
export function isOnDay(thought: Thought, key: string): boolean {
  return dayKey(thought.createdAt) === key
}

/**
 * 단어가 들어간 생각인지. 지금 내용과 덧붙인 내용에서 찾고, 취소선이 그어진 예전 내용은 보지 않는다.
 * 영문은 대소문자를 가리지 않는다.
 */
export function containsWord(thought: Thought, word: string): boolean {
  const q = word.trim().toLowerCase()
  if (q === '') return false
  return [currentText(thought), ...thought.appended.map((a) => a.text)].some((t) => t.toLowerCase().includes(q))
}

/** 써 본 감정 단어와 그 감정을 붙인 생각 수. 많이 쓴 순서, 같으면 가나다순. */
export function emotionCounts(thoughts: Thought[]): { word: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const t of thoughts) for (const w of t.emotions) counts.set(w, (counts.get(w) ?? 0) + 1)
  return [...counts]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'ko'))
}
