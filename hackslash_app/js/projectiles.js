// ============================================================
// 飛んでいく弾（クマ：銃の弾・光の槍、敵：カラスの羽・カエルの毒の泡）
// ============================================================

const Projectiles = (() => {
  let pool = null;
  const near = [];

  function init() {
    pool = makePool(240, () => ({
      kind: "", x: 0, y: 0, vx: 0, vy: 0, r: 3, life: 0,
      damage: 0, knockback: 0, pierce: 0, effect: null, color: "#fff",
      hits: [], throughWalls: false, enemy: false,
      sx: 0, sy: 0, tx: 0, ty: 0, flight: 0, t: 0, z: 0, pool: null,
    }));
  }

  // クマが撃つ弾
  function fire(kind, x, y, angle, speed, distance, opts) {
    const b = pool.get();
    if (!b) return null;
    b.kind = kind;
    b.x = x; b.y = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.life = distance / speed;
    b.r = opts.r ?? 3;
    b.damage = opts.damage;
    b.knockback = opts.knockback ?? 0;
    b.pierce = opts.pierce ?? 0;          // 貫通できる敵の数（0 なら最初の敵で消える）
    b.effect = opts.effect ?? null;
    b.color = opts.color ?? "#fff";
    b.throughWalls = !!opts.throughWalls;
    b.enemy = false;
    b.hits.length = 0;
    return b;
  }

  // 敵が飛ばすもの（クマに当たる）
  function fireEnemy(kind, x, y, angle, speed, distance, opts) {
    const b = fire(kind, x, y, angle, speed, distance, Object.assign({ throughWalls: true }, opts));
    if (b) b.enemy = true;
    return b;
  }

  // カエルの毒の泡：山なりに飛び、(tx, ty) に落ちて毒沼になる。落ちる場所には印が出る
  function fireBubble(x, y, tx, ty, flight, opts) {
    const b = pool.get();
    if (!b) return null;
    b.kind = "bubble"; b.enemy = true;
    b.x = b.sx = x; b.y = b.sy = y; b.tx = tx; b.ty = ty;
    b.flight = flight; b.t = 0; b.z = 0; b.life = flight + 1;
    b.vx = b.vy = 0; b.r = 4;
    b.damage = opts.damage; b.pool = opts;
    return b;
  }

  function update(dt, p) {
    for (const b of pool.items) {
      if (!b.active) continue;
      if (b.kind === "bubble") {
        b.t += dt;
        const k = Math.min(1, b.t / b.flight);
        b.x = b.sx + (b.tx - b.sx) * k;
        b.y = b.sy + (b.ty - b.sy) * k;
        b.z = Math.sin(Math.PI * k) * 40;
        if (k >= 1) {
          Hazards.poison(b.tx, b.ty, b.pool.poolRadius, b.pool.poolTime, b.damage);
          Effects.sparks(b.tx, b.ty, 6, "#9be26a");
          b.active = false;
        }
        continue;
      }
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0 || (!b.throughWalls && World.solidAt(b.x, b.y))) {
        if (b.life > 0) Effects.sparks(b.x, b.y, 3, b.color);
        b.active = false;
        continue;
      }
      // 敵の弾：クマに当たったか
      if (b.enemy) {
        if (!p.down && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + b.r) ** 2) {
          p.hurt(b.damage, b.x - b.vx * 0.1, b.y - b.vy * 0.1);
          b.active = false;
        }
        continue;
      }
      // 敵に当たったか
      Grid.query(b.x, b.y, b.r + 32, near);
      for (const e of near) {
        if (!e.active || e.sleeping || b.hits.includes(e.id)) continue;
        const rr = e.r + b.r;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 > rr * rr) continue;
        const sp = Math.hypot(b.vx, b.vy) || 1;
        Weapons.hit(e, b.damage, b.vx / sp, b.vy / sp, b.knockback, b.effect);
        b.hits.push(e.id);
        if (b.hits.length > b.pierce) { b.active = false; break; }
      }
    }
  }

  function draw(ctx, cam) {
    for (const b of pool.items) {
      if (!b.active) continue;
      const x = Math.round(b.x - cam.x), y = Math.round(b.y - cam.y);
      if (b.kind === "bubble") {
        // 落ちる場所の印と、山なりに飛ぶ泡
        const tx = Math.round(b.tx - cam.x), ty = Math.round(b.ty - cam.y);
        ctx.strokeStyle = "rgba(150, 230, 90, 0.7)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(tx, ty, b.pool.poolRadius, b.pool.poolRadius * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
        ctx.beginPath(); ctx.ellipse(x, y, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(150, 230, 90, 0.85)";
        ctx.beginPath(); ctx.arc(x, y - b.z, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e6ffd0";
        ctx.fillRect(x - 2, y - b.z - 3, 2, 2);
      } else if (b.kind === "feather") {
        // カラスの羽：黒い羽と赤い光
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const ux = b.vx / sp, uy = b.vy / sp;
        ctx.strokeStyle = "rgba(255, 50, 80, 0.4)";
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x - ux * 7, y - 8 - uy * 7); ctx.lineTo(x + ux * 5, y - 8 + uy * 5); ctx.stroke();
        ctx.strokeStyle = "#1a1626";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x - ux * 6, y - 8 - uy * 6); ctx.lineTo(x + ux * 5, y - 8 + uy * 5); ctx.stroke();
      } else if (b.kind === "lightSpear") {
        // 光の槍：進む向きに長い金色の光
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const ux = b.vx / sp, uy = b.vy / sp;
        ctx.strokeStyle = "rgba(255, 220, 90, 0.35)";
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(x - ux * 30, y - uy * 30); ctx.lineTo(x + ux * 8, y + uy * 8); ctx.stroke();
        ctx.strokeStyle = "#fff4c2";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - ux * 26, y - uy * 26); ctx.lineTo(x + ux * 10, y + uy * 10); ctx.stroke();
      } else {
        // 弾：光る丸
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(x, y, b.r + 3, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }

  return {
    init, fire, fireEnemy, fireBubble, update, draw,
    clear() { pool.clear(); },
  };
})();
