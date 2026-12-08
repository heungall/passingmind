import { Fragment, useEffect, useState, useSyncExternalStore } from 'react'
import { EMOTION_EXAMPLES, EMOTION_GROUPS, parseEmotions } from './emotionWords'
import { formatDayHeading, formatTime, formatWhen } from './formatDate'
import {
  appendToThought,
  createThought,
  currentText,
  reviseThought,
  shareText,
  clearLocal,
} from './thoughtStore'
import { copyText } from './copyText'
import Calendar from './Calendar'
import { AppendIcon, CopyIcon, EditIcon } from './icons'
import { containsWord, dayKey, emotionCounts, isOnDay } from './search'
import GraphView from './GraphView'
import Stats from './StatsView'
import { createThoughtStore } from './sync'
import type { Thought } from './types'


/** 화면 */
type View = 'thoughts' | 'stats' | 'graph'

const VIEWS: { id: View; label: string }[] = [
  { id: 'thoughts', label: '생각' },
  { id: 'stats', label: '통계' },
  { id: 'graph', label: '연결' },
]

/** 지나간 생각을 찾는 방법 */
type FindTab = 'all' | 'date' | 'word' | 'emotion'

const TABS: { id: FindTab; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'date', label: '날짜' },
  { id: 'word', label: '단어' },
  { id: 'emotion', label: '감정' },
]

/** 낱말 받침에 맞는 조사. 예: josa('노을', '이', '가') → '이'. 끝 글자가 한글이 아니면 '이(가)'. */
function josa(word: string, withFinal: string, withoutFinal: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  if (code < 0 || code > 11171) return `${withFinal}(${withoutFinal})`
  return code % 28 === 0 ? withoutFinal : withFinal
}

/** "2026-12-08" → "12월 8일" */
function dayLabel(key: string): string {
  const [, mm, dd] = key.split('-')
  return `${Number(mm)}월 ${Number(dd)}일`
}

/** 카드 아래에 열리는 쓰기 칸: 고치기 또는 덧붙이기 */
type BoxKind = 'edit' | 'append'

const BOX_TEXT: Record<BoxKind, { label: string; close: string; submit: string }> = {
  edit: { label: '고칠 내용', close: '안 고칠래요', submit: '고쳐 둘래요' },
  append: { label: '덧붙일 내용', close: '안 붙일래요', submit: '덧붙여 둘래요' },
}

interface ThoughtCardProps {
  thought: Thought
  /** 이 카드에 열려 있는 쓰기 칸. 목록 전체에서 한 번에 하나만 열린다. */
  box: BoxKind | null
  onOpenBox: (kind: BoxKind) => void
  onCloseBox: () => void
  /** 고친 내용을 저장한다. 저장하지 못하면 보여줄 안내 문구를, 저장하면 null을 돌려준다. */
  onRevise: (text: string) => string | null
  /** 덧붙인 내용을 저장한다. 돌려주는 값은 onRevise와 같다. */
  onAppend: (text: string) => string | null
}

function ThoughtCard({ thought, box, onOpenBox, onCloseBox, onRevise, onAppend }: ThoughtCardProps) {
  // 고친 적이 있으면 처음 내용과 중간 내용은 취소선, 마지막 내용이 지금 내용이다.
  const versions = [thought.text, ...thought.revisions.map((r) => r.text)]
  const last = versions.length - 1

  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')

  function openBox(kind: BoxKind) {
    // 고치기는 지금 내용에서 시작하고, 덧붙이기는 빈 칸에서 시작한다.
    setDraft(kind === 'edit' ? currentText(thought) : '')
    setNotice('')
    onOpenBox(kind)
  }

  async function handleCopy() {
    const copied = await copyText(shareText(thought))
    setNotice(copied ? '복사했어요. 원하는 곳에 붙여 넣어 주세요.' : '복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.')
  }

  function submitBox() {
    if (box === 'edit') {
      if (draft.trim() === '') return setNotice('고칠 내용을 적어 주세요. 비워 둘 수는 없어요.')
      if (draft.trim() === currentText(thought)) return setNotice('바뀐 내용이 없어요.')
      setNotice(onRevise(draft) ?? '')
    } else {
      if (draft.trim() === '') return setNotice('덧붙일 내용을 적어 주세요.')
      setNotice(onAppend(draft) ?? '')
    }
  }

  return (
    <li className="card">
      <div className="card-meta">
        <time dateTime={thought.createdAt}>{formatTime(thought.createdAt)}</time>
        {thought.emotions.length > 0 && (
          <span className="emotions">
            {thought.emotions.map((word) => (
              <span key={word} className="emotion">
                {word}
              </span>
            ))}
          </span>
        )}
      </div>

      <div className="card-body">
        {versions.map((text, i) => (
          <div key={i} className="version">
            <p className={i < last ? 'struck' : undefined}>{text}</p>
            {i > 0 && <span className="edited-at">{formatWhen(thought.revisions[i - 1].at, thought.createdAt)}에 고쳤어요</span>}
          </div>
        ))}
      </div>

      {thought.appended.length > 0 && (
        <ul className="appended">
          {thought.appended.map((a, i) => (
            <li key={i}>
              <time dateTime={a.createdAt}>{formatWhen(a.createdAt, thought.createdAt)}에 덧붙였어요</time>
              <p>{a.text}</p>
            </li>
          ))}
        </ul>
      )}

      {box ? (
        <div className="edit-box">
          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value)
              setNotice('')
            }}
            rows={3}
            aria-label={BOX_TEXT[box].label}
            autoFocus
          />
          <div className="card-actions">
            <button type="button" className="action" onClick={onCloseBox}>
              {BOX_TEXT[box].close}
            </button>
            <button type="button" className="action primary" onClick={submitBox}>
              {BOX_TEXT[box].submit}
            </button>
          </div>
        </div>
      ) : (
        <div className="card-actions">
          <button type="button" className="action icon" aria-label="복사하기" title="복사하기" onClick={handleCopy}>
            <CopyIcon />
          </button>
          <button type="button" className="action icon" aria-label="고치기" title="고치기" onClick={() => openBox('edit')}>
            <EditIcon />
          </button>
          <button type="button" className="action icon" aria-label="덧붙이기" title="덧붙이기" onClick={() => openBox('append')}>
            <AppendIcon />
          </button>
        </div>
      )}
      {notice && (
        <p className="notice card-notice" role="status">
          {notice}
        </p>
      )}
    </li>
  )
}

interface AppProps {
  userId: string
  /** "<이름>님"에 쓸 이름 (구글 계정 이름) */
  userName: string
  onSignOut: () => void
}

export default function App({ userId, userName, onSignOut }: AppProps) {
  const [view, setView] = useState<View>('thoughts')
  const [text, setText] = useState('')
  const [emotion, setEmotion] = useState('')
  const [notice, setNotice] = useState('')
  const [showAllEmotions, setShowAllEmotions] = useState(false)
  // 이 기기에 먼저 저장하고 계정(Firebase)에는 뒤에서 올리는 저장소
  const [store] = useState(() => createThoughtStore(userId))
  const { thoughts: saved, unsynced, hidden } = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => store.start(), [store])
  const [openBox, setOpenBox] = useState<{ id: string; kind: BoxKind } | null>(null)

  /** 생각 하나를 바꿔서 저장한다. 저장하지 못하면 화면도 그대로 두고 false를 돌려준다. */
  function updateThought(id: string, change: (t: Thought) => Thought): boolean {
    return store.update(
      saved.map((t) => (t.id === id ? change(t) : t)),
      [id],
    )
  }

  function handleRevise(id: string, newText: string): string | null {
    if (!updateThought(id, (t) => reviseThought(t, newText))) {
      return '이 기기에 저장하지 못했어요. 잠시 뒤에 다시 고쳐 주세요.'
    }
    setOpenBox(null)
    return null
  }

  function handleAppend(id: string, newText: string): string | null {
    if (!updateThought(id, (t) => appendToThought(t, newText))) {
      return '이 기기에 저장하지 못했어요. 잠시 뒤에 다시 덧붙여 주세요.'
    }
    setOpenBox(null)
    return null
  }


  /** 통계와 연결 화면에서 단어를 뺀다. 생각 글은 그대로다. */
  function hideWord(word: string) {
    store.setHidden([...hidden, word])
  }

  function showWord(word: string) {
    store.setHidden(hidden.filter((w) => w !== word))
  }

  const thoughts = [...saved].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  // 지나간 생각 찾기
  const [tab, setTab] = useState<FindTab>('all')
  const [calendarMonth, setCalendarMonth] = useState(() => new Date())
  const [pickedDay, setPickedDay] = useState(() => dayKey(new Date()))
  const [searchWord, setSearchWord] = useState('')
  const [pickedEmotion, setPickedEmotion] = useState<string | null>(null)

  const usedEmotions = emotionCounts(saved)
  const markedDays = new Set(saved.map((t) => dayKey(t.createdAt)))

  // 탭마다 보여줄 생각과 위에 띄울 문구. 아직 고르지 않았으면 shown이 null이다.
  let shown: Thought[] | null = thoughts
  let summary = ''
  let emptyText = '아직 남긴 생각이 없어요. 스쳐 가는 생각을 하나 적어볼까요?'
  if (tab === 'date') {
    shown = thoughts.filter((t) => isOnDay(t, pickedDay))
    summary = `${dayLabel(pickedDay)}에 남긴 생각이 ${shown.length}개 있어요.`
    emptyText = `${dayLabel(pickedDay)}에는 남긴 생각이 없어요.`
  } else if (tab === 'word') {
    if (searchWord.trim() === '') {
      shown = null
      emptyText = '찾고 싶은 단어를 적어 주세요.'
    } else {
      shown = thoughts.filter((t) => containsWord(t, searchWord))
      const w = searchWord.trim()
      summary = `'${w}'${josa(w, '이', '가')} 들어간 생각이 ${shown.length}개 있어요.`
      emptyText = `'${w}'${josa(w, '이', '가')} 들어간 생각이 없어요.`
    }
  } else if (tab === 'emotion') {
    if (pickedEmotion === null) {
      shown = null
      emptyText =
        usedEmotions.length === 0 ? '아직 감정 단어를 붙인 생각이 없어요.' : '모아 보고 싶은 감정을 하나 골라 주세요.'
    } else {
      shown = thoughts.filter((t) => t.emotions.includes(pickedEmotion))
      summary = `'${pickedEmotion}'${josa(pickedEmotion, '을', '를')} 붙인 생각이 ${shown.length}개 있어요.`
    }
  }

  const pickedEmotions = parseEmotions(emotion)

  /** 예시 단어를 누르면 감정 칸에 넣고, 이미 있으면 뺀다. */
  function toggleEmotion(word: string) {
    const next = pickedEmotions.includes(word)
      ? pickedEmotions.filter((w) => w !== word)
      : [...pickedEmotions, word]
    setEmotion(next.join(', '))
  }

  function renderChip(word: string) {
    const picked = pickedEmotions.includes(word)
    return (
      <button
        key={word}
        type="button"
        className={`chip${picked ? ' selected' : ''}`}
        aria-pressed={picked}
        onClick={() => toggleEmotion(word)}
      >
        {word}
      </button>
    )
  }

  const [signOutNotice, setSignOutNotice] = useState('')

  function handleSignOut() {
    // 계정에 올리지 못한 생각이 있으면 로그아웃하지 않는다. 이 기기 저장분을 지우면 사라지기 때문이다.
    if (unsynced > 0) {
      setSignOutNotice('계정에 아직 올리지 못한 생각이 있어요. 인터넷에 연결된 뒤에 로그아웃해 주세요.')
      return
    }
    clearLocal(userId)
    onSignOut()
  }

  function handleSubmit() {
    if (text.trim() === '') {
      setNotice('생각을 먼저 적어 주세요. 한 줄이어도 괜찮아요.')
      return
    }
    const thought = createThought(text, pickedEmotions)
    // 저장에 실패하면 쓴 내용을 지우지 않고 그대로 둔다.
    if (!store.update([thought, ...saved], [thought.id])) {
      setNotice('이 기기에 저장하지 못했어요. 잠시 뒤에 다시 남겨 주세요.')
      return
    }
    setText('')
    setEmotion('')
    setNotice('생각을 남겼어요.')
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>Passing mind</h1>
        <button type="button" className="sign-out" onClick={handleSignOut}>
          로그아웃할래요
        </button>
      </header>
      {unsynced > 0 && (
        <p className="sync-status" role="status">
          아직 계정에 올리지 못한 생각이 {unsynced}개 있어요. 인터넷이 연결되면 올릴게요.
        </p>
      )}
      {signOutNotice && (
        <p className="sync-status" role="status">
          {signOutNotice}
        </p>
      )}

      <div className="tabs" role="tablist" aria-label="화면">
        {VIEWS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            className={`tab${view === id ? ' selected' : ''}`}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {view === 'stats' && <Stats thoughts={saved} userName={userName} hidden={hidden} onHide={hideWord} onShow={showWord} />}

      {view === 'graph' && <GraphView thoughts={saved} hidden={hidden} onHide={hideWord} onShow={showWord} />}

      {view === 'thoughts' && (
      <>
      <section className="composer" aria-label="생각 쓰기">
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setNotice('')
          }}
          placeholder={`${userName}님, 지금 무슨 생각 하고 있어요?`}
          rows={3}
        />
        <input
          value={emotion}
          onChange={(e) => setEmotion(e.target.value)}
          placeholder="지금 기분은 어때요? 안 적어도 괜찮아요."
        />
        <p className="hint">여러 개 골라도 돼요. 직접 쓸 때는 쉼표(,)로 나눠 주세요.</p>
        {showAllEmotions ? (
          EMOTION_GROUPS.map((group) => (
            <div key={group.label} className="emotion-group">
              <h3>{group.label}</h3>
              <div className="chips">{group.words.map(renderChip)}</div>
            </div>
          ))
        ) : (
          <div className="chips">{EMOTION_EXAMPLES.map(renderChip)}</div>
        )}
        <button type="button" className="more" onClick={() => setShowAllEmotions((v) => !v)}>
          {showAllEmotions ? '감정 단어 접을래요' : '감정 단어 더 볼래요'}
        </button>
        <button type="button" className="submit" onClick={handleSubmit}>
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

        <div className="tabs" role="tablist">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`tab${tab === id ? ' selected' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'date' && (
          <Calendar
            month={calendarMonth}
            onChangeMonth={setCalendarMonth}
            selected={pickedDay}
            onSelect={setPickedDay}
            marked={markedDays}
          />
        )}
        {tab === 'word' && (
          <input
            className="search"
            type="search"
            value={searchWord}
            onChange={(e) => setSearchWord(e.target.value)}
            placeholder="어떤 단어가 들어간 생각을 찾아볼까요?"
            aria-label="찾을 단어"
          />
        )}
        {tab === 'emotion' && usedEmotions.length > 0 && (
          <div className="chips find-emotions">
            {usedEmotions.map(({ word, count }) => (
              <button
                key={word}
                type="button"
                className={`chip${pickedEmotion === word ? ' selected' : ''}`}
                aria-pressed={pickedEmotion === word}
                onClick={() => setPickedEmotion(pickedEmotion === word ? null : word)}
              >
                {word} <span className="count">{count}</span>
              </button>
            ))}
          </div>
        )}

        {summary && shown && shown.length > 0 && <p className="summary">{summary}</p>}
        {shown === null || shown.length === 0 ? (
          <p className="empty">{emptyText}</p>
        ) : (
          <ul className="list">
            {shown.map((t, i) => (
              <Fragment key={t.id}>
                {(i === 0 || dayKey(t.createdAt) !== dayKey(shown[i - 1].createdAt)) && (
                  <li className="day-head">
                    <h3>{formatDayHeading(t.createdAt)}</h3>
                  </li>
                )}
                <ThoughtCard
                  thought={t}
                  box={openBox?.id === t.id ? openBox.kind : null}
                  onOpenBox={(kind) => setOpenBox({ id: t.id, kind })}
                  onCloseBox={() => setOpenBox(null)}
                  onRevise={(newText) => handleRevise(t.id, newText)}
                  onAppend={(newText) => handleAppend(t.id, newText)}
                />
              </Fragment>
            ))}
          </ul>
        )}
      </section>
      </>
      )}
    </main>
  )
}
