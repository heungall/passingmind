// 뺀 단어: 통계와 연결 화면에서 보이지 않게 한 단어들. 생각 글은 건드리지 않는다.
// 이 기기(계정마다 따로)에 먼저 저장하고, 계정에는 sync.ts가 users/{uid}/settings/hiddenWords 한 문서로 올린다.

export interface HiddenWords {
  words: string[]
  /** 마지막으로 바꾼 일시(ISO). 두 기기가 다르면 나중에 바꾼 쪽을 쓴다. */
  updatedAt: string
}

export const EMPTY_HIDDEN: HiddenWords = { words: [], updatedAt: '' }

const key = (userId: string) => `passingmind.hidden.${userId}`

/** 저장된 값을 HiddenWords로 맞춘다. 깨져 있으면 빈 값. */
export function normalizeHidden(raw: unknown): HiddenWords {
  const r = raw as Partial<HiddenWords> | null
  if (!r || !Array.isArray(r.words)) return EMPTY_HIDDEN
  const words = [...new Set(r.words.filter((w): w is string => typeof w === 'string' && w !== ''))]
  return { words, updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : '' }
}

export function loadHidden(userId: string): HiddenWords {
  try {
    return normalizeHidden(JSON.parse(localStorage.getItem(key(userId)) ?? 'null'))
  } catch {
    return EMPTY_HIDDEN
  }
}

/** 이 기기에 저장한다. 저장하지 못하면 false. */
export function saveHidden(userId: string, hidden: HiddenWords): boolean {
  try {
    localStorage.setItem(key(userId), JSON.stringify(hidden))
    return true
  } catch {
    return false
  }
}

export function clearHidden(userId: string): void {
  localStorage.removeItem(key(userId))
}
