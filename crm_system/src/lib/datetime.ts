// lib/datetime.ts
export const HK_TIME_ZONE = "Asia/Hong_Kong";

const RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/;

/** Now in Hong Kong as "YYYY-MM-DDTHH:mm" (the format <input type="datetime-local"> expects). */
export const nowLocalDateTime = (timeZone: string = HK_TIME_ZONE): string =>
  new Date().toLocaleString("sv-SE", { timeZone }).slice(0, 16).replace(" ", "T");

/** DB/API value to input value: "2026-09-29 01:26:24" becomes "2026-09-29T01:26" */
export const toDateTimeInputValue = (v: string | null | undefined): string =>
  v ? v.replace(" ", "T").slice(0, 16) : "";

/**
 * Input value to DB value: "2026-09-29T01:26" becomes "2026-09-29 01:26:00".
 * Returns null for empty or impossible values (e.g. month 13, Feb 30).
 */
export const toDbDateTime = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const m = RE.exec(v.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s = "00"] = m;
  const t = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  const ok =
    t.getUTCFullYear() === +y && t.getUTCMonth() === +mo - 1 && t.getUTCDate() === +d &&
    t.getUTCHours() === +h && t.getUTCMinutes() === +mi && t.getUTCSeconds() === +s;
  return ok ? `${y}-${mo}-${d} ${h}:${mi}:${s}` : null;
};

/** "2026-09-29T01:26" to { date: "2026-09-29", time: "01:26" } */
export const splitDateTime = (v: string) => ({ date: v.slice(0, 10), time: v.slice(11, 16) });

export const joinDateTime = (date: string, time: string) => (date ? `${date}T${time}` : "");