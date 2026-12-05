// ============================================================
// スキル
// ============================================================
// levels[スキル名] が 0（まだ覚えていない）〜 3（最大）。
// 数値は data/skills.js から読む。

const Skills = (() => {
  const levels = {};
  let barrierT = 0, barrierCd = 0, purifyCd = 0;
  const sharks = [];
  const near = [];

  function lv(name) { return levels[name] || 0; }
  function cur(name) {
    const l = lv(name);
    return l ? SKILLS[name].levels[l - 1] : null;
  }

  // ---------- 常に効くスキルの倍率 ----------
  function rangeScale() { const c = cur("range"); return c ? c.scale : 1; }
  function intervalScale() { const c = cur("attackSpeed"); return c ? c.scale : 1; }
  function moveScale() { const c = cur("moveSpeed"); return c ? c.scale : 1; }
  // 受けるダメージの倍率（バリア中は減る）
  function damageTaken() { return barrierT > 0 ? 1 - cur("barrier").reduce : 1; }

  // ---------- レベルアップの候補 ----------
  function choices() {
    const avail = Object.keys(SKILLS).filter((k) => lv(k) < SKILLS[k].levels.length);
    for (let i = avail.length - 1; i > 0; i--) { // まぜる
      const j = Math.floor(Math.random() * (i + 1));
      [avail[i], avail[j]] = [avail[j], avail[i]];
    }
    const list = avail.slice(0, 3);
    if (list.length < 3) list.push("heal");
    return list;
  }

  function learn(name, p) {
    if (name === "heal") {
      p.hp = Math.min(p.maxHp, p.hp + HEAL_CHOICE.amount);
      return;
    }
    levels[name] = lv(name) + 1;
    if (name === "shark") syncSharks();
  }

  // 選ぶ画面に出す説明
  function describe(name) {
    if (name === "heal") return { icon: HEAL_CHOICE.icon, name: HEAL_CHOICE.name, level: "", text: HEAL_CHOICE.text };
    const s = SKILLS[name];
    const l = lv(name);
    return {
      icon: s.icon,
      name: s.name,
      level: l === 0 ? "新しく覚える" : `Lv ${l} → ${l + 1}`,
      text: s.levels[l].text,
    };
  }

  // ---------- 霊のサメ ----------
  function syncSharks() {
    const c = cur("shark");
    const n = c ? c.count : 0;
    while (sharks.length < n) sharks.push({ x: 0, y: 0, cd: 0, bite: 0, dir: 0 });
    sharks.length = n;
  }

  let orbitAngle = 0;
  function updateSharks(dt, p) {
    const c = cur("shark");
    if (!c) return;
    orbitAngle += c.speed * dt;
    const n = sharks.length;
    for (let i = 0; i < n; i++) {
      const s = sharks[i];
      const a = orbitAngle + i * Math.PI * 2 / n;
      s.x = p.x + Math.cos(a) * c.orbit;
      s.y = p.y + Math.sin(a) * c.orbit * 0.8;
      s.dir = a + Math.PI / 2; // 泳いでいる向き
      if (s.bite > 0) s.bite -= dt;
      s.cd -= dt;
      if (s.cd > 0 || p.down) continue;
      Grid.query(s.x, s.y, 40, near);
      for (const e of near) {
        if (!e.active || e.sleeping) continue;
        const rr = e.r + 12;
        const dx = e.x - s.x, dy = e.y - s.y;
        if (dx * dx + dy * dy > rr * rr) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
        Weapons.hit(e, c.damage, (e.x - p.x) / d, (e.y - p.y) / d, 120, null);
        Effects.sparks(e.x, e.y, 5, "#8fe6ff");
        Sound.play("shark");
        s.cd = c.interval;
        s.bite = 0.15;
        break;
      }
    }
  }

  // ---------- ボタンで使うスキル ----------
  function useBarrier(p) {
    const c = cur("barrier");
    if (!c || barrierCd > 0 || p.down) return;
    barrierT = c.time;
    barrierCd = c.cooldown;
    Effects.ring(p.x, p.y, 30, "#8fe6ff", 0.35);
    Sound.play("barrier");
  }

  function usePurify(p) {
    const c = cur("purify");
    if (!c || purifyCd > 0 || p.down) return;
    purifyCd = c.cooldown;
    Enemies.purifyInView(Game.cam, Game.viewW, Game.viewH, c.bossDamage);
    Effects.ring(p.x, p.y, Game.viewW * 0.7, "#e6d8ff", 0.6);
    Effects.ring(p.x, p.y, Game.viewW * 0.45, "#ffffff", 0.45);
    Game.purifyFlash = 0.5;
    Sound.play("purify");
  }

  function update(dt, p) {
    if (barrierT > 0) barrierT -= dt;
    if (barrierCd > 0) barrierCd -= dt;
    if (purifyCd > 0) purifyCd -= dt;
    if (Input.consume("barrier")) useBarrier(p);
    if (Input.consume("magic")) usePurify(p);
    updateSharks(dt, p);
  }

  // ---------- 描画 ----------
  function drawBack(ctx, cam, p, time) {
    // バリア：クマを包む光の膜
    if (barrierT > 0) {
      const x = Math.round(p.x - cam.x), y = Math.round(p.y - cam.y) - 4;
      const ending = barrierT < 1 && Math.floor(barrierT * 10) % 2 === 0; // 切れそうなときは点滅
      ctx.globalAlpha = ending ? 0.15 : 0.25 + Math.sin(time * 8) * 0.05;
      ctx.fillStyle = "#8fe6ff";
      ctx.beginPath(); ctx.arc(x, y, 19, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = ending ? 0.3 : 0.8;
      ctx.strokeStyle = "#c8f4ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 19, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawFront(ctx, cam) {
    // 霊のサメ：半透明で、泳ぐ向きに回して描く
    if (!sharks.length) return;
    const img = Assets.sprite("shark", "normal", false);
    for (const s of sharks) {
      const x = Math.round(s.x - cam.x), y = Math.round(s.y - cam.y) - 6;
      ctx.globalAlpha = s.bite > 0 ? 0.95 : 0.6;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s.dir);
      if (Math.cos(s.dir) < 0) ctx.scale(1, -1);
      const sc = s.bite > 0 ? 1.25 : 1;
      ctx.drawImage(img, -img.width / 2 * sc, -img.height / 2 * sc, img.width * sc, img.height * sc);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // 画面上部に出す状態
  function status() {
    return {
      barrier: lv("barrier") ? { cd: Math.max(0, barrierCd), active: barrierT > 0 } : null,
      purify: lv("purify") ? { cd: Math.max(0, purifyCd) } : null,
    };
  }

  return {
    lv, rangeScale, intervalScale, moveScale, damageTaken,
    choices, learn, describe, update, drawBack, drawFront, status,
    learned: () => Object.keys(SKILLS).filter((k) => lv(k) > 0).map((k) => ({ key: k, level: lv(k) })),
    resetTimers() { barrierT = 0; barrierCd = 0; purifyCd = 0; },
    save() { return Object.assign({}, levels); },
    load(s) {
      for (const k of Object.keys(levels)) delete levels[k];
      for (const k of Object.keys(s)) if (Object.prototype.hasOwnProperty.call(SKILLS, k)) levels[k] = s[k];
      syncSharks();
    },
  };
})();
