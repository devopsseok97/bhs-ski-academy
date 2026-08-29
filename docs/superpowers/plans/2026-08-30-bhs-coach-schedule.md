# BHS 코치 스케줄 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 코치들이 팀 공용 패스워드로 진입해 자기 이름을 선택한 뒤, 코치×날짜(오전/오후/야간) 그리드에서 강습 스케줄을 서로 확인·조율하는 별도 웹을 새 리포·새 Vercel 프로젝트에 만든다.

**Architecture:** Next.js 16 App Router로 서버 컴포넌트 중심 페이지를 짜고, 그리드·인라인 편집·폴링만 클라이언트 컴포넌트로 감싼다. Prisma + PostgreSQL로 `Coach` / `Slot` / `AuditLog` / `Setting` 4개 모델을 관리하고, 팀·관리자 인증은 HttpOnly 쿠키로 분리한다. bhs-ski-academy 사이트와 동일한 프리미엄 알파인 시각 언어를 재사용한다.

**Tech Stack:** Next.js 16.3.x, React 19.2.x, TypeScript 5, Tailwind CSS 4, Prisma 7 + PostgreSQL, bcryptjs, Vitest

**Spec:** `docs/superpowers/specs/2026-08-29-coach-schedule-design.md`

## Global Constraints

- **작업 디렉토리는 새 리포다.** 이 계획서는 bhs-ski-academy 리포에 있지만, 구현은 `~/Desktop/bhs-coach-schedule/` (Task 1에서 생성)에서 수행한다. 모든 파일 경로는 그 리포 루트 기준.
- Next.js 16의 설치된 `node_modules/next/dist/docs/`를 기준으로 API 관례를 확인한다 (기존 bhs 사이트의 AGENTS.md와 동일 원칙).
- 모든 사용자 노출 문구는 한국어. 스탭 호칭은 "코치님"으로 통일한다.
- 로고 자산은 `~/Desktop/bhs스키아카데미/public/brand/bhs-ski-academy-logo.png`를 새 리포의 `public/brand/`로 그대로 복사해서 사용한다.
- 컬러 토큰(`alpine`, `summit`, `sky`, `sunset`, `ice`, `slate`, `border`, `surface`, `surface-muted`, `danger`)은 기존 사이트와 동일 값. `midnight`(#1c2c46) 하나만 신규.
- 3개 슬롯 값은 정확히 `"morning"`, `"afternoon"`, `"night"`.
- 시즌 기본값: `season_start="12-01"`, `season_end="03-10"` (MM-DD 형식).
- 팀 세션 쿠키 이름 `bhs_coach_session`(30일), 관리자 세션 쿠키 이름 `bhs_coach_admin`(7일). 둘 다 HttpOnly, SameSite=Lax, Secure(production).
- 패스워드는 bcryptjs 해시로 `Setting` 테이블에 저장. 초기값은 `INITIAL_TEAM_PW`, `INITIAL_ADMIN_PW` 환경 변수에서 시딩.
- 모바일 최소 폭 360px 대응, 터치 대상 최소 44px.
- 각 작업은 테스트나 빌드로 검증 가능한 독립 결과 + 커밋으로 끝낸다.

---

### Task 1: 새 리포 부트스트랩과 툴체인 세팅

**Files:**
- Create: `~/Desktop/bhs-coach-schedule/` (신규 디렉토리)
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `postcss.config.mjs`
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `app/globals.css`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `README.md`

**Interfaces:**
- Produces: 새 Git 리포와 초기 브랜치 `main`, `npm run dev`/`build`/`test`가 동작하는 기본 프로젝트.

- [ ] **Step 1: 디렉토리 생성 및 이동**

```bash
mkdir -p ~/Desktop/bhs-coach-schedule
cd ~/Desktop/bhs-coach-schedule
```

- [ ] **Step 2: package.json 작성**

`package.json`:
```json
{
  "name": "bhs-coach-schedule",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "prisma generate && next build",
    "start": "prisma migrate deploy && next start",
    "lint": "eslint",
    "test": "vitest run",
    "seed": "tsx prisma/seed.ts"
  },
  "dependencies": {
    "@prisma/adapter-pg": "^7.10.0",
    "@prisma/client": "^7.10.0",
    "bcryptjs": "^2.4.3",
    "dotenv": "^17.4.2",
    "next": "16.3.2",
    "react": "19.2.8",
    "react-dom": "19.2.8"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "@types/bcryptjs": "^2.4.6",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^9",
    "eslint-config-next": "16.3.2",
    "happy-dom": "^20.11.6",
    "prisma": "^7.10.0",
    "tailwindcss": "^4",
    "tsx": "^4.19.0",
    "typescript": "^5",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 3: 의존성 설치**

```bash
npm install
```

Expected: 오류 없이 `node_modules` 생성. 실패 시 npm 캐시 문제 여부 확인.

- [ ] **Step 4: 나머지 설정 파일 작성**

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`next.config.ts`:
```ts
import type { NextConfig } from "next";
const nextConfig: NextConfig = {};
export default nextConfig;
```

`postcss.config.mjs`:
```js
export default { plugins: { "@tailwindcss/postcss": {} } };
```

`.gitignore`:
```
node_modules
.next
.env
.env.local
.vercel
.DS_Store
tsconfig.tsbuildinfo
next-env.d.ts
```

`.env.example`:
```
DATABASE_URL=postgres://user:pass@localhost:5432/bhs_coach
INITIAL_TEAM_PW=changeme
INITIAL_ADMIN_PW=changemeadmin
```

`app/layout.tsx`:
```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BHS 코치 스케줄",
  description: "배호성 스키 아카데미 코치 스케줄 조율",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-surface text-alpine antialiased">{children}</body>
    </html>
  );
}
```

`app/page.tsx`:
```tsx
export default function Home() {
  return <main className="p-6">BHS 코치 스케줄 부트스트랩 완료</main>;
}
```

`app/globals.css` (임시, Task 2에서 컬러 토큰 확장):
```css
@import "tailwindcss";

:root {
  color-scheme: light;
}
```

`README.md`:
```markdown
# BHS 코치 스케줄

배호성 스키 아카데미 코치 스케줄 조율 웹. 스펙: bhs-ski-academy 리포의
`docs/superpowers/specs/2026-08-29-coach-schedule-design.md`.

## 개발

- `cp .env.example .env` 후 값 채움
- `npm install`
- `npm run dev`
```

- [ ] **Step 5: 빌드 확인**

```bash
npx next build
```

Expected: 빌드 성공, `Home` 페이지가 컴파일된다.

- [ ] **Step 6: Git 초기화 및 첫 커밋**

```bash
git init -b main
git add .
git commit -m "chore: bootstrap Next.js + Tailwind + Prisma project"
```

---

### Task 2: 브랜드 자산과 디자인 토큰

**Files:**
- Create: `public/brand/bhs-ski-academy-logo.png` (기존 리포에서 복사)
- Create: `components/brand/BrandLogo.tsx`
- Modify: `app/globals.css`
- Test: `tests/brand.test.ts`

**Interfaces:**
- Consumes: (없음)
- Produces:
  - `BrandLogo({ compact?: boolean, inverse?: boolean, priority?: boolean }): JSX.Element` — 원형 로고 + "배호성 스키 아카데미 / BAE HO SUNG SKI ACADEMY"
  - Tailwind 커스텀 토큰: `alpine`, `summit`, `sky`, `sunset`, `midnight`, `ice`, `slate`, `border`, `surface`, `surface-muted`, `danger`

- [ ] **Step 1: 로고 파일 복사**

```bash
mkdir -p public/brand
cp "/Users/gimhyeongseog/Desktop/bhs스키아카데미/public/brand/bhs-ski-academy-logo.png" public/brand/bhs-ski-academy-logo.png
```

Expected: 파일 존재. `ls public/brand/`로 확인.

- [ ] **Step 2: 실패하는 브랜드 자산·컬러 테스트**

먼저 vitest 설정 파일 `vitest.config.ts`를 만든다:
```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: { environment: "node" },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
});
```

`tests/brand.test.ts`:
```ts
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("brand assets and tokens", () => {
  it("logo asset exists", () => {
    expect(existsSync(path.join(process.cwd(), "public/brand/bhs-ski-academy-logo.png"))).toBe(true);
  });

  it("globals.css defines required color tokens", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    for (const token of ["alpine", "summit", "sky", "sunset", "midnight", "ice", "slate", "border", "surface", "surface-muted", "danger"]) {
      expect(css).toContain(`--color-${token}`);
    }
  });
});
```

- [ ] **Step 3: 테스트 실행해서 실패 확인**

```bash
npx vitest run tests/brand.test.ts
```

Expected: `globals.css defines required color tokens` FAIL (토큰이 아직 없음). `logo asset exists`는 Step 1 덕에 PASS.

- [ ] **Step 4: globals.css에 토큰 추가**

`app/globals.css`:
```css
@import "tailwindcss";

@theme {
  --color-alpine: #102a43;
  --color-summit: #143957;
  --color-sky: #4a90c2;
  --color-sunset: #e5793a;
  --color-midnight: #1c2c46;
  --color-ice: #eef3f8;
  --color-slate: #61738a;
  --color-border: #d7dfe8;
  --color-surface: #ffffff;
  --color-surface-muted: #f4f7fb;
  --color-danger: #c8394a;
}

:root {
  color-scheme: light;
}

body {
  font-feature-settings: "tnum" 1;
}
```

- [ ] **Step 5: 테스트 재실행**

```bash
npx vitest run tests/brand.test.ts
```

Expected: 두 케이스 모두 PASS.

- [ ] **Step 6: BrandLogo 컴포넌트 작성**

`components/brand/BrandLogo.tsx`:
```tsx
import Image from "next/image";

type BrandLogoProps = { compact?: boolean; inverse?: boolean; priority?: boolean };

export default function BrandLogo({ compact = false, inverse = false, priority = false }: BrandLogoProps) {
  const size = compact ? 48 : 72;
  return (
    <div className="flex items-center gap-3">
      <Image
        src="/brand/bhs-ski-academy-logo.png"
        width={size}
        height={size}
        alt="배호성 스키 아카데미 로고"
        priority={priority}
        className="rounded-full bg-white"
      />
      <div className={inverse ? "text-white" : "text-alpine"}>
        <strong className="block">배호성 스키 아카데미</strong>
        <span className="text-[10px] tracking-[0.16em] opacity-60">BAE HO SUNG SKI ACADEMY</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 7: 빌드 확인**

```bash
npx next build
```

Expected: 성공.

- [ ] **Step 8: 커밋**

```bash
git add public/brand components/brand app/globals.css tests/brand.test.ts vitest.config.ts
git commit -m "feat: add brand asset and design tokens"
```

---

### Task 3: Prisma 스키마와 시딩 스크립트

**Files:**
- Create: `prisma/schema.prisma`
- Create: `prisma/seed.ts`
- Create: `lib/db.ts`
- Test: `tests/seed.test.ts`

**Interfaces:**
- Consumes: (없음)
- Produces:
  - Prisma 클라이언트 인스턴스 `prisma` from `@/lib/db`
  - 모델 `Coach`, `Slot`, `AuditLog`, `Setting`
  - Setting 키: `team_password_hash`, `admin_password_hash`, `season_start`, `season_end`
  - 시딩 스크립트 `npm run seed`가 최초 실행 시 위 4개 키를 삽입 (이미 있으면 스킵)

- [ ] **Step 1: schema.prisma 작성**

`prisma/schema.prisma`:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Coach {
  id        String   @id @default(cuid())
  name      String   @unique
  sortOrder Int      @default(0)
  active    Boolean  @default(true)
  createdAt DateTime @default(now())
  slots     Slot[]
}

model Slot {
  id        String   @id @default(cuid())
  coachId   String
  date      String
  slot      String
  checked   Boolean  @default(false)
  memo      String   @default("")
  updatedBy String
  updatedAt DateTime @updatedAt
  coach     Coach    @relation(fields: [coachId], references: [id], onDelete: Cascade)

  @@unique([coachId, date, slot])
  @@index([date])
}

model AuditLog {
  id        String   @id @default(cuid())
  coachId   String?
  coachName String?
  date      String?
  slot      String?
  action    String
  actorName String
  before    Json?
  after     Json?
  createdAt DateTime @default(now())

  @@index([createdAt])
}

model Setting {
  key   String @id
  value String
}
```

- [ ] **Step 2: lib/db.ts 작성**

`lib/db.ts`:
```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

- [ ] **Step 3: 시딩 스크립트 작성**

`prisma/seed.ts`:
```ts
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function upsertSetting(key: string, value: string) {
  await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
}

async function main() {
  const teamPw = process.env.INITIAL_TEAM_PW;
  const adminPw = process.env.INITIAL_ADMIN_PW;
  if (!teamPw || !adminPw) {
    throw new Error("INITIAL_TEAM_PW and INITIAL_ADMIN_PW must be set");
  }
  await upsertSetting("team_password_hash", await bcrypt.hash(teamPw, 10));
  await upsertSetting("admin_password_hash", await bcrypt.hash(adminPw, 10));
  await upsertSetting("season_start", "12-01");
  await upsertSetting("season_end", "03-10");
  console.log("seed complete");
}

main().finally(() => prisma.$disconnect());
```

- [ ] **Step 4: 실패하는 시딩 테스트**

`tests/seed.test.ts`:
```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("prisma schema and seed", () => {
  const schema = readFileSync(path.join(process.cwd(), "prisma/schema.prisma"), "utf8");

  it("declares Coach, Slot, AuditLog, Setting models", () => {
    for (const m of ["model Coach", "model Slot", "model AuditLog", "model Setting"]) {
      expect(schema).toContain(m);
    }
  });

  it("Slot has unique [coachId, date, slot]", () => {
    expect(schema).toContain("@@unique([coachId, date, slot])");
  });

  it("seed script covers required setting keys", () => {
    const seed = readFileSync(path.join(process.cwd(), "prisma/seed.ts"), "utf8");
    for (const k of ["team_password_hash", "admin_password_hash", "season_start", "season_end"]) {
      expect(seed).toContain(k);
    }
  });
});
```

- [ ] **Step 5: 테스트 실행**

```bash
npx vitest run tests/seed.test.ts
```

Expected: 3개 케이스 모두 PASS.

- [ ] **Step 6: Prisma 클라이언트 생성 (DB 연결 없이 가능)**

```bash
npx prisma generate
```

Expected: `.prisma/client` 생성 성공.

- [ ] **Step 7: 커밋**

```bash
git add prisma lib/db.ts tests/seed.test.ts
git commit -m "feat: define data model and seed script"
```

---

### Task 4: 시즌 계산 유틸

**Files:**
- Create: `lib/season.ts`
- Test: `tests/season.test.ts`

**Interfaces:**
- Consumes: (없음)
- Produces:
  - `seasonWindowFor(today: Date, startMMDD: string, endMMDD: string): { start: Date; end: Date; label: string; state: "before" | "in" | "after" }`
  - `defaultWeekStart(today: Date, startMMDD: string, endMMDD: string): Date` — 시즌 상태에 따라 이번 주/시즌 첫 주/시즌 마지막 주의 월요일을 반환
  - `weekStart(date: Date): Date` — 해당 날짜가 속한 주의 월요일 자정 (KST 기준)
  - `formatDateKey(date: Date): string` — YYYY-MM-DD (KST)

- [ ] **Step 1: 실패하는 season 테스트**

`tests/season.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { defaultWeekStart, formatDateKey, seasonWindowFor, weekStart } from "@/lib/season";

describe("weekStart", () => {
  it("returns Monday for a Wednesday", () => {
    const wed = new Date("2026-12-16T04:00:00Z"); // KST 오후 1시 수
    expect(formatDateKey(weekStart(wed))).toBe("2026-12-14");
  });
  it("returns same day if given Monday", () => {
    const mon = new Date("2026-12-14T04:00:00Z");
    expect(formatDateKey(weekStart(mon))).toBe("2026-12-14");
  });
  it("returns previous Monday for a Sunday", () => {
    const sun = new Date("2026-12-20T04:00:00Z");
    expect(formatDateKey(weekStart(sun))).toBe("2026-12-14");
  });
});

describe("seasonWindowFor", () => {
  it("mid-season (January) resolves to current winter window", () => {
    const w = seasonWindowFor(new Date("2027-01-15T00:00:00Z"), "12-01", "03-10");
    expect(formatDateKey(w.start)).toBe("2026-12-01");
    expect(formatDateKey(w.end)).toBe("2027-03-10");
    expect(w.state).toBe("in");
    expect(w.label).toBe("2026–2027 시즌");
  });
  it("before-season (October) resolves to upcoming winter window", () => {
    const w = seasonWindowFor(new Date("2026-10-05T00:00:00Z"), "12-01", "03-10");
    expect(formatDateKey(w.start)).toBe("2026-12-01");
    expect(formatDateKey(w.end)).toBe("2027-03-10");
    expect(w.state).toBe("before");
    expect(w.label).toBe("2026–2027 시즌");
  });
  it("after-season (April) resolves to just-ended winter window", () => {
    const w = seasonWindowFor(new Date("2027-04-10T00:00:00Z"), "12-01", "03-10");
    expect(formatDateKey(w.start)).toBe("2026-12-01");
    expect(formatDateKey(w.end)).toBe("2027-03-10");
    expect(w.state).toBe("after");
  });
});

describe("defaultWeekStart", () => {
  it("in-season returns this week", () => {
    const d = defaultWeekStart(new Date("2027-01-15T00:00:00Z"), "12-01", "03-10");
    expect(formatDateKey(d)).toBe("2027-01-11");
  });
  it("before-season returns first week of upcoming season", () => {
    const d = defaultWeekStart(new Date("2026-10-05T00:00:00Z"), "12-01", "03-10");
    expect(formatDateKey(d)).toBe("2026-11-30");
  });
  it("after-season returns last week of ended season", () => {
    const d = defaultWeekStart(new Date("2027-04-10T00:00:00Z"), "12-01", "03-10");
    expect(formatDateKey(d)).toBe("2027-03-08");
  });
});
```

- [ ] **Step 2: 테스트 실행해서 실패 확인**

```bash
npx vitest run tests/season.test.ts
```

Expected: 모듈 없음 오류.

- [ ] **Step 3: lib/season.ts 구현**

`lib/season.ts`:
```ts
const KST_OFFSET_MIN = 9 * 60;

function toKstParts(date: Date) {
  const ms = date.getTime() + KST_OFFSET_MIN * 60_000;
  const d = new Date(ms);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
  };
}

function kstMidnight(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0) - KST_OFFSET_MIN * 60_000);
}

export function formatDateKey(date: Date): string {
  const { year, month, day } = toKstParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function weekStart(date: Date): Date {
  const { year, month, day, weekday } = toKstParts(date);
  const daysSinceMonday = (weekday + 6) % 7;
  return kstMidnight(year, month, day - daysSinceMonday);
}

function parseMMDD(mmdd: string): { month: number; day: number } {
  const [m, d] = mmdd.split("-").map(Number);
  return { month: m, day: d };
}

type SeasonState = "before" | "in" | "after";

export function seasonWindowFor(
  today: Date,
  startMMDD: string,
  endMMDD: string,
): { start: Date; end: Date; label: string; state: SeasonState } {
  const { year, month, day } = toKstParts(today);
  const { month: sm, day: sd } = parseMMDD(startMMDD);
  const { month: em, day: ed } = parseMMDD(endMMDD);
  const winterCrossesYear = sm > em || (sm === em && sd > ed);

  const inThisYearsCurrent = winterCrossesYear
    ? (month > sm || (month === sm && day >= sd)) || (month < em || (month === em && day <= ed))
    : (month > sm || (month === sm && day >= sd)) && (month < em || (month === em && day <= ed));

  let startYear: number;
  if (inThisYearsCurrent) {
    startYear = month >= sm ? year : year - 1;
  } else {
    const isBeforeThisYearWindow = winterCrossesYear
      ? month < sm && (month > em || (month === em && day > ed))
      : month < sm || (month === sm && day < sd);
    startYear = isBeforeThisYearWindow ? year : year - 1;
  }

  const start = kstMidnight(startYear, sm, sd);
  const end = kstMidnight(winterCrossesYear ? startYear + 1 : startYear, em, ed);

  const state: SeasonState = today < start ? "before" : today > end ? "after" : "in";
  const label = winterCrossesYear ? `${startYear}–${startYear + 1} 시즌` : `${startYear} 시즌`;

  return { start, end, label, state };
}

export function defaultWeekStart(today: Date, startMMDD: string, endMMDD: string): Date {
  const window = seasonWindowFor(today, startMMDD, endMMDD);
  if (window.state === "in") return weekStart(today);
  if (window.state === "before") return weekStart(window.start);
  return weekStart(window.end);
}
```

- [ ] **Step 4: 테스트 재실행**

```bash
npx vitest run tests/season.test.ts
```

Expected: 모든 케이스 PASS. 실패하면 시즌 경계 계산 로직을 수정한다 (특히 winterCrossesYear 브랜치).

- [ ] **Step 5: 커밋**

```bash
git add lib/season.ts tests/season.test.ts
git commit -m "feat: add season window and week calculation utilities"
```

---

### Task 5: 팀 인증 라우트

**Files:**
- Create: `lib/auth.ts`
- Create: `app/api/auth/team/route.ts`
- Create: `app/api/auth/team/logout/route.ts`
- Test: `tests/auth.test.ts`

**Interfaces:**
- Consumes: `prisma` from `@/lib/db`, `bcrypt`
- Produces:
  - `hashPassword(plain: string): Promise<string>`
  - `verifyPassword(plain: string, hash: string): Promise<boolean>`
  - `getSettingValue(key: string): Promise<string | null>`
  - `requireTeam(): Promise<Response | null>` — 세션 쿠키 검증. 실패 시 401 JSON Response, 통과 시 null
  - `requireAdmin(): Promise<Response | null>` (Task 6에서 완성)
  - Route `POST /api/auth/team`: body `{ password: string }` → 200 + `bhs_coach_session` 쿠키 설정, 실패 시 401
  - Route `POST /api/auth/team/logout`: 쿠키 삭제

- [ ] **Step 1: lib/auth.ts 뼈대와 team 로직**

`lib/auth.ts`:
```ts
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const TEAM_COOKIE = "bhs_coach_session";
const TEAM_MAX_AGE = 60 * 60 * 24 * 30;
const TEAM_SECRET_VALUE = "team-ok";

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

export async function getSettingValue(key: string): Promise<string | null> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value ?? null;
}

export async function issueTeamSession() {
  const store = await cookies();
  store.set(TEAM_COOKIE, TEAM_SECRET_VALUE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: TEAM_MAX_AGE,
    path: "/",
  });
}

export async function clearTeamSession() {
  const store = await cookies();
  store.delete(TEAM_COOKIE);
}

export async function requireTeam(): Promise<NextResponse | null> {
  const store = await cookies();
  if (store.get(TEAM_COOKIE)?.value === TEAM_SECRET_VALUE) return null;
  return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
}
```

- [ ] **Step 2: 팀 로그인/로그아웃 라우트**

`app/api/auth/team/route.ts`:
```ts
import { NextResponse } from "next/server";
import { getSettingValue, issueTeamSession, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== "string" || !password) {
    return NextResponse.json({ error: "password required" }, { status: 400 });
  }
  const hash = await getSettingValue("team_password_hash");
  if (!hash || !(await verifyPassword(password, hash))) {
    return NextResponse.json({ error: "invalid" }, { status: 401 });
  }
  await issueTeamSession();
  return NextResponse.json({ ok: true });
}
```

`app/api/auth/team/logout/route.ts`:
```ts
import { NextResponse } from "next/server";
import { clearTeamSession } from "@/lib/auth";

export async function POST() {
  await clearTeamSession();
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: 실패하는 auth 테스트**

`tests/auth.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth";

describe("password hashing", () => {
  it("verifies matching plaintext against hash", async () => {
    const hash = await hashPassword("hello123");
    expect(await verifyPassword("hello123", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});
```

- [ ] **Step 4: 테스트 실행**

```bash
npx vitest run tests/auth.test.ts
```

Expected: PASS.

- [ ] **Step 5: 타입체크**

```bash
npx tsc --noEmit
```

Expected: 오류 없음.

- [ ] **Step 6: 커밋**

```bash
git add lib/auth.ts app/api/auth/team tests/auth.test.ts
git commit -m "feat: team password auth routes"
```

---

### Task 6: 관리자 인증 라우트

**Files:**
- Modify: `lib/auth.ts`
- Create: `app/api/auth/admin/route.ts`
- Create: `app/api/auth/admin/logout/route.ts`

**Interfaces:**
- Produces:
  - `issueAdminSession()`, `clearAdminSession()`
  - `requireAdmin(): Promise<NextResponse | null>` — 관리자 쿠키 검증
  - Route `POST /api/auth/admin`, `POST /api/auth/admin/logout` (팀 라우트와 동일 패턴)

- [ ] **Step 1: lib/auth.ts에 admin 로직 추가**

`lib/auth.ts`에 다음을 추가:
```ts
const ADMIN_COOKIE = "bhs_coach_admin";
const ADMIN_MAX_AGE = 60 * 60 * 24 * 7;
const ADMIN_SECRET_VALUE = "admin-ok";

export async function issueAdminSession() {
  const store = await cookies();
  store.set(ADMIN_COOKIE, ADMIN_SECRET_VALUE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ADMIN_MAX_AGE,
    path: "/",
  });
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function requireAdmin(): Promise<NextResponse | null> {
  const store = await cookies();
  if (store.get(ADMIN_COOKIE)?.value === ADMIN_SECRET_VALUE) return null;
  return NextResponse.json({ error: "admin required" }, { status: 401 });
}
```

- [ ] **Step 2: admin 라우트 작성**

`app/api/auth/admin/route.ts`:
```ts
import { NextResponse } from "next/server";
import { getSettingValue, issueAdminSession, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== "string" || !password) {
    return NextResponse.json({ error: "password required" }, { status: 400 });
  }
  const hash = await getSettingValue("admin_password_hash");
  if (!hash || !(await verifyPassword(password, hash))) {
    return NextResponse.json({ error: "invalid" }, { status: 401 });
  }
  await issueAdminSession();
  return NextResponse.json({ ok: true });
}
```

`app/api/auth/admin/logout/route.ts`:
```ts
import { NextResponse } from "next/server";
import { clearAdminSession } from "@/lib/auth";

export async function POST() {
  await clearAdminSession();
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: 타입체크와 빌드**

```bash
npx tsc --noEmit && npx next build
```

Expected: 모두 성공.

- [ ] **Step 4: 커밋**

```bash
git add lib/auth.ts app/api/auth/admin
git commit -m "feat: admin password auth routes"
```

---

### Task 7: 코치 조회·관리 API와 감사 로그 헬퍼

**Files:**
- Create: `lib/audit.ts`
- Create: `app/api/coaches/route.ts`
- Create: `app/api/admin/coaches/route.ts`
- Create: `app/api/admin/coaches/[id]/route.ts`
- Test: `tests/audit.test.ts`

**Interfaces:**
- Consumes: `prisma`, `requireTeam`, `requireAdmin`
- Produces:
  - `logAudit(input: { action: string; actorName: string; coachId?: string | null; coachName?: string | null; date?: string | null; slot?: string | null; before?: unknown; after?: unknown }): Promise<void>`
  - `GET  /api/coaches` → 활성 코치 배열 `[{ id, name, sortOrder }]`, 팀 세션 필요
  - `GET  /api/admin/coaches` → 전체 코치 배열 (active 필드 포함), 관리자 세션 필요
  - `POST /api/admin/coaches` body `{ name: string }` → 201 + 새 코치 반환, 이름 중복이면 409
  - `PATCH /api/admin/coaches/[id]` body `{ name?, sortOrder?, active? }` → 200 + 갱신 결과
  - `DELETE /api/admin/coaches/[id]` → `active = false` 소프트 삭제, 200

- [ ] **Step 1: audit 헬퍼**

`lib/audit.ts`:
```ts
import { prisma } from "@/lib/db";

type AuditInput = {
  action: string;
  actorName: string;
  coachId?: string | null;
  coachName?: string | null;
  date?: string | null;
  slot?: string | null;
  before?: unknown;
  after?: unknown;
};

export async function logAudit(input: AuditInput) {
  await prisma.auditLog.create({
    data: {
      action: input.action,
      actorName: input.actorName,
      coachId: input.coachId ?? null,
      coachName: input.coachName ?? null,
      date: input.date ?? null,
      slot: input.slot ?? null,
      before: (input.before as never) ?? null,
      after: (input.after as never) ?? null,
    },
  });
}
```

- [ ] **Step 2: 공용 코치 조회 API**

`app/api/coaches/route.ts`:
```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireTeam } from "@/lib/auth";

export async function GET() {
  const denied = await requireTeam();
  if (denied) return denied;
  const coaches = await prisma.coach.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, sortOrder: true },
  });
  return NextResponse.json(coaches);
}
```

- [ ] **Step 3: 관리자 코치 CRUD**

`app/api/admin/coaches/route.ts`:
```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const coaches = await prisma.coach.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return NextResponse.json(coaches);
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { name } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  const existing = await prisma.coach.findUnique({ where: { name: name.trim() } });
  if (existing) return NextResponse.json({ error: "duplicate" }, { status: 409 });
  const max = await prisma.coach.aggregate({ _max: { sortOrder: true } });
  const coach = await prisma.coach.create({
    data: { name: name.trim(), sortOrder: (max._max.sortOrder ?? 0) + 1 },
  });
  await logAudit({ action: "coach_add", actorName: "admin", coachId: coach.id, coachName: coach.name });
  return NextResponse.json(coach, { status: 201 });
}
```

`app/api/admin/coaches/[id]/route.ts`:
```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const data: { name?: string; sortOrder?: number; active?: boolean } = {};
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (typeof body.sortOrder === "number") data.sortOrder = body.sortOrder;
  if (typeof body.active === "boolean") data.active = body.active;
  const before = await prisma.coach.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "not found" }, { status: 404 });
  const after = await prisma.coach.update({ where: { id }, data });
  await logAudit({
    action: "coach_rename",
    actorName: "admin",
    coachId: after.id,
    coachName: after.name,
    before: { name: before.name, sortOrder: before.sortOrder, active: before.active },
    after: { name: after.name, sortOrder: after.sortOrder, active: after.active },
  });
  return NextResponse.json(after);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const before = await prisma.coach.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "not found" }, { status: 404 });
  await prisma.coach.update({ where: { id }, data: { active: false } });
  await logAudit({
    action: "coach_deactivate",
    actorName: "admin",
    coachId: before.id,
    coachName: before.name,
  });
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 4: audit 헬퍼 유닛 테스트 (구조 검사)**

`tests/audit.test.ts`:
```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("audit helper contract", () => {
  it("logAudit maps optional fields to null", () => {
    const src = readFileSync(path.join(process.cwd(), "lib/audit.ts"), "utf8");
    expect(src).toContain("coachId: input.coachId ?? null");
    expect(src).toContain("coachName: input.coachName ?? null");
    expect(src).toContain("date: input.date ?? null");
    expect(src).toContain("slot: input.slot ?? null");
  });
});
```

- [ ] **Step 5: 테스트·타입체크·빌드**

```bash
npx vitest run tests/audit.test.ts && npx tsc --noEmit && npx next build
```

Expected: 모두 성공.

- [ ] **Step 6: 커밋**

```bash
git add lib/audit.ts app/api/coaches app/api/admin/coaches tests/audit.test.ts
git commit -m "feat: coach listing and admin coach CRUD"
```

---

### Task 8: 슬롯 조회·편집 API

**Files:**
- Create: `app/api/slots/route.ts`
- Test: `tests/slots-contract.test.ts`

**Interfaces:**
- Consumes: `requireTeam`, `logAudit`, `prisma`
- Produces:
  - `GET /api/slots?start=YYYY-MM-DD&days=7` → `{ start, days, coaches: [...], slots: [{ coachId, date, slot, checked, memo, updatedBy, updatedAt }] }`
  - `PUT /api/slots` body `{ coachId, date, slot, checked, memo, actorName }` → 200 + 갱신된 슬롯. actorName이 활성 코치가 아니거나 slot이 3종 아니면 400
  - `DELETE /api/slots` body `{ coachId, date, slot, actorName }` → 200. 해당 슬롯을 unchecked/빈 메모로 리셋 (row는 유지, updatedBy 기록)

- [ ] **Step 1: /api/slots 라우트 구현**

`app/api/slots/route.ts`:
```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireTeam } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const VALID_SLOTS = new Set(["morning", "afternoon", "night"]);
const MEMO_MAX = 80;

function addDays(dateStr: string, days: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function GET(req: Request) {
  const denied = await requireTeam();
  if (denied) return denied;
  const url = new URL(req.url);
  const start = url.searchParams.get("start");
  const days = Number(url.searchParams.get("days") ?? "7");
  if (!start || !/^\d{4}-\d{2}-\d{2}$/.test(start) || days < 1 || days > 31) {
    return NextResponse.json({ error: "invalid range" }, { status: 400 });
  }
  const end = addDays(start, days - 1);
  const [coaches, slots] = await Promise.all([
    prisma.coach.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, sortOrder: true },
    }),
    prisma.slot.findMany({
      where: { date: { gte: start, lte: end } },
      select: { coachId: true, date: true, slot: true, checked: true, memo: true, updatedBy: true, updatedAt: true },
    }),
  ]);
  return NextResponse.json({ start, days, coaches, slots });
}

async function resolveActor(actorName: unknown) {
  if (typeof actorName !== "string" || !actorName.trim()) return null;
  return prisma.coach.findFirst({ where: { name: actorName.trim(), active: true } });
}

export async function PUT(req: Request) {
  const denied = await requireTeam();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const { coachId, date, slot, checked, memo, actorName } = body ?? {};
  if (typeof coachId !== "string" || !coachId) return NextResponse.json({ error: "coachId" }, { status: 400 });
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "date" }, { status: 400 });
  if (!VALID_SLOTS.has(slot)) return NextResponse.json({ error: "slot" }, { status: 400 });
  if (typeof checked !== "boolean") return NextResponse.json({ error: "checked" }, { status: 400 });
  const memoText = typeof memo === "string" ? memo.slice(0, MEMO_MAX) : "";
  const actor = await resolveActor(actorName);
  if (!actor) return NextResponse.json({ error: "actor" }, { status: 400 });
  const coach = await prisma.coach.findUnique({ where: { id: coachId } });
  if (!coach) return NextResponse.json({ error: "coach not found" }, { status: 404 });

  const existing = await prisma.slot.findUnique({ where: { coachId_date_slot: { coachId, date, slot } } });
  const after = await prisma.slot.upsert({
    where: { coachId_date_slot: { coachId, date, slot } },
    create: { coachId, date, slot, checked, memo: memoText, updatedBy: actor.name },
    update: { checked, memo: memoText, updatedBy: actor.name },
  });
  await logAudit({
    action: existing ? (existing.checked !== checked ? (checked ? "check" : "uncheck") : "memo") : (checked ? "check" : "memo"),
    actorName: actor.name,
    coachId: coach.id,
    coachName: coach.name,
    date,
    slot,
    before: existing ? { checked: existing.checked, memo: existing.memo } : null,
    after: { checked, memo: memoText },
  });
  return NextResponse.json(after);
}

export async function DELETE(req: Request) {
  const denied = await requireTeam();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const { coachId, date, slot, actorName } = body ?? {};
  if (typeof coachId !== "string" || typeof date !== "string" || !VALID_SLOTS.has(slot)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const actor = await resolveActor(actorName);
  if (!actor) return NextResponse.json({ error: "actor" }, { status: 400 });
  const coach = await prisma.coach.findUnique({ where: { id: coachId } });
  if (!coach) return NextResponse.json({ error: "coach not found" }, { status: 404 });
  const existing = await prisma.slot.findUnique({ where: { coachId_date_slot: { coachId, date, slot } } });
  if (!existing) return NextResponse.json({ ok: true });
  const after = await prisma.slot.update({
    where: { coachId_date_slot: { coachId, date, slot } },
    data: { checked: false, memo: "", updatedBy: actor.name },
  });
  await logAudit({
    action: "uncheck",
    actorName: actor.name,
    coachId: coach.id,
    coachName: coach.name,
    date,
    slot,
    before: { checked: existing.checked, memo: existing.memo },
    after: { checked: after.checked, memo: after.memo },
  });
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: 계약 검증 테스트**

`tests/slots-contract.test.ts`:
```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("/api/slots contract", () => {
  const src = readFileSync(path.join(process.cwd(), "app/api/slots/route.ts"), "utf8");
  it("accepts only morning/afternoon/night", () => {
    expect(src).toContain('new Set(["morning", "afternoon", "night"])');
  });
  it("caps memo at 80 characters", () => {
    expect(src).toContain("MEMO_MAX = 80");
    expect(src).toContain("memo.slice(0, MEMO_MAX)");
  });
  it("requires active coach actor", () => {
    expect(src).toContain("active: true }");
  });
  it("exports GET, PUT, DELETE handlers", () => {
    expect(src).toContain("export async function GET");
    expect(src).toContain("export async function PUT");
    expect(src).toContain("export async function DELETE");
  });
});
```

- [ ] **Step 3: 테스트·타입체크·빌드**

```bash
npx vitest run tests/slots-contract.test.ts && npx tsc --noEmit && npx next build
```

Expected: 모두 성공.

- [ ] **Step 4: 커밋**

```bash
git add app/api/slots tests/slots-contract.test.ts
git commit -m "feat: slot query and edit API with audit log"
```

---

### Task 9: 관리자 password/season/audit API

**Files:**
- Create: `app/api/admin/password/route.ts`
- Create: `app/api/admin/season/route.ts`
- Create: `app/api/admin/audit/route.ts`

**Interfaces:**
- Produces:
  - `PATCH /api/admin/password` body `{ scope: "team"|"admin", newPassword: string }` → 200
  - `GET  /api/admin/season` → `{ start, end }`
  - `PATCH /api/admin/season` body `{ start, end }` → 200 (MM-DD 형식만 통과)
  - `GET  /api/admin/audit?limit=200` → 최근 감사 로그 배열 (createdAt desc)

- [ ] **Step 1: password 라우트**

`app/api/admin/password/route.ts`:
```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const KEYS = { team: "team_password_hash", admin: "admin_password_hash" } as const;

export async function PATCH(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { scope, newPassword } = await req.json().catch(() => ({}));
  if (scope !== "team" && scope !== "admin") return NextResponse.json({ error: "scope" }, { status: 400 });
  if (typeof newPassword !== "string" || newPassword.length < 4) {
    return NextResponse.json({ error: "password too short" }, { status: 400 });
  }
  const key = KEYS[scope];
  const hash = await hashPassword(newPassword);
  await prisma.setting.upsert({ where: { key }, update: { value: hash }, create: { key, value: hash } });
  await logAudit({ action: scope === "team" ? "pw_change_team" : "pw_change_admin", actorName: "admin" });
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: season 라우트**

`app/api/admin/season/route.ts`:
```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSettingValue, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const MMDD = /^\d{2}-\d{2}$/;

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const start = (await getSettingValue("season_start")) ?? "12-01";
  const end = (await getSettingValue("season_end")) ?? "03-10";
  return NextResponse.json({ start, end });
}

export async function PATCH(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { start, end } = await req.json().catch(() => ({}));
  if (typeof start !== "string" || !MMDD.test(start)) return NextResponse.json({ error: "start" }, { status: 400 });
  if (typeof end !== "string" || !MMDD.test(end)) return NextResponse.json({ error: "end" }, { status: 400 });
  await prisma.setting.upsert({ where: { key: "season_start" }, update: { value: start }, create: { key: "season_start", value: start } });
  await prisma.setting.upsert({ where: { key: "season_end" }, update: { value: end }, create: { key: "season_end", value: end } });
  await logAudit({ action: "season_update", actorName: "admin", after: { start, end } });
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: audit 라우트**

`app/api/admin/audit/route.ts`:
```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const limit = Math.min(Number(new URL(req.url).searchParams.get("limit") ?? "200"), 500);
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return NextResponse.json(logs);
}
```

- [ ] **Step 4: 타입체크와 빌드**

```bash
npx tsc --noEmit && npx next build
```

Expected: 성공.

- [ ] **Step 5: 커밋**

```bash
git add app/api/admin
git commit -m "feat: admin password/season/audit endpoints"
```

---

### Task 10: 로그인 화면과 이름 선택

**Files:**
- Create: `app/page.tsx` (덮어쓰기 — 팀 로그인 카드)
- Create: `components/LoginCard.tsx` (client)
- Create: `components/NamePicker.tsx` (client)
- Create: `lib/http.ts`
- Test: `tests/login-copy.test.ts`

**Interfaces:**
- Consumes: `POST /api/auth/team`, `GET /api/coaches`
- Produces:
  - `requestJson<T>(url, init?): Promise<T>` — 400+ 응답을 Error로 throw
  - LoginCard: 팀 PW 폼. 성공 시 페이지 이동 대신 상태 전환 → NamePicker 렌더
  - NamePicker: 활성 코치 리스트 조회, 선택 시 `localStorage.bhs_coach_name` 저장하고 `/coach`로 이동

- [ ] **Step 1: lib/http.ts**

`lib/http.ts`:
```ts
export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = (body && typeof body === "object" && "error" in body) ? String(body.error) : "요청 실패";
    throw new Error(message);
  }
  return body as T;
}
```

- [ ] **Step 2: LoginCard 컴포넌트**

`components/LoginCard.tsx`:
```tsx
"use client";
import { useState } from "react";
import BrandLogo from "@/components/brand/BrandLogo";
import { requestJson } from "@/lib/http";

type Props = { onSuccess: () => void };

export default function LoginCard({ onSuccess }: Props) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await requestJson("/api/auth/team", { method: "POST", body: JSON.stringify({ password }) });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인 실패");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
      <div className="mb-5 flex justify-center">
        <BrandLogo inverse={false} priority />
      </div>
      <h1 className="text-center text-lg font-bold text-alpine">코치 스케줄 접속</h1>
      <p className="mt-1 text-center text-sm text-slate">팀 공용 패스워드를 입력하세요.</p>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="팀 공용 패스워드"
          className="min-h-[48px] rounded-xl border border-border bg-white px-4 text-base text-alpine placeholder:text-slate"
          autoFocus
        />
        {error && <p className="text-sm text-danger">{error}</p>}
        <button
          type="submit"
          disabled={loading || !password}
          className="min-h-[48px] rounded-xl bg-alpine text-white font-bold disabled:opacity-60"
        >
          {loading ? "확인 중" : "다음"}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 3: NamePicker 컴포넌트**

`components/NamePicker.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { requestJson } from "@/lib/http";

type Coach = { id: string; name: string; sortOrder: number };

export default function NamePicker() {
  const [coaches, setCoaches] = useState<Coach[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    requestJson<Coach[]>("/api/coaches")
      .then(setCoaches)
      .catch((err) => setError(err instanceof Error ? err.message : "조회 실패"));
  }, []);

  const pick = (name: string) => {
    localStorage.setItem("bhs_coach_name", name);
    window.location.href = "/coach";
  };

  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
      <h1 className="text-center text-lg font-bold text-alpine">코치님 선택</h1>
      <p className="mt-1 text-center text-sm text-slate">본인 이름을 눌러 주세요.</p>
      {error && <p className="mt-3 text-center text-sm text-danger">{error}</p>}
      {!coaches ? (
        <p className="mt-6 text-center text-sm text-slate">코치 명단 불러오는 중…</p>
      ) : coaches.length === 0 ? (
        <p className="mt-6 text-center text-sm text-slate">등록된 코치가 없습니다. 관리자에게 문의하세요.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {coaches.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => pick(c.name)}
                className="w-full min-h-[48px] rounded-xl border border-border bg-white px-4 text-left text-base font-bold text-alpine hover:bg-ice"
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 4: 로그인 페이지**

`app/page.tsx`:
```tsx
"use client";
import { useState } from "react";
import LoginCard from "@/components/LoginCard";
import NamePicker from "@/components/NamePicker";

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-alpine px-4">
      <div className="absolute inset-0 -z-20 bg-[linear-gradient(140deg,#081a2c_0%,#102a43_55%,#143957_100%)]" />
      <img
        src="/brand/bhs-ski-academy-logo.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 select-none opacity-[0.05] [filter:brightness(0)_invert(1)]"
      />
      {authenticated ? <NamePicker /> : <LoginCard onSuccess={() => setAuthenticated(true)} />}
    </main>
  );
}
```

- [ ] **Step 5: 카피 검증 테스트**

`tests/login-copy.test.ts`:
```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("login copy", () => {
  it("uses '코치님' term", () => {
    expect(readFileSync(path.join(process.cwd(), "components/NamePicker.tsx"), "utf8")).toContain("코치님");
  });
  it("login card mentions team password", () => {
    expect(readFileSync(path.join(process.cwd(), "components/LoginCard.tsx"), "utf8")).toContain("팀 공용 패스워드");
  });
});
```

- [ ] **Step 6: 테스트·빌드**

```bash
npx vitest run tests/login-copy.test.ts && npx next build
```

Expected: 성공.

- [ ] **Step 7: 커밋**

```bash
git add app/page.tsx components/LoginCard.tsx components/NamePicker.tsx lib/http.ts tests/login-copy.test.ts
git commit -m "feat: team login screen and coach name picker"
```

---

### Task 11: 코치 그리드 화면 (조회 + 인라인 편집 + 폴링)

**Files:**
- Create: `app/coach/page.tsx`
- Create: `components/CoachGrid.tsx` (client)
- Create: `components/CoachCell.tsx` (client)
- Create: `components/ScheduleHeader.tsx` (client)
- Test: `tests/coach-grid-copy.test.ts`

**Interfaces:**
- Consumes: `GET /api/slots`, `PUT /api/slots`, `DELETE /api/slots`, `GET /api/admin/season` 대신 서버 컴포넌트에서 `getSettingValue`로 season 값 조회 (관리자 세션 불필요)
- Produces:
  - `/coach` 페이지 = 서버 컴포넌트로 season 값 읽어 CoachGrid에 넘김
  - CoachGrid: 폴링 5초, 이전/다음 주 네비, 슬롯 요약, 셀 편집 상태 관리
  - CoachCell: 미체크/체크 상태, 인라인 편집 (체크 토글 + memo input + 저장)
  - ScheduleHeader: 딥 네이비 헤더 + 워터마크 로고 + BrandLogo compact + 코치 이름 표시

- [ ] **Step 1: 서버 컴포넌트 페이지**

`app/coach/page.tsx`:
```tsx
import { redirect } from "next/navigation";
import CoachGrid from "@/components/CoachGrid";
import { getSettingValue, requireTeam } from "@/lib/auth";
import { defaultWeekStart, formatDateKey, seasonWindowFor } from "@/lib/season";

export const dynamic = "force-dynamic";

export default async function CoachPage() {
  const denied = await requireTeam();
  if (denied) redirect("/");
  const seasonStart = (await getSettingValue("season_start")) ?? "12-01";
  const seasonEnd = (await getSettingValue("season_end")) ?? "03-10";
  const now = new Date();
  const window = seasonWindowFor(now, seasonStart, seasonEnd);
  const initialWeekStart = formatDateKey(defaultWeekStart(now, seasonStart, seasonEnd));
  return (
    <CoachGrid
      initialWeekStart={initialWeekStart}
      seasonLabel={window.label}
      seasonState={window.state}
    />
  );
}
```

- [ ] **Step 2: ScheduleHeader**

`components/ScheduleHeader.tsx`:
```tsx
"use client";
import BrandLogo from "@/components/brand/BrandLogo";

type Props = {
  coachName: string | null;
  seasonLabel: string;
  seasonState: "before" | "in" | "after";
  onChangeName: () => void;
};

const STATE_LABEL: Record<Props["seasonState"], string> = {
  in: "시즌 중",
  before: "시즌 전",
  after: "시즌 종료",
};

export default function ScheduleHeader({ coachName, seasonLabel, seasonState, onChangeName }: Props) {
  return (
    <header className="relative isolate overflow-hidden bg-alpine text-white">
      <div className="absolute inset-0 -z-20 bg-[linear-gradient(140deg,#081a2c_0%,#102a43_55%,#143957_100%)]" />
      <img
        src="/brand/bhs-ski-academy-logo.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 select-none opacity-[0.05] [filter:brightness(0)_invert(1)]"
      />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <BrandLogo compact inverse priority />
        <div className="text-right text-sm">
          <p className="text-[11px] font-bold tracking-[0.16em] text-sky">{seasonLabel} · {STATE_LABEL[seasonState]}</p>
          <button type="button" onClick={onChangeName} className="mt-0.5 rounded-md px-2 py-1 text-base font-bold text-white hover:bg-white/10">
            {coachName ? `코치님: ${coachName}` : "코치님 선택"}
          </button>
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 3: CoachCell**

`components/CoachCell.tsx`:
```tsx
"use client";
import { useEffect, useRef, useState } from "react";

export type SlotKey = "morning" | "afternoon" | "night";

const SLOT_BG: Record<SlotKey, string> = {
  morning: "bg-sky text-white",
  afternoon: "bg-sunset text-white",
  night: "bg-midnight text-white",
};

type Props = {
  slot: SlotKey;
  checked: boolean;
  memo: string;
  updatedBy: string | null;
  updatedAt: string | null;
  onSave: (next: { checked: boolean; memo: string }) => Promise<void>;
  onFocusChange: (editing: boolean) => void;
};

export default function CoachCell({ slot, checked, memo, updatedBy, updatedAt, onSave, onFocusChange }: Props) {
  const [editing, setEditing] = useState(false);
  const [localChecked, setLocalChecked] = useState(checked);
  const [localMemo, setLocalMemo] = useState(memo);
  const [saving, setSaving] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editing) {
      setLocalChecked(checked);
      setLocalMemo(memo);
    }
  }, [checked, memo, editing]);

  useEffect(() => onFocusChange(editing), [editing, onFocusChange]);

  const enter = () => setEditing(true);
  const cancel = () => {
    setEditing(false);
    setLocalChecked(checked);
    setLocalMemo(memo);
  };
  const commit = async () => {
    if (localChecked === checked && localMemo === memo) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave({ checked: localChecked, memo: localMemo });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={enter}
        className={`flex min-h-[52px] w-full flex-col items-start justify-center rounded-md px-2 py-1 text-left text-xs font-bold ${
          checked ? SLOT_BG[slot] : "bg-surface text-alpine border border-border"
        }`}
      >
        <span className="flex items-center gap-1 text-[13px]">
          {checked ? "✓" : "·"} {memo || (checked ? "강습" : "—")}
        </span>
        {updatedBy && (
          <span className={`mt-0.5 text-[10px] font-semibold ${checked ? "text-white/70" : "text-slate/80"}`}>
            {updatedBy}
          </span>
        )}
      </button>
    );
  }

  return (
    <div ref={rootRef} className="flex min-h-[52px] w-full flex-col gap-1 rounded-md border border-alpine bg-surface p-2">
      <label className="flex items-center gap-2 text-xs font-bold text-alpine">
        <input type="checkbox" checked={localChecked} onChange={(e) => setLocalChecked(e.target.checked)} />
        강습 있음
      </label>
      <input
        type="text"
        value={localMemo}
        onChange={(e) => setLocalMemo(e.target.value.slice(0, 80))}
        placeholder="메모(추가레슨 등)"
        className="min-h-[36px] rounded border border-border bg-white px-2 text-xs text-alpine"
      />
      <div className="flex justify-end gap-1">
        <button type="button" onClick={cancel} disabled={saving} className="rounded px-2 py-1 text-xs font-bold text-slate">
          취소
        </button>
        <button type="button" onClick={commit} disabled={saving} className="rounded bg-alpine px-2 py-1 text-xs font-bold text-white">
          {saving ? "저장 중" : "저장"}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: CoachGrid**

`components/CoachGrid.tsx`:
```tsx
"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CoachCell, { type SlotKey } from "@/components/CoachCell";
import ScheduleHeader from "@/components/ScheduleHeader";
import { requestJson } from "@/lib/http";

type Coach = { id: string; name: string; sortOrder: number };
type SlotRow = {
  coachId: string;
  date: string;
  slot: SlotKey;
  checked: boolean;
  memo: string;
  updatedBy: string;
  updatedAt: string;
};
type SlotsResponse = { start: string; days: number; coaches: Coach[]; slots: SlotRow[] };

const SLOTS: SlotKey[] = ["morning", "afternoon", "night"];
const SLOT_LABEL: Record<SlotKey, string> = { morning: "오전", afternoon: "오후", night: "야간" };
const WEEKDAY = ["월", "화", "수", "목", "금", "토", "일"];

function addDays(dateStr: string, days: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

type Props = {
  initialWeekStart: string;
  seasonLabel: string;
  seasonState: "before" | "in" | "after";
};

export default function CoachGrid({ initialWeekStart, seasonLabel, seasonState }: Props) {
  const [weekStart, setWeekStart] = useState(initialWeekStart);
  const [data, setData] = useState<SlotsResponse | null>(null);
  const [coachName, setCoachName] = useState<string | null>(null);
  const editingCellsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setCoachName(localStorage.getItem("bhs_coach_name"));
  }, []);

  const loadWeek = useCallback(async (start: string) => {
    const next = await requestJson<SlotsResponse>(`/api/slots?start=${start}&days=7`);
    setData((prev) => {
      if (!prev) return next;
      const merged = { ...next, slots: [...next.slots] };
      for (const key of editingCellsRef.current) {
        const [coachId, date, slot] = key.split("|");
        const local = prev.slots.find((s) => s.coachId === coachId && s.date === date && s.slot === slot);
        if (local) {
          merged.slots = merged.slots.filter((s) => !(s.coachId === coachId && s.date === date && s.slot === slot));
          merged.slots.push(local);
        }
      }
      return merged;
    });
  }, []);

  useEffect(() => {
    void loadWeek(weekStart);
    const interval = setInterval(() => void loadWeek(weekStart), 5000);
    return () => clearInterval(interval);
  }, [weekStart, loadWeek]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const slotIndex = useMemo(() => {
    const map = new Map<string, SlotRow>();
    if (!data) return map;
    for (const s of data.slots) map.set(`${s.coachId}|${s.date}|${s.slot}`, s);
    return map;
  }, [data]);

  const summary = useMemo(() => {
    const counts: Record<SlotKey, Set<string>> = { morning: new Set(), afternoon: new Set(), night: new Set() };
    if (!data) return counts;
    for (const s of data.slots) if (s.checked) counts[s.slot].add(s.coachId);
    return counts;
  }, [data]);

  const saveCell = async (coachId: string, date: string, slot: SlotKey, next: { checked: boolean; memo: string }) => {
    if (!coachName) {
      alert("먼저 본인 이름을 선택해주세요.");
      return;
    }
    await requestJson("/api/slots", {
      method: "PUT",
      body: JSON.stringify({ coachId, date, slot, checked: next.checked, memo: next.memo, actorName: coachName }),
    });
    await loadWeek(weekStart);
  };

  const setFocus = (coachId: string, date: string, slot: SlotKey, editing: boolean) => {
    const key = `${coachId}|${date}|${slot}`;
    if (editing) editingCellsRef.current.add(key);
    else editingCellsRef.current.delete(key);
  };

  const changeName = () => {
    localStorage.removeItem("bhs_coach_name");
    window.location.href = "/";
  };

  return (
    <main className="min-h-screen bg-surface-muted">
      <ScheduleHeader coachName={coachName} seasonLabel={seasonLabel} seasonState={seasonState} onChangeName={changeName} />

      <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => setWeekStart(addDays(weekStart, -7))} className="min-h-[44px] rounded-xl border border-border bg-white px-3 text-sm font-bold text-alpine">‹ 이전 주</button>
          <p className="text-sm font-bold text-alpine">{weekStart} ~ {addDays(weekStart, 6)}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setWeekStart(initialWeekStart)} className="min-h-[44px] rounded-xl border border-border bg-white px-3 text-sm font-bold text-alpine">오늘로</button>
            <button type="button" onClick={() => setWeekStart(addDays(weekStart, 7))} className="min-h-[44px] rounded-xl border border-border bg-white px-3 text-sm font-bold text-alpine">다음 주 ›</button>
          </div>
        </div>

        <dl className="mb-4 grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-border text-center">
          {SLOTS.map((s) => (
            <div key={s} className={`bg-surface px-3 py-3 ${summary[s].size === 0 ? "bg-danger/8" : ""}`}>
              <dt className="text-[11px] font-bold tracking-[0.12em] text-slate">{SLOT_LABEL[s]}</dt>
              <dd className={`mt-1 text-2xl font-black tabular-nums ${summary[s].size === 0 ? "text-danger" : "text-alpine"}`}>
                {summary[s].size}<span className="ml-1 text-sm font-bold text-slate">명</span>
              </dd>
            </div>
          ))}
        </dl>

        {!data ? (
          <p className="text-sm text-slate">불러오는 중…</p>
        ) : data.coaches.length === 0 ? (
          <p className="rounded-2xl border border-border bg-white p-6 text-center text-sm text-slate">등록된 코치가 없습니다. 관리자에게 요청하세요.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-white">
            <table className="min-w-full border-collapse">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-white p-2 text-left text-xs font-bold text-slate">코치</th>
                  {days.map((d) => {
                    const [, m, day] = d.split("-").map(Number);
                    const dow = WEEKDAY[(new Date(Date.UTC(Number(d.slice(0, 4)), m - 1, day)).getUTCDay() + 6) % 7];
                    return (
                      <th key={d} className="p-2 text-center text-xs font-bold text-alpine">
                        <div>{m}/{day}</div>
                        <div className="text-slate">{dow}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {data.coaches.map((c) => (
                  <tr key={c.id} className="border-t border-border">
                    <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white p-2 text-left text-sm font-bold text-alpine">
                      {c.name}
                    </th>
                    {days.map((d) => (
                      <td key={d} className="p-1 align-top">
                        <div className="flex flex-col gap-1">
                          {SLOTS.map((s) => {
                            const row = slotIndex.get(`${c.id}|${d}|${s}`);
                            return (
                              <CoachCell
                                key={s}
                                slot={s}
                                checked={row?.checked ?? false}
                                memo={row?.memo ?? ""}
                                updatedBy={row?.updatedBy ?? null}
                                updatedAt={row?.updatedAt ?? null}
                                onSave={(next) => saveCell(c.id, d, s, next)}
                                onFocusChange={(editing) => setFocus(c.id, d, s, editing)}
                              />
                            );
                          })}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
```

- [ ] **Step 5: 카피 검증 테스트**

`tests/coach-grid-copy.test.ts`:
```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("coach grid copy", () => {
  const grid = readFileSync(path.join(process.cwd(), "components/CoachGrid.tsx"), "utf8");
  it("labels slots as 오전/오후/야간", () => {
    expect(grid).toContain("오전");
    expect(grid).toContain("오후");
    expect(grid).toContain("야간");
  });
  it("polls every 5 seconds", () => {
    expect(grid).toContain("setInterval(() => void loadWeek(weekStart), 5000)");
  });
  it("uses '코치님' term in header", () => {
    expect(readFileSync(path.join(process.cwd(), "components/ScheduleHeader.tsx"), "utf8")).toContain("코치님");
  });
});
```

- [ ] **Step 6: 테스트·타입체크·빌드**

```bash
npx vitest run tests/coach-grid-copy.test.ts && npx tsc --noEmit && npx next build
```

Expected: 성공.

- [ ] **Step 7: 커밋**

```bash
git add app/coach components/CoachGrid.tsx components/CoachCell.tsx components/ScheduleHeader.tsx tests/coach-grid-copy.test.ts
git commit -m "feat: coach schedule grid with inline editing and polling"
```

---

### Task 12: 관리자 셸과 4개 서브 화면

**Files:**
- Create: `app/admin/page.tsx`
- Create: `components/AdminShell.tsx` (client)
- Create: `components/admin/AdminLogin.tsx` (client)
- Create: `components/admin/CoachesPanel.tsx` (client)
- Create: `components/admin/PasswordPanel.tsx` (client)
- Create: `components/admin/SeasonPanel.tsx` (client)
- Create: `components/admin/AuditPanel.tsx` (client)

**Interfaces:**
- Consumes: 관리자 API들 (Task 7·9)
- Produces:
  - `/admin` 서버 컴포넌트가 관리자 세션 여부 확인 → 미인증이면 AdminLogin, 인증이면 AdminShell 렌더
  - AdminShell: 좌측 4개 메뉴 (코치 명단 / 패스워드 / 시즌 / 감사 로그), 선택 상태 관리
  - 각 Panel은 자기 도메인 API로 CRUD

- [ ] **Step 1: 서버 페이지**

`app/admin/page.tsx`:
```tsx
import { cookies } from "next/headers";
import AdminShell from "@/components/AdminShell";
import AdminLogin from "@/components/admin/AdminLogin";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const store = await cookies();
  const authed = store.get("bhs_coach_admin")?.value === "admin-ok";
  return authed ? <AdminShell /> : <AdminLogin />;
}
```

- [ ] **Step 2: AdminLogin**

`components/admin/AdminLogin.tsx`:
```tsx
"use client";
import { useState } from "react";
import BrandLogo from "@/components/brand/BrandLogo";
import { requestJson } from "@/lib/http";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      await requestJson("/api/auth/admin", { method: "POST", body: JSON.stringify({ password }) });
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인 실패");
    } finally {
      setLoading(false);
    }
  };
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-alpine px-4">
      <div className="absolute inset-0 -z-20 bg-[linear-gradient(140deg,#081a2c_0%,#102a43_55%,#143957_100%)]" />
      <img src="/brand/bhs-ski-academy-logo.png" alt="" aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 select-none opacity-[0.05] [filter:brightness(0)_invert(1)]" />
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
        <div className="mb-5 flex justify-center"><BrandLogo priority /></div>
        <h1 className="text-center text-lg font-bold text-alpine">마스터 관리자</h1>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="관리자 패스워드" className="mt-4 w-full min-h-[48px] rounded-xl border border-border px-4 text-base" />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <button type="submit" disabled={loading || !password} className="mt-3 w-full min-h-[48px] rounded-xl bg-alpine font-bold text-white disabled:opacity-60">
          {loading ? "확인 중" : "로그인"}
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 3: AdminShell + 각 패널 (스캐폴딩 + 최소 기능)**

`components/AdminShell.tsx`:
```tsx
"use client";
import { useState } from "react";
import BrandLogo from "@/components/brand/BrandLogo";
import CoachesPanel from "@/components/admin/CoachesPanel";
import PasswordPanel from "@/components/admin/PasswordPanel";
import SeasonPanel from "@/components/admin/SeasonPanel";
import AuditPanel from "@/components/admin/AuditPanel";

type Tab = "coaches" | "password" | "season" | "audit";
const TABS: { key: Tab; label: string }[] = [
  { key: "coaches", label: "코치 명단" },
  { key: "password", label: "패스워드" },
  { key: "season", label: "시즌" },
  { key: "audit", label: "감사 로그" },
];

export default function AdminShell() {
  const [tab, setTab] = useState<Tab>("coaches");
  return (
    <div className="min-h-screen bg-surface-muted">
      <header className="bg-alpine px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <BrandLogo compact inverse priority />
          <span className="text-[11px] font-bold tracking-[0.16em] text-sky">마스터 관리자</span>
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 md:flex-row">
        <nav className="md:w-48">
          <ul className="flex gap-2 md:flex-col">
            {TABS.map((t) => (
              <li key={t.key}>
                <button type="button" onClick={() => setTab(t.key)} className={`w-full rounded-xl px-4 py-3 text-left text-sm font-bold ${tab === t.key ? "bg-alpine text-white" : "bg-white text-alpine"}`}>
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <section className="flex-1">
          {tab === "coaches" && <CoachesPanel />}
          {tab === "password" && <PasswordPanel />}
          {tab === "season" && <SeasonPanel />}
          {tab === "audit" && <AuditPanel />}
        </section>
      </div>
    </div>
  );
}
```

`components/admin/CoachesPanel.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { requestJson } from "@/lib/http";

type Coach = { id: string; name: string; sortOrder: number; active: boolean };

export default function CoachesPanel() {
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reload = () => requestJson<Coach[]>("/api/admin/coaches").then(setCoaches).catch((e) => setError(e.message));
  useEffect(() => { void reload(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await requestJson("/api/admin/coaches", { method: "POST", body: JSON.stringify({ name }) });
      setName(""); void reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "실패");
    }
  };

  const remove = async (id: string, coachName: string) => {
    if (!confirm(`${coachName} 코치님을 명단에서 내릴까요?`)) return;
    await requestJson(`/api/admin/coaches/${id}`, { method: "DELETE" });
    void reload();
  };

  const rename = async (id: string, current: string) => {
    const next = prompt("새 이름", current);
    if (!next || next === current) return;
    await requestJson(`/api/admin/coaches/${id}`, { method: "PATCH", body: JSON.stringify({ name: next }) });
    void reload();
  };

  const move = async (id: string, delta: number) => {
    const target = coaches.find((c) => c.id === id);
    if (!target) return;
    await requestJson(`/api/admin/coaches/${id}`, { method: "PATCH", body: JSON.stringify({ sortOrder: target.sortOrder + delta }) });
    void reload();
  };

  return (
    <div className="rounded-2xl bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold text-alpine">코치 명단</h2>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="새 코치님 이름" className="flex-1 min-h-[44px] rounded-xl border border-border px-3 text-sm" />
        <button type="submit" disabled={!name.trim()} className="min-h-[44px] rounded-xl bg-alpine px-4 text-sm font-bold text-white disabled:opacity-60">추가</button>
      </form>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <ul className="mt-4 flex flex-col gap-2">
        {coaches.map((c) => (
          <li key={c.id} className={`flex items-center justify-between rounded-xl border border-border p-3 ${c.active ? "bg-white" : "bg-ice"}`}>
            <div>
              <p className="text-base font-bold text-alpine">{c.name}</p>
              <p className="text-xs text-slate">순서 {c.sortOrder} · {c.active ? "활성" : "비활성"}</p>
            </div>
            <div className="flex gap-1">
              <button type="button" onClick={() => move(c.id, -1)} className="rounded border border-border px-2 py-1 text-xs">↑</button>
              <button type="button" onClick={() => move(c.id, +1)} className="rounded border border-border px-2 py-1 text-xs">↓</button>
              <button type="button" onClick={() => rename(c.id, c.name)} className="rounded border border-border px-2 py-1 text-xs">이름 변경</button>
              {c.active && (
                <button type="button" onClick={() => remove(c.id, c.name)} className="rounded border border-danger/40 px-2 py-1 text-xs text-danger">삭제</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

`components/admin/PasswordPanel.tsx`:
```tsx
"use client";
import { useState } from "react";
import { requestJson } from "@/lib/http";

export default function PasswordPanel() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Form scope="team" title="팀 공용 패스워드" />
      <Form scope="admin" title="관리자 패스워드" />
    </div>
  );
}

function Form({ scope, title }: { scope: "team" | "admin"; title: string }) {
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await requestJson("/api/admin/password", { method: "PATCH", body: JSON.stringify({ scope, newPassword: pw }) });
      setMsg("변경 완료"); setPw("");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "실패");
    }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold text-alpine">{title}</h2>
      <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="새 패스워드(4자 이상)" className="mt-3 w-full min-h-[44px] rounded-xl border border-border px-3 text-sm" />
      <button type="submit" disabled={pw.length < 4} className="mt-3 min-h-[44px] rounded-xl bg-alpine px-4 text-sm font-bold text-white disabled:opacity-60">변경</button>
      {msg && <p className="mt-2 text-sm text-slate">{msg}</p>}
    </form>
  );
}
```

`components/admin/SeasonPanel.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { requestJson } from "@/lib/http";

export default function SeasonPanel() {
  const [start, setStart] = useState("12-01");
  const [end, setEnd] = useState("03-10");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    requestJson<{ start: string; end: string }>("/api/admin/season").then((v) => { setStart(v.start); setEnd(v.end); });
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await requestJson("/api/admin/season", { method: "PATCH", body: JSON.stringify({ start, end }) });
      setMsg("저장 완료");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "실패");
    }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold text-alpine">시즌 범위</h2>
      <p className="mt-1 text-xs text-slate">MM-DD 형식 (예: 12-01)</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="text-sm font-bold text-alpine">
          시작
          <input value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full min-h-[44px] rounded-xl border border-border px-3" />
        </label>
        <label className="text-sm font-bold text-alpine">
          종료
          <input value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 w-full min-h-[44px] rounded-xl border border-border px-3" />
        </label>
      </div>
      <button type="submit" className="mt-3 min-h-[44px] rounded-xl bg-alpine px-4 text-sm font-bold text-white">저장</button>
      {msg && <p className="mt-2 text-sm text-slate">{msg}</p>}
    </form>
  );
}
```

`components/admin/AuditPanel.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { requestJson } from "@/lib/http";

type LogRow = {
  id: string; createdAt: string; actorName: string; action: string;
  coachName: string | null; date: string | null; slot: string | null;
};

export default function AuditPanel() {
  const [rows, setRows] = useState<LogRow[]>([]);
  useEffect(() => { requestJson<LogRow[]>("/api/admin/audit?limit=200").then(setRows); }, []);
  return (
    <div className="rounded-2xl bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold text-alpine">감사 로그 (최근 200건)</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-bold text-slate">
              <th className="p-2">시각</th><th className="p-2">액션</th><th className="p-2">대상 코치</th><th className="p-2">날짜/슬롯</th><th className="p-2">편집자</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="p-2 text-xs tabular-nums">{new Date(r.createdAt).toLocaleString("ko-KR")}</td>
                <td className="p-2 text-xs">{r.action}</td>
                <td className="p-2 text-xs">{r.coachName ?? "—"}</td>
                <td className="p-2 text-xs">{[r.date, r.slot].filter(Boolean).join(" ") || "—"}</td>
                <td className="p-2 text-xs">{r.actorName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 타입체크·빌드**

```bash
npx tsc --noEmit && npx next build
```

Expected: 성공.

- [ ] **Step 5: 커밋**

```bash
git add app/admin components/AdminShell.tsx components/admin
git commit -m "feat: admin shell with coaches, password, season, audit panels"
```

---

### Task 13: 배포 준비 (Vercel + Postgres + 시딩)

**Files:**
- Modify: `README.md`
- Create: (없음. Vercel 링크는 CLI로)

**Interfaces:**
- Produces: 배포된 URL과 관리자·팀 초기 로그인 가능 상태

- [ ] **Step 1: README 배포 절차 추가**

`README.md` (전체 재작성):
```markdown
# BHS 코치 스케줄

배호성 스키 아카데미 코치 스케줄 조율 웹.

## 로컬 개발

1. `cp .env.example .env`
2. `.env` 값 채우기:
   - `DATABASE_URL`: Postgres 연결 문자열
   - `INITIAL_TEAM_PW`: 초기 팀 공용 패스워드
   - `INITIAL_ADMIN_PW`: 초기 관리자 패스워드
3. `npm install`
4. `npx prisma migrate dev --name init` (최초 1회)
5. `npm run seed` (최초 1회, 이후에는 필요 시)
6. `npm run dev` → http://localhost:3000

## 배포 (Vercel)

1. GitHub에 새 리포 push
2. Vercel에서 Import → Framework: Next.js
3. Storage → Postgres 붙임 (Vercel Postgres 또는 Neon)
4. Environment Variables:
   - `DATABASE_URL` (자동 주입)
   - `INITIAL_TEAM_PW`
   - `INITIAL_ADMIN_PW`
5. 첫 배포 후 Vercel CLI로 `vercel env pull` → 로컬에서 `npm run seed` 1회
6. `bhs-coach-schedule.vercel.app` 접속 확인

## 초기 패스워드 변경

배포 직후 관리자 화면에서 팀·관리자 패스워드를 새 값으로 변경할 것.
```

- [ ] **Step 2: 최종 빌드 및 lint**

```bash
npx next build && npx eslint .
```

Expected: 성공.

- [ ] **Step 3: 커밋**

```bash
git add README.md
git commit -m "docs: deployment guide"
```

- [ ] **Step 4: GitHub 리포 생성 및 최초 push (사용자 확인 후)**

사용자에게 GitHub 리포 URL 확인. 확인되면:
```bash
git remote add origin <URL>
git push -u origin main
```

- [ ] **Step 5: Vercel 프로젝트 연결 (사용자와 함께)**

Vercel 대시보드에서 Import → env 설정 → 첫 배포 확인.

- [ ] **Step 6: 시딩 실행**

```bash
vercel env pull .env.production
npm run seed
```

- [ ] **Step 7: 스모크 테스트 (수동)**

배포 URL로 접속 → 팀 PW 로그인 → 관리자 화면에서 코치 2명 추가 → `/coach`에서 셀 편집 → 감사 로그에 기록되는지 확인.
