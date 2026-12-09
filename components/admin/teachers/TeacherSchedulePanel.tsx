"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import Spinner from "@/components/ui/Spinner";
import Toast from "@/components/ui/Toast";
import { seoulDate } from "@/lib/dates";
import { requestJson } from "@/lib/http";

type SlotLabel = "AM" | "PM";

type TeacherScheduleResponse = {
  teacherId: string;
  month: string;
  days: Array<{ date: string; slots: SlotLabel[] }>;
  summary: { workingDays: number; am: number; pm: number };
};

type ClassAssignment = {
  id: string;
  student: { id: string; name: string; memo?: string };
  balance: number;
};

type ClassRow = {
  id: string;
  slot: string;
  teacher: { id: string; name: string };
  assignments: ClassAssignment[];
};

type TeacherSchedulePanelProps = {
  teacherId: string;
  teacherName: string;
  initialMonth?: string;
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

function currentMonth(): string {
  return seoulDate().slice(0, 7);
}

function parseMonth(month: string): { year: number; monthIndex: number } {
  const [year, m] = month.split("-").map(Number);
  return { year, monthIndex: m - 1 };
}

function formatMonth(month: string): string {
  const { year, monthIndex } = parseMonth(month);
  return `${year}년 ${monthIndex + 1}월`;
}

function shiftMonth(month: string, delta: number): string {
  const { year, monthIndex } = parseMonth(month);
  const next = new Date(Date.UTC(year, monthIndex + delta, 1));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function toIso(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function buildMonthGrid(month: string) {
  const { year, monthIndex } = parseMonth(month);
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstOfMonth.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

  const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

  for (let i = startWeekday - 1; i >= 0; i -= 1) {
    const prev = new Date(Date.UTC(year, monthIndex, -i));
    cells.push({
      iso: toIso(prev.getUTCFullYear(), prev.getUTCMonth(), prev.getUTCDate()),
      day: prev.getUTCDate(),
      inMonth: false,
    });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ iso: toIso(year, monthIndex, day), day, inMonth: true });
  }
  while (cells.length % 7 !== 0 || cells.length < 42) {
    const offset = cells.length - startWeekday - daysInMonth + 1;
    const next = new Date(Date.UTC(year, monthIndex, daysInMonth + offset));
    cells.push({
      iso: toIso(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate()),
      day: next.getUTCDate(),
      inMonth: false,
    });
    if (cells.length >= 42) break;
  }

  return cells;
}

export default function TeacherSchedulePanel({
  teacherId,
  teacherName,
  initialMonth,
}: TeacherSchedulePanelProps) {
  const [month, setMonth] = useState<string>(initialMonth ?? currentMonth());
  const [cache, setCache] = useState<Record<string, TeacherScheduleResponse>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedClass, setSelectedClass] = useState<{
    date: string;
    slot: SlotLabel;
  } | null>(null);
  const [classDetail, setClassDetail] = useState<ClassRow | null>(null);
  const [isClassLoading, setIsClassLoading] = useState(false);
  const [classError, setClassError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedClass) {
      setClassDetail(null);
      setClassError(null);
      return;
    }
    const controller = new AbortController();
    setIsClassLoading(true);
    setClassDetail(null);
    setClassError(null);
    requestJson<ClassRow[]>(`/api/admin/classes?date=${selectedClass.date}`, {
      signal: controller.signal,
    })
      .then((rows) => {
        if (controller.signal.aborted) return;
        const match = rows.find(
          (row) => row.teacher.id === teacherId && row.slot === selectedClass.slot,
        );
        setClassDetail(match ?? null);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setClassError(cause instanceof Error ? cause.message : "수업 정보를 불러오지 못했습니다.");
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setIsClassLoading(false);
      });
    return () => controller.abort();
  }, [teacherId, selectedClass]);

  useEffect(() => {
    if (cache[month]) return;
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    requestJson<TeacherScheduleResponse>(
      `/api/admin/teachers/${encodeURIComponent(teacherId)}/schedule?month=${month}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setCache((prev) => ({ ...prev, [month]: data }));
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "일정을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setIsLoading(false);
      });
    return () => controller.abort();
  }, [teacherId, month, cache]);

  const data = cache[month];
  const grid = buildMonthGrid(month);
  const assignments = new Map<string, SlotLabel[]>(
    (data?.days ?? []).map((d) => [d.date, d.slots]),
  );

  return (
    <section
      data-schedule-panel={teacherId}
      className="rounded-2xl border border-border bg-ice/50 p-4 sm:p-5"
    >
      <header className="flex flex-col gap-3">
        <h3
          data-teacher-name={teacherName}
          className="text-base font-bold text-alpine"
        >
          {teacherName} 선생님 일정
        </h3>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-alpine hover:bg-ice"
              aria-label="이전 달"
            >
              ◀
            </button>
            <span className="min-w-[8ch] text-center text-base font-bold text-alpine">
              {formatMonth(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-alpine hover:bg-ice"
              aria-label="다음 달"
            >
              ▶
            </button>
          </div>
          <p className="text-sm font-semibold text-slate">
            {data
              ? `근무 ${data.summary.workingDays}일 · AM ${data.summary.am} · PM ${data.summary.pm}`
              : isLoading
                ? "불러오는 중"
                : " "}
          </p>
        </div>
      </header>

      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-surface">
        <div className="grid grid-cols-7 border-b border-border bg-ice text-center text-xs font-bold uppercase tracking-[0.12em] text-slate">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-2">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {grid.map((cell, idx) => {
            const slots = assignments.get(cell.iso) ?? [];
            const hasAm = slots.includes("AM");
            const hasPm = slots.includes("PM");
            return (
              <div
                key={`${cell.iso}-${idx}`}
                data-date={cell.iso}
                className={`flex min-h-[64px] flex-col gap-1 border-b border-r border-border/70 p-1.5 text-left last:border-r-0 ${
                  cell.inMonth ? "bg-surface" : "bg-ice/40 text-slate/50"
                }`}
              >
                <span
                  className={`text-xs font-bold ${cell.inMonth ? "text-alpine" : "text-slate/60"}`}
                >
                  {cell.day}
                </span>
                {cell.inMonth && (hasAm || hasPm) && (
                  <div className="flex flex-wrap gap-1">
                    {hasAm && (
                      <button
                        type="button"
                        onClick={() => setSelectedClass({ date: cell.iso, slot: "AM" })}
                        aria-label={`${cell.iso} 오전 학생 보기`}
                        className="inline-flex items-center rounded bg-alpine px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-summit"
                      >
                        AM
                      </button>
                    )}
                    {hasPm && (
                      <button
                        type="button"
                        onClick={() => setSelectedClass({ date: cell.iso, slot: "PM" })}
                        aria-label={`${cell.iso} 오후 학생 보기`}
                        className="inline-flex items-center rounded bg-summit px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-alpine"
                      >
                        PM
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {isLoading && !data && (
        <div className="mt-3 flex items-center gap-2 text-sm text-slate">
          <Spinner size="sm" label="일정 불러오는 중" />
          <span>일정을 불러오는 중입니다.</span>
        </div>
      )}

      {data && data.summary.workingDays === 0 && (
        <p className="mt-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-slate">
          이번 달 배정된 일정이 없습니다.
        </p>
      )}

      {error && <Toast tone="error" message={error} onDismiss={() => setError(null)} />}

      <Modal
        open={selectedClass !== null}
        title={
          selectedClass
            ? `${formatDate(selectedClass.date)} ${selectedClass.slot === "AM" ? "오전" : "오후"} 수업`
            : ""
        }
        onClose={() => setSelectedClass(null)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-slate">
            담당: <span className="font-bold text-alpine">{teacherName} 선생님</span>
          </p>

          {isClassLoading && (
            <div className="flex items-center gap-2 text-sm text-slate">
              <Spinner size="sm" label="수업 정보 불러오는 중" />
              <span>수업 정보를 불러오는 중입니다.</span>
            </div>
          )}

          {classError && (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-medium text-danger">
              {classError}
            </p>
          )}

          {!isClassLoading && !classError && classDetail && (
            <>
              <p className="text-sm font-semibold text-slate">
                학생 <span className="font-bold text-alpine">{classDetail.assignments.length}명</span>
              </p>
              {classDetail.assignments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-surface-muted px-4 py-6 text-center text-sm text-slate">
                  배정된 학생이 없습니다.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {classDetail.assignments.map((a) => {
                    const low = a.balance <= 0;
                    const memo = a.student.memo?.trim();
                    return (
                      <li
                        key={a.id}
                        className={`flex flex-col gap-2 rounded-xl border px-4 py-3 ${
                          low ? "border-danger/30 bg-danger/5" : "border-border bg-surface"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[16px] font-bold text-alpine">
                            {a.student.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                              low ? "bg-danger text-white" : "bg-surface-muted text-summit"
                            }`}
                          >
                            잔여 {a.balance}회
                          </span>
                        </div>
                        {memo && (
                          <p className="text-sm leading-5 text-slate">
                            <span className="font-semibold text-alpine">연락처/메모</span> {memo}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {!isClassLoading && !classError && !classDetail && selectedClass && (
            <p className="rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm text-slate">
              이 수업 정보를 찾을 수 없습니다.
            </p>
          )}
        </div>
      </Modal>
    </section>
  );
}

function formatDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}
