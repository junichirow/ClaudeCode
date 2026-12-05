// ============================================================
// 武器の攻撃
// ============================================================
// 武器は 1 つだけ持つ（current）。強さは data/weapons.js の数値に、
// 強さの段階（普通・レア・伝説）の倍率をかけて決まる。

const Weapons = (() => {
  const near = []; // 近くの敵を入れる入れ物（使い回す）
  const current = { type: "sword", rarity: "normal" };
  const statCache = {};
  let swingCount = 0;
  let animT = 0;   // 攻撃した直後の動き（手に持った武器を前に出す）

  // 攻撃に使う数値（倍率をかけたもの）
  function stats(w = current) {
    const key = w.type + "|" + w.rarity;
    if (statCache[key]) return statCache[key];
    const base = WEAPONS[w.type];
    const extra = base[w.rarity] || {};
    const s = Object.assign({}, base, {
      damage: base.damage * RARITIES[w.rarity].damage,
      effect: extra.effect || null,
      special: extra.special || null,
    });
    statCache[key] = s;
    return s;
  }

  // 攻撃の色（強さで変わる）
  function tint(alpha) {
    if (current.rarity === "legend") return `rgba(255, 215, 90, ${alpha})`;
    if (current.rarity === "rare") return `rgba(110, 185, 255, ${alpha})`;
    return `rgba(190, 220, 255, ${alpha})`;
  }

  // 攻撃の向き：近くに敵がいればその敵へ、いなければクマの向き
  function aim(p, range) {
    if (CONFIG.autoAim) {
      const e = Enemies.nearest(p.x, p.y, Math.max(CONFIG.autoAimRange, range + 10));
      if (e) return Math.atan2(e.y - p.y, e.x - p.x);
    }
    return p.angle;
  }
  function face(p, a) {
    p.angle = a;
    if (Math.abs(Math.cos(a)) > 0.1) p.flip = Math.cos(a) < 0;
  }

  // 敵に当てる（追加効果もここで付ける）。倒したら true
  function hit(e, damage, ux, uy, knockback, effect) {
    let k = knockback;
    if (effect === "knockback") k *= EXTRA_EFFECTS.knockback.power;
    const killed = Enemies.damage(e, Math.round(damage), ux * k, uy * k);
    if (!killed && effect === "freeze") Enemies.chill(e, EXTRA_EFFECTS.freeze.slow, EXTRA_EFFECTS.freeze.time);
    return killed;
  }

  function afterMelee(hits, kills) {
    if (hits > 0) Game.hitStop = CONFIG.hitStop;
    if (kills >= 2) Game.shake = Math.max(Game.shake, CONFIG.shakeOnMultiKill);
  }

  // 剣：前方を扇の形になぎ払う。伝説は数回に 1 回、回転斬り
  function sword(p, s) {
    swingCount++;
    const sp = s.special;
    const spin = sp && swingCount % sp.every === 0;
    const a = aim(p, s.range);
    face(p, a);
    const range = spin ? s.range * sp.rangeScale : s.range;
    const arc = spin ? Math.PI * 2 : s.arc * Math.PI / 180;
    const damage = spin ? s.damage * sp.damageScale : s.damage;
    Effects.swing(p, a, arc, range, tint(spin ? 0.45 : 0.55));
    if (spin) { Effects.ring(p.x, p.y, range, "#ffd34d", 0.3); Sound.play("special"); }
    else Sound.play("swing");

    let hits = 0, kills = 0;
    Grid.query(p.x, p.y, range + 40, near);
    for (const e of near) {
      if (!e.active || e.sleeping) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d - e.r > range) continue;
      // 体が重なるほど近い敵は、向きに関係なく当たる
      if (!spin && d > p.r + e.r && Math.abs(angleDiff(Math.atan2(dy, dx), a)) > arc / 2) continue;
      if (hit(e, damage, dx / (d || 1), dy / (d || 1), s.knockback, s.effect)) kills++;
      hits++;
    }
    afterMelee(hits, kills);
  }

  // 槍：前方に長く突く。線の上の敵をすべて貫く。伝説は光の槍も飛ばす
  function spear(p, s) {
    const a = aim(p, s.range);
    face(p, a);
    const ux = Math.cos(a), uy = Math.sin(a);
    Effects.thrust(p, a, s.range, s.width, tint(0.6));
    Sound.play("thrust");

    let hits = 0, kills = 0;
    Grid.query(p.x + ux * s.range / 2, p.y + uy * s.range / 2, s.range / 2 + 40, near);
    for (const e of near) {
      if (!e.active || e.sleeping) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const along = dx * ux + dy * uy;          // 槍の向きに沿った距離
      const side = Math.abs(dx * uy - dy * ux); // 槍の線からの横のずれ
      if (along < -e.r || along > s.range + e.r || side > s.width / 2 + e.r) continue;
      if (hit(e, s.damage, ux, uy, s.knockback, s.effect)) kills++;
      hits++;
    }
    afterMelee(hits, kills);

    const sp = s.special;
    if (sp) {
      Projectiles.fire("lightSpear", p.x + ux * 12, p.y + uy * 12, a, sp.speed, sp.distance, {
        damage: s.damage * sp.damageScale, knockback: s.knockback * 0.5,
        pierce: 999, effect: s.effect, r: 6, color: "#ffd34d",
      });
      Sound.play("special");
    }
  }

  // 銃：一番近い敵を自動で狙って撃つ。伝説は 3 方向に撃つ
  function gun(p, s) {
    const target = Enemies.nearest(p.x, p.y, s.range);
    const a = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.angle;
    face(p, a);
    const sp = s.special;
    const n = sp ? sp.count : 1;
    const spread = sp ? sp.spread * Math.PI / 180 : 0;
    const color = current.rarity === "legend" ? "#ffd34d" : current.rarity === "rare" ? "#6fb6ff" : "#e8f0ff";
    for (let i = 0; i < n; i++) {
      const ang = a + (i - (n - 1) / 2) * spread;
      Projectiles.fire("bullet", p.x + Math.cos(ang) * 12, p.y + Math.sin(ang) * 12 - 2, ang, s.bulletSpeed, s.range + 20, {
        damage: s.damage, knockback: s.knockback,
        pierce: s.effect === "pierce" ? EXTRA_EFFECTS.pierce.count : 0,
        effect: s.effect, r: 2.5, color,
      });
    }
    Effects.sparks(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14 - 2, 2, color);
    Sound.play("shoot");
  }

  // 攻撃して、次の攻撃までの時間を返す
  function attack(p) {
    const base = stats();
    // スキル「攻撃範囲アップ」「攻撃スピードアップ」を反映
    const s = scaled;
    Object.assign(s, base);
    s.range = base.range * Skills.rangeScale();
    animT = 0.12;
    if (current.type === "sword") sword(p, s);
    else if (current.type === "spear") spear(p, s);
    else gun(p, s);
    return base.interval * Skills.intervalScale();
  }
  const scaled = {};

  function equip(type, rarity) {
    current.type = type;
    current.rarity = rarity;
    swingCount = 0;
  }

  // 手に持った武器を描く（攻撃の向きに回す）
  function tick(dt) { if (animT > 0) animT -= dt; }
  function drawHeld(ctx, p, x, y) {
    const img = Assets.sprite("weapon_" + current.type, current.rarity === "legend" ? "legend" : "normal", false);
    const push = animT > 0 ? (current.type === "spear" ? 10 : 4) * (animT / 0.12) : 0;
    const dist = (current.type === "spear" ? 6 : 9) + push;
    ctx.save();
    ctx.translate(x + Math.cos(p.angle) * dist, y - 2 + Math.sin(p.angle) * dist);
    ctx.rotate(p.angle);
    if (Math.cos(p.angle) < 0) ctx.scale(1, -1); // 左向きのとき上下が逆にならないように
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }

  // 選ぶ画面に出す説明
  function describe(w) {
    const s = stats(w);
    const lines = ["攻撃力 " + Math.round(s.damage)];
    if (s.effect) lines.push("＋ " + EXTRA_EFFECTS[s.effect].name);
    if (s.special) lines.push("★ " + s.special.name);
    return lines;
  }

  return { attack, hit, equip, current, stats, describe, drawHeld, tick };
})();
