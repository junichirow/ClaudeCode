// ============================================================
// 地面の危ないもの（カエルの毒沼、ボスのつらら）
// ============================================================

const Hazards = (() => {
  const list = [];
  const icicles = [];
  const MAX = 30;

  // つらら：delay 秒のあいだ影が出て、そのあと落ちてくる
  function icicle(x, y, r, delay, damage) {
    icicles.push({ x, y, r, t: 0, delay, damage, done: false, after: 0 });
  }

  function poison(x, y, r, time, damage) {
    if (list.length >= MAX) list.shift();
    list.push({ x, y, r, life: time, max: time, damage, seed: Math.random() * 6 });
  }

  function update(dt, p) {
    for (let i = icicles.length - 1; i >= 0; i--) {
      const c = icicles[i];
      c.t += dt;
      if (!c.done && c.t >= c.delay) {
        c.done = true;
        if (Math.hypot(p.x - c.x, (p.y - c.y) / 0.7) < c.r + p.r * 0.5) p.hurt(c.damage, c.x, c.y);
        Effects.sparks(c.x, c.y, 8, "#dff4ff");
        Effects.ring(c.x, c.y, c.r, "#dff4ff", 0.2);
        Sound.play("icicle");
      }
      if (c.done && (c.after += dt) > 0.5) icicles.splice(i, 1);
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      h.life -= dt;
      if (h.life <= 0) { list.splice(i, 1); continue; }
      // 踏むとダメージ（毒沼の外へ少し押し出される）
      const dx = (p.x - h.x) / h.r, dy = (p.y - h.y) / (h.r * 0.6);
      if (dx * dx + dy * dy < 1) p.hurt(h.damage, h.x, h.y, 0.4);
    }
  }

  function draw(ctx, cam, time) {
    for (const c of icicles) {
      const x = Math.round(c.x - cam.x), y = Math.round(c.y - cam.y);
      if (!c.done) {
        // 影：だんだん濃く大きく。赤いふちで「ここに落ちる」
        const k = Math.min(1, c.t / c.delay);
        ctx.fillStyle = `rgba(0, 0, 0, ${0.2 + k * 0.35})`;
        ctx.beginPath(); ctx.ellipse(x, y, c.r * (0.4 + k * 0.6), c.r * 0.7 * (0.4 + k * 0.6), 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(255, 60, 80, ${0.5 + 0.4 * Math.abs(Math.sin(time * 12))})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(x, y, c.r, c.r * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
        // 落ちる直前：上から氷が見える
        const left = c.delay - c.t;
        if (left < 0.3) {
          const fy = y - left / 0.3 * 140;
          ctx.fillStyle = "#dff4ff";
          ctx.beginPath(); ctx.moveTo(x - 5, fy - 22); ctx.lineTo(x + 5, fy - 22); ctx.lineTo(x, fy); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#9fcfff";
          ctx.fillRect(x - 1, fy - 20, 2, 14);
        }
      } else {
        // 刺さった氷（すぐ消える）
        ctx.globalAlpha = Math.max(0, 1 - c.after * 2);
        ctx.fillStyle = "#dff4ff";
        ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x, y - 16); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    for (const h of list) {
      const x = Math.round(h.x - cam.x), y = Math.round(h.y - cam.y);
      const fade = Math.min(1, h.life / 0.8);
      ctx.globalAlpha = 0.55 * fade;
      ctx.fillStyle = "#4f8a2a";
      ctx.beginPath(); ctx.ellipse(x, y, h.r, h.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.5 * fade;
      ctx.fillStyle = "#8fd14f";
      ctx.beginPath(); ctx.ellipse(x, y, h.r * 0.7, h.r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      // ぷくぷく
      ctx.globalAlpha = fade;
      ctx.fillStyle = "#d6ffb0";
      for (let i = 0; i < 3; i++) {
        const a = h.seed + i * 2.1;
        const k = (time * 1.5 + i * 0.33) % 1;
        ctx.fillRect(Math.round(x + Math.cos(a) * h.r * 0.5), Math.round(y + Math.sin(a) * h.r * 0.25 - k * 4), 2, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  return {
    poison, icicle, update, draw,
    clearIcicles() { icicles.length = 0; },
    clear() { list.length = 0; icicles.length = 0; },
  };
})();
