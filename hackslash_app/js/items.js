// ============================================================
// 地面に落ちている武器
// ============================================================
// 光の色で強さがわかる（普通＝白、レア＝青、伝説＝金色）。
// レアと伝説は光の柱も立つので、遠くからでも見つけやすい。

const Items = (() => {
  const T = CONFIG.tileSize;
  const PICK_RANGE = 26;   // この距離まで近づくと拾える
  const list = [];
  const beams = {};        // 光の柱の絵（色ごとに一度だけ作る）
  let nearest = null;

  function beam(color) {
    if (beams[color]) return beams[color];
    const c = document.createElement("canvas");
    c.width = 12; c.height = 60;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 60, 0, 0);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = grad;
    g.globalAlpha = 0.45;
    g.fillRect(0, 0, 12, 60);
    g.globalAlpha = 0.8;
    g.fillRect(4, 10, 4, 50);
    beams[color] = c;
    return c;
  }

  // 武器を地面に置く。pop：ぽんと跳ねて出てくる
  function drop(type, rarity, x, y, pop) {
    if (list.length >= MAX_GROUND_WEAPONS) list.shift();
    const it = { type, rarity, x, y, z: 0, vz: pop ? 90 : 0, t: Math.random() * 6 };
    list.push(it);
    if (pop) {
      Sound.play("drop");
      if (rarity !== "normal") Effects.sparks(x, y, 8, RARITIES[rarity].color);
    }
    return it;
  }

  // くじ引き：{ normal: 85, rare: 15, legend: 0 } のような割合から 1 つ選ぶ
  function rollRarity(table) {
    const total = Object.values(table).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const [k, v] of Object.entries(table)) {
      if ((r -= v) < 0) return k;
    }
    return "normal";
  }

  // 敵が落とす武器（種類はランダム、強さはステージの割合で決まる）
  function dropRandom(x, y) {
    const types = Object.keys(WEAPONS);
    const type = types[Math.floor(Math.random() * types.length)];
    const table = (STAGES[Game.stageIndex] && STAGES[Game.stageIndex].weaponDrops) || DROP_RARITY;
    drop(type, rollRarity(table), x, y, true);
  }

  function loadStage(stage) {
    list.length = 0;
    nearest = null;
    for (const p of stage.pickups || []) {
      drop(p.weapon, p.rarity, p.at[0] * T + T / 2, p.at[1] * T + T / 2, false);
    }
  }

  function update(dt, p) {
    nearest = null;
    let best = PICK_RANGE * PICK_RANGE;
    for (const it of list) {
      it.t += dt;
      if (it.vz || it.z > 0) { // 跳ねている
        it.z += it.vz * dt;
        it.vz -= 400 * dt;
        if (it.z <= 0) { it.z = 0; it.vz = 0; }
      }
      const d2 = (it.x - p.x) ** 2 + (it.y - p.y) ** 2;
      if (d2 < best) { best = d2; nearest = it; }
    }
  }

  function take(it) {
    const i = list.indexOf(it);
    if (i >= 0) list.splice(i, 1);
    if (nearest === it) nearest = null;
  }

  function draw(ctx, cam, vw, vh, showKeyHint) {
    for (const it of list) {
      const x = Math.round(it.x - cam.x), y = Math.round(it.y - cam.y);
      if (x < -40 || y < -80 || x > vw + 40 || y > vh + 40) continue;
      const color = RARITIES[it.rarity].color;
      const pulse = 0.5 + 0.5 * Math.sin(it.t * 4);
      // 足元の光
      ctx.globalAlpha = 0.25 + pulse * 0.25;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(x, y + 6, 13 + pulse * 3, 5 + pulse, 0, 0, Math.PI * 2); ctx.fill();
      // 光の柱（レア・伝説）
      if (it.rarity !== "normal") {
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        const b = beam(color);
        ctx.drawImage(b, x - 6, y - 52);
      }
      ctx.globalAlpha = 1;
      // 武器の絵（ななめに置いて、ふわふわ浮かせる）
      const img = Assets.sprite("weapon_" + it.type, it.rarity === "legend" ? "legend" : "normal", false);
      const fy = y - 6 - Math.round(it.z + Math.sin(it.t * 3) * 2);
      ctx.save();
      ctx.translate(x, fy);
      ctx.rotate(-Math.PI / 4);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
      // 近くにいるときは「拾う」の案内
      if (it === nearest) {
        ctx.font = "bold 9px sans-serif";
        ctx.textAlign = "center";
        const label = (showKeyHint ? "E：" : "") + RARITIES[it.rarity].name + "の" + WEAPONS[it.type].name;
        const w = ctx.measureText(label).width + 8;
        ctx.fillStyle = "rgba(10, 8, 20, 0.8)";
        ctx.fillRect(x - w / 2, fy - 40, w, 13);
        ctx.fillStyle = color;
        ctx.fillText(label, x, fy - 30);
      }
    }
  }

  return {
    drop, dropRandom, loadStage, update, take, draw, rollRarity,
    nearest: () => nearest,
  };
})();
