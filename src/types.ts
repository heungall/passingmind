/** 고친 기록: 이전 내용은 취소선으로 남고, 이 text가 새 내용이 된다. */
export interface Revision {
  text: string
  at: string // ISO 일시
}

/** 예전 생각 아래에 이어 붙인 생각 */
export interface Appended {
  text: string
  createdAt: string // ISO 일시
}

export interface Thought {
  id: string
  /** 처음 쓴 내용. 고쳐도 지우지 않는다. */
  text: string
  /** 감정 단어(선택). 여러 개를 고를 수 있고, 안 적으면 빈 목록이다. */
  emotions: string[]
  createdAt: string // ISO 일시
  /** 고친 순서대로. 마지막 것이 지금 내용이다. */
  revisions: Revision[]
  appended: Appended[]
}
