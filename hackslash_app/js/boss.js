// ============================================================
// ボス：北の王シロクマ
// ============================================================
// 数値は data/boss.js。動きは enemies.js のしくみ（state と t）を使う。
//   think（歩きながら次の攻撃を考える）→ ○○Wind（合図）→ 攻撃 → recover（すき）→ think …
// 段階が変わるときは roar（ほえる。この間は攻撃が効かない）。

const Boss = (() => {
  const B = BOSS;
  let current = null;   // 戦っているボス
  let lastSummon = -99; // 最後にオオカミを呼んだ時間

  function phaseOf(e) {
    const r = e.hp / e.maxHp;
    return r > B.phase2At ? 1 : r > B.phase3At ? 2 : 3;
  }
  const wind = (e, base) => base * (e.phase === 3 ? B.rageWindup : 1);

  function pick(options) {
    const total = options.reduce((a, o) => a + o[1], 0);
    let r = Math.random() * total;
    for (const [name, w] of options) if ((r -= w) < 0) return name;
    return options[0][0];
  }

  function countWolves() {
    return Enemies.arenaCount(current ? current.arena : -1) - 1;
  }

  // 次の攻撃を選ぶ
  function choose(e, p, dist) {
    const close = dist < B.swipe.range + 30;
    const canSummon = Game.time - lastSummon > 9 && countWolves() < B.summon.max;
    let opts;
    if (e.phase === 1) opts = close ? [["swipe", 3], ["slam", 1]] : dist < B.slam.radius * 0.9 ? [["slam", 2], ["walk", 1]] : [["walk", 1]];
    else if (e.phase === 2) opts = close ? [["swipe", 2], ["slam", 1], ["icicle", 1]] : [["icicle", 3], ["walk", 1]].concat(canSummon ? [["summon", 2]] : []);
    else opts = close ? [["swipe", 2], ["slam", 1], ["charge", 1]] : [["charge", 3], ["icicle", 2]];
    const a = pick(opts);
    e.t = 0;
    if (a === "walk") { e.state = "think"; e.cool = 0.6; return; }
    e.state = a + "Wind";
    // 向きは合図を出した瞬間に決まる（よけられる）
    e.ax = (p.x - e.x) / (dist || 1); e.ay = (p.y - e.y) / (dist || 1);
    e.flip = e.ax < 0;
    e.hitDone = false;
    if (a === "icicle") dropIcicles(e, p);
    if (a === "charge") Sound.play("boar");
    if (a === "slam" || a === "swipe") Sound.play("boss_wind");
  }

  // つらら：クマのいる所と、その周りに影を出す（少しずつずらして落ちる）
  function dropIcicles(e, p) {
    const c = B.icicle;
    const w = wind(e, c.windup);
    for (let i = 0; i < c.count; i++) {
      const x = i === 0 ? p.x : p.x + rand(-c.spread, c.spread);
      const y = i === 0 ? p.y : p.y + rand(-c.spread, c.spread) * 0.7;
      if (World.solidAt(x, y)) continue;
      Hazards.icicle(x, y, c.radius, w + i * c.interval, c.damage);
    }
  }

  function recover(e, time) { e.state = "recover"; e.t = 0; e.cool = time; }

  function behavior(e, d, dt, p) {
    current = e;
    if (e.inv > 0) e.inv -= dt;
    const dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    // 段階が変わった：ほえる（周りを押し返す）
    const ph = phaseOf(e);
    if (ph !== e.phase) {
      e.phase = ph;
      e.state = "roar"; e.t = 0; e.inv = B.roarTime;
      e.vx = e.vy = 0;
      Hazards.clearIcicles();
      Sound.play("roar");
      Game.shake = 0.5;
      Effects.ring(e.x, e.y, 120, "#e8f2ff", 0.5);
      if (dist < 120) { p.kx += dx / dist * 300; p.ky += dy / dist * 300; }
      Game.banner(ph === 2 ? "シロクマが 怒っている！" : "吹雪が 強くなった…！", 2);
      if (ph === 3) Game.blizzardTarget = 1;
      return;
    }
    const speed = B.speed * (e.phase === 3 ? B.rageSpeed : 1);

    switch (e.state) {
      case "think":
        e.vx = dx / dist * speed; e.vy = dy / dist * speed;
        if (dist < e.r + p.r + 6) { e.vx = 0; e.vy = 0; }
        e.cool -= dt;
        if (e.cool <= 0) choose(e, p, dist);
        break;
      case "roar":
        e.vx = e.vy = 0;
        if (e.t >= B.roarTime) { e.state = "think"; e.t = 0; e.cool = 0.5; }
        break;
      case "swipeWind":
        e.vx = e.vy = 0;
        if (e.t >= wind(e, B.swipe.windup)) {
          const a = Math.atan2(e.ay, e.ax);
          const arc = B.swipe.arc * Math.PI / 180;
          if (dist < B.swipe.range + p.r && Math.abs(angleDiff(Math.atan2(dy, dx), a)) < arc / 2) p.hurt(B.swipe.damage, e.x, e.y);
          Effects.swing(e, a, arc, B.swipe.range, "rgba(220, 240, 255, 0.6)");
          Sound.play("swing");
          recover(e, B.swipe.recover);
        }
        break;
      case "slamWind":
        e.vx = e.vy = 0;
        if (e.t >= wind(e, B.slam.windup)) {
          if (dist < B.slam.radius + p.r * 0.5) p.hurt(B.slam.damage, e.x, e.y);
          Effects.ring(e.x, e.y, B.slam.radius, "#e8f2ff", 0.35);
          Effects.ring(e.x, e.y, B.slam.radius * 0.6, "#ffffff", 0.25);
          Effects.sparks(e.x, e.y + 10, 16, "#e8f2ff");
          Game.shake = Math.max(Game.shake, 0.3);
          Sound.play("slam");
          recover(e, B.slam.recover);
        }
        break;
      case "icicleWind":
        e.vx = e.vy = 0;
        if (e.t >= wind(e, B.icicle.windup)) recover(e, B.icicle.recover);
        break;
      case "summonWind":
        e.vx = e.vy = 0;
        if (e.t >= wind(e, B.summon.windup)) {
          const n = Math.min(B.summon.count, B.summon.max - countWolves());
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const x = e.x + Math.cos(a) * 70, y = e.y + Math.sin(a) * 50;
            if (World.solidAt(x, y)) continue;
            const w = Enemies.spawn("wolf", x, y, e.arena);
            if (w) Effects.spirit(x, y);
          }
          lastSummon = Game.time;
          Sound.play("roar");
          recover(e, B.summon.recover);
        }
        break;
      case "chargeWind":
        e.vx = e.vy = 0;
        if (e.t >= wind(e, B.charge.windup)) { e.state = "charge"; e.t = 0; e.bumped = false; }
        break;
      case "charge":
        e.vx = e.ax * B.charge.speed; e.vy = e.ay * B.charge.speed;
        if (!e.hitDone && dist < e.r + p.r + 2) { e.hitDone = true; p.hurt(B.charge.damage, e.x, e.y); }
        if (e.bumped && e.t > 0.05) {
          e.state = "stun"; e.t = 0; e.vx = e.vy = 0;
          Game.shake = Math.max(Game.shake, 0.3);
          Effects.sparks(e.x + e.ax * 20, e.y + e.ay * 20, 12, "#e8f2ff");
          Sound.play("slam");
        } else if (e.t >= B.charge.time) recover(e, 0.6);
        break;
      case "stun":
        e.vx = e.vy = 0;
        if (e.t >= B.charge.stun) { e.state = "think"; e.t = 0; e.cool = 0.4; }
        break;
      case "recover":
        e.vx *= 0.8; e.vy *= 0.8;
        e.cool -= dt;
        if (e.cool <= 0) { e.state = "think"; e.t = 0; e.cool = rand(B.thinkTime[0], B.thinkTime[1]); }
        break;
    }
  }

  // 合図（地面に描く）：なぎ払いの扇、衝撃波の円、突進の通り道
  function mark(ctx, e, x, y, time) {
    const blink = 0.25 + 0.2 * Math.abs(Math.sin(time * 12));
    if (e.state === "swipeWind") {
      const a = Math.atan2(e.ay, e.ax), arc = B.swipe.arc * Math.PI / 180;
      const k = Math.min(1, e.t / wind(e, B.swipe.windup));
      ctx.fillStyle = `rgba(255, 40, 70, ${blink})`;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.arc(x, y, B.swipe.range, a - arc / 2, a + arc / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255, 40, 70, 0.3)";
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.arc(x, y, B.swipe.range * k, a - arc / 2, a + arc / 2); ctx.closePath(); ctx.fill();
    } else if (e.state === "slamWind") {
      const k = Math.min(1, e.t / wind(e, B.slam.windup));
      ctx.fillStyle = `rgba(255, 40, 70, ${blink * 0.8})`;
      ctx.beginPath(); ctx.ellipse(x, y, B.slam.radius, B.slam.radius * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255, 120, 140, 0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y, B.slam.radius * k, B.slam.radius * 0.7 * k, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (e.state === "chargeWind") {
      const len = B.charge.speed * B.charge.time;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(e.ay, e.ax));
      ctx.fillStyle = `rgba(255, 40, 70, ${blink * 0.8})`;
      ctx.fillRect(0, -e.r, len, e.r * 2);
      ctx.restore();
    }
  }

  // 本体の上に描くもの：突進前に赤く光る・目を回す星
  function over(ctx, e, x, y, time) {
    if (e.state === "chargeWind" || (e.state === "roar")) {
      ctx.globalAlpha = e.state === "roar" ? 0.25 : 0.25 + 0.35 * Math.abs(Math.sin(time * 14));
      ctx.fillStyle = e.state === "roar" ? "#e8f2ff" : "#ff2040";
      ctx.beginPath(); ctx.arc(x, y - 4, e.r + 8, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (e.state === "stun") {
      ctx.fillStyle = "#ffe68a";
      for (let i = 0; i < 4; i++) {
        const a = time * 6 + i * 1.6;
        ctx.fillRect(Math.round(x + Math.cos(a) * 18), Math.round(y - e.r - 10 + Math.sin(a) * 4), 3, 3);
      }
    }
  }

  Enemies.register("polarBear", behavior, mark, over);

  return {
    spawn(x, y, arena) {
      current = Enemies.spawn("polarBear", x, y, arena);
      lastSummon = Game.time;
      return current;
    },
    current: () => (current && current.active && !current.sleeping ? current : null),
    reset() { current = null; },
  };
})();
