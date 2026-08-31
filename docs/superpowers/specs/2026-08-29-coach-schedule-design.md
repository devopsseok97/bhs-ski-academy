# BHS 코치 스케줄 설계

날짜: 2026-08-29

## 목표

배호성 스키 아카데미 코치들이 겨울 강습 시즌에 "누가 언제 강습에 나가는지"를
서로 확인하고 조율하는 전용 웹을 만든다. 지금은 구글 스프레드시트의 칸을 하나씩
눈으로 훑어 채우는 방식이라 누락·중복·오독이 쉽게 생긴다. 새 사이트는
셀 하나를 탭하면 즉시 편집되고, 편집자가 남으며, 슬롯별 인원이 한눈에 보인다.

기존 `bhs-ski-academy` 사이트(학부모 반편성 조회·관리자 반편성/쿠폰)와는 완전
별개의 프로덕트다. 데이터도, 배포도, 로그인도 공유하지 않는다.

## 스코프

**포함**
- 팀 공용 패스워드로 사이트 진입, 이름 선택으로 본인 식별
- 코치 × 날짜 그리드 (오전 / 오후 / 야간 3슬롯)
- 각 셀: 체크 상태 + 짧은 메모(최대 80자)
- 아무 코치나 어느 셀이든 편집 가능 (편집자 이름·시각을 셀에 표시)
- 기본 보기 = 이번 주(7일). 이전/다음 주, "오늘로" 네비게이션
- 상단 요약: 이번 주 오전/오후/야간 배정 코치 수, 빈 슬롯 강조
- 마스터 관리자: 코치 명단 CRUD, 공용 패스워드 변경, 감사 로그 조회
- 모바일 우선 반응형, 데스크톱까지 대응

**제외 (YAGNI)**
- 학생·반편성·쿠폰 (bhs-ski-academy 담당)
- 이메일/카톡/푸시 알림
- 반복 일정 템플릿
- 코치 개인 PIN, 이메일 계정
- 셀 편집 실시간 협업 (초기에는 5초 폴링)
- 캘린더 익스포트(ics)

## 운영 시즌

스키장 시즌에 맞춰 **매년 12월 1일 ~ 3월 10일**을 기본 활동 기간으로 본다.
이 창을 코드에 상수로 두고 다음처럼 활용한다.

- 사이트 진입 시 오늘이 시즌 안이면 → **이번 주** 그리드
- 오늘이 시즌 시작 전이면 → **다가오는 시즌의 첫 주**로 이동
- 오늘이 시즌 종료 후면 → **지난 시즌 마지막 주**로 이동 (읽기 위주)
- 헤더에 현재 시즌 표기: 예 "2026–2027 시즌" (12월 기준으로 두 해 표기)
- 편집 하드 락은 두지 않는다. 시즌 밖에서도 코치·관리자가 예외적으로 열어
  기록·조율할 수 있어야 함. 다만 시즌 밖 주는 헤더에 "시즌 외" 배지를 옅게
  표시해 실수로 편집하는 걸 시각적으로 알림.

시즌 범위는 마스터 관리자 화면에서 향후 조정 가능하도록 `Setting` 테이블에
`season_start`, `season_end`로 저장한다 (초기값 = 12-01 / 03-10). 관리자 화면에
연도 무관 MM-DD 두 값만 편집.

## 정체성

- 사이트 이름: **BHS 코치 스케줄**
- 브랜드 호칭: 스탭은 "코치님"으로 통일 (기존 사이트의 "선생님"과 구분)
- 도메인(가안): `bhs-coach-schedule.vercel.app`
- 저장소: 새 GitHub 리포 (bhs-ski-academy와 별개)

## 시각 언어

기존 `bhs-ski-academy`의 프리미엄 알파인 톤을 그대로 물려받는다. 로고 자산과
컬러 토큰은 복사해서 새 리포에 넣는다.

**로고 강조**
- 헤더 배경 정중앙에 로고를 워터마크로 크게 배치 (`opacity 0.05`, 반전 화이트,
  포인터 이벤트 없음)
- 헤더 좌상단에 원형 로고 48px + "배호성 스키 아카데미" / "BAE HO SUNG SKI
  ACADEMY" 서브타이틀
- 로그인 화면·관리자 화면에도 같은 `BrandLogo` 배치를 재사용
- 자산: `public/brand/bhs-ski-academy-logo.png` (기존 파일 그대로 복사)

**컬러 토큰 (기존 재사용 + 신규 1개)**
- `alpine` #102a43 (딥 네이비, 헤더 배경 주색)
- `summit` #143957 (진청, 강조 텍스트)
- `sky` #4a90c2 (오전 슬롯)
- `sunset` #e5793a (오후 슬롯)
- `midnight` #1c2c46 (신규 — 야간 슬롯)
- `ice` / `slate` / `border` / `surface` / `surface-muted` / `danger`
  (기존 값 그대로)

**타이포**
- 큰 글자·고대비 우선. 수치는 `font-black + tabular-nums + tracking-[-0.02em]`
- 라벨은 `text-[11px] font-bold tracking-[0.12em]`

**슬롯 컬러 띠**
- 오전 = sky, 오후 = sunset, 야간 = midnight
- 셀이 체크된 상태에서는 해당 슬롯 컬러로 배경 채움 + 흰 체크 아이콘

## 인증 모델

**공용 계층**
- 사이트 진입 시 팀 공용 패스워드 1개를 입력 → 서버가 검증 후 HttpOnly 쿠키
  `bhs_coach_session` 발급 (30일 유효)
- 로그인 후 코치 이름을 드롭다운에서 선택 → 브라우저 로컬 스토리지에 저장
  (`bhs_coach_name`). 다음 방문 시 자동 채워짐
- 편집 요청 시 클라이언트가 `actorName`을 함께 보냄. 서버는 이름이 활성 코치
  명단에 있는지만 검증

**관리자 계층**
- 별도 관리자 패스워드 1개
- `/admin` 진입 시 관리자 PW 입력 → HttpOnly 쿠키 `bhs_coach_admin` 발급
  (7일 유효, 팀 세션과 별개)
- 관리자 쿠키가 있어야 코치 CRUD·PW 변경·감사 로그 API가 통과

**패스워드 저장**
- 팀 PW, 관리자 PW 모두 bcrypt 해시로 `Setting` 테이블에 저장
- 초기 시딩 스크립트가 환경 변수 `INITIAL_TEAM_PW`, `INITIAL_ADMIN_PW`를 읽어
  최초 1회 삽입. 이후에는 관리자 화면에서 변경
- 시즌 범위(`season_start`, `season_end`)도 같은 시딩 스크립트에서 기본값
  `"12-01"`, `"03-10"`으로 삽입

## 데이터 모델 (Prisma)

```prisma
model Coach {
  id         String   @id @default(cuid())
  name       String   @unique
  sortOrder  Int      @default(0)
  active     Boolean  @default(true)
  createdAt  DateTime @default(now())
  slots      Slot[]
}

model Slot {
  id         String   @id @default(cuid())
  coachId    String
  date       String   // YYYY-MM-DD, 로컬 KST 기준
  slot       String   // "morning" | "afternoon" | "night"
  checked    Boolean  @default(false)
  memo       String   @default("")
  updatedBy  String   // 마지막 편집자 이름
  updatedAt  DateTime @updatedAt
  coach      Coach    @relation(fields: [coachId], references: [id], onDelete: Cascade)

  @@unique([coachId, date, slot])
  @@index([date])
}

model AuditLog {
  id         String   @id @default(cuid())
  coachId    String?
  coachName  String?  // 대상 코치 이름 (코치 삭제되어도 로그는 남음, 관리 액션이면 null)
  date       String?  // 슬롯 액션일 때만
  slot       String?  // 슬롯 액션일 때만
  action     String   // "check" | "uncheck" | "memo" | "coach_add" | "coach_rename" | "coach_deactivate" | "pw_change_team" | "pw_change_admin"
  actorName  String   // 관리 액션이면 "admin"
  before     Json?
  after      Json?
  createdAt  DateTime @default(now())

  @@index([createdAt])
}

model Setting {
  key   String @id  // "team_password_hash" | "admin_password_hash" | "season_start" | "season_end"
  value String
}
```

슬롯이 없으면 "체크 안 됨"으로 간주하고, 실제 row는 첫 편집 시 upsert된다.

## API

내부용 Next.js Route Handler.

**인증**
- `POST /api/auth/team` — body: `{ password }`. 성공 시 팀 세션 쿠키
- `POST /api/auth/team/logout` — 쿠키 제거
- `POST /api/auth/admin` — body: `{ password }`. 성공 시 관리자 쿠키
- `POST /api/auth/admin/logout`

**공용 (팀 세션 필수)**
- `GET  /api/coaches` — 활성 코치 리스트 (name, sortOrder)
- `GET  /api/slots?start=YYYY-MM-DD&days=7` — 그리드 데이터 (해당 범위의 Slot
  전부 + 코치 리스트를 조인해서 반환)
- `PUT  /api/slots` — body: `{ coachId, date, slot, checked, memo, actorName }`.
  upsert하고 AuditLog 남김. actorName이 활성 코치 명단에 없으면 400
- `DELETE /api/slots` — body: `{ coachId, date, slot, actorName }`. 해당 셀을
  기본 상태(unchecked, memo 빈 문자열)로 리셋. AuditLog 남김

**관리자 (관리자 쿠키 필수)**
- `GET    /api/admin/coaches` — 전체 코치(비활성 포함)
- `POST   /api/admin/coaches` — body: `{ name }`
- `PATCH  /api/admin/coaches/:id` — body: `{ name?, sortOrder?, active? }`
- `DELETE /api/admin/coaches/:id` — active를 false로 (하드 삭제 아님. 감사
  로그·과거 슬롯 보존)
- `GET    /api/admin/audit?limit=200`
- `PATCH  /api/admin/password` — body: `{ scope: "team" | "admin", newPassword }`
- `GET    /api/admin/season` / `PATCH /api/admin/season` — body:
  `{ start: "MM-DD", end: "MM-DD" }`

## 화면

**/ (로그인)**
- 딥 네이비 배경 + 로고 워터마크 + 중앙 카드
- 카드: 상단 `BrandLogo inverse priority` + "팀 패스워드" 입력 1개 + 로그인 버튼
- 성공 시 `/coach`로 리다이렉트

**/coach (메인 그리드)**
- 상단 헤더: 딥 네이비, 좌상단 `BrandLogo compact inverse`, 우상단 "코치님:
  [이름 드롭다운]" (변경 가능)
- 헤더 아래: 이번 주 요약 카드 3분할 (오전/오후/야간, 슬롯별 배정 인원, 빈
  슬롯 있으면 danger 톤)
- 그리드
  - 좌측 sticky 컬럼 = 코치 이름
  - 상단 sticky 헤더 = 날짜 7개 (요일·월/일)
  - 각 날짜 셀은 세 행(오전/오후/야간)으로 세분, 총 셀 = 코치수 × 7 × 3
  - 셀: 미체크 상태는 흰 배경 + 회색 테두리. 체크 상태는 슬롯 컬러 채움
  - 셀 하단 텍스트 1줄: 메모 (없으면 편집자 이름·시각)
  - 최소 크기 44×52px, 셀 탭 → 인라인 편집 (체크 토글 + 메모 인풋 + 저장)
- 네비게이션: 헤더 밑 sticky 바에 "‹ 이전 주 / 오늘로 / 다음 주 ›"
- 폴링: 5초마다 `/api/slots` 재조회. 인풋 포커스가 잡혀 있는 셀은 서버 응답으로
  덮어쓰지 않고 로컬 편집값 유지 (블러/저장 후 다음 폴링에서 반영)
- 빈 상태: 코치 명단이 비었으면 "관리자에게 코치 등록을 요청하세요" 안내

**/admin (마스터 관리자)**
- 관리자 PW 미인증이면 로그인 카드 렌더
- 인증 후 좌측 사이드 메뉴 4개: 코치 명단 / 패스워드 / 시즌 / 감사 로그
- 코치 명단: 순서 조정(위/아래 버튼), 이름 변경, 비활성화(삭제 확인 모달)
- 패스워드: 팀 PW / 관리자 PW 각각 변경 폼
- 시즌: 시작(MM-DD)·종료(MM-DD) 두 필드 편집 폼
- 감사 로그: 최근 200건 테이블 (시각, 대상 코치, 슬롯, 액션, 편집자)

**공통**
- 모바일 우선. 그리드는 가로 스크롤 + 좌측 sticky
- 로딩·빈 상태·오류·성공 상태는 기존 `StatusPanel` / `Toast` 재사용

## 실시간성

초기 릴리스는 폴링(5초)으로 단순화. 코치 수 5~20명, 셀 편집이 시즌 중 하루
수십 건 규모라 서버 부담이 미미하다. SSE/Realtime이 필요해지면 이후 업그레이드.

편집 충돌은 "마지막 쓴 사람이 이김" 정책. 편집자·시각이 셀에 남아 사고 시
감사 로그로 추적 가능.

## 배포

- 새 GitHub 리포 (예: `bhs-coach-schedule`)
- 새 Vercel 프로젝트, 도메인 `bhs-coach-schedule.vercel.app`
- Postgres: Vercel Postgres 또는 Neon 무료 티어 하나
- 환경 변수: `DATABASE_URL`, `INITIAL_TEAM_PW`, `INITIAL_ADMIN_PW`
- 최초 배포 시 `prisma migrate deploy` + 시딩(패스워드 해시 삽입) 수행

## 마일스톤

1. 리포 초기화 + 스택 세팅 (Next.js 16, Prisma, Tailwind, 컬러 토큰 이식,
   로고 자산 복사)
2. 데이터 모델 마이그레이션 + 시딩 스크립트
3. 인증 (팀 로그인, 관리자 로그인, 쿠키 미들웨어)
4. 그리드 조회 API + 편집 API + 감사 로그
5. `/coach` 그리드 UI + 인라인 편집 + 폴링
6. `/admin` (코치 CRUD, 패스워드 변경, 감사 로그)
7. 반응형 다듬기, 빈/오류 상태, 접근성 점검
8. railway 배포

각 마일스톤은 구현 계획서(다음 단계)에서 태스크로 세분화한다.

## 열린 결정

없음. 위 스코프로 진행한다. 시즌 운영 후 추가 요구가 나오면 별도 스펙으로.

---

## 부록 A: 스펙 이후 추가된 도메인 (2026-08-30 이후)

초기 스펙 완성·배포 이후 워크샵 준비 과정에서 아래 기능들이 코드에
추가되었다. 정식 브레인스토밍 없이 즉석 확장된 것이라 스펙 본문의
스코프("포함/제외")와 겹치는 부분이 있으니 참고용으로만 기록한다.
정식 개편이 필요하면 별도 스펙을 새로 쓴다.

**Prisma 모델 추가**
- `Coach.pinHash String?` — 코치 개인 PIN(bcrypt 해시)
- `Booking` — 코치×슬롯×요일 기준 반복 수강생 예약
  ```
  id, coachId, slot, weekday (0-6), startDate (YYYY-MM-DD),
  sessions (기본 8), memberName, memo, skippedDates String[],
  createdBy, createdAt
  ```

**API 추가**
- `POST /api/auth/coach` — 코치 본인 확인용 PIN 인증
- `GET  /api/auth/coach/status`
- `POST/DELETE /api/admin/coaches/[id]/reset-pin` — 관리자가 PIN 리셋
- `GET/POST /api/members` — 수강생 목록/등록 (Booking 기반)
- `GET  /api/members/suggest` — 이름 자동완성
- `GET/PATCH/DELETE /api/bookings/[id]` — 예약 단건 편집
- `POST /api/bookings/[id]/skip` — 특정 회차 건너뛰기
- `GET  /api/schedule/month?year=&month=` — 월간 캘린더용 데이터

**화면 추가**
- `/coach/members` — 코치의 수강생 목록·예약 관리
- `MonthCalendar.tsx` — 월간 뷰

**PWA**
- `app/manifest.ts` — `application-name="BHS 코치"`, iOS 홈스크린 대응

**참고 문서**
- `docs/workshop-2026-09-12.md`, `docs/workshop-2026-09-12-quickref.md`
  (bhs-coach-schedule 리포 내부)

## 부록 B: 실제 배포 형태

- **플랫폼: Railway** (스펙 본문은 Vercel 가안이었으나 실제는 Railway로
  결정됨)
- 라이브: https://bhs-coach-schedule-production.up.railway.app
- 부팅 시 `npm start`가 `prisma db push && npm run seed && next start`를
  순차 실행. `--accept-data-loss` 없이 돌기 때문에 파괴적 스키마 변경은
  배포가 실패하고 사람이 개입해야 통과된다.
