# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 무엇을 만드나
Passing mind: 스쳐 지나가는 생각을 기록하고, 생각 속 단어로 요즘 관심사를 보여주는 앱. "내 생각의 옵시디언 화면". 전체 기준은 [SPEC.md](SPEC.md).

## 누가 쓰나
생각이 늘 스쳐 지나간다고 느끼는 사람. 주로 휴대폰으로 쓰고, 로그인해서 컴퓨터에서도 같은 생각을 본다. 로그인은 한 번 하면 계속 유지된다.

## 명령
Vite + React + TypeScript. `npm run dev` (개발 서버, 5173), `npm run build` (타입 검사 + 빌드). 로그인은 Firebase 구글 로그인. 생각은 이 기기(localStorage, 계정별 키 `passingmind.thoughts.<uid>`)에 먼저 저장하고 `src/sync.ts`가 Firestore(`users/{uid}/thoughts`)로 올리고 합친다. Firebase 설정은 `.env.local`(예시 `.env.example`), 보안 규칙은 `firestore.rules`. 단어 뽑기는 `server/`(파이썬 + Kiwi, Render)가 하고, 앱은 `src/wordFill.ts`로 글마다 `words`를 채운다(주소는 `VITE_WORDS_API_URL`). 배포 순서는 [DEPLOY.md](DEPLOY.md). `src/sampleThoughts.ts`의 예시 데이터는 지금 화면에서 쓰지 않는다.

## 매번 지킬 것
- 생각을 쓴 일시(날짜와 몇 시 몇 분)는 자동으로 기록한다. 감정 단어는 선택이고 자유롭게 쓴다.
- 지나간 생각은 지우지 않는다. 고치면 원래 내용에 취소선을 긋고 옆에 고친 내용과 고친 일시를 붙인다.
- 예전 생각 아래에 덧붙일 수 있고, 덧붙인 생각에는 따로 일시를 남긴다.
- 첫 화면은 최신순 리스트다.
- 통계는 최근 7일 기준, 연결 화면은 전체 기간 기준이다. 취소선 내용은 통계에서 뺀다.
- 연결 화면은 단어가 점이고, 같은 생각에 함께 나온 단어끼리 잇는다.
- 감정 예시 단어는 [EMOTION_WORDS.md](EMOTION_WORDS.md)와 [data/emotion_words.csv](data/emotion_words.csv)에 실린 단어를 그대로 쓴다.
- 화면의 모든 문구는 친근하게 "~요"로 끝내고, 사용자는 "<이름>님"이라고 부른다. (예: "민지님, 지금 무슨 생각 하고 있어요?")

## 디자인 규칙
화면을 만들거나 고치기 전에 [DESIGN.md](DESIGN.md)를 먼저 읽는다. 값과 이유는 거기에만 적고, 화면을 바꾸면 DESIGN.md도 같이 고친다.
- 색은 `src/globals.css`의 `@theme` 토큰 이름으로만 쓴다. 색값을 직접 쓰지 말고, 새 색이 필요하면 토큰 중에서 고른다.
- 글꼴은 고운돋움 한 종, 굵기는 400과 700만 쓴다. 다른 글꼴이나 굵기 대신 크기와 700으로 위계를 만든다.
- 글자 크기와 간격은 정해진 단계만 쓴다. 사이값을 새로 만들지 말고 가까운 단계를 고른다.
- 그림자와 그라데이션은 쓰지 않는다. 대신 면의 차이와 옅은 선 1px로 구분한다.
- 이모지 대신 `src/icons.tsx`의 선 아이콘을 쓰고, 아이콘만 둘 때는 `aria-label`과 `title`로 이름을 붙인다.
- 강조색(세이지)은 누르는 것, 포커스, 가장 중요한 숫자에만 쓴다. 장식이나 제목에 쓰지 말고 먹색을 쓴다.
- 카드를 여러 장 늘어놓지 말고, 지나간 생각처럼 흰 종이 한 장 안에서 옅은 선으로 나눈다.
- 한글을 낱말 중간에서 끊지 말고 `word-break: keep-all`을 쓴다.

## 만들지 않을 것
- 알림/리마인드, 사진·음성 첨부, 앱 잠금, 태그, 장소 기록
- 생각 완전 삭제, 생각 전체 취소(취소선 긋기/되돌리기), 앱 안에서 바로 보내는 공유 (공유는 복사만)
- 내보내기/백업 (나중에 검토)
