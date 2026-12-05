// ============================================================
// 敵の数値
// ============================================================
// 共通：
//   hp        … 体力
//   speed     … 歩く（飛ぶ）速さ
//   radius    … 体の大きさ（当たり判定の半径）
//   damage    … クマに与えるダメージ
//   exp       … 倒したときに落とす経験値
//   weaponDrop… 倒したときに武器を落とす確率（0.05 なら 5%）
//   windup    … 合図（「！」や影・盛り上がり）を出してから攻撃するまでの時間。長いほどよけやすい
// ============================================================

window.ENEMIES = {
  // オオカミ：群れで近づき、少し構えてから噛みつく（体力少なめ・数が多い）
  wolf: {
    name: "オオカミ",
    hp: 12, speed: 80, radius: 9, damage: 10, exp: 3, weaponDrop: 0.03,
    biteRange: 30,     // この距離まで近づくと噛みつきの構えに入る
    windup: 0.35,
    lungeSpeed: 240,   // 飛びかかる速さ
    lungeTime: 0.18,   // 飛びかかっている時間
    recover: 0.45,     // 噛みついたあと、休む時間
  },

  // カラス：空を飛び、クマと距離をとって羽を飛ばす
  crow: {
    name: "カラス",
    hp: 10, speed: 90, radius: 8, damage: 8, exp: 4, weaponDrop: 0.04,
    flying: true,
    keepDistance: 120, // クマとこのくらい離れていようとする
    shootEvery: 1.8,   // 羽を飛ばす間隔
    windup: 0.5,
    featherSpeed: 190, // 羽の速さ
  },

  // フクロウ：クマの上を旋回し、急降下する。落ちる場所には先に赤い影が出る
  owl: {
    name: "フクロウ",
    hp: 18, speed: 75, radius: 10, damage: 15, exp: 6, weaponDrop: 0.05,
    flying: true,
    circleRadius: 80,  // 旋回する半径
    diveEvery: 2.6,    // 急降下する間隔
    windup: 0.8,       // 影が出てから降りてくるまで
    diveTime: 0.3,     // 降りてくるのにかかる時間
    hitRadius: 22,     // 降りた場所の、ダメージを受ける範囲
    recover: 1.0,      // 降りたあと地面にいる時間（このすきに攻撃できる）
  },

  // イノシシ：少し溜めてから一直線に突進（体力多め・攻撃力高い）
  boar: {
    name: "イノシシ",
    hp: 45, speed: 50, radius: 13, damage: 18, exp: 8, weaponDrop: 0.08,
    heavy: 0.3,        // 押し飛ばされにくさ（ふつうの何倍しか飛ばされないか）
    chargeRange: 190,  // この距離まで近づくと突進の構えに入る
    windup: 0.7,
    chargeSpeed: 320,
    chargeTime: 0.9,
    stun: 1.0,         // 木にぶつかったときに目を回している時間
    recover: 0.8,
  },

  // カエル：跳ねながら近づき、毒の泡を吐く。泡が落ちた所にしばらく毒沼が残る
  frog: {
    name: "カエル",
    hp: 18, speed: 120, radius: 9, damage: 7, exp: 5, weaponDrop: 0.05,
    hopEvery: 1.0,     // 跳ねる間隔
    hopTime: 0.3,      // 1 回跳ねている時間
    spitRange: 160,    // この距離まで近づくと泡を吐く
    spitEvery: 2.5,
    windup: 0.5,
    bubbleTime: 0.8,   // 泡が落ちるまでの時間
    poolRadius: 24,    // 毒沼の大きさ
    poolTime: 4,       // 毒沼が残る時間
  },

  // オコジョ：雪に潜って近づき、足元から飛び出す。飛び出す前に雪が盛り上がる（とても速い・体力少なめ）
  stoat: {
    name: "オコジョ",
    hp: 8, speed: 180, radius: 8, damage: 12, exp: 5, weaponDrop: 0.04,
    windup: 0.6,       // 雪が盛り上がってから飛び出すまで
    popRadius: 22,     // 飛び出したときに、ダメージを受ける範囲
    surfaceTime: 1.3,  // 飛び出したあと地上にいる時間（このすきに攻撃できる）
    surfaceSpeed: 90,  // 地上を走る速さ
  },
};

// ステージ 3 の「凍った色違い」の倍率
window.FROZEN = { hp: 1.8, damage: 1.5, speed: 1.1, exp: 2 };

// 倒した敵が眠ってから消えるまでの時間
window.SLEEP_TIME = 3;
