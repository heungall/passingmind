import { dayKey } from './search'

const formatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

/** 예: "2026년 12월 8일 오후 6:42" */
export function formatDateTime(iso: string): string {
  return formatter.format(new Date(iso))
}

const timeFormatter = new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit' })

/** 예: "오후 6:42" */
export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso))
}

const dayFormatter = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })
const dayYearFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
})

/** 날짜 묶음 제목. 예: "12월 8일 화요일" (올해가 아니면 "2025년 12월 30일 화요일") */
export function formatDayHeading(iso: string): string {
  const date = new Date(iso)
  return (date.getFullYear() === new Date().getFullYear() ? dayFormatter : dayYearFormatter).format(date)
}

/** 같은 날이면 시각만, 다른 날이면 날짜와 시각. base는 기준이 되는 일시(그 생각을 쓴 때). */
export function formatWhen(iso: string, base: string): string {
  return dayKey(iso) === dayKey(base) ? formatTime(iso) : formatDateTime(iso)
}
