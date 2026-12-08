/** 고친 기록: 이전 내용은 취소선으로 남고, 이 text가 새 내용이 된다. */
export interface Revision {
  text: string
  at: string // ISO 일시
  /** 이 글에서 뽑은 단어. 없으면 아직 못 뽑은 것이고, 빈 목록이면 뽑았는데 단어가 없는 것이다. */
  words?: string[]
}

/** 예전 생각 아래에 이어 붙인 생각 */
export interface Appended {
  text: string
  createdAt: string // ISO 일시
  /** 이 글에서 뽑은 단어 (Revision.words와 같다) */
  words?: string[]
}

export interface Thought {
  id: string
  /** 처음 쓴 내용. 고쳐도 지우지 않는다. */
  text: string
  /** 처음 쓴 내용에서 뽑은 단어 (Revision.words와 같다) */
  words?: string[]
  /** 단어를 뽑은 규칙 번호(wordFill.ts의 WORDS_VERSION). 이 번호가 지금과 다르면 단어를 버리고 새로 뽑는다. */
  wordsVersion?: string
  /** 감정 단어(선택). 여러 개를 고를 수 있고, 안 적으면 빈 목록이다. */
  emotions: string[]
  createdAt: string // ISO 일시
  /** 고친 순서대로. 마지막 것이 지금 내용이다. */
  revisions: Revision[]
  appended: Appended[]
}
