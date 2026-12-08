import type { Thought } from './types'

// 로그인 전이라 이 기기(브라우저) 안에만 저장한다. 계정 저장(todo 9번)은 이 파일을 바꿔서 붙인다.
const STORAGE_KEY = 'passingmind.thoughts.v1'

/**
 * 예전 모양으로 남은 생각을 지금 모양으로 옮긴다.
 * - 감정 하나(emotion) → 감정 목록(emotions)
 * - 생각 전체 취소(canceled)는 만들지 않기로 해서 값을 버린다.
 */
function upgrade(item: Thought & { emotion?: string; canceled?: boolean }): Thought {
  const { emotion, canceled: _dropped, ...rest } = item
  return { ...rest, emotions: Array.isArray(rest.emotions) ? rest.emotions : emotion ? [emotion] : [] }
}

/** 저장된 생각을 읽는다. 없거나 깨져 있으면 빈 목록을 돌려준다. */
export function loadThoughts(): Thought[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(upgrade) : []
  } catch {
    return []
  }
}

/** 생각 목록 전체를 저장한다. 저장하지 못하면 false를 돌려준다. */
export function saveThoughts(thoughts: Thought[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(thoughts))
    return true
  } catch {
    return false
  }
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
