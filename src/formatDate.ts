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
