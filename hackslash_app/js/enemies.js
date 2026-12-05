// ============================================================
// 敵
// ============================================================
// 敵は state（今していること）と t（その状態になってからの時間）で動く。
// 攻撃の前には必ず合図を出す（「！」・落ちる場所の影・雪の盛り上がり）。
// 体力が 0 になると死なずに眠る（sleeping）：黒い霊が抜け、元の色に戻って Zz と眠り、消える。
//
// 空を飛ぶ敵（flying）は木の上も通れる。alt は空中の高さ（描くときに上にずらす）。
// 雪に潜っているオコジョ（hidden）は攻撃が当たらない。

const Enemies = (() => {
  let pool = null;
  let awake = 0;
  const near = [];
  let frozenTypes = [];

  function init() {
    pool = makePool(CONFIG.maxEnemies + 40, () => ({}));
  }

  // ステージごとの設定（ステージ 3 は凍った色違いにする）
  function setStage(stage) { frozenTypes = stage.frozen || []; }

  const FIRST_STATE = { wolf: "chase", crow: "fly", owl: "circle", boar: "chase", frog: "hop", stoat: "burrow", polarBear: "think" };

  function spawn(type, x, y, arena = -1) {
    if (awake >= CONFIG.maxEnemies) return null;
    const d = ENEMIES[type] || (type === "polarBear" ? BOSS : null);
    if (!d) return null;
    const e = pool.get();
    if (!e) return null;
    const fz = frozenTypes.includes(type);
    e.type = type; e.def = d; e.frozen = fz;
    e.x = x; e.y = y; e.r = d.radius;
    e.hp = e.maxHp = Math.round(d.hp * (fz ? FROZEN.hp : 1));
    e.speed = d.speed * (fz ? FROZEN.speed : 1);
    e.damage = Math.round(d.damage * (fz ? FROZEN.damage : 1));
    e.exp = d.exp * (fz ? FROZEN.exp : 1);
    e.flying = !!d.flying;
    e.alt = type === "owl" ? 28 : type === "crow" ? 16 : 0;
    e.hidden = type === "stoat";
    e.arena = arena;
    e.state = FIRST_STATE[type] || "chase"; e.t = 0;
    e.cool = rand(0.3, 1.2);
    e.shoot = rand(0.8, 2);
    e.vx = 0; e.vy = 0; e.kx = 0; e.ky = 0;
    e.ax = 0; e.ay = 0; e.tx = x; e.ty = y; e.sx = x; e.sy = y;
    e.hitDone = false; e.bumped = false;
    e.flash = 0; e.flip = false;
    e.sleeping = false; e.sleepT = 0;
    e.slowT = 0; e.slow = 1;
    e.offset = rand(-0.9, 0.9);
    e.angle = Math.random() * Math.PI * 2;
    e.walkT = Math.random() * 6;
    e.inv = 0; e.phase = 1;
    awake++;
    return e;
  }

  function toPlayer(e, p) {
    const dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    return { dx, dy, dist };
  }
  function moveToward(e, x, y, speed) {
    const dx = x - e.x, dy = y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx = dx / d * speed; e.vy = dy / d * speed;
  }

  // ---------- 動き方（種類ごと） ----------
  const BEHAVIOR = {
    // オオカミ：群れで回りこみ、構えてから飛びかかる
    wolf(e, d, dt, p) {
      const { dx, dy, dist } = toPlayer(e, p);
      switch (e.state) {
        case "chase": {
          const spread = dist > 70 ? e.offset * 0.7 : 0;
          const a = Math.atan2(dy, dx) + spread;
          e.vx = Math.cos(a) * e.speed; e.vy = Math.sin(a) * e.speed;
          e.cool -= dt;
          if (dist < d.biteRange + p.r && e.cool <= 0) {
            e.state = "windup"; e.t = 0;
            e.ax = dx / dist; e.ay = dy / dist; // 飛びかかる向きは構えた瞬間に決まる（よけられる）
          }
          break;
        }
        case "windup":
          e.vx = -e.ax * 15; e.vy = -e.ay * 15;
          if (e.t >= d.windup) { e.state = "lunge"; e.t = 0; e.hitDone = false; Sound.play("wolf_attack"); }
          break;
        case "lunge":
          e.vx = e.ax * d.lungeSpeed; e.vy = e.ay * d.lungeSpeed;
          if (!e.hitDone && dist < e.r + p.r + 2) { e.hitDone = true; p.hurt(e.damage, e.x, e.y); }
          if (e.t >= d.lungeTime) { e.state = "recover"; e.t = 0; }
          break;
        case "recover":
          e.vx *= 0.8; e.vy *= 0.8;
          if (e.t >= d.recover) { e.state = "chase"; e.t = 0; e.cool = 0.2; }
          break;
      }
    },

    // カラス：距離をとりながら横に回り、構えてから羽を飛ばす
    crow(e, d, dt, p) {
      const { dx, dy, dist } = toPlayer(e, p);
      const ux = dx / dist, uy = dy / dist;
      switch (e.state) {
        case "fly": {
          let f = 0;
          if (dist > d.keepDistance + 30) f = 1;
          else if (dist < d.keepDistance - 30) f = -1;
          const side = e.offset > 0 ? 1 : -1;
          e.vx = (ux * f + -uy * side * 0.6) * e.speed;
          e.vy = (uy * f + ux * side * 0.6) * e.speed;
          e.shoot -= dt;
          if (e.shoot <= 0 && dist < 280) { e.state = "windup"; e.t = 0; }
          break;
        }
        case "windup":
          e.vx *= 0.85; e.vy *= 0.85;
          if (e.t >= d.windup) {
            Projectiles.fireEnemy("feather", e.x, e.y, Math.atan2(dy, dx), d.featherSpeed, 330, { damage: e.damage, r: 4 });
            Sound.play("feather");
            e.state = "fly"; e.t = 0;
            e.shoot = d.shootEvery + rand(-0.4, 0.4);
            if (Math.random() < 0.3) e.offset = -e.offset; // ときどき回る向きを変える
          }
          break;
      }
    },

    // フクロウ：旋回 → 影を出す → 急降下 → 地面で休む → 舞い上がる
    owl(e, d, dt, p) {
      switch (e.state) {
        case "circle": {
          e.angle += (e.speed / d.circleRadius) * dt;
          const tx = p.x + Math.cos(e.angle) * d.circleRadius;
          const ty = p.y + Math.sin(e.angle) * d.circleRadius * 0.7;
          moveToward(e, tx, ty, Math.min(e.speed * 2.2, Math.hypot(tx - e.x, ty - e.y) * 4));
          e.alt += (28 - e.alt) * Math.min(1, dt * 3);
          e.cool -= dt;
          if (e.cool <= 0) {
            e.state = "windup"; e.t = 0;
            e.tx = p.x; e.ty = p.y;   // 落ちる場所はこの瞬間のクマの位置（影が出る）
            e.sx = e.x; e.sy = e.y;
            Sound.play("owl");
          }
          break;
        }
        case "windup":
          e.vx *= 0.8; e.vy *= 0.8;
          if (e.t >= d.windup) { e.state = "dive"; e.t = 0; e.sx = e.x; e.sy = e.y; }
          break;
        case "dive": {
          const k = Math.min(1, e.t / d.diveTime);
          e.vx = 0; e.vy = 0;
          e.x = e.sx + (e.tx - e.sx) * k;
          e.y = e.sy + (e.ty - e.sy) * k;
          e.alt = 28 * (1 - k);
          if (k >= 1) {
            if (Math.hypot(p.x - e.tx, p.y - e.ty) < d.hitRadius + p.r) p.hurt(e.damage, e.tx, e.ty - 1);
            Effects.ring(e.tx, e.ty, d.hitRadius + 6, "#d9c8ff", 0.25);
            Effects.sparks(e.tx, e.ty, 6, "#8b7aa8");
            e.state = "ground"; e.t = 0;
          }
          break;
        }
        case "ground":
          e.vx = 0; e.vy = 0;
          if (e.t >= d.recover) { e.state = "circle"; e.t = 0; e.cool = d.diveEvery + rand(-0.5, 0.5); }
          break;
      }
    },

    // イノシシ：近づく → 溜める（「！」と土ぼこり）→ 一直線に突進 → 木にぶつかると目を回す
    boar(e, d, dt, p) {
      const { dx, dy, dist } = toPlayer(e, p);
      switch (e.state) {
        case "chase":
          e.vx = dx / dist * e.speed; e.vy = dy / dist * e.speed;
          e.cool -= dt;
          if (dist < d.chargeRange && e.cool <= 0) {
            e.state = "windup"; e.t = 0;
            e.ax = dx / dist; e.ay = dy / dist;
            Sound.play("boar");
          }
          break;
        case "windup":
          e.vx = 0; e.vy = 0;
          if (Math.random() < dt * 20) Effects.sparks(e.x - e.ax * 10, e.y + 8, 1, "#7a6a55");
          if (e.t >= d.windup) { e.state = "charge"; e.t = 0; e.hitDone = false; e.bumped = false; }
          break;
        case "charge":
          e.vx = e.ax * d.chargeSpeed; e.vy = e.ay * d.chargeSpeed;
          if (!e.hitDone && dist < e.r + p.r + 2) { e.hitDone = true; p.hurt(e.damage, e.x, e.y); }
          if (e.bumped && e.t > 0.05) {
            e.state = "stun"; e.t = 0; e.vx = e.vy = 0;
            Game.shake = Math.max(Game.shake, 0.12);
            Effects.sparks(e.x + e.ax * 12, e.y + e.ay * 12, 8, "#c9b48a");
            Sound.play("hit");
          } else if (e.t >= d.chargeTime) { e.state = "recover"; e.t = 0; }
          break;
        case "stun":
          e.vx = 0; e.vy = 0;
          if (e.t >= d.stun) { e.state = "chase"; e.t = 0; e.cool = 1.2; }
          break;
        case "recover":
          e.vx *= 0.85; e.vy *= 0.85;
          if (e.t >= d.recover) { e.state = "chase"; e.t = 0; e.cool = 1.2; }
          break;
      }
    },

    // カエル：跳ねて近づく → ふくらむ（「！」）→ 毒の泡を吐く（落ちた所に毒沼）
    frog(e, d, dt, p) {
      const { dx, dy, dist } = toPlayer(e, p);
      switch (e.state) {
        case "hop": {
          e.cool -= dt;
          e.shoot -= dt;
          if (e.t < d.hopTime) {
            e.alt = Math.sin(Math.PI * e.t / d.hopTime) * 7;
          } else {
            e.alt = 0; e.vx = 0; e.vy = 0;
            if (e.shoot <= 0 && dist < d.spitRange) { e.state = "windup"; e.t = 0; break; }
            if (e.cool <= 0) {
              // 次の跳ね：クマの方へ（遠いときは少しずらして）
              const a = Math.atan2(dy, dx) + (dist > 90 ? e.offset * 0.6 : rand(-1.2, 1.2));
              e.vx = Math.cos(a) * e.speed; e.vy = Math.sin(a) * e.speed;
              e.t = 0; e.cool = d.hopEvery;
            }
          }
          break;
        }
        case "windup":
          e.vx = 0; e.vy = 0; e.alt = 0;
          if (e.t >= d.windup) {
            Projectiles.fireBubble(e.x, e.y, p.x, p.y, d.bubbleTime, { damage: e.damage, poolRadius: d.poolRadius, poolTime: d.poolTime });
            Sound.play("bubble");
            e.state = "hop"; e.t = d.hopTime; e.shoot = d.spitEvery + rand(-0.5, 0.5); e.cool = 0.4;
          }
          break;
      }
    },

    // オコジョ：雪に潜って近づく → 足元の雪が盛り上がる → 飛び出す → しばらく地上を走る → また潜る
    stoat(e, d, dt, p) {
      const { dx, dy, dist } = toPlayer(e, p);
      switch (e.state) {
        case "burrow":
          e.hidden = true;
          moveToward(e, p.x, p.y, e.speed);
          if (Math.random() < dt * 12) Effects.sparks(e.x, e.y + 4, 1, "#e8f2ff");
          if (dist < 26 || (e.t > 5 && dist < 90)) {
            e.state = "mound"; e.t = 0;
            e.tx = p.x; e.ty = p.y; // 飛び出す場所はこの瞬間のクマの位置
            e.x = e.tx; e.y = e.ty;
            Sound.play("mound");
          }
          break;
        case "mound":
          e.vx = 0; e.vy = 0;
          if (e.t >= d.windup) {
            e.hidden = false;
            if (Math.hypot(p.x - e.tx, p.y - e.ty) < d.popRadius + p.r) p.hurt(e.damage, e.tx, e.ty + 1);
            Effects.sparks(e.x, e.y, 12, "#f2f7ff");
            Effects.ring(e.x, e.y, d.popRadius, "#e8f2ff", 0.25);
            e.state = "surface"; e.t = 0;
            e.angle = Math.atan2(-dy, -dx) + rand(-1, 1); // クマから離れる向きに走る
          }
          break;
        case "surface":
          e.hidden = false;
          e.vx = Math.cos(e.angle) * d.surfaceSpeed; e.vy = Math.sin(e.angle) * d.surfaceSpeed;
          if (e.bumped) e.angle += Math.PI / 2;
          if (e.t >= d.surfaceTime) {
            e.state = "burrow"; e.t = 0;
            Effects.sparks(e.x, e.y, 8, "#e8f2ff");
          }
          break;
      }
    },
  };

  // ほかのファイル（boss.js）から動き方と合図の描き方を足す
  const MARK = {}, OVER = {};
  function register(type, behavior, mark, over) {
    BEHAVIOR[type] = behavior;
    if (mark) MARK[type] = mark;
    if (over) OVER[type] = over;
  }

  // ダメージを与える。倒したら true を返す
  function damage(e, amount, kx, ky) {
    if (!e.active || e.sleeping || e.hidden) return false;
    if (e.inv > 0) { Effects.sparks(e.x, e.y, 2, "#9fb4d0"); return false; } // ボスがほえている間は効かない
    e.hp -= amount;
    e.flash = 0.1;
    Effects.number(e.x, e.y - e.r - e.alt, amount);
    Sound.play("hit");
    const heavy = e.def.heavy || 1;
    if (e.hp > 0) {
      e.kx += kx * heavy; e.ky += ky * heavy;
      Effects.sparks(e.x, e.y - e.alt, 4, "#dfe8ff");
      return false;
    }
    // 倒した：大きく吹き飛ばし、光の輪と火花をはじけさせる
    e.kx += kx * CONFIG.killKnockback * heavy; e.ky += ky * CONFIG.killKnockback * heavy;
    Effects.burst(e.x, e.y - e.alt);
    fallAsleep(e);
    if (e.def.boss) { Game.onBossDefeated(e); return true; }
    Exp.drop(e.x, e.y, e.exp);
    if (Math.random() < e.def.weaponDrop) Items.dropRandom(e.x, e.y);
    return true;
  }

  // 凍らせる：しばらく動きが遅くなる
  function chill(e, slow, time) {
    if (!e.active || e.sleeping) return;
    e.slow = e.def.boss ? Math.max(slow, 0.8) : slow; // ボスはあまり遅くならない
    e.slowT = time;
  }

  function fallAsleep(e) {
    e.sleeping = true;
    e.sleepT = 0;
    e.state = "sleep";
    e.vx = e.vy = 0;
    awake--;
    Effects.spirit(e.x, e.y - 4 - e.alt);
    if (e.def.boss) for (let i = 0; i < 4; i++) Effects.spirit(e.x + rand(-20, 20), e.y + rand(-20, 10));
    Sound.play("sleep");
  }

  // 全部の敵を眠らせる（ボスを倒して呪いがとけたとき）
  function sleepAll() {
    for (const e of pool.items) {
      if (!e.active || e.sleeping) continue;
      e.hidden = false;
      fallAsleep(e);
      e.sleepT = -2; // 少し長く眠っている姿を見せる
    }
  }

  // 浄化の魔法：画面の中の起きている敵をまとめて眠らせる（ボスにはダメージだけ）
  function purifyInView(cam, vw, vh, bossDamage) {
    for (const e of pool.items) {
      if (!e.active || e.sleeping) continue;
      const x = e.x - cam.x, y = e.y - cam.y;
      if (x < -e.r || y < -e.r || x > vw + e.r || y > vh + e.r) continue;
      e.hidden = false; // 雪に潜っているオコジョも
      damage(e, e.def.boss ? bossDamage : Math.max(1, Math.ceil(e.hp)), 0, -60);
    }
  }

  function update(dt, p) {
    // マス目に入れ直す（起きていて、地上にいる敵だけ）
    Grid.clear();
    for (const e of pool.items) if (e.active && !e.sleeping && !e.hidden) Grid.insert(e);
    const W = World.width, H = World.height;

    for (const e of pool.items) {
      if (!e.active) continue;
      if (e.sleeping) {
        e.sleepT += dt;
        e.alt = Math.max(0, e.alt - dt * 80); // 飛んでいた敵は地面に落ちる
        e.kx *= 0.9; e.ky *= 0.9;
        if (e.flying) { e.x = clamp(e.x + e.kx * dt, 16, W - 16); e.y = clamp(e.y + e.ky * dt, 16, H - 16); }
        else World.move(e, e.kx * dt, e.ky * dt);
        if (e.sleepT >= SLEEP_TIME && !e.def.boss) e.active = false; // ボスは眠ったまま残る
        continue;
      }
      // 凍っている間は、動きも構えの時間もゆっくりになる
      let sm = 1;
      if (e.slowT > 0) { e.slowT -= dt; sm = e.slow; }
      e.t += dt * sm;
      if (e.flash > 0) e.flash -= dt;
      if (!p.down) BEHAVIOR[e.type](e, e.def, dt * sm, p);
      else { e.vx *= 0.9; e.vy *= 0.9; }

      // となりの敵と重ならないように押し合う（壁にめりこまないよう、移動といっしょに動かす）
      let sx = 0, sy = 0;
      if (!e.hidden) {
        Grid.query(e.x, e.y, e.r + 24, near);
        for (const o of near) {
          if (o === e || o.flying !== e.flying) continue;
          const dx = e.x - o.x, dy = e.y - o.y;
          const min = e.r + o.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          if (d2 === 0) { sx += rand(-1, 1); continue; }
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          sx += dx / d * push; sy += dy / d * push;
        }
        // クマとも重ならない（敵の方がよける。空を飛んでいる敵は上を通る）
        if (!e.flying) {
          const dx = e.x - p.x, dy = e.y - p.y;
          const min = e.r + p.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < min * min && d2 > 0) {
            const d = Math.sqrt(d2);
            sx += dx / d * (min - d); sy += dy / d * (min - d);
          }
        }
        sx = clamp(sx, -8, 8); sy = clamp(sy, -8, 8);
      }

      const mx = (e.vx * sm + e.kx) * dt + sx, my = (e.vy * sm + e.ky) * dt + sy;
      if (e.flying || e.hidden) {
        e.x = clamp(e.x + mx, 16, W - 16);
        e.y = clamp(e.y + my, 16, H - 16);
        e.bumped = false;
      } else {
        e.bumped = World.move(e, mx, my);
      }
      e.kx *= 0.85; e.ky *= 0.85;
      if (Math.abs(e.vx) > 5) e.flip = e.vx < 0;
      else if (e.state === "windup") e.flip = p.x < e.x;
      e.walkT += dt * 10;
    }
  }

  // ---------- 描画 ----------
  function drawMarkers(ctx, e, x, y, time) {
    const d = e.def;
    if (MARK[e.type]) { MARK[e.type](ctx, e, x, y, time); return; }
    // フクロウ：落ちる場所の影（だんだん濃く、大きく）
    if (e.type === "owl" && (e.state === "windup" || e.state === "dive")) {
      const k = e.state === "windup" ? e.t / d.windup : 1;
      const tx = Math.round(e.tx - (e.x - x)), ty = Math.round(e.ty - (e.y - y));
      ctx.fillStyle = `rgba(0, 0, 0, ${0.25 + k * 0.35})`;
      ctx.beginPath(); ctx.ellipse(tx, ty, d.hitRadius * (0.5 + k * 0.5), d.hitRadius * 0.45 * (0.5 + k * 0.5), 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255, 60, 80, ${0.4 + 0.4 * Math.abs(Math.sin(time * 14))})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(tx, ty, d.hitRadius, d.hitRadius * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // オコジョ：潜っているときは雪のすじ、飛び出す前は盛り上がる雪
    if (e.type === "stoat" && e.hidden) {
      if (e.state === "mound") {
        const k = Math.min(1, e.t / d.windup);
        const shake = (Math.floor(time * 30) % 2) * 2 - 1;
        ctx.fillStyle = "rgba(255, 60, 80, 0.35)";
        ctx.beginPath(); ctx.ellipse(x, y + 2, d.popRadius, d.popRadius * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#eef4ff";
        ctx.beginPath(); ctx.ellipse(x + shake, y, 6 + k * 8, 3 + k * 5, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#b9c8dd";
        ctx.fillRect(x - 3 + shake, y - 1, 6, 1);
      } else {
        ctx.fillStyle = "rgba(235, 243, 255, 0.8)";
        ctx.beginPath(); ctx.ellipse(x, y + 2, 5, 2.5, 0, Math.PI, 0); ctx.fill();
      }
    }
  }

  function drawEnemy(ctx, e, x, y, time) {
    // 影（空にいるほど小さく薄く）
    const sh = 1 - Math.min(0.5, e.alt / 60);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * sh})`;
    ctx.beginPath(); ctx.ellipse(x, y + e.r * 0.9, e.r * sh, e.r * 0.4 * sh, 0, 0, Math.PI * 2); ctx.fill();

    const yy = y - Math.round(e.alt);
    if (e.sleeping) {
      const fade = e.def.boss ? 1 : Math.min(1, (SLEEP_TIME - e.sleepT) / 0.8);
      ctx.globalAlpha = fade;
      const img = Assets.sprite(e.type, "sleep", e.flip);
      ctx.drawImage(img, x - img.width / 2, yy - img.height / 2 + 2);
      ctx.fillStyle = "#cfd6ff";
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "left";
      const zy = (e.sleepT * 8) % 10;
      ctx.fillText("z", x + 6, yy - 10 - zy);
      ctx.fillText("Z", x + 10, yy - 16 - zy);
      ctx.globalAlpha = 1;
      return;
    }

    const variant = e.flash > 0 ? "flash" : e.slowT > 0 ? "chill" : e.frozen ? "frozen" : "normal";
    const img = Assets.sprite(e.type, variant, e.flip);
    let ox = 0, bob = 0, scale = 1;
    if (e.state === "windup") ox = (Math.floor(e.t * 30) % 2) * 2 - 1; // 構え：ぶるぶる
    else if (e.flying) bob = Math.sin(e.walkT * 0.8) * 2;
    else if (e.state === "chase" || e.state === "surface") bob = Math.abs(Math.sin(e.walkT)) * 1.5;
    if (e.type === "frog" && e.state === "windup") scale = 1 + Math.min(0.3, e.t / e.def.windup * 0.3);
    const w = img.width * scale, h = img.height * scale;
    ctx.drawImage(img, Math.round(x - w / 2 + ox), Math.round(yy - h / 2 - 2 - bob), w, h);
    if (OVER[e.type]) OVER[e.type](ctx, e, x, yy, time);
    // イノシシの溜め：赤く光る
    if (e.type === "boar" && e.state === "windup" && Math.floor(e.t * 10) % 2 === 0) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#ff3048";
      ctx.beginPath(); ctx.arc(x, yy - 2, e.r + 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // 目を回している：星
    if (e.state === "stun") {
      ctx.fillStyle = "#ffe68a";
      for (let i = 0; i < 3; i++) {
        const a = time * 6 + i * 2.1;
        ctx.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(yy - e.r - 6 + Math.sin(a) * 3), 2, 2);
      }
    }
    // 合図：構えている間は頭の上に「！」（フクロウは影、オコジョは雪の盛り上がりが合図）
    if (e.state === "windup") {
      ctx.fillStyle = "#ff4d5e";
      ctx.fillRect(x - 1, yy - e.r - 16, 3, 7);
      ctx.fillRect(x - 1, yy - e.r - 7, 3, 2);
    }
    if (e.hp < e.maxHp && !e.def.boss) { // ボスの体力は画面上部に出す
      ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
      ctx.fillRect(x - 9, y + e.r + 3, 18, 3);
      ctx.fillStyle = "#e0566b";
      ctx.fillRect(x - 9, y + e.r + 3, Math.ceil(18 * Math.max(0, e.hp) / e.maxHp), 3);
    }
  }

  function draw(ctx, cam, vw, vh, time) {
    // 0：地面の合図 → 1：眠っている敵 → 2：地上の敵 → 3：空の敵
    for (let pass = 0; pass < 4; pass++) {
      for (const e of pool.items) {
        if (!e.active) continue;
        const x = Math.round(e.x - cam.x), y = Math.round(e.y - cam.y);
        if (x < -60 || y < -60 || x > vw + 60 || y > vh + 60) {
          // フクロウの影・ボスの攻撃の範囲は、本体が画面の外でも出す
          if (!(pass === 0 && (e.type === "owl" || e.def.boss))) continue;
        }
        if (pass === 0) { drawMarkers(ctx, e, x, y, time); continue; }
        if (e.hidden) continue;
        if (pass === 1 && !e.sleeping) continue;
        if (pass === 2 && (e.sleeping || e.flying)) continue;
        if (pass === 3 && (e.sleeping || !e.flying)) continue;
        drawEnemy(ctx, e, x, y, time);
      }
    }
  }

  // いちばん近い起きている敵（潜っている敵は除く）
  function nearest(x, y, maxDist) {
    let best = null, bd = maxDist * maxDist;
    Grid.query(x, y, maxDist + 32, near);
    for (const e of near) {
      if (!e.active || e.sleeping || e.hidden) continue;
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bd) { bd = d2; best = e; }
    }
    return best;
  }

  // 広場の敵がまだ何体起きているか
  function arenaCount(i) {
    let n = 0;
    for (const e of pool.items) if (e.active && !e.sleeping && e.arena === i) n++;
    return n;
  }

  return {
    init, setStage, spawn, update, draw, damage, chill, nearest, purifyInView, arenaCount, register, sleepAll,
    awakeCount: () => awake,
    clear() { pool.clear(); awake = 0; Grid.clear(); },
  };
})();
