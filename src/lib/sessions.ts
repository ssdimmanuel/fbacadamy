import type { Batch, SessionCancellation, UpcomingSession } from "./types";

const DAY_MAP: Array<{ index: number; tokens: string[] }> = [
  { index: 0, tokens: ["sun", "sunday"] },
  { index: 1, tokens: ["mon", "monday"] },
  { index: 2, tokens: ["tue", "tues", "tuesday"] },
  { index: 3, tokens: ["wed", "wednesday"] },
  { index: 4, tokens: ["thu", "thur", "thurs", "thursday"] },
  { index: 5, tokens: ["fri", "friday"] },
  { index: 6, tokens: ["sat", "saturday"] },
];

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function tokenToDayIndex(token: string): number | null {
  const clean = token.toLowerCase().trim();
  for (const day of DAY_MAP) {
    if (day.tokens.includes(clean)) return day.index;
  }
  return null;
}

export function parseScheduleDays(scheduleDays: string): Set<number> {
  const result = new Set<number>();
  const lower = scheduleDays.toLowerCase().trim();

  if (lower.includes("daily") || lower.includes("every day") || lower.includes("everyday")) {
    return new Set([0, 1, 2, 3, 4, 5, 6]);
  }
  if (lower.includes("weekday")) {
    [1, 2, 3, 4, 5].forEach((d) => result.add(d));
  }
  if (lower.includes("weekend")) {
    result.add(0);
    result.add(6);
  }

  // Handle ranges like "Mon-Fri" or "Mon to Fri"
  const rangeRegex = /\b([a-z]+)\s*(?:-|to)\s*([a-z]+)\b/g;
  let match: RegExpExecArray | null;
  while ((match = rangeRegex.exec(lower)) !== null) {
    const start = tokenToDayIndex(match[1]);
    const end = tokenToDayIndex(match[2]);
    if (start !== null && end !== null) {
      let cur = start;
      for (let i = 0; i < 7; i++) {
        result.add(cur);
        if (cur === end) break;
        cur = (cur + 1) % 7;
      }
    }
  }

  // Handle individual weekday tokens
  const tokens = lower.split(/[^a-z]+/).filter(Boolean);
  for (const token of tokens) {
    const idx = tokenToDayIndex(token);
    if (idx !== null) result.add(idx);
  }

  return result;
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDayName(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return DAY_NAMES[dt.getDay()] ?? "Day";
}

export function getWeekNumberFromToday(isoDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = isoDate.split("-").map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1);
  const diffDays = Math.floor((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.floor(diffDays / 7) + 1);
}

export function generateUpcomingSessions(
  batches: Batch[],
  cancellations: SessionCancellation[] = [],
  daysAhead = 28
): UpcomingSession[] {
  const cancelMap = new Map<string, SessionCancellation>();
  for (const c of cancellations) {
    cancelMap.set(`${c.batch_id}::${c.session_date}`, c);
  }

  const activeBatches = batches.filter((b) => b.status !== "Closed");
  const parsedByBatch = activeBatches.map((batch) => ({
    batch,
    days: parseScheduleDays(batch.schedule_days),
  }));

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sessions: UpcomingSession[] = [];

  for (let offset = 0; offset < daysAhead; offset++) {
    const current = new Date(today);
    current.setDate(today.getDate() + offset);
    const dayIdx = current.getDay();
    const isoDate = toIsoDate(current);
    const weekNumber = Math.floor(offset / 7) + 1;

    for (const { batch, days } of parsedByBatch) {
      if (!days.has(dayIdx)) continue;
      const key = `${batch.id}::${isoDate}`;
      const cancel = cancelMap.get(key);

      sessions.push({
        key,
        batch_id: batch.id,
        batch_name: batch.name,
        age_group: batch.age_group,
        coach_name: batch.coach_name ?? null,
        field_location: batch.field_location,
        time_slot: batch.time_slot,
        session_date: isoDate,
        day_name: DAY_NAMES[dayIdx],
        week_number: weekNumber,
        status: cancel ? "Cancelled" : "Scheduled",
        cancel_reason: cancel?.cancel_reason,
        cancelled_at: cancel?.cancelled_at,
      });
    }
  }

  return sessions;
}
