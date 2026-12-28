export interface MeatDeliveryDateRow {
  id: number;
  delivery_date: string; // YYYY-MM-DD
  label?: string | null;
  cutoff_time?: string | null; // HH:MM (24-hour IST)
  is_active: number | boolean;
}

export const DEFAULT_MEAT_SLOT_TAG = "Morning deliveries up to 10:00 AM";
export const DEFAULT_MEAT_CUTOFF_TIME = "13:00";

/**
 * Returns the current date (YYYY-MM-DD) and 24-hour time (HH:MM) in India Standard Time (Asia/Kolkata).
 */
export function getNowIST(now: Date = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  const hour = map.hour === "24" ? "00" : map.hour || "00";
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    time: `${hour}:${map.minute || "00"}`,
  };
}

/**
 * Checks whether a scheduled Fresh Meat delivery date is currently bookable in IST.
 */
export function isDeliveryDateOpen(
  row: Pick<MeatDeliveryDateRow, "delivery_date" | "cutoff_time" | "is_active">,
  nowIST: { date: string; time: string } = getNowIST(),
  defaultCutoffTime: string = DEFAULT_MEAT_CUTOFF_TIME
): boolean {
  if (!row.is_active) return false;
  if (!row.delivery_date || row.delivery_date < nowIST.date) return false;
  if (row.delivery_date === nowIST.date) {
    const effectiveCutoff = (row.cutoff_time || defaultCutoffTime || DEFAULT_MEAT_CUTOFF_TIME).slice(0, 5);
    return nowIST.time < effectiveCutoff;
  }
  return true;
}

/**
 * Formats an ISO YYYY-MM-DD string cleanly without local timezone off-by-one shifts.
 */
export function formatDeliveryDateFriendly(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

/**
 * Formats a 24-hour HH:MM string (e.g. "13:00") to 12-hour display ("1:00 PM").
 */
export function formatTime12Hour(hhmm?: string | null): string {
  if (!hhmm) return "";
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const ampm = h >= 12 ? "PM" : "AM";
  const hr = h % 12 || 12;
  return `${hr}:${String(m).padStart(2, "0")} ${ampm}`;
}
