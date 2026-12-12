// 時刻の計算と表示。表示はすべて日本時間（Asia/Tokyo）。
// 日本には夏時間が無いので、日本時間 = UTC + 9 時間 として計算できる。

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const TIME_ZONE = "Asia/Tokyo";

const dateFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: TIME_ZONE,
  month: "numeric",
  day: "numeric",
  weekday: "short",
});

const clockFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 例：12/11(木) */
export function formatDate(date: Date | string): string {
  return dateFormat.format(new Date(date));
}

/** 例：23:05 */
export function formatClock(date: Date | string): string {
  return clockFormat.format(new Date(date));
}

/** ミリ秒を「7時間32分」の形にする */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}時間${minutes}分` : `${minutes}分`;
}

/** 就寝と起床から睡眠時間（ミリ秒）を出す。起床が無ければ null */
export function sleepDuration(sleptAt: string, wokeAt: string | null): number | null {
  if (!wokeAt) return null;
  return new Date(wokeAt).getTime() - new Date(sleptAt).getTime();
}

/** ISO 文字列 → <input type="datetime-local"> 用の日本時間 "YYYY-MM-DDTHH:mm" */
export function toJstInput(date: Date | string): string {
  const jst = new Date(new Date(date).getTime() + JST_OFFSET_MS);
  return jst.toISOString().slice(0, 16);
}

/** <input type="datetime-local"> の日本時間 "YYYY-MM-DDTHH:mm" → ISO 文字列。形がおかしければ null */
export function fromJstInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+09:00`);
  if (Number.isNaN(date.getTime())) return null;
  // 2/30 のようなありえない日付は Date が勝手に繰り上げるので、戻して同じかを確かめる
  if (toJstInput(date) !== value) return null;
  return date.toISOString();
}

/** "HH:MM" の形（00:00〜23:59）か */
export function isAlarmTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** 日本時間の "HH:MM" が、now より後で最初に来る時刻 */
export function nextAlarmAt(alarmTime: string, now: Date): Date {
  const [hours, minutes] = alarmTime.split(":").map(Number);
  const jstNow = new Date(now.getTime() + JST_OFFSET_MS);
  // 日本時間の「今日」の HH:MM を UTC に直す
  const todayAlarm =
    Date.UTC(jstNow.getUTCFullYear(), jstNow.getUTCMonth(), jstNow.getUTCDate(), hours, minutes) -
    JST_OFFSET_MS;
  const at = todayAlarm > now.getTime() ? todayAlarm : todayAlarm + 24 * 60 * 60 * 1000;
  return new Date(at);
}
