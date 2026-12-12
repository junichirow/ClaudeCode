import { describe, expect, it } from "vitest";
import {
  formatClock,
  formatDuration,
  fromJstInput,
  isAlarmTime,
  nextAlarmAt,
  sleepDuration,
  toJstInput,
} from "../src/lib/time";

describe("睡眠時間", () => {
  it("日付をまたいでも正しく計算する", () => {
    const ms = sleepDuration("2026-12-10T14:30:00.000Z", "2026-12-10T22:05:00.000Z"); // 23:30 → 翌 7:05
    expect(formatDuration(ms!)).toBe("7時間35分");
  });

  it("起床が無ければ null", () => {
    expect(sleepDuration("2026-12-10T14:30:00.000Z", null)).toBeNull();
  });

  it("1 時間未満は分だけ", () => {
    expect(formatDuration(25 * 60 * 1000)).toBe("25分");
  });
});

describe("日本時間の表示と入力", () => {
  it("UTC を日本時間で表示する", () => {
    expect(formatClock("2026-12-10T14:30:00.000Z")).toBe("23:30");
  });

  it("datetime-local との行き来", () => {
    expect(toJstInput("2026-12-10T14:30:00.000Z")).toBe("2026-12-10T23:30");
    expect(fromJstInput("2026-12-10T23:30")).toBe("2026-12-10T14:30:00.000Z");
  });

  it("おかしな入力は null", () => {
    expect(fromJstInput("")).toBeNull();
    expect(fromJstInput("2026-02-30T07:00")).toBeNull();
    expect(fromJstInput("2026-12-10 23:30")).toBeNull();
  });
});

describe("次のアラーム時刻", () => {
  it("夜に寝たら翌朝", () => {
    const now = new Date("2026-12-10T14:30:00.000Z"); // 日本時間 12/10 23:30
    expect(nextAlarmAt("07:00", now).toISOString()).toBe("2026-12-10T22:00:00.000Z"); // 12/11 7:00
  });

  it("日付が変わってから寝ても同じ朝", () => {
    const now = new Date("2026-12-10T16:30:00.000Z"); // 日本時間 12/11 1:30
    expect(nextAlarmAt("07:00", now).toISOString()).toBe("2026-12-10T22:00:00.000Z");
  });

  it("昼寝ならその日のうち", () => {
    const now = new Date("2026-12-11T04:00:00.000Z"); // 日本時間 13:00
    expect(nextAlarmAt("13:30", now).toISOString()).toBe("2026-12-11T04:30:00.000Z");
  });

  it("ちょうどその時刻なら翌日", () => {
    const now = new Date("2026-12-10T22:00:00.000Z"); // 日本時間 7:00
    expect(nextAlarmAt("07:00", now).toISOString()).toBe("2026-12-11T22:00:00.000Z");
  });

  it("時刻の形を確かめる", () => {
    expect(isAlarmTime("07:00")).toBe(true);
    expect(isAlarmTime("23:59")).toBe(true);
    expect(isAlarmTime("24:00")).toBe(false);
    expect(isAlarmTime("7:00")).toBe(false);
    expect(isAlarmTime(700)).toBe(false);
  });
});
