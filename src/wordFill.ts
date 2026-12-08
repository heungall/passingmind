import type { Thought } from './types'

/** 서버(server/main.py)가 받는 한도와 맞춘다. */
export const MAX_BATCH = 50
export const MAX_CHARS = 5000

/** 서버가 잠들어 있으면 깨는 데 1분쯤 걸려서 넉넉히 기다린다. */
const TIMEOUT_MS = 75_000

/**
 * 서버(server/words.py)의 단어 뽑기 규칙 번호. 규칙을 바꾸면 올려서, 이미 뽑아 둔 단어를 다시 뽑게 한다.
 * 2: 사람 이름과 직함(윤주님, 팀장)을 뺀다.
 */
export const WORDS_VERSION = '2'

/** 글마다 뽑아 둔 단어를 비운다(처음 글, 고친 글, 덧붙인 글). 글 내용은 그대로다. */
export function clearWords(t: Thought): Thought {
  const { words: _words, ...rest } = t
  return {
    ...rest,
    revisions: t.revisions.map(({ words: _w, ...r }) => r),
    appended: t.appended.map(({ words: _w, ...a }) => a),
  }
}

/** 아직 단어를 못 뽑은 글들(처음 내용, 고친 내용, 덧붙인 내용). 같은 글은 한 번만. */
export function textsMissingWords(thoughts: Thought[]): string[] {
  const texts = new Set<string>()
  for (const t of thoughts) {
    if (!t.words) texts.add(t.text)
    for (const r of t.revisions) if (!r.words) texts.add(r.text)
    for (const a of t.appended) if (!a.words) texts.add(a.text)
  }
  return [...texts]
}

/**
 * 뽑은 단어를 글에 채운다. 글이 같으면 단어도 같으므로 글 내용으로 찾아 넣는다.
 * 분석하는 동안 생각이 또 바뀌었어도 안전하고, 이미 단어가 있는 글은 건드리지 않는다.
 */
export function applyWords(
  thoughts: Thought[],
  words: Map<string, string[]>,
): { thoughts: Thought[]; changed: string[] } {
  const changed: string[] = []
  const next = thoughts.map((t) => {
    let touched = false
    const fill = <T extends { text: string; words?: string[] }>(item: T): T => {
      const found = item.words ? undefined : words.get(item.text)
      if (!found) return item
      touched = true
      return { ...item, words: found }
    }
    const filled = { ...fill(t), revisions: t.revisions.map(fill), appended: t.appended.map(fill) }
    if (!touched) return t
    changed.push(t.id)
    return filled
  })
  return { thoughts: next, changed }
}

/**
 * 서버에 글을 보내 단어를 받는다. 로그인 토큰과 글만 보낸다.
 * 한 번에 50개씩 보내고, 하나라도 실패하면 거기서 멈춘다(받은 것까지는 돌려준다).
 */
export async function requestWords(
  baseUrl: string,
  token: string,
  texts: string[],
): Promise<{ words: Map<string, string[]>; failed: boolean }> {
  const words = new Map<string, string[]>()
  for (let i = 0; i < texts.length; i += MAX_BATCH) {
    const batch = texts.slice(i, i + MAX_BATCH)
    try {
      const res = await fetch(`${baseUrl}/words`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        // 서버는 글 하나를 5000자까지만 받는다. 아주 긴 글은 앞부분에서만 단어를 뽑는다.
        body: JSON.stringify({ texts: batch.map((t) => t.slice(0, MAX_CHARS)) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!res.ok) return { words, failed: true }
      const body = (await res.json()) as { words?: unknown }
      const got = body.words
      if (!Array.isArray(got) || got.length !== batch.length) return { words, failed: true }
      batch.forEach((text, j) => {
        const list = got[j]
        if (Array.isArray(list)) words.set(text, list.filter((w): w is string => typeof w === 'string'))
      })
    } catch {
      return { words, failed: true }
    }
  }
  return { words, failed: false }
}
