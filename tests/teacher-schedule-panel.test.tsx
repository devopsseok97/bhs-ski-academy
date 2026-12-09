// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TeacherSchedulePanel from "@/components/admin/teachers/TeacherSchedulePanel";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement;
let root: Root;

function mockFetchOnce(body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    ),
  );
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  document.body.innerHTML = "";
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("TeacherSchedulePanel", () => {
  it("renders summary and AM/PM badges for assigned dates", async () => {
    mockFetchOnce({
      teacherId: "t1",
      month: "2026-12",
      days: [
        { date: "2026-12-05", slots: ["AM", "PM"] },
        { date: "2026-12-10", slots: ["AM"] },
      ],
      summary: { workingDays: 2, am: 2, pm: 1 },
    });
    await act(async () => {
      root.render(
        <TeacherSchedulePanel teacherId="t1" teacherName="김코치" initialMonth="2026-12" />,
      );
    });
    await flush();

    expect(container.textContent).toContain("근무 2일");
    expect(container.textContent).toContain("AM 2");
    expect(container.textContent).toContain("PM 1");

    const cell5 = container.querySelector('[data-date="2026-12-05"]');
    expect(cell5).not.toBeNull();
    expect(cell5!.textContent).toContain("AM");
    expect(cell5!.textContent).toContain("PM");

    const cell10 = container.querySelector('[data-date="2026-12-10"]');
    expect(cell10).not.toBeNull();
    expect(cell10!.textContent).toContain("AM");
    expect(cell10!.textContent).not.toContain("PM");
  });

  it("renders the coach name visibly in the panel header", async () => {
    mockFetchOnce({
      teacherId: "t1",
      month: "2026-12",
      days: [],
      summary: { workingDays: 0, am: 0, pm: 0 },
    });
    await act(async () => {
      root.render(
        <TeacherSchedulePanel teacherId="t1" teacherName="김코치" initialMonth="2026-12" />,
      );
    });
    await flush();

    const nameEl = container.querySelector<HTMLElement>('[data-teacher-name="김코치"]');
    expect(nameEl).not.toBeNull();
    // Must be visible (not sr-only)
    expect(nameEl!.className).not.toContain("sr-only");
    expect(nameEl!.textContent).toContain("김코치");
  });

  it("shows empty-state message when workingDays is 0", async () => {
    mockFetchOnce({
      teacherId: "t1",
      month: "2026-11",
      days: [],
      summary: { workingDays: 0, am: 0, pm: 0 },
    });
    await act(async () => {
      root.render(
        <TeacherSchedulePanel teacherId="t1" teacherName="김코치" initialMonth="2026-11" />,
      );
    });
    await flush();

    expect(container.textContent).toContain("이번 달 배정된 일정이 없습니다");
  });
});
