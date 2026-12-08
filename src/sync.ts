import { collection, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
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
import { EMPTY_HIDDEN, loadHidden, normalizeHidden, saveHidden, type HiddenWords } from './hiddenWords'
import { mergeLists } from './merge'
import { applyWords, requestWords, textsMissingWords } from './wordFill'
import { WORDS_URL, wakeServer } from './wordsApi'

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

/** 뺀 단어가 저장된 곳: users/{uid}/settings/hiddenWords */
const hiddenDoc = (userId: string) => doc(db!, 'users', userId, 'settings', 'hiddenWords')

/** 계정에 저장된 뺀 단어를 가져온다. 아직 없으면 빈 값, 안 되면 null. */
async function fetchHidden(userId: string): Promise<HiddenWords | null> {
  if (!db) return null
  try {
    const snap = await getDoc(hiddenDoc(userId))
    return snap.exists() ? normalizeHidden(snap.data()) : EMPTY_HIDDEN
  } catch {
    return null
  }
}

async function pushHidden(userId: string, hidden: HiddenWords): Promise<boolean> {
  if (!db) return true
  try {
    await setDoc(hiddenDoc(userId), hidden)
    return true
  } catch {
    return false
  }
}

export interface StoreSnapshot {
  /** 통계와 연결 화면에서 뺀 단어 */
  hidden: string[]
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

  let hidden = loadHidden(userId)
  let snapshot: StoreSnapshot = { thoughts, unsynced: pending.size, hidden: hidden.words }
  const listeners = new Set<() => void>()
  let chain = Promise.resolve()

  function emit() {
    snapshot = { thoughts, unsynced: pending.size, hidden: hidden.words }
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

  let analyzing = false
  let analyzeAgain = false

  /**
   * 아직 단어를 못 뽑은 글들의 단어를 서버에서 받아 채운다.
   * 저장과는 따로 돌아서, 서버가 잠들어 있어도 저장은 기다리지 않는다. 실패하면 다음에 다시 한다.
   */
  async function analyze() {
    if (!WORDS_URL) return
    if (analyzing) {
      analyzeAgain = true // 하는 동안 새 글이 생겼으면 끝나고 한 번 더
      return
    }
    analyzing = true
    try {
      do {
        analyzeAgain = false
        const texts = textsMissingWords(thoughts)
        if (texts.length === 0) break
        const token = await auth?.currentUser?.getIdToken()
        if (!token) break
        const { words, failed } = await requestWords(WORDS_URL, token, texts)
        if (words.size > 0) {
          const result = applyWords(thoughts, words)
          if (result.changed.length > 0 && saveLocal(userId, result.thoughts)) {
            thoughts = result.thoughts
            setPending(new Set([...pending, ...result.changed]))
            emit()
            void enqueue(push)
          }
        }
        if (failed) break // 앱을 다시 열거나 인터넷이 다시 될 때 또 해 본다
      } while (analyzeAgain)
    } finally {
      analyzing = false
    }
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
    await syncHidden()
  }

  /** 뺀 단어를 계정과 맞춘다. 나중에 바꾼 쪽이 이긴다. */
  async function syncHidden() {
    const remote = await fetchHidden(userId)
    if (remote === null) return
    if (remote.updatedAt > hidden.updatedAt) {
      if (saveHidden(userId, remote)) {
        hidden = remote
        emit()
      }
    } else if (hidden.updatedAt > remote.updatedAt) {
      await pushHidden(userId, hidden)
    }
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
      void analyze()
      return true
    },

    /** 뺀 단어 목록을 바꾼다. 이 기기에 저장하지 못하면 false. */
    setHidden(words: string[]): boolean {
      const next = { words: [...new Set(words)], updatedAt: new Date().toISOString() }
      if (!saveHidden(userId, next)) return false
      hidden = next
      emit()
      void enqueue(syncHidden)
      return true
    },

    /** 계정과 맞추기 시작한다. 돌려주는 함수를 부르면 멈춘다. */
    start() {
      const sync = () => {
        void enqueue(pull)
        void analyze()
      }
      const onVisible = () => document.visibilityState === 'visible' && sync()
      window.addEventListener('online', sync)
      document.addEventListener('visibilitychange', onVisible)
      wakeServer() // 쓰는 사이에 단어 서버가 깨어나도록 앱을 열 때 한 번 부른다
      sync()
      return () => {
        window.removeEventListener('online', sync)
        document.removeEventListener('visibilitychange', onVisible)
      }
    },
  }
}

export type ThoughtStore = ReturnType<typeof createThoughtStore>
