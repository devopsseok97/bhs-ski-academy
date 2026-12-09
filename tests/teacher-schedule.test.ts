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
    (prisma.teacher.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "t1",
      active: true,
    });
  });

  it("rejects missing month with 400", async () => {
    const res = await GET(req("http://x/api/admin/teachers/t1/schedule"), {
      params: params("t1"),
    });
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
    (prisma.teacher.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    const res = await GET(
      req("http://x/api/admin/teachers/t1/schedule?month=2026-12"),
      { params: params("t1") },
    );
    expect(res.status).toBe(404);
  });

  it("groups slots by date and sorts ascending", async () => {
    (prisma.class.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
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
    (prisma.class.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    const res = await GET(
      req("http://x/api/admin/teachers/t1/schedule?month=2026-11"),
      { params: params("t1") },
    );
    const body = await res.json();
    expect(body.days).toEqual([]);
    expect(body.summary).toEqual({ workingDays: 0, am: 0, pm: 0 });
  });
});
