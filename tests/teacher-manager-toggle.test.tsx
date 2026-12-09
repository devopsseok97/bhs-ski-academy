// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TeacherManager from "@/components/admin/TeacherManager";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement;
let root: Root;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function respond(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  document.body.innerHTML = "";
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/schedule")) {
        return Promise.resolve(
          respond({
            teacherId: url.includes("/t1/") ? "t1" : "t2",
            month: "2026-12",
            days: [],
            summary: { workingDays: 0, am: 0, pm: 0 },
          }),
        );
      }
      return Promise.resolve(
        respond([
          { id: "t1", name: "김코치" },
          { id: "t2", name: "박코치" },
        ]),
      );
    }),
  );
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("TeacherManager schedule toggle", () => {
  it("opens one panel at a time and toggles closed", async () => {
    await act(async () => {
      root.render(<TeacherManager />);
    });
    await flush();

    const buttons = Array.from(container.querySelectorAll("button")).filter((b) =>
      b.textContent?.includes("일정 보기"),
    );
    expect(buttons.length).toBeGreaterThanOrEqual(2);

    await act(async () => {
      (buttons[0] as HTMLButtonElement).click();
    });
    await flush();
    expect(container.querySelectorAll('[data-schedule-panel="t1"]').length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      (buttons[1] as HTMLButtonElement).click();
    });
    await flush();
    expect(container.querySelectorAll('[data-schedule-panel="t1"]').length).toBe(0);
    expect(container.querySelectorAll('[data-schedule-panel="t2"]').length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      (buttons[1] as HTMLButtonElement).click();
    });
    await flush();
    expect(container.querySelectorAll('[data-schedule-panel="t2"]').length).toBe(0);
  });
});
