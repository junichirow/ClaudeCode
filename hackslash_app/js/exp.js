// ============================================================
// 経験値の玉とレベル
// ============================================================
// 倒した敵が経験値の玉を落とす。近づくと吸い寄せられ、触れると経験値になる。
// 経験値がたまるとレベルアップし、main.js がスキルを選ぶ画面を出す。

const Exp = (() => {
  let pool = null;
  const state = { level: 1, exp: 0, pending: 0 }; // pending：まだ選んでいないレベルアップの数

  function init() {
    pool = makePool(300, () => ({ x: 0, y: 0, vx: 0, vy: 0, value: 0, t: 0, pulling: false }));
  }

  function need(level = state.level) {
    return LEVEL_UP.first + (level - 1) * LEVEL_UP.step;
  }

  // 玉を落とす（大きな経験値はいくつかに分ける）
  function drop(x, y, value) {
    const n = Math.min(4, Math.max(1, Math.ceil(value / 5)));
    for (let i = 0; i < n; i++) {
      const o = pool.get();
      if (!o) { gain(value / n); continue; } // 入れ物がいっぱいなら、そのまま経験値にする
      const a = Math.random() * Math.PI * 2, s = rand(30, 70);
      o.x = x; o.y = y; o.vx = Math.cos(a) * s; o.vy = Math.sin(a) * s;
      o.value = value / n; o.t = 0; o.pulling = false;
    }
  }

  function gain(v) {
    state.exp += v;
    while (state.exp >= need()) {
      state.exp -= need();
      state.level++;
      state.pending++;
    }
  }

  function update(dt, p) {
    const mr2 = LEVEL_UP.magnetRange ** 2;
    let got = false;
    for (const o of pool.items) {
      if (!o.active) continue;
      o.t += dt;
      if (o.t > LEVEL_UP.orbLife) { o.active = false; continue; }
      const dx = p.x - o.x, dy = p.y - o.y;
      const d2 = dx * dx + dy * dy;
      if (!p.down && (o.pulling || d2 < mr2)) {
        // 一度吸い寄せられ始めたら、だんだん速くなってクマに届く
        o.pulling = true;
        const d = Math.sqrt(d2) || 1;
        const sp = 120 + o.t * 60;
        o.vx = dx / d * sp; o.vy = dy / d * sp;
      } else {
        o.vx *= 0.9; o.vy *= 0.9;
      }
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (d2 < (p.r + 4) ** 2) { o.active = false; gain(o.value); got = true; }
    }
    if (got) Sound.play("exp");
  }

  function draw(ctx, cam, vw, vh, time) {
    for (const o of pool.items) {
      if (!o.active) continue;
      const x = Math.round(o.x - cam.x), y = Math.round(o.y - cam.y);
      if (x < -10 || y < -10 || x > vw + 10 || y > vh + 10) continue;
      // 消える前は点滅
      if (o.t > LEVEL_UP.orbLife - 3 && Math.floor(o.t * 8) % 2) continue;
      const bob = Math.round(Math.sin(time * 5 + o.x) * 1.5);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#7fe0ff";
      ctx.fillRect(x - 4, y - 4 + bob, 8, 8);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#c8f4ff";
      ctx.beginPath();
      ctx.moveTo(x, y - 4 + bob); ctx.lineTo(x + 3, y + bob); ctx.lineTo(x, y + 4 + bob); ctx.lineTo(x - 3, y + bob);
      ctx.closePath(); ctx.fill();
    }
  }

  return {
    init, drop, gain, update, draw, need, state,
    clear() { pool.clear(); },
    // レベルアップを 1 つ受け取る（選ぶ画面を出すため）
    takePending() { if (state.pending > 0) { state.pending--; return true; } return false; },
    save() { return { level: state.level, exp: state.exp }; },
    load(s) { state.level = s.level; state.exp = s.exp; state.pending = 0; },
  };
})();
