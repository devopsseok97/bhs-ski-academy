# 코치별 배정 캘린더 토글 (관리자 페이지)

## 의도 / Why
현재 관리자 페이지는 **날짜 기준**으로 반편성을 관리한다. 관리자 계정을 코치들에게 공유해 쓰고 있는데, 코치 입장에서는 "내가 언제 근무하는지"를 한 번에 보기 어렵다. Teachers 탭에서 코치별로 월간 배정 캘린더를 바로 펼쳐 볼 수 있게 한다.

## 목표
- Teachers 탭에서 각 코치 행에 "일정 보기" 토글을 추가한다.
- 토글을 켜면 그 코치의 월간 캘린더가 아래로 펼쳐지고, 배정된 날에 AM/PM 배지가 보인다.
- 월 이동(◀ ▶)과 이번 달 요약(근무 N일 · AM / PM 합계)을 제공한다.

## 비목표
- 코치별 개별 로그인/권한 분리 (공유 계정 전제 유지)
- 캘린더에서 반편성 생성·수정·삭제 (읽기 전용)
- 인쇄·이미지 내보내기
- 수업별 수강생 상세 표시 (날짜·슬롯만)

## 안티 목표 (실패로 간주)
- 한 코치 패널을 열 때 다른 코치 패널이 함께 열려 화면이 지저분해지는 상태
- 월 전환마다 눈에 띄는 플리커
- 공개(학부모) 페이지에 코치 개인 일정이 노출되는 변경

## 제약
- Next.js(이 저장소 버전) — `AGENTS.md` 지침대로 `node_modules/next/dist/docs/` 가이드 우선
- 기존 admin 세션 가드 `requireAdmin()` 재사용
- Prisma 스키마 변경 없음 (기존 `Class` 테이블의 `date`, `slot`, `teacherId`만 조회)
- 서울 시간대 기준으로 날짜 표시 (`lib/dates`의 `seoulDate` 등 재사용)

## 접근 방식 (고려한 안)
- **A. 반편성(Classes) 탭에 뷰 토글 추가** — "날짜별 ↔ 코치별" 전환. 탭 하나에 두 모드가 공존해 모드 전환이 모호하고, 날짜 뷰 로직과 결합도가 높아진다. 기각.
- **B. Teachers 탭에서 코치 행 안에 "일정 보기" 토글 (선택)** — 기존 Teachers 탭의 정체성과 어울리고, 한 코치만 펼쳐 집중도가 높다. 데이터 범위도 해당 코치로 좁아 쿼리·캐싱이 단순.
- **C. "내 일정" 탭 신설** — 공유 계정 환경에서 "내"가 모호하고 네비 탭이 늘어나 복잡도가 커진다. 기각.

채택: **B**.

## 결정된 how
- **진입점**: `components/admin/TeacherManager.tsx`의 각 코치 행(모바일 카드 포함)에 "일정 보기 ▾/▸" 버튼 추가. 한 번에 **한 코치만** 펼침(다른 코치를 펼치면 이전은 닫힘).
- **캘린더 패널 컴포넌트**: `components/admin/teachers/TeacherSchedulePanel.tsx` 신설. 월 탐색 상태(`YYYY-MM`)를 내부에 보유, 월 변경 시 fetch.
- **API**: `app/api/admin/teachers/[id]/schedule/route.ts` 신설.
  - `GET ?month=YYYY-MM` → `{ month, teacherId, days: [{ date, slots: ("AM"|"PM")[] }] }`
  - `requireAdmin()` 가드.
  - Prisma: `prisma.class.findMany({ where: { teacherId, date: { startsWith: "YYYY-MM-" } }, select: { date: true, slot: true } })` 후 `date`로 그룹.
- **요약 통계**: 패널 상단에 "근무 N일 · AM X · PM Y" 표시. (한 날짜에 AM+PM 모두면 근무일은 1로 세고 각 슬롯은 각각 +1)
- **빈 상태**: 그 달에 배정 0건이면 캘린더 밑에 "이번 달 배정된 일정이 없습니다" 안내.
- **캐싱**: 패널 로컬 상태로 `{ "2026-12": data, ... }` 보관. 다른 코치를 열면 새로 fetch. 수정은 다른 화면에서 일어나므로 자동 무효화는 하지 않고, 월 재조회 버튼은 두지 않는다 (패널 닫았다 열면 재조회).
- **스타일**: 기존 디자인 토큰(`alpine`, `ice`, `border`, `slate`) 재사용. 배지는 `components/schedule` 또는 기존 스타일 참고해 작게. 모바일에서는 셀 안 숫자+배지가 겹치지 않도록 세로 스택.

## 빌더에게 남긴 판단 (사소한 것)
- 월 캘린더 셀 레이아웃·tailwind 클래스 세부 — 기존 `components/schedule/MiniCalendar.tsx` 톤에 맞춰 선택.
- 로딩/에러 UI는 Teachers 탭의 기존 `Spinner` / `Toast` 패턴 재사용.
- API 응답의 정확한 key 이름(단수/복수)은 빌더 재량.

## 테스트 관점 (실행은 플랜 단계에서)
- API: 특정 teacherId + month에 대해 여러 slot 조합의 Class가 그룹핑되어 반환되는지.
- 패널: 월 이동 시 fetch, 다른 코치 펼치면 이전 닫힘, 빈 달 안내.
- 공개 페이지에 영향 없음(라우트·API 미변경) 확인.
