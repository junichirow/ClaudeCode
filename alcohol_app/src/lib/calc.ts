import { dateKey, weekDays } from "./time";
import type { AppData, DrinkRecord } from "./types";

/** エタノールの比重（g/ml） */
const ALCOHOL_DENSITY = 0.8;

/**
 * 四捨五入。小数の計算では 1.15 * 10 が 11.4999… になるような誤差が出るので、
 * 12 桁にそろえて誤差を消してから丸める。
 */
export function roundTo(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(Number((value * scale).toPrecision(12))) / scale;
}

/** kcal（整数） */
export function calcKcal(kcalPer100: number, ml: number): number {
  return roundTo((kcalPer100 * ml) / 100, 0);
}

/** 純アルコール量（g、小数 1 桁） */
export function calcAlcohol(ml: number, abv: number): number {
  return roundTo(((ml * abv) / 100) * ALCOHOL_DENSITY, 1);
}

export type Totals = { count: number; kcal: number; alcohol: number };

/** 合計。記録ごとに丸めた値を足すので、一覧の数字の合計と一致する */
export function sumRecords(records: readonly DrinkRecord[]): Totals {
  return {
    count: records.length,
    kcal: records.reduce((sum, r) => sum + r.kcal, 0),
    alcohol: roundTo(
      records.reduce((sum, r) => sum + r.alcohol, 0),
      1,
    ),
  };
}

export type DayGroup = { key: string; records: DrinkRecord[]; totals: Totals };

/** 日付ごとにまとめる。日付も、その中の記録も新しい順 */
export function groupByDay(records: readonly DrinkRecord[]): DayGroup[] {
  const groups = new Map<string, DrinkRecord[]>();
  const sorted = [...records].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  for (const record of sorted) {
    const key = dateKey(record.at);
    const group = groups.get(key);
    if (group) group.push(record);
    else groups.set(key, [record]);
  }
  return [...groups].map(([key, list]) => ({
    key,
    records: list,
    totals: sumRecords(list),
  }));
}

export function totalsOfDay(records: readonly DrinkRecord[], key: string): Totals {
  return sumRecords(records.filter((r) => dateKey(r.at) === key));
}

export type WeekSummary = {
  /** 月曜から日曜まで */
  days: { key: string; alcohol: number }[];
  alcohol: number;
  kcal: number;
  /** 杯数 */
  count: number;
  /** 飲まなかった日の数 */
  dryDays: number;
};

/**
 * day を含む週の集計（day を省くと今週）。
 * 飲まなかった日は、昨日までの終わった日だけを数える（今日とこの先は含めない）。
 * 使い始める前の日も数えない。ただし、それより前の記録を足したときはその日から数える。
 * 度数 0%（ノンアルコール）だけの日は、飲まなかった日とする。
 */
export function summarizeWeek(
  data: Pick<AppData, "records" | "startedOn">,
  today: string,
  day: string = today,
): WeekSummary {
  let firstDay = data.startedOn;
  const drankOn = new Set<string>();
  const byDay = new Map<string, DrinkRecord[]>(weekDays(day).map((key) => [key, []]));

  for (const record of data.records) {
    const key = dateKey(record.at);
    if (key < firstDay) firstDay = key;
    if (record.abv > 0) drankOn.add(key);
    byDay.get(key)?.push(record);
  }

  const totals = [...byDay].map(([key, records]) => ({
    key,
    ...sumRecords(records),
  }));
  const days = totals.map(({ key, alcohol }) => ({ key, alcohol }));
  return {
    days,
    kcal: totals.reduce((sum, d) => sum + d.kcal, 0),
    count: totals.reduce((sum, d) => sum + d.count, 0),
    alcohol: roundTo(
      days.reduce((sum, d) => sum + d.alcohol, 0),
      1,
    ),
    dryDays: days.filter((d) => d.key >= firstDay && d.key < today && !drankOn.has(d.key)).length,
  };
}
