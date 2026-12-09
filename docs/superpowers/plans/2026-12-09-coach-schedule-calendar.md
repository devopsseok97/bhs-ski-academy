# Coach Schedule Calendar Toggle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 관리자 페이지 Teachers 탭에서 각 코치별로 월간 배정 캘린더를 토글로 펼쳐 보게 한다.

**Architecture:** 기존 `TeacherManager.tsx`에 "일정 보기" 토글을 추가하고, 선택된 코치 밑으로 `TeacherSchedulePanel` 컴포넌트를 펼친다. 패널은 월 단위 Prisma 쿼리를 감싸는 새 admin API(`/api/admin/teachers/[id]/schedule`)에서 데이터를 받아 월간 캘린더 그리드에 AM/PM 배지로 렌더한다. Prisma 스키마 변경 없음, 읽기 전용.

**Tech Stack:** Next.js 16.3.2 (App Router), React 19, TypeScript, Prisma 7, Tailwind 4, Vitest 4, happy-dom.

**Spec:** `docs/superpowers/specs/2026-12-09-coach-schedule-calendar-design.md`

## Global Constraints

- `AGENTS.md`: 이 저장소의 Next 버전 가이드를 `node_modules/next/dist/docs/`에서 확인 후 코드 작성.
- 모든 admin API는 `requireAdmin()` 가드 적용.
- 공개(학부모) 라우트·API 변경 금지.
- 서울 시간대 기준 날짜 사용 (`lib/dates`의 `seoulDate`).
- 한 번에 한 코치의 패널만 펼친다.
- 월 파라미터 포맷: `YYYY-MM` (regex `^\d{4}-\d{2}$`).
- UI 카피는 한국어, 기존 Tailwind 디자인 토큰(`alpine`, `ice`, `border`, `slate`, `summit`, `surface`) 재사용.

## Review Focus

- **잘못된 month 쿼리**: `?month=2026-13` / `?month=abc` / 누락 — Task 1에서 400 응답.
- **존재하지 않거나 비활성 teacherId**: Task 1에서 404 (또는 빈 목록 명세) — 명시 테스트.
- **같은 날짜 AM+PM 동시 배정**: 요약의 "근무일"은 1로, slot 카운트는 각각 +1 — Task 1 테스트.
- **배정 0건인 달**: 패널이 빈 상태 메시지를 보여주고 캘린더는 여전히 그려짐 — Task 2 테스트.
- **다른 코치 토글 시 이전 코치 패널 닫힘**: Task 3 테스트.

---

### Task 1: Admin API `GET /api/admin/teachers/[id]/schedule`

**Files:**
- Create: `app/api/admin/teachers/[id]/schedule/route.ts`
- Test: `tests/teacher-schedule.test.ts`

**Interfaces:**
- Consumes: `prisma` from `@/lib/db`, `requireAdmin` from `@/lib/guard`.
- Produces: `GET(req, { params }: { params: Promise<{ id: string }> })` responding
  ```ts
  type TeacherScheduleResponse = {
    teacherId: string;
    month: string; // "YYYY-MM"
    days: Array<{ date: string; slots: Array<"AM" | "PM"> }>;
    summary: { workingDays: number; am: number; pm: number };
  };
  ```
  - 400 `{ error: "month 형식은 YYYY-MM 이어야 합니다" }` on invalid/missing `month`.
  - 404 `{ error: "선생님을 찾을 수 없습니다" }` when teacher does not exist OR `active=false`.
  - `days`는 date 오름차순, 각 `slots`는 `["AM", "PM"]` 순.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/teacher-schedule.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/lib/guard", () => ({ requireAdmin: vi.fn(async () => null) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    teacher: { findUnique: vi.fn() },
    class: { findMany: vi.fn() },
  },
}));

import { GET } from "@/app/api/admin/teachers/[id]/schedule/route";
import { prisma } from "@/lib/db";

function req(url: string) {
  return new Request(url);
}
const params = (id: string) => Promise.resolve({ id });

describe("GET /api/admin/teachers/[id]/schedule", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.teacher.findUnique as any).mockResolvedValue({ id: "t1", active: true });
  });

  it("rejects missing month with 400", async () => {
    const res = await GET(req("http://x/api/admin/teachers/t1/schedule"), { params: params("t1") });
    expect(res.status).toBe(400);
  });

  it("rejects malformed month with 400", async () => {
    const res = await GET(
      req("http://x/api/admin/teachers/t1/schedule?month=2026-13"),
      { params: params("t1") },
    );
    expect(res.status).toBe(400);
  });

  it("returns 404 when teacher is missing or inactive", async () => {
    (prisma.teacher.findUnique as any).mockResolvedValueOnce(null);
    const res = await GET(
      req("http://x/api/admin/teachers/t1/schedule?month=2026-12"),
      { params: params("t1") },
    );
    expect(res.status).toBe(404);
  });

  it("groups slots by date and sorts ascending", async () => {
    (prisma.class.findMany as any).mockResolvedValue([
      { date: "2026-12-05", slot: "PM" },
      { date: "2026-12-05", slot: "AM" },
      { date: "2026-12-10", slot: "AM" },
    ]);
    const res = await GET(
      req("http://x/api/admin/teachers/t1/schedule?month=2026-12"),
      { params: params("t1") },
    );
    const body = await res.json();
    expect(body.days).toEqual([
      { date: "2026-12-05", slots: ["AM", "PM"] },
      { date: "2026-12-10", slots: ["AM"] },
    ]);
    expect(body.summary).toEqual({ workingDays: 2, am: 2, pm: 1 });
    expect(body.teacherId).toBe("t1");
    expect(body.month).toBe("2026-12");
  });

  it("returns empty days for months with no assignments", async () => {
    (prisma.class.findMany as any).mockResolvedValue([]);
    const res = await GET(
      req("http://x/api/admin/teachers/t1/schedule?month=2026-11"),
      { params: params("t1") },
    );
    const body = await res.json();
    expect(body.days).toEqual([]);
    expect(body.summary).toEqual({ workingDays: 0, am: 0, pm: 0 });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/teacher-schedule.test.ts`
Expected: FAIL — module `@/app/api/admin/teachers/[id]/schedule/route` not found.

- [ ] **Step 3: Implement the route**

Create `app/api/admin/teachers/[id]/schedule/route.ts`. Signature:
```ts
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse>
```
Approach:
- Call `requireAdmin()` first; return if denied.
- Read `month` from `new URL(req.url).searchParams`; validate against `/^\d{4}-(0[1-9]|1[0-2])$/`.
- `findUnique` the teacher; if null or `active === false`, 404.
- `prisma.class.findMany({ where: { teacherId: id, date: { startsWith: month + "-" } }, select: { date: true, slot: true }, orderBy: { date: "asc" } })`.
- Group by `date`; within a date, order slots `AM` before `PM`; compute summary.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/teacher-schedule.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add app/api/admin/teachers/[id]/schedule/route.ts tests/teacher-schedule.test.ts
git commit -m "feat: add admin API for coach monthly schedule"
```

---

### Task 2: `TeacherSchedulePanel` component

**Files:**
- Create: `components/admin/teachers/TeacherSchedulePanel.tsx`
- Test: `tests/teacher-schedule-panel.test.tsx`

**Interfaces:**
- Consumes: `TeacherScheduleResponse` from Task 1 via `requestJson` (`@/lib/http`).
- Produces:
  ```ts
  type TeacherSchedulePanelProps = {
    teacherId: string;
    teacherName: string;
    initialMonth?: string; // defaults to current Seoul YYYY-MM
  };
  export default function TeacherSchedulePanel(props: TeacherSchedulePanelProps): JSX.Element;
  ```
  Behavior:
  - On mount and whenever `month` state changes, fetch `/api/admin/teachers/{teacherId}/schedule?month={month}` and render.
  - Header shows `◀ YYYY년 M월 ▶` and summary `근무 N일 · AM X · PM Y`.
  - Calendar is a 7-column grid; weekday row `일 월 화 수 목 금 토`. Cells outside the month rendered dim. Assigned cells show the day number plus `AM` and/or `PM` badges (stacked vertically on mobile).
  - When `summary.workingDays === 0`, render "이번 달 배정된 일정이 없습니다" under the grid.
  - Loading spinner during fetch, `Toast` on error (reuse `components/ui/*`).
  - Previous month computed by decrementing month; from `YYYY-01` goes to `(YYYY-1)-12`. Next month likewise.

- [ ] **Step 1: Write the failing tests**

```tsx
// tests/teacher-schedule-panel.test.tsx
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";
import TeacherSchedulePanel from "@/components/admin/teachers/TeacherSchedulePanel";

const window = new Window();
// @ts-ignore
global.window = window; global.document = window.document; global.HTMLElement = window.HTMLElement;

function mockFetchOnce(body: unknown) {
  (global as any).fetch = vi.fn(async () => ({
    ok: true, json: async () => body, status: 200,
  }));
}

afterEach(() => { vi.restoreAllMocks(); });

describe("TeacherSchedulePanel", () => {
  it("renders summary and AM/PM badges for assigned dates", async () => {
    mockFetchOnce({
      teacherId: "t1", month: "2026-12",
      days: [
        { date: "2026-12-05", slots: ["AM", "PM"] },
        { date: "2026-12-10", slots: ["AM"] },
      ],
      summary: { workingDays: 2, am: 2, pm: 1 },
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => {
      root.render(<TeacherSchedulePanel teacherId="t1" teacherName="김코치" initialMonth="2026-12" />);
    });
    await act(async () => {}); // flush microtasks
    expect(container.textContent).toContain("근무 2일");
    expect(container.textContent).toContain("AM 2");
    expect(container.textContent).toContain("PM 1");
    const cell5 = container.querySelector('[data-date="2026-12-05"]')!;
    expect(cell5.textContent).toContain("AM");
    expect(cell5.textContent).toContain("PM");
    const cell10 = container.querySelector('[data-date="2026-12-10"]')!;
    expect(cell10.textContent).toContain("AM");
    expect(cell10.textContent).not.toContain("PM");
  });

  it("shows empty-state message when workingDays is 0", async () => {
    mockFetchOnce({
      teacherId: "t1", month: "2026-11",
      days: [], summary: { workingDays: 0, am: 0, pm: 0 },
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => {
      root.render(<TeacherSchedulePanel teacherId="t1" teacherName="김코치" initialMonth="2026-11" />);
    });
    await act(async () => {});
    expect(container.textContent).toContain("이번 달 배정된 일정이 없습니다");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/teacher-schedule-panel.test.tsx`
Expected: FAIL — module `@/components/admin/teachers/TeacherSchedulePanel` not found.

- [ ] **Step 3: Implement `TeacherSchedulePanel`**

Create `components/admin/teachers/TeacherSchedulePanel.tsx` (client component, `"use client"`). Use `useState` for `month` and a cache map `{ [month]: TeacherScheduleResponse }`; `useEffect` to fetch when a month isn't cached. Reuse the month-grid logic style from `components/schedule/MiniCalendar.tsx` (do not import private helpers — duplicate the small utility inline since cells need `data-date` attributes and dim out-of-month styling). Mark assigned cells by indexing `days` into a `Map<string, Array<"AM"|"PM">>`. Badges: small pill elements with text `AM` / `PM`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/teacher-schedule-panel.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add components/admin/teachers/TeacherSchedulePanel.tsx tests/teacher-schedule-panel.test.tsx
git commit -m "feat: add TeacherSchedulePanel month calendar"
```

---

### Task 3: Wire toggle into `TeacherManager`

**Files:**
- Modify: `components/admin/TeacherManager.tsx` (teacher list rendering — desktop `ul` around line 155 and mobile `ul` around line 176)
- Test: `tests/teacher-manager-toggle.test.tsx`

**Interfaces:**
- Consumes: `TeacherSchedulePanel` from Task 2.
- Produces: no new exports; adds UI state `openScheduleId: string | null` and renders panel for the matching teacher only.

- [ ] **Step 1: Write the failing test**

```tsx
// tests/teacher-manager-toggle.test.tsx
import { afterEach, describe, expect, it, vi } from "vitest";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";
import TeacherManager from "@/components/admin/TeacherManager";

const window = new Window();
// @ts-ignore
global.window = window; global.document = window.document; global.HTMLElement = window.HTMLElement;

afterEach(() => { vi.restoreAllMocks(); });

function mockSequence(responses: unknown[]) {
  const fn = vi.fn();
  for (const body of responses) {
    fn.mockResolvedValueOnce({ ok: true, status: 200, json: async () => body });
  }
  (global as any).fetch = fn;
  return fn;
}

describe("TeacherManager schedule toggle", () => {
  it("opens one panel at a time", async () => {
    mockSequence([
      [ { id: "t1", name: "김코치" }, { id: "t2", name: "박코치" } ],
      { teacherId: "t1", month: "2026-12", days: [], summary: { workingDays: 0, am: 0, pm: 0 } },
      { teacherId: "t2", month: "2026-12", days: [], summary: { workingDays: 0, am: 0, pm: 0 } },
    ]);
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => { root.render(<TeacherManager />); });
    await act(async () => {});
    const buttons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent?.includes("일정 보기"),
    );
    expect(buttons.length).toBeGreaterThanOrEqual(2);
    await act(async () => { (buttons[0] as HTMLButtonElement).click(); });
    expect(container.querySelectorAll('[data-schedule-panel="t1"]').length).toBe(1);
    await act(async () => { (buttons[1] as HTMLButtonElement).click(); });
    expect(container.querySelectorAll('[data-schedule-panel="t1"]').length).toBe(0);
    expect(container.querySelectorAll('[data-schedule-panel="t2"]').length).toBe(1);
    // clicking the same button again closes it
    await act(async () => { (buttons[1] as HTMLButtonElement).click(); });
    expect(container.querySelectorAll('[data-schedule-panel="t2"]').length).toBe(0);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/teacher-manager-toggle.test.tsx`
Expected: FAIL — no "일정 보기" button yet.

- [ ] **Step 3: Modify `TeacherManager.tsx`**

- Add `const [openScheduleId, setOpenScheduleId] = useState<string | null>(null);` beside existing state.
- In both the desktop `ul` row (around `components/admin/TeacherManager.tsx:160-174`) and the mobile card (around `:177-191`), add a button beside the existing "제외" button with text `일정 보기 ▾` (open) / `일정 보기 ▸` (closed). Click handler: `setOpenScheduleId((id) => (id === teacher.id ? null : teacher.id))`.
- When `openScheduleId === teacher.id`, render `<TeacherSchedulePanel teacherId={teacher.id} teacherName={teacher.name} />` directly below that teacher's row/card inside a wrapping container with `data-schedule-panel={teacher.id}`. The import path is `@/components/admin/teachers/TeacherSchedulePanel`.
- Keep existing "제외" layout and styles working; buttons use the same min-height / rounded-xl conventions.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/teacher-manager-toggle.test.tsx`
Expected: PASS (1 test).

- [ ] **Step 5: Run the full test suite**

Run: `npm test`
Expected: PASS (all prior tests still green).

- [ ] **Step 6: Commit**

```bash
git add components/admin/TeacherManager.tsx tests/teacher-manager-toggle.test.tsx
git commit -m "feat: toggle coach schedule panel in Teachers tab"
```
