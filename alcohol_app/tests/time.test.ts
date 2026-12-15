import { describe, expect, it } from "vitest";
import { addDays, dateKey, formatClock, formatDateKey, fromJstInput, isDateKey, weekDays } from "../src/lib/time";

describe("日本時間の日付", () => {
  it("UTC の 15:00 で日付が変わる", () => {
    expect(dateKey("2026-12-14T14:59:59.999Z")).toBe("2026-12-14");
    expect(dateKey("2026-12-14T15:00:00.000Z")).toBe("2026-12-15");
    expect(formatClock("2026-12-14T15:00:00.000Z")).toBe("00:00");
  });

  it("日を足すと月と年をまたぐ", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("おかしな日付を断る", () => {
    expect(fromJstInput("2026-02-30T07:00")).toBeNull();
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("2026-12-15")).toBe(true);
  });

  it("曜日を付けて表示する", () => {
    expect(formatDateKey("2026-12-15")).toBe("12/15(火)");
    expect(formatDateKey("2026-12-15", true)).toBe("2026/12/15(火)");
  });
});

describe("週は月曜始まり", () => {
  it("月曜と日曜は同じ週になる", () => {
    const week = weekDays("2026-12-14");
    expect(week[0]).toBe("2026-12-14");
    expect(week[6]).toBe("2026-12-20");
    expect(weekDays("2026-12-20")).toEqual(week);
    expect(weekDays("2026-12-21")[0]).toBe("2026-12-21");
  });

  it("年をまたぐ週", () => {
    const week = weekDays("2027-01-01");
    expect([week[0], week[6]]).toEqual(["2026-12-28", "2027-01-03"]);
  });
});
