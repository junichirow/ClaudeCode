/** 飲み物の中身（マスタと記録で共通） */
export type DrinkInput = {
  name: string;
  /** 量（ml） */
  ml: number;
  /** 度数（%） */
  abv: number;
  /** 100ml あたりの kcal */
  kcalPer100: number;
};

/** 飲み物マスタ */
export type Drink = DrinkInput & {
  id: string;
  /** 並び順（0 から） */
  order: number;
};

/**
 * 飲んだ記録。記録した時点の値をコピーして持つので、あとでマスタを変えても変わらない。
 * kcalPer100 は、量を直したときに kcal を計算し直すために持っている。
 */
export type DrinkRecord = DrinkInput & {
  id: string;
  /** 飲んだ日時（ISO 文字列） */
  at: string;
  kcal: number;
  /** 純アルコール量（g） */
  alcohol: number;
};

export type Settings = {
  /** 週の純アルコール目標（g） */
  weeklyAlcoholGoal: number;
  /** 週の飲まない日の目標（日） */
  weeklyDryDaysGoal: number;
};

export type AppData = {
  version: 1;
  /** ビールとチューハイの度数を 5%・7% に直したデータの印。無ければ読むときに直す（data.ts の reviseAbv） */
  abvRevised: true;
  /** 使い始めた日（日本時間の YYYY-MM-DD）。これより前は「飲まなかった日」に数えない */
  startedOn: string;
  drinks: Drink[];
  records: DrinkRecord[];
  settings: Settings;
};
