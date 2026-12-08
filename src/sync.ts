import { collection, doc, getDocs, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import {
  clearLegacy,
  loadLegacy,
  loadLocal,
  loadPending,
  normalize,
  saveLocal,
  savePending,
} from './thoughtStore'
import type { Thought } from './types'

/**
 * 같은 생각을 두 기기에서 따로 바꿨을 때 합친다.
 * 고친 기록과 덧붙인 생각은 늘어나기만 하므로, 양쪽 것을 모두 모아 일시 순서로 놓는다.
 */
export function mergeThought(a: Thought, b: Thought): Thought {
  const revisions = new Map([...a.revisions, ...b.revisions].map((r) => [`${r.at}|${r.text}`, r]))
  const appended = new Map([...a.appended, ...b.appended].map((x) => [`${x.createdAt}|${x.text}`, x]))
  return normalize({
    ...a,
    revisions: [...revisions.values()].sort((x, y) => x.at.localeCompare(y.at)),
    appended: [...appended.values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt)),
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

/** 이 계정의 생각이 모인 곳: users/{uid}/thoughts */
const thoughtsOf = (userId: string) => collection(db!, 'users', userId, 'thoughts')

/** 계정에 저장된 생각 전체를 가져온다. 인터넷이 안 되거나 실패하면 null. */
export async function fetchRemote(userId: string): Promise<Thought[] | null> {
  if (!db) return null
  try {
    const snap = await getDocs(thoughtsOf(userId))
    return snap.docs.map((d) => normalize(d.data() as Thought))
  } catch {
    return null
  }
}

/** 생각들을 계정에 올린다(있으면 덮어쓴다). 올렸으면 true. */
export async function pushThoughts(userId: string, thoughts: Thought[]): Promise<boolean> {
  if (!db || thoughts.length === 0) return true
  try {
    // 한 번에 쓸 수 있는 수(500)를 넘지 않게 나눠서 올린다.
    for (let i = 0; i < thoughts.length; i += 400) {
      const batch = writeBatch(db)
      for (const t of thoughts.slice(i, i + 400)) batch.set(doc(thoughtsOf(userId), t.id), t)
      await batch.commit()
    }
    return true
  } catch {
    return false
  }
}

export interface StoreSnapshot {
  thoughts: Thought[]
  /** 아직 계정에 올리지 못한 생각 수 */
  unsynced: number
}

/**
 * 한 계정의 생각 저장소. 이 기기에 먼저 저장하고, 계정에는 뒤에서 올린다.
 * - 바꾸면: 이 기기에 저장 → "올릴 것"에 표시 → 올리기
 * - 앱을 열 때, 인터넷이 다시 될 때, 앱으로 돌아올 때: 계정 것을 가져와 합치고 다른 것을 올린다
 * 계정과 주고받는 일은 한 번에 하나씩 순서대로 한다.
 */
export function createThoughtStore(userId: string) {
  let thoughts = loadLocal(userId)
  let pending = loadPending(userId)

  // 로그인 전에 이 기기에 남긴 생각은 이 계정으로 옮긴다.
  const legacy = loadLegacy()
  if (legacy.length > 0) {
    thoughts = mergeLists(thoughts, legacy)
    if (saveLocal(userId, thoughts)) {
      pending = new Set([...pending, ...legacy.map((t) => t.id)])
      savePending(userId, pending)
      clearLegacy()
    }
  }

  let snapshot: StoreSnapshot = { thoughts, unsynced: pending.size }
  const listeners = new Set<() => void>()
  let chain = Promise.resolve()

  function emit() {
    snapshot = { thoughts, unsynced: pending.size }
    listeners.forEach((l) => l())
  }

  function setPending(next: Set<string>) {
    pending = next
    savePending(userId, pending)
  }

  /** 계정과 주고받는 일을 줄 세운다. */
  function enqueue(task: () => Promise<void>): Promise<void> {
    chain = chain.then(task).catch(() => {})
    return chain
  }

  /** 올릴 것만 올린다. 올리는 동안 또 바뀐 생각은 다음에 다시 올린다. */
  async function push() {
    if (pending.size === 0) return
    const sent = new Map(thoughts.filter((t) => pending.has(t.id)).map((t) => [t.id, JSON.stringify(t)]))
    if (!(await pushThoughts(userId, thoughts.filter((t) => sent.has(t.id))))) return
    const now = new Map(thoughts.map((t) => [t.id, JSON.stringify(t)]))
    setPending(new Set([...pending].filter((id) => !sent.has(id) || sent.get(id) !== now.get(id))))
    emit()
  }

  /** 계정 것을 가져와 합치고, 계정과 다른 것을 올린다. */
  async function pull() {
    const remote = await fetchRemote(userId)
    if (remote === null) return
    const merged = mergeLists(remote, thoughts)
    const remoteJson = new Map(remote.map((t) => [t.id, JSON.stringify(t)]))
    const differ = merged.filter((t) => remoteJson.get(t.id) !== JSON.stringify(t)).map((t) => t.id)
    if (saveLocal(userId, merged)) thoughts = merged
    setPending(new Set([...pending, ...differ]))
    emit()
    await push()
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => snapshot,

    /** 목록을 바꾼다. 이 기기에 저장하지 못하면 false (화면도 그대로). */
    update(next: Thought[], changedIds: string[]): boolean {
      if (!saveLocal(userId, next)) return false
      thoughts = next
      setPending(new Set([...pending, ...changedIds]))
      emit()
      void enqueue(push)
      return true
    },

    /** 계정과 맞추기 시작한다. 돌려주는 함수를 부르면 멈춘다. */
    start() {
      const sync = () => void enqueue(pull)
      const onVisible = () => document.visibilityState === 'visible' && sync()
      window.addEventListener('online', sync)
      document.addEventListener('visibilitychange', onVisible)
      sync()
      return () => {
        window.removeEventListener('online', sync)
        document.removeEventListener('visibilitychange', onVisible)
      }
    },
  }
}

export type ThoughtStore = ReturnType<typeof createThoughtStore>
