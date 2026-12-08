import { useState } from 'react'
import { weekStats, type Count } from './weekStats'
import type { Thought } from './types'

function Ranking({ title, items }: { title: string; items: Count[] }) {
  return (
    <section className="rank" aria-label={title}>
      <h3>{title}</h3>
      <ol>
        {items.map(({ word, count }, i) => (
          <li key={word}>
            <span>{word}</span>
            <span className={`rank-count${i === 0 ? ' top' : ''}`}>{count}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** 최근 7일 동안 많이 나온 단어와 감정 단어 */
export default function Stats({ thoughts, userName }: { thoughts: Thought[]; userName: string }) {
  // 화면을 연 시각 기준으로 한 번만 계산한다.
  const [now] = useState(() => new Date())
  const { words, emotions, pending } = weekStats(thoughts, now)
  const empty = words.length === 0 && emotions.length === 0

  return (
    <section aria-label="통계">
      <h2>{userName}님은 요즘 이런 단어를 자주 떠올렸어요.</h2>
      <p className="summary">최근 7일 동안 남긴 생각이에요.</p>

      {empty ? (
        <p className="empty">
          {pending > 0
            ? '단어를 아직 뽑는 중이에요. 잠시 뒤에 다시 와 주세요.'
            : '최근 7일 동안 남긴 생각이 없어요. 스쳐 가는 생각을 하나 적어볼까요?'}
        </p>
      ) : (
        <div className="ranks">
          {words.length > 0 && <Ranking title="많이 나온 단어" items={words} />}
          {emotions.length > 0 && <Ranking title="많이 쓴 감정 단어" items={emotions} />}
        </div>
      )}

      {!empty && pending > 0 && (
        <p className="summary stats-pending">단어를 아직 뽑지 못한 글이 {pending}개 있어요. 뽑으면 여기에 더해져요.</p>
      )}
    </section>
  )
}
