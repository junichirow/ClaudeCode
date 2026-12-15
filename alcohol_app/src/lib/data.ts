// データの変更と検証。どれも元のデータを書きかえず、新しいデータを返す。
import { calcAlcohol, calcKcal } from "./calc";
import { DEFAULT_DRINKS, DEFAULT_SETTINGS } from "./defaults";
import { isDateKey } from "./time";
import type { AppData, Drink, DrinkInput, DrinkRecord, Settings } from "./types";

export const LIMITS = {
  nameLength: 40,
  ml: 10000,
  abv: 100,
  kcalPer100: 1000,
  weeklyAlcoholGoal: 10000,
  weeklyDryDaysGoal: 7,
} as const;

// 量・度数・kcal が上の範囲に収まっていれば、1 杯の計算結果はこれを超えない
const MAX_RECORD_KCAL = calcKcal(LIMITS.kcalPer100, LIMITS.ml);
const MAX_RECORD_ALCOHOL = calcAlcohol(LIMITS.ml, LIMITS.abv);

// crypto.randomUUID() は https でないと使えない（同じ Wi-Fi のスマホから試すときに困る）ので使わない
export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createInitialData(today: string): AppData {
  return {
    version: 1,
    abvRevised: true,
    startedOn: today,
    drinks: DEFAULT_DRINKS.map((drink, i) => ({ ...drink, id: `default-${i + 1}`, order: i })),
    records: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

// ---- 記録 ----

export function makeRecord(drink: DrinkInput, at: string): DrinkRecord {
  const { name, ml, abv, kcalPer100 } = drink;
  return {
    id: newId(),
    at,
    name,
    ml,
    abv,
    kcalPer100,
    kcal: calcKcal(kcalPer100, ml),
    alcohol: calcAlcohol(ml, abv),
  };
}

export function addRecord(data: AppData, record: DrinkRecord): AppData {
  return { ...data, records: [...data.records, record] };
}

export function removeRecord(data: AppData, id: string): AppData {
  return { ...data, records: data.records.filter((r) => r.id !== id) };
}

/** 量を直し、kcal と純アルコール量を計算し直す */
export function updateRecordMl(data: AppData, id: string, ml: number): AppData {
  return {
    ...data,
    records: data.records.map((r) =>
      r.id === id ? { ...r, ml, kcal: calcKcal(r.kcalPer100, ml), alcohol: calcAlcohol(ml, r.abv) } : r,
    ),
  };
}

// ---- 飲み物マスタ（配列は常に並び順どおり） ----

function renumber(drinks: Drink[]): Drink[] {
  return drinks.map((drink, order) => ({ ...drink, order }));
}

export function addDrink(data: AppData, input: DrinkInput): AppData {
  return { ...data, drinks: renumber([...data.drinks, { ...input, id: newId(), order: 0 }]) };
}

export function updateDrink(data: AppData, id: string, input: DrinkInput): AppData {
  return { ...data, drinks: data.drinks.map((d) => (d.id === id ? { ...d, ...input } : d)) };
}

export function removeDrink(data: AppData, id: string): AppData {
  return { ...data, drinks: renumber(data.drinks.filter((d) => d.id !== id)) };
}

/** 1 つ上（-1）か下（1）と入れかえる */
export function moveDrink(data: AppData, id: string, step: -1 | 1): AppData {
  const from = data.drinks.findIndex((d) => d.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= data.drinks.length) return data;
  const drinks = [...data.drinks];
  [drinks[from], drinks[to]] = [drinks[to], drinks[from]];
  return { ...data, drinks: renumber(drinks) };
}

// ---- 入力の検証 ----

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** 入力欄の文字を数にする。全角の数字も受け付ける。数でなければ null */
export function parseNumber(text: string): number | null {
  const normalized = text.normalize("NFKC").trim();
  return /^\d+(\.\d+)?$|^\.\d+$/.test(normalized) ? Number(normalized) : null;
}

export function parseMl(text: string): Result<number> {
  const ml = parseNumber(text);
  return ml !== null && isMl(ml)
    ? { ok: true, value: ml }
    : { ok: false, error: `量は 0 より大きく ${LIMITS.ml} 以下の数で入れてください` };
}

export type DrinkFormText = { name: string; ml: string; abv: string; kcalPer100: string };

export function parseDrinkForm(text: DrinkFormText): Result<DrinkInput> {
  const name = text.name.trim();
  if (!isName(name)) return { ok: false, error: `名前を ${LIMITS.nameLength} 文字以内で入れてください` };
  const ml = parseMl(text.ml);
  if (!ml.ok) return ml;
  const abv = parseNumber(text.abv);
  if (abv === null || !inRange(abv, LIMITS.abv)) {
    return { ok: false, error: "度数は 0〜100 の数で入れてください" };
  }
  const kcalPer100 = parseNumber(text.kcalPer100);
  if (kcalPer100 === null || !inRange(kcalPer100, LIMITS.kcalPer100)) {
    return { ok: false, error: `kcal は 0〜${LIMITS.kcalPer100} の数で入れてください` };
  }
  return { ok: true, value: { name, ml: ml.value, abv, kcalPer100 } };
}

export function parseSettingsForm(alcohol: string, dryDays: string): Result<Settings> {
  const settings = { weeklyAlcoholGoal: parseNumber(alcohol), weeklyDryDaysGoal: parseNumber(dryDays) };
  const value = readSettings(settings);
  return value
    ? { ok: true, value }
    : {
        ok: false,
        error: `純アルコールは 0〜${LIMITS.weeklyAlcoholGoal} の数、飲まない日は 0〜7 の整数で入れてください`,
      };
}

// ---- 保存データ・読み込むファイルの検証 ----
// 必要な項目だけを取り出し、1 つでもおかしければ全体を null にする

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function inRange(value: unknown, max: number): value is number {
  return typeof value === "number" && value >= 0 && value <= max;
}

function isMl(value: unknown): value is number {
  return inRange(value, LIMITS.ml) && value > 0;
}

function isName(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && value.length <= LIMITS.nameLength;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

function readDrinkInput(value: Record<string, unknown>): DrinkInput | null {
  const { name, ml, abv, kcalPer100 } = value;
  if (!isName(name) || !isMl(ml) || !inRange(abv, LIMITS.abv) || !inRange(kcalPer100, LIMITS.kcalPer100)) {
    return null;
  }
  return { name, ml, abv, kcalPer100 };
}

function readDrink(value: unknown): Drink | null {
  if (!isObject(value) || !isId(value.id) || typeof value.order !== "number") return null;
  const input = readDrinkInput(value);
  return input && { ...input, id: value.id, order: value.order };
}

function readRecord(value: unknown): DrinkRecord | null {
  if (!isObject(value) || !isId(value.id)) return null;
  const { id, at, kcal, alcohol } = value;
  if (typeof at !== "string" || !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(at) || Number.isNaN(Date.parse(at))) return null;
  if (!inRange(kcal, MAX_RECORD_KCAL) || !inRange(alcohol, MAX_RECORD_ALCOHOL)) return null;
  const input = readDrinkInput(value);
  return input && { ...input, id, at, kcal, alcohol };
}

function readSettings(value: unknown): Settings | null {
  if (!isObject(value)) return null;
  const { weeklyAlcoholGoal, weeklyDryDaysGoal } = value;
  if (!inRange(weeklyAlcoholGoal, LIMITS.weeklyAlcoholGoal)) return null;
  if (!inRange(weeklyDryDaysGoal, LIMITS.weeklyDryDaysGoal) || !Number.isInteger(weeklyDryDaysGoal)) return null;
  return { weeklyAlcoholGoal, weeklyDryDaysGoal };
}

/** 配列の中身をすべて読む。1 つでもおかしい、または id が重なっていれば null */
function readList<T extends { id: string }>(value: unknown, read: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const items: T[] = [];
  const ids = new Set<string>();
  for (const raw of value) {
    const item = read(raw);
    if (!item || ids.has(item.id)) return null;
    ids.add(item.id);
    items.push(item);
  }
  return items;
}

// 初期データの度数を変えたとき（2026-12-16）より前の、ビールとチューハイの度数
const ABV_REVISIONS = [
  { prefix: "ビール", from: 4.6, to: 5 },
  { prefix: "チューハイ", from: 7.1, to: 7 },
] as const;

/** 前の初期データの度数のままなら、今の度数に直す。自分で度数を変えたものはそのまま */
function reviseAbv<T extends DrinkInput>(drink: T): T {
  const revision = ABV_REVISIONS.find((r) => drink.name.startsWith(r.prefix) && drink.abv === r.from);
  return revision ? { ...drink, abv: revision.to } : drink;
}

function reviseRecord(record: DrinkRecord): DrinkRecord {
  const revised = reviseAbv(record);
  return revised === record ? record : { ...revised, alcohol: calcAlcohol(revised.ml, revised.abv) };
}

/** JSON の文字列を読む。このアプリのデータでなければ null */
export function parseData(json: string): AppData | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(value) || value.version !== 1 || !isDateKey(value.startedOn)) return null;
  const drinks = readList(value.drinks, readDrink);
  const records = readList(value.records, readRecord);
  const settings = readSettings(value.settings);
  if (!drinks || !records || !settings) return null;
  // 印の無い古いデータ（前に書き出したファイルも）だけ直す。印を付けたあとに自分で 4.6% などに変えたものは戻さない
  const revised = value.abvRevised === true;
  const sorted = renumber(drinks.sort((a, b) => a.order - b.order));
  return {
    version: 1,
    abvRevised: true,
    startedOn: value.startedOn,
    drinks: revised ? sorted : sorted.map(reviseAbv),
    records: revised ? records : records.map(reviseRecord),
    settings,
  };
}
