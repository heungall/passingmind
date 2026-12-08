import type { Thought } from './types'

const now = new Date()

/** 지금으로부터 days일 전, 그날 hour시 minute분의 ISO 일시 */
function daysAgo(days: number, hour: number, minute: number): string {
  const d = new Date(now)
  d.setDate(d.getDate() - days)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

/** 지금으로부터 minutes분 전의 ISO 일시 */
function minutesAgo(minutes: number): string {
  return new Date(now.getTime() - minutes * 60_000).toISOString()
}

// 최신순 정렬을 확인할 수 있게 일부러 순서를 섞어 둔다.
export const sampleThoughts: Thought[] = [
  {
    id: 'sample-2',
    text: '요즘 퇴근하고 나면 아무것도 하기 싫다. 운동을 다시 시작해야 할 것 같은데 자꾸 미루게 된다.',
    createdAt: daysAgo(1, 22, 14),
    revisions: [
      {
        text: '요즘 퇴근하고 나면 아무것도 하기 싫다. 그래도 내일부터는 아침에 30분씩 걸어보기로 했다.',
        at: minutesAgo(90),
      },
    ],
    appended: [],
    canceled: false,
  },
  {
    id: 'sample-1',
    text: '지하철에서 우연히 들은 노래가 계속 머릿속에 맴돈다.',
    emotion: '설레다',
    createdAt: minutesAgo(25),
    revisions: [],
    appended: [],
    canceled: false,
  },
  {
    id: 'sample-3',
    text: '이직을 할지 말지 계속 고민 중이다. 지금 회사가 나쁜 건 아닌데, 배우는 게 없는 느낌.',
    emotion: '답답하다',
    createdAt: daysAgo(4, 13, 27),
    revisions: [],
    appended: [
      {
        text: '선배랑 이야기해 보니 조금 정리가 됐다. 일단 포트폴리오부터 다시 정리해 보자.',
        createdAt: daysAgo(2, 20, 5),
      },
    ],
    canceled: false,
  },
]
