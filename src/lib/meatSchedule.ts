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
 * Returns true if the YYYY-MM-DD string falls on a Sunday (UTC calendar).
 */
export function isSundayISO(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

/**
 * Generates upcoming Sunday ISO dates starting on or after startISO.
 */
export function getUpcomingSundays(startISO: string, weeks: number = 26): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startISO)) return [];
  const [y, m, d] = startISO.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = start.getUTCDay();
  const daysToFirstSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;

  const result: string[] = [];
  for (let i = 0; i < weeks; i++) {
    const dt = new Date(start.getTime() + (daysToFirstSunday + i * 7) * 86400000);
    result.push(dt.toISOString().slice(0, 10));
  }
  return result;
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
 * Merges automatic Sundays (when enabled) with manually configured special dates and per-date overrides.
 */
export function buildOpenDeliveryDates(options: {
  manualRows: MeatDeliveryDateRow[];
  enableAllSundays: boolean;
  nowIST?: { date: string; time: string };
  defaultCutoffTime?: string;
  weeks?: number;
}): Array<{ id: number; delivery_date: string; label: string | null }> {
  const {
    manualRows,
    enableAllSundays,
    nowIST = getNowIST(),
    defaultCutoffTime = DEFAULT_MEAT_CUTOFF_TIME,
    weeks = 26,
  } = options;

  const manualMap = new Map<string, MeatDeliveryDateRow>();
  for (const row of manualRows) {
    manualMap.set(row.delivery_date, row);
  }

  const openMap = new Map<string, { id: number; delivery_date: string; label: string | null }>();

  if (enableAllSundays) {
    const sundays = getUpcomingSundays(nowIST.date, weeks);
    sundays.forEach((iso, idx) => {
      const override = manualMap.get(iso);
      if (override) {
        if (isDeliveryDateOpen(override, nowIST, defaultCutoffTime)) {
          openMap.set(iso, {
            id: override.id,
            delivery_date: iso,
            label: override.label || "Sunday Delivery",
          });
        }
      } else {
        const autoSunday: MeatDeliveryDateRow = {
          id: -(idx + 1),
          delivery_date: iso,
          label: "Sunday Delivery",
          cutoff_time: null,
          is_active: 1,
        };
        if (isDeliveryDateOpen(autoSunday, nowIST, defaultCutoffTime)) {
          openMap.set(iso, {
            id: autoSunday.id,
            delivery_date: iso,
            label: "Sunday Delivery",
          });
        }
      }
    });
  }

  for (const row of manualRows) {
    if (openMap.has(row.delivery_date)) continue;
    // Skip manual-overrides that are Sundays when enableAllSundays already evaluated them
    if (enableAllSundays && isSundayISO(row.delivery_date) && !row.is_active) continue;
    if (isDeliveryDateOpen(row, nowIST, defaultCutoffTime)) {
      openMap.set(row.delivery_date, {
        id: row.id,
        delivery_date: row.delivery_date,
        label: row.label || null,
      });
    }
  }

  return Array.from(openMap.values()).sort((a, b) =>
    a.delivery_date.localeCompare(b.delivery_date)
  );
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
