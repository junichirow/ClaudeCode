import { describe, expect, it } from "vitest";
import {
  addDrink,
  addRecord,
  createInitialData,
  makeRecord,
  moveDrink,
  parseData,
  parseDrinkForm,
  parseNumber,
  parseSettingsForm,
  removeDrink,
  removeRecord,
  updateDrink,
  updateRecordMl,
} from "../src/lib/data";

const AT = "2026-12-15T11:00:00.000Z";
const initial = createInitialData("2026-12-15");
const withRecord = addRecord(initial, makeRecord(initial.drinks[0], AT));

describe("記録", () => {
  it("マスタを変えても消しても、過去の記録は変わらない", () => {
    const before = structuredClone(withRecord.records);
    const id = initial.drinks[0].id;
    const changed = updateDrink(withRecord, id, { name: "別物", ml: 1, abv: 1, kcalPer100: 1 });
    expect(changed.drinks[0].name).toBe("別物");
    expect(changed.records).toEqual(before);
    expect(removeDrink(changed, id).records).toEqual(before);
  });

  it("量を直すと kcal と純アルコール量を計算し直す", () => {
    const { records } = updateRecordMl(withRecord, withRecord.records[0].id, 500);
    expect(records[0]).toMatchObject({ ml: 500, kcal: 197, alcohol: 20, at: AT });
  });

  it("取り消すと無くなる", () => {
    expect(removeRecord(withRecord, withRecord.records[0].id).records).toEqual([]);
  });
});

describe("飲み物マスタ", () => {
  it("並べ替えると並び順を振り直す", () => {
    const moved = moveDrink(initial, initial.drinks[1].id, -1);
    expect(moved.drinks.slice(0, 2).map((d) => d.name)).toEqual(["ビール 500ml", "ビール 350ml"]);
    expect(moved.drinks.map((d) => d.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("端からは動かない", () => {
    expect(moveDrink(initial, initial.drinks[0].id, -1)).toBe(initial);
    expect(moveDrink(initial, initial.drinks[8].id, 1)).toBe(initial);
  });

  it("足したものは最後に入る", () => {
    const added = addDrink(initial, { name: "梅酒", ml: 60, abv: 13, kcalPer100: 160 });
    expect(added.drinks.at(-1)).toMatchObject({ name: "梅酒", order: 9 });
  });
});

describe("入力の検証", () => {
  it("全角の数字も読む。数でないものは断る", () => {
    expect(parseNumber("３５０")).toBe(350);
    expect(parseNumber(" 4.6 ")).toBe(4.6);
    for (const text of ["", "-1", "1e3", "abc", "1,000"]) expect(parseNumber(text)).toBeNull();
  });

  it("飲み物の範囲を確かめる", () => {
    const ok = { name: "梅酒", ml: "60", abv: "13", kcalPer100: "160" };
    expect(parseDrinkForm(ok).ok).toBe(true);
    expect(parseDrinkForm({ ...ok, name: " " }).ok).toBe(false);
    expect(parseDrinkForm({ ...ok, ml: "0" }).ok).toBe(false);
    expect(parseDrinkForm({ ...ok, abv: "101" }).ok).toBe(false);
    expect(parseDrinkForm({ ...ok, kcalPer100: "" }).ok).toBe(false);
  });

  it("目標の範囲を確かめる", () => {
    expect(parseSettingsForm("100", "3")).toEqual({
      ok: true,
      value: { weeklyAlcoholGoal: 100, weeklyDryDaysGoal: 3 },
    });
    expect(parseSettingsForm("100", "8").ok).toBe(false);
    expect(parseSettingsForm("100", "1.5").ok).toBe(false);
    expect(parseSettingsForm("", "2").ok).toBe(false);
  });
});

describe("書き出しと読み込み", () => {
  it("書き出したものを読むと同じデータに戻る", () => {
    expect(parseData(JSON.stringify(withRecord))).toEqual(withRecord);
  });

  it("印の無い古いデータは、ビールとチューハイの度数をマスタも記録も直す", () => {
    const drink = (name: string, ml: number, abv: number, kcalPer100: number) => ({ name, ml, abv, kcalPer100 });
    const inputs = [
      drink("ビール 350ml", 350, 4.6, 39.3),
      drink("チューハイ 500ml", 500, 7.1, 51.1),
      drink("ビール 350ml", 350, 5.5, 39.3), // 自分で度数を変えたもの
      drink("梅酒", 350, 4.6, 39.3), // 度数が同じだけの別の飲み物
    ];
    const { abvRevised: _, ...old } = {
      ...initial,
      drinks: inputs.map((input, order) => ({ ...input, id: `d${order}`, order })),
      records: inputs.map((input) => makeRecord(input, AT)),
    };
    const data = parseData(JSON.stringify(old))!;
    expect(data.abvRevised).toBe(true);
    expect(data.drinks.map((d) => d.abv)).toEqual([5, 7, 5.5, 4.6]);
    expect(data.records.map((r) => r.abv)).toEqual([5, 7, 5.5, 4.6]);
    expect(data.records.map((r) => r.alcohol)).toEqual([14, 28, 15.4, 12.9]);
    expect(data.records.map((r) => r.kcal)).toEqual(old.records.map((r) => r.kcal));
    expect(data.records.map((r) => r.id)).toEqual(old.records.map((r) => r.id));
  });

  it("直したあとに自分で 4.6% に戻したものは、そのまま残す", () => {
    const { id, name, ml, kcalPer100 } = initial.drinks[0];
    const changed = updateDrink(initial, id, { name, ml, abv: 4.6, kcalPer100 });
    expect(parseData(JSON.stringify(changed))).toEqual(changed);
  });

  it("おかしなデータは断る", () => {
    const record = withRecord.records[0];
    const broken: unknown[] = [
      null,
      [],
      {},
      { ...withRecord, version: 2 },
      { ...withRecord, startedOn: "2026-02-30" },
      { ...withRecord, drinks: {} },
      { ...withRecord, settings: { weeklyAlcoholGoal: "140", weeklyDryDaysGoal: 2 } },
      { ...withRecord, records: [{ ...record, at: "きのう" }] },
      { ...withRecord, records: [{ ...record, ml: -1 }] },
      { ...withRecord, records: [{ ...record, alcohol: null }] },
      { ...withRecord, records: [record, record] },
    ];
    for (const value of broken) expect(parseData(JSON.stringify(value))).toBeNull();
    expect(parseData("{")).toBeNull();
  });

  it("大きすぎる数（1e999 は Infinity になる）を断る", () => {
    const json = JSON.stringify(withRecord);
    expect(parseData(json.replace('"kcal":138', '"kcal":1e999'))).toBeNull();
    expect(parseData(json.replace('"alcohol":14', '"alcohol":1e999'))).toBeNull();
  });

  it("入力できる上限いっぱいの記録は読める", () => {
    const max = makeRecord({ name: "上限", ml: 10000, abv: 100, kcalPer100: 1000 }, AT);
    expect(parseData(JSON.stringify(addRecord(initial, max)))).not.toBeNull();
  });
});
