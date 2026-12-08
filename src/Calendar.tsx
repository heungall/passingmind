import { useState } from 'react'
import { dayKey } from './search'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

interface CalendarProps {
  /** 보여줄 달의 아무 날 */
  month: Date
  onChangeMonth: (month: Date) => void
  /** 고른 날의 키 (예: "2026-12-08") */
  selected: string
  onSelect: (key: string) => void
  /** 생각을 남긴 날의 키들. 점으로 표시한다. */
  marked: Set<string>
}

export default function Calendar({ month, onChangeMonth, selected, onSelect, marked }: CalendarProps) {
  const year = month.getFullYear()
  const m = month.getMonth()
  const firstWeekday = new Date(year, m, 1).getDay()
  const daysInMonth = new Date(year, m + 1, 0).getDate()
  // 화면을 연 날을 오늘로 본다.
  const [today] = useState(() => dayKey(new Date()))

  // 앞쪽 빈칸 + 1일부터 말일까지
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" className="month-nav" onClick={() => onChangeMonth(new Date(year, m - 1, 1))} aria-label="지난달 볼래요">
          ‹
        </button>
        <strong>
          {year}년 {m + 1}월
        </strong>
        <button type="button" className="month-nav" onClick={() => onChangeMonth(new Date(year, m + 1, 1))} aria-label="다음 달 볼래요">
          ›
        </button>
      </div>
      <div className="calendar-grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="weekday">
            {w}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={`blank-${i}`} />
          const key = dayKey(new Date(year, m, day))
          const classes = ['day', key === selected && 'selected', key === today && 'today', marked.has(key) && 'marked']
          return (
            <button
              key={key}
              type="button"
              className={classes.filter(Boolean).join(' ')}
              aria-pressed={key === selected}
              aria-label={`${m + 1}월 ${day}일${marked.has(key) ? ', 남긴 생각이 있어요' : ''}`}
              onClick={() => onSelect(key)}
            >
              {day}
            </button>
          )
        })}
      </div>
    </div>
  )
}
