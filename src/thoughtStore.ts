import type { Thought } from './types'
import { clearHidden } from './hiddenWords'
import { WORDS_VERSION } from './wordFill'

// 이 기기(브라우저)에 저장하는 곳. 계정마다 따로 둬서 한 기기를 여러 계정이 써도 섞이지 않는다.
// 계정(Supabase)으로 올리는 일은 sync.ts가 한다.
const cacheKey = (userId: string) => `passingmind.thoughts.${userId}`
const pendingKey = (userId: string) => `passingmind.pending.${userId}`
/** 로그인을 만들기 전에 쓰던 저장 칸. 첫 로그인 때 계정으로 옮기고 지운다. */
const LEGACY_KEY = 'passingmind.thoughts.v1'

/**
 * 저장된 값을 지금 모양의 Thought로 맞춘다. 모르는 값은 버리고 순서를 고정한다.
 * - 감정 하나(emotion) → 감정 목록(emotions)
 * - 생각 전체 취소(canceled)는 만들지 않기로 해서 값을 버린다.
 */
export function normalize(item: Thought & { emotion?: string; canceled?: boolean }): Thought {
  // 지금과 다른 규칙으로 뽑은 단어는 버린다(다시 뽑게 된다). 도장이 없으면 예전 규칙이다.
  const fresh = item.wordsVersion === WORDS_VERSION
  const keep = <T extends { words?: string[] }>(x: T): T => {
    const { words, ...rest } = x
    return (fresh && Array.isArray(words) ? { ...rest, words } : rest) as T
  }
  return {
    id: item.id,
    text: item.text,
    ...(fresh && Array.isArray(item.words) && { words: item.words }),
    ...(fresh && { wordsVersion: WORDS_VERSION }),
    emotions: Array.isArray(item.emotions) ? item.emotions : item.emotion ? [item.emotion] : [],
    createdAt: item.createdAt,
    revisions: Array.isArray(item.revisions) ? item.revisions.map(keep) : [],
    appended: Array.isArray(item.appended) ? item.appended.map(keep) : [],
  }
}

function readList(key: string): Thought[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(normalize) : []
  } catch {
    return []
  }
}

/** 이 기기에 저장된 이 계정의 생각. 없거나 깨져 있으면 빈 목록. */
export function loadLocal(userId: string): Thought[] {
  return readList(cacheKey(userId))
}

/** 이 계정의 생각 목록 전체를 이 기기에 저장한다. 저장하지 못하면 false. */
export function saveLocal(userId: string, thoughts: Thought[]): boolean {
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(thoughts))
    return true
  } catch {
    return false
  }
}

/** 아직 계정에 올리지 못한 생각 id들 */
export function loadPending(userId: string): Set<string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(pendingKey(userId)) ?? '[]')
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

export function savePending(userId: string, ids: Set<string>): void {
  try {
    localStorage.setItem(pendingKey(userId), JSON.stringify([...ids]))
  } catch {
    // 못 적어도 다음에 앱을 열 때 전체를 다시 맞춰 보므로 넘어간다.
  }
}

/** 로그인 전에 이 기기에 남긴 생각. 없으면 빈 목록. */
export function loadLegacy(): Thought[] {
  return readList(LEGACY_KEY)
}

export function clearLegacy(): void {
  localStorage.removeItem(LEGACY_KEY)
}

/** 로그아웃할 때 이 계정의 생각을 이 기기에서 지운다. 계정에는 그대로 남아 있다. */
export function clearLocal(userId: string): void {
  localStorage.removeItem(cacheKey(userId))
  localStorage.removeItem(pendingKey(userId))
  clearHidden(userId)
}

/** crypto.randomUUID는 https나 localhost에서만 있어서, 폰에서 http로 열 때를 위해 대신 만든다. */
function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** 새 생각을 만든다. 쓴 일시는 지금 시각으로 자동 기록한다. 감정 단어는 여러 개일 수 있고, 없으면 빈 목록이다. */
export function createThought(text: string, emotions: string[]): Thought {
  return {
    id: newId(),
    text: text.trim(),
    emotions,
    createdAt: new Date().toISOString(),
    revisions: [],
    appended: [],
  }
}

/** 지금 내용: 고친 적이 있으면 마지막으로 고친 내용, 없으면 처음 쓴 내용 */
export function currentText(thought: Thought): string {
  return thought.revisions.at(-1)?.text ?? thought.text
}

/** 생각을 고친다. 처음 내용과 예전에 고친 내용은 그대로 두고, 고친 내용과 일시를 뒤에 붙인다. */
export function reviseThought(thought: Thought, text: string): Thought {
  return {
    ...thought,
    revisions: [...thought.revisions, { text: text.trim(), at: new Date().toISOString() }],
  }
}

/** 예전 생각 아래에 새 생각을 덧붙인다. 덧붙인 일시는 따로 기록한다. */
export function appendToThought(thought: Thought, text: string): Thought {
  return {
    ...thought,
    appended: [...thought.appended, { text: text.trim(), createdAt: new Date().toISOString() }],
  }
}

/** 복사해서 붙여넣을 글: 지금 내용과 덧붙인 내용만. 취소선 내용, 감정 단어, 일시는 넣지 않는다. */
export function shareText(thought: Thought): string {
  return [currentText(thought), ...thought.appended.map((a) => a.text)].join('\n')
}
