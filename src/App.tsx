import { useState } from 'react'
import { sampleThoughts } from './sampleThoughts'
import { formatDateTime } from './formatDate'
import type { Thought } from './types'

// 로그인이 아직 없어서 예시 이름을 쓴다.
const USER_NAME = '민지'

// EMOTION_WORDS.md의 기본 예시 8개
const EMOTION_EXAMPLES = ['기쁘다', '재미있다', '고맙다', '편안하다', '미안하다', '무섭다', '슬프다', '아쉽다']

function ThoughtCard({ thought }: { thought: Thought }) {
  // 고친 적이 있으면 처음 내용과 중간 내용은 취소선, 마지막 내용이 지금 내용이다.
  const versions = [thought.text, ...thought.revisions.map((r) => r.text)]
  const last = versions.length - 1

  return (
    <li className={`card${thought.canceled ? ' canceled' : ''}`}>
      <div className="card-meta">
        <time dateTime={thought.createdAt}>{formatDateTime(thought.createdAt)}</time>
        {thought.emotion && <span className="emotion">{thought.emotion}</span>}
      </div>

      <div className="card-body">
        {versions.map((text, i) => (
          <p key={i} className={i < last ? 'struck' : undefined}>
            {text}
            {i > 0 && i === last && (
              <span className="edited-at">{formatDateTime(thought.revisions[i - 1].at)}에 고쳤어요</span>
            )}
          </p>
        ))}
      </div>

      {thought.appended.length > 0 && (
        <ul className="appended">
          {thought.appended.map((a, i) => (
            <li key={i}>
              <time dateTime={a.createdAt}>{formatDateTime(a.createdAt)}에 덧붙였어요</time>
              <p>{a.text}</p>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

export default function App() {
  const [text, setText] = useState('')
  const [emotion, setEmotion] = useState('')
  const [notice, setNotice] = useState('')

  const thoughts = [...sampleThoughts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <main className="app">
      <header className="app-header">
        <h1>Passing mind</h1>
      </header>

      <section className="composer" aria-label="생각 쓰기">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`${USER_NAME}님, 지금 무슨 생각 하고 있어요?`}
          rows={3}
        />
        <input
          value={emotion}
          onChange={(e) => setEmotion(e.target.value)}
          placeholder="지금 기분은 어때요? 안 적어도 괜찮아요."
        />
        <div className="chips">
          {EMOTION_EXAMPLES.map((word) => (
            <button
              key={word}
              type="button"
              className={`chip${emotion === word ? ' selected' : ''}`}
              onClick={() => setEmotion(word)}
            >
              {word}
            </button>
          ))}
        </div>
        <button type="button" className="submit" onClick={() => setNotice('저장은 곧 만들어요. 조금만 기다려 주세요!')}>
          남기기
        </button>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
      </section>

      <section aria-label="지나간 생각">
        <h2>지나간 생각이에요</h2>
        {thoughts.length === 0 ? (
          <p className="empty">아직 남긴 생각이 없어요. 스쳐 가는 생각을 하나 적어볼까요?</p>
        ) : (
          <ul className="list">
            {thoughts.map((t) => (
              <ThoughtCard key={t.id} thought={t} />
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
