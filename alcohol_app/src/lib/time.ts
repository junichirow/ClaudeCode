// 日付の計算と表示。すべて日本時間（Asia/Tokyo）で、日の区切りは 0 時、週は月曜始まり。
// 日本には夏時間が無いので、日本時間 = UTC + 9 時間 として計算できる。
// 「日付」は "YYYY-MM-DD" の文字列（dateKey）で扱う。そのまま大小を比べられる。

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"] as const;

const clockFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 例：23:05 */
export function formatClock(date: Date | string): string {
  return clockFormat.format(new Date(date));
}

/** 日時 → <input type="datetime-local"> と同じ形の日本時間 "YYYY-MM-DDTHH:mm" */
export function toJstInput(date: Date | string): string {
  return new Date(new Date(date).getTime() + JST_OFFSET_MS).toISOString().slice(0, 16);
}

/** 日本時間の "YYYY-MM-DDTHH:mm" → ISO 文字列。形がおかしければ null */
export function fromJstInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+09:00`);
  if (Number.isNaN(date.getTime())) return null;
  // 2/30 のようなありえない日付は Date が勝手に繰り上げるので、戻して同じかを確かめる
  if (toJstInput(date) !== value) return null;
  return date.toISOString();
}

/** 日時 → 日本時間の日付 */
export function dateKey(date: Date | string): string {
  return toJstInput(date).slice(0, 10);
}

export function isDateKey(value: unknown): value is string {
  return typeof value === "string" && fromJstInput(`${value}T00:00`) !== null;
}

export function addDays(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 曜日の番号。月曜 = 0、日曜 = 6 */
export function weekdayIndex(key: string): number {
  return (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** その日を含む週の、月曜から日曜までの 7 日 */
export function weekDays(key: string): string[] {
  const monday = addDays(key, -weekdayIndex(key));
  return WEEKDAYS.map((_, i) => addDays(monday, i));
}

/** 例：12/15(火)。withYear なら 2026/12/15(火) */
export function formatDateKey(key: string, withYear = false): string {
  const [year, month, day] = key.split("-").map(Number);
  const text = `${month}/${day}(${WEEKDAYS[weekdayIndex(key)]})`;
  return withYear ? `${year}/${text}` : text;
}
