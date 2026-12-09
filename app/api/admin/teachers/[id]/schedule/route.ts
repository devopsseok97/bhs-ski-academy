import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/guard";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await params;
  const month = new URL(req.url).searchParams.get("month");
  if (!month || !MONTH_PATTERN.test(month)) {
    return NextResponse.json(
      { error: "month 형식은 YYYY-MM 이어야 합니다" },
      { status: 400 },
    );
  }

  const teacher = await prisma.teacher.findUnique({
    where: { id },
    select: { id: true, active: true },
  });
  if (!teacher || !teacher.active) {
    return NextResponse.json({ error: "선생님을 찾을 수 없습니다" }, { status: 404 });
  }

  const rows = await prisma.class.findMany({
    where: { teacherId: id, date: { startsWith: `${month}-` } },
    select: { date: true, slot: true },
    orderBy: { date: "asc" },
  });

  const byDate = new Map<string, Set<"AM" | "PM">>();
  for (const row of rows) {
    const slot = row.slot as "AM" | "PM";
    if (slot !== "AM" && slot !== "PM") continue;
    const set = byDate.get(row.date) ?? new Set<"AM" | "PM">();
    set.add(slot);
    byDate.set(row.date, set);
  }

  const days = Array.from(byDate.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, slots]) => ({
      date,
      slots: (["AM", "PM"] as const).filter((s) => slots.has(s)),
    }));

  const summary = {
    workingDays: days.length,
    am: days.reduce((n, d) => n + (d.slots.includes("AM") ? 1 : 0), 0),
    pm: days.reduce((n, d) => n + (d.slots.includes("PM") ? 1 : 0), 0),
  };

  return NextResponse.json({ teacherId: id, month, days, summary });
}
