import type { DrinkInput, Settings } from "./types";

// 飲み物マスタの初期データ。
// kcal は日本食品標準成分表（八訂）増補2023年の値を 100ml あたりに換算したもの。数値は変更しないこと。
// ビールとチューハイの度数は、成分表の値（4.6%・7.1%）ではなく、利用者の指定で 5%・7% にしている。
export const DEFAULT_DRINKS: readonly DrinkInput[] = [
  { name: "ビール 350ml", ml: 350, abv: 5.0, kcalPer100: 39.3 },
  { name: "ビール 500ml", ml: 500, abv: 5.0, kcalPer100: 39.3 },
  { name: "チューハイ 350ml", ml: 350, abv: 7.0, kcalPer100: 51.1 },
  { name: "チューハイ 500ml", ml: 500, abv: 7.0, kcalPer100: 51.1 },
  { name: "日本酒 1合", ml: 180, abv: 15.4, kcalPer100: 106.9 },
  { name: "ワイン 1杯", ml: 120, abv: 11.6, kcalPer100: 67.7 },
  { name: "焼酎（乙類）1杯", ml: 100, abv: 25.0, kcalPer100: 139.7 },
  { name: "ハイボール（ウイスキー30ml）", ml: 30, abv: 40.0, kcalPer100: 222.8 },
  { name: "ハイボール（ウイスキー45ml）", ml: 45, abv: 40.0, kcalPer100: 222.8 },
];

// 目標の初期値（設定の画面で変えられる）。純アルコールは 1 日 20g × 7 日
export const DEFAULT_SETTINGS: Settings = {
  weeklyAlcoholGoal: 140,
  weeklyDryDaysGoal: 2,
};
