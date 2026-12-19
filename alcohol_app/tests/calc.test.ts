import { describe, expect, it } from "vitest";
import { calcAlcohol, calcKcal, groupByDay, roundTo, summarizeWeek, sumRecords, totalsOfDay } from "../src/lib/calc";
import { makeRecord } from "../src/lib/data";
import { DEFAULT_DRINKS } from "../src/lib/defaults";

const beer = DEFAULT_DRINKS[0];
const chuhai = DEFAULT_DRINKS[2];
const at = (jst: string) => new Date(`${jst}:00+09:00`).toISOString();

describe("1 杯の計算", () => {
  it.each([
    ["ビール 350ml", 138, 14],
    ["ビール 500ml", 197, 20],
    ["チューハイ 350ml", 179, 19.6],
    ["チューハイ 500ml", 256, 28],
    ["日本酒 1合", 192, 22.2],
    ["ワイン 1杯", 81, 11.1],
    ["焼酎（乙類）1杯", 140, 20],
    ["ハイボール（ウイスキー30ml）", 67, 9.6],
    ["ハイボール（ウイスキー45ml）", 100, 14.4],
  ])("%s は %d kcal・純アルコール %d g", (name, kcal, alcohol) => {
    const drink = DEFAULT_DRINKS.find((d) => d.name === name)!;
    expect(calcKcal(drink.kcalPer100, drink.ml)).toBe(kcal);
    expect(calcAlcohol(drink.ml, drink.abv)).toBe(alcohol);
  });

  it("小数の誤差で切り捨てにならない", () => {
    expect(1.005 * 100).toBeLessThan(100.5); // そのまま丸めると 1.00 になる例
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(0.15, 1)).toBe(0.2);
  });
});

describe("合計", () => {
  it("記録が無ければ 0", () => {
    expect(sumRecords([])).toEqual({ count: 0, kcal: 0, alcohol: 0 });
  });

  it("純アルコール量の合計に小数の誤差が出ない", () => {
    const records = [1, 2, 3].map(() => makeRecord(chuhai, at("2026-12-15T20:00")));
    expect(sumRecords(records)).toEqual({ count: 3, kcal: 537, alcohol: 58.8 });
  });

  it("日本時間の 0 時で日を区切る", () => {
    const records = [makeRecord(beer, at("2026-12-14T23:59")), makeRecord(beer, at("2026-12-15T00:00"))];
    expect(totalsOfDay(records, "2026-12-14").count).toBe(1);
    expect(totalsOfDay(records, "2026-12-15").count).toBe(1);
  });

  it("日付ごとに新しい順でまとめる", () => {
    const records = ["2026-12-14T20:00", "2026-12-15T19:00", "2026-12-15T21:00"].map((t) => makeRecord(beer, at(t)));
    const groups = groupByDay(records);
    expect(groups.map((g) => g.key)).toEqual(["2026-12-15", "2026-12-14"]);
    expect(groups[0].records.map((r) => r.at)).toEqual([at("2026-12-15T21:00"), at("2026-12-15T19:00")]);
  });
});

// 2026-12-14 が月曜、2026-12-20 が日曜
describe("週の集計", () => {
  const startedOn = "2026-01-01";

  it("月曜 0:00 から日曜 23:59 までを数える", () => {
    const records = ["2026-12-13T23:59", "2026-12-14T00:00", "2026-12-20T23:59", "2026-12-21T00:00"].map((t) =>
      makeRecord(beer, at(t)),
    );
    const week = summarizeWeek({ records, startedOn }, "2026-12-20");
    expect(week.alcohol).toBe(28);
    expect(week.days.map((d) => d.alcohol)).toEqual([14, 0, 0, 0, 0, 0, 14]);
  });

  it("飲まなかった日に、今日とこの先の日を含めない", () => {
    expect(summarizeWeek({ records: [], startedOn }, "2026-12-14").dryDays).toBe(0);
    expect(summarizeWeek({ records: [], startedOn }, "2026-12-17").dryDays).toBe(3);
    const records = [makeRecord(beer, at("2026-12-15T20:00"))];
    expect(summarizeWeek({ records, startedOn }, "2026-12-17").dryDays).toBe(2);
  });

  it("飲まなかった日に、使い始める前の日を含めない", () => {
    expect(summarizeWeek({ records: [], startedOn: "2026-12-16" }, "2026-12-18").dryDays).toBe(2);
  });

  it("使い始める前の日に記録を足したら、その日から数える", () => {
    const records = [makeRecord(beer, at("2026-12-14T20:00"))];
    expect(summarizeWeek({ records, startedOn: "2026-12-16" }, "2026-12-18").dryDays).toBe(3);
  });

  it("ノンアルコールだけの日は飲まなかった日とする", () => {
    const records = [makeRecord({ name: "ノンアル", ml: 350, abv: 0, kcalPer100: 5 }, at("2026-12-14T20:00"))];
    expect(summarizeWeek({ records, startedOn }, "2026-12-15").dryDays).toBe(1);
  });
});

describe("ほかの週の集計", () => {
  const startedOn = "2026-12-01";

  it("day を含む週の合計を出す", () => {
    const records = [
      makeRecord(beer, at("2026-12-08T20:00")),
      makeRecord(chuhai, at("2026-12-13T20:00")),
      makeRecord(beer, at("2026-12-15T20:00")), // 次の週なので含めない
    ];
    const week = summarizeWeek({ records, startedOn }, "2026-12-17", "2026-12-10");
    expect(week.days[0].key).toBe("2026-12-07");
    expect(week.alcohol).toBe(33.6);
    expect(week.kcal).toBe(317);
    expect(week.count).toBe(2);
  });

  it("終わった週は、飲まなかった日を 7 日とも数える", () => {
    const records = [makeRecord(beer, at("2026-12-08T20:00"))];
    expect(summarizeWeek({ records, startedOn }, "2026-12-17", "2026-12-10").dryDays).toBe(6);
  });
});
