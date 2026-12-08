import type { ReactNode } from 'react'

/** 선 아이콘. 색은 글자색(currentColor)을 따라가고, 화면 읽기 프로그램에는 숨긴다(이름은 버튼이 붙인다). */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/** 복사하기: 겹친 네모 */
export function CopyIcon() {
  return (
    <Icon>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </Icon>
  )
}

/** 고치기: 연필 */
export function EditIcon() {
  return (
    <Icon>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z" />
      <path d="M14 8l3 3" />
    </Icon>
  )
}

/** 덧붙이기: 말풍선(안에 글 두 줄) */
export function AppendIcon() {
  return (
    <Icon>
      <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
      <path d="M8 9.5h8" />
      <path d="M8 12.5h5" />
    </Icon>
  )
}

/** 단어 빼기: 눈에 빗금(안 보이게) */
export function HideIcon() {
  return (
    <Icon>
      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M4 4l16 16" />
    </Icon>
  )
}
