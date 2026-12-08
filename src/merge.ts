import { normalize } from './thoughtStore'
import type { Thought } from './types'

/** 같은 글이 양쪽에 있으면 단어가 있는 쪽을 쓴다. */
function withWords<T extends { words?: string[] }>(a: T, b: T): T {
  return a.words ? a : b.words ? { ...a, words: b.words } : a
}

function mergeByKey<T extends { words?: string[] }>(items: T[], key: (item: T) => string): T[] {
  const byKey = new Map<string, T>()
  for (const item of items) {
    const old = byKey.get(key(item))
    byKey.set(key(item), old ? withWords(old, item) : item)
  }
  return [...byKey.values()]
}

/**
 * 같은 생각을 두 기기에서 따로 바꿨을 때 합친다.
 * 고친 기록과 덧붙인 생각은 늘어나기만 하므로, 양쪽 것을 모두 모아 일시 순서로 놓는다.
 * 단어는 어느 한쪽에라도 뽑아 둔 게 있으면 남긴다.
 */
export function mergeThought(a: Thought, b: Thought): Thought {
  const words = a.words ?? b.words
  return normalize({
    ...a,
    ...(words && { words }),
    wordsVersion: a.wordsVersion ?? b.wordsVersion,
    revisions: mergeByKey([...a.revisions, ...b.revisions], (r) => `${r.at}|${r.text}`).sort((x, y) =>
      x.at.localeCompare(y.at),
    ),
    appended: mergeByKey([...a.appended, ...b.appended], (x) => `${x.createdAt}|${x.text}`).sort((x, y) =>
      x.createdAt.localeCompare(y.createdAt),
    ),
  })
}

/** 두 목록을 id로 합친다. */
export function mergeLists(a: Thought[], b: Thought[]): Thought[] {
  const byId = new Map(a.map((t) => [t.id, t]))
  for (const t of b) {
    const mine = byId.get(t.id)
    byId.set(t.id, mine ? mergeThought(mine, t) : t)
  }
  return [...byId.values()]
}
