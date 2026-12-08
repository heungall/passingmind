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
  emotion?: string
  createdAt: string // ISO 일시
  /** 고친 순서대로. 마지막 것이 지금 내용이다. */
  revisions: Revision[]
  appended: Appended[]
  /** 생각 전체 취소(취소선). 되돌릴 수 있다. */
  canceled: boolean
}
