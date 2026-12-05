// ============================================================
// 武器の数値
// ============================================================
// damage    … 攻撃力（普通の強さのとき）
// interval  … 次の攻撃までの時間（秒）。小さいほど速く攻撃する
// range     … 攻撃の届く距離
// knockback … 当たった敵を押し飛ばす強さ
//
// rare / legend … レア・伝説のときに付く追加効果（effect）と、伝説の特別な攻撃（special）
//   effect に書ける名前は、下の EXTRA_EFFECTS にあるもの
// ============================================================

window.WEAPONS = {
  // 剣：前方を扇の形になぎ払う
  sword: {
    name: "剣",
    damage: 12,
    interval: 0.3,
    range: 52,
    arc: 140,          // なぎ払う扇の角度（度）
    knockback: 200,
    rare:   { effect: "freeze" },
    legend: {
      effect: "freeze",
      // 回転斬り：every 回に 1 回、クマの周りをぐるっと一周斬る
      special: { name: "回転斬り", every: 3, rangeScale: 1.5, damageScale: 1.5 },
    },
  },

  // 槍：前方に長く突く。並んだ敵をまとめて貫く
  spear: {
    name: "槍",
    damage: 14,
    interval: 0.42,
    range: 84,
    width: 16,         // 突きの太さ
    knockback: 140,
    rare:   { effect: "knockback" },
    legend: {
      effect: "knockback",
      // 光の槍：突くたびに、敵を貫いて遠くまで飛ぶ光の槍を放つ
      special: { name: "光の槍", speed: 420, distance: 280, damageScale: 1.0 },
    },
  },

  // 銃：一番近い敵を自動で狙って撃つ
  gun: {
    name: "銃",
    damage: 8,
    interval: 0.2,
    range: 230,        // 狙う距離（弾が飛ぶ距離）
    bulletSpeed: 380,
    knockback: 60,
    rare:   { effect: "pierce" },
    legend: {
      effect: "pierce",
      // 三方向撃ち：一度に 3 発、扇の形に撃つ
      special: { name: "三方向撃ち", count: 3, spread: 16 }, // spread は弾どうしの角度（度）
    },
  },
};

// ---- 強さの 3 段階 ----
// damage は攻撃力の倍率、color は地面に落ちているときの光の色
window.RARITIES = {
  normal: { name: "普通", color: "#ffffff", damage: 1.0 },
  rare:   { name: "レア", color: "#6fb6ff", damage: 1.5 },
  legend: { name: "伝説", color: "#ffd34d", damage: 2.0 },
};

// ---- 追加効果 ----
window.EXTRA_EFFECTS = {
  freeze:    { name: "当たった敵を少し凍らせる", slow: 0.4, time: 1.5 }, // slow：動きの速さの倍率（0.4 なら 4 割の速さ）
  knockback: { name: "敵を強く押し飛ばす", power: 2.2 },                  // power：押し飛ばす強さの倍率
  pierce:    { name: "弾が敵を貫通する", count: 2 },                      // count：貫通できる敵の数
};

// ---- 敵が落とす武器の強さの割合（ステージで書きかえられる） ----
// 数字は「くじの枚数」。normal 85・rare 15 なら 85% が普通、15% がレア
window.DROP_RARITY = { normal: 85, rare: 15, legend: 0 };

// 地面に同時に落ちていられる武器の数（多いと古いものから消える）
window.MAX_GROUND_WEAPONS = 12;
