import { useState } from 'react'
import HiddenList from './HiddenList'
import { HideIcon } from './icons'
import { weekStats, type Count } from './weekStats'
import type { Thought } from './types'

function Ranking({ title, items, onHide }: { title: string; items: Count[]; onHide?: (word: string) => void }) {
  return (
    <section className="rank" aria-label={title}>
      <h3>{title}</h3>
      <ol>
        {items.map(({ word, count }, i) => (
          <li key={word}>
            <span className="rank-word">{word}</span>
            {onHide && (
              <button type="button" className="rank-hide" aria-label={`${word} 빼기`} title={`${word} 빼기`} onClick={() => onHide(word)}>
                <HideIcon />
              </button>
            )}
            <span className={`rank-count${i === 0 ? ' top' : ''}`}>{count}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

interface StatsProps {
  thoughts: Thought[]
  userName: string
  /** 뺀 단어 */
  hidden: string[]
  onHide: (word: string) => void
  onShow: (word: string) => void
}

/** 최근 7일 동안 많이 나온 단어와 감정 단어 */
export default function Stats({ thoughts, userName, hidden, onHide, onShow }: StatsProps) {
  // 화면을 연 시각 기준으로 한 번만 계산한다.
  const [now] = useState(() => new Date())
  const { words, emotions, pending } = weekStats(thoughts, now, new Set(hidden))
  const empty = words.length === 0 && emotions.length === 0

  return (
    <section aria-label="통계">
      <h2>{userName}님은 요즘 이런 단어를 자주 떠올렸어요.</h2>
      <p className="summary">최근 7일 동안 남긴 생각이에요.</p>

      {empty ? (
        <p className="empty">
          {pending > 0
            ? '단어를 아직 뽑는 중이에요. 잠시 뒤에 다시 와 주세요.'
            : hidden.length > 0
              ? '보여 줄 단어가 없어요. 뺀 단어를 다시 보이게 할 수도 있어요.'
              : '최근 7일 동안 남긴 생각이 없어요. 스쳐 가는 생각을 하나 적어볼까요?'}
        </p>
      ) : (
        <div className="ranks">
          {words.length > 0 && <Ranking title="많이 나온 단어" items={words} onHide={onHide} />}
          {emotions.length > 0 && <Ranking title="많이 쓴 감정 단어" items={emotions} />}
        </div>
      )}

      {!empty && pending > 0 && (
        <p className="summary stats-pending">단어를 아직 뽑지 못한 글이 {pending}개 있어요. 뽑으면 여기에 더해져요.</p>
      )}
      <HiddenList words={hidden} onShow={onShow} />
    </section>
  )
}
