// 週の計算（すべて日本時間）。サーバーの weeks.py・データベースの jst_week_start() と同じ決まり。
// 週は月曜はじまり・日曜締めで、「その週の月曜の日付（'YYYY-MM-DD'）」で表す。
// 日本にはサマータイムが無いので、UTC に 9 時間足して日本時間の日付・時刻を読む。

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DOW = ['日', '月', '火', '水', '木', '金', '土'];

// 日本時間の年・月・日・時・曜日（0 が日曜）
export function jstParts(now = new Date()) {
  const j = new Date(now.getTime() + JST_OFFSET_MS);
  return {
    y: j.getUTCFullYear(), m: j.getUTCMonth(), d: j.getUTCDate(),
    h: j.getUTCHours(), dow: j.getUTCDay(),
  };
}

function toKey(utcMs) {
  return new Date(utcMs).toISOString().slice(0, 10);
}

function keyToUtcMs(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

// now を含む週の月曜の日付
export function weekStart(now = new Date()) {
  const p = jstParts(now);
  const mondayOffset = (p.dow + 6) % 7;
  return toKey(Date.UTC(p.y, p.m, p.d - mondayOffset));
}

export function addWeeks(key, n) {
  return toKey(keyToUtcMs(key) + n * 7 * DAY_MS);
}

// 締め切り：翌週月曜 0:00（日本時間）
export function deadline(key) {
  return new Date(keyToUtcMs(key) + 7 * DAY_MS - JST_OFFSET_MS);
}

// みんなの結果の公開時刻：翌週月曜 10:00（日本時間）
export function publishAt(key) {
  return new Date(keyToUtcMs(key) + 7 * DAY_MS + 10 * 60 * 60 * 1000 - JST_OFFSET_MS);
}

// 「できたことを入力してね」を出す時間か（日曜 17:00〜23:59）
export const INPUT_NOTICE_HOUR = 17;
export function isInputNoticeTime(now = new Date()) {
  const p = jstParts(now);
  return p.dow === 0 && p.h >= INPUT_NOTICE_HOUR;
}

// 締め切りまでの残り日数（今日を含む）。日曜は 1
export function daysLeft(now = new Date()) {
  const p = jstParts(now);
  return 7 - ((p.dow + 6) % 7);
}

// 「11/30（月）〜12/6（日）」
export function weekLabel(key) {
  const start = new Date(keyToUtcMs(key));
  const end = new Date(keyToUtcMs(key) + 6 * DAY_MS);
  const f = (d) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${DOW[d.getUTCDay()]}）`;
  return `${f(start)}〜${f(end)}`;
}
