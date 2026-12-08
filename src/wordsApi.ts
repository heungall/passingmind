const raw = import.meta.env.VITE_WORDS_API_URL as string | undefined

/** 단어 뽑기 서버 주소(.env.local의 VITE_WORDS_API_URL). 없으면 단어 뽑기를 건너뛴다. */
export const WORDS_URL = raw ? raw.replace(/\/+$/, '') : ''

/** 잠든 서버를 미리 깨운다. 앱을 열 때 한 번만 부르고, 답은 기다리지 않는다. */
export function wakeServer(): void {
  if (!WORDS_URL) return
  fetch(`${WORDS_URL}/health`, { signal: AbortSignal.timeout(75_000) }).catch(() => {})
}
