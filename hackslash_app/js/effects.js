// ============================================================
// 演出：剣の軌跡、火花、黒い霊、ダメージの数字、合図の「！」など
// ============================================================

const Effects = (() => {
  let pool = null;
  // 空中にただよう光の粒（画面に固定。雰囲気づくり）
  const motes = [];

  function init() {
    pool = makePool(CONFIG.maxEffects, () => ({
      kind: "", x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, size: 0, color: "", text: "",
      angle: 0, arc: 0, range: 0, follow: null,
    }));
    for (let i = 0; i < 26; i++) {
      motes.push({ x: Math.random(), y: Math.random(), s: rand(0.3, 1), ph: Math.random() * 6.28 });
    }
  }

  function add(kind, x, y, life) {
    const e = pool.get();
    if (!e) return null;
    e.kind = kind; e.x = x; e.y = y; e.life = life; e.max = life;
    e.vx = 0; e.vy = 0; e.follow = null; e.size = 2; e.color = "#fff";
    return e;
  }

  // 剣のなぎ払い
  function swing(owner, angle, arc, range, color) {
    const e = add("arc", owner.x, owner.y, 0.16);
    if (!e) return;
    e.follow = owner; e.angle = angle; e.arc = arc; e.range = range; e.color = color;
  }

  // 槍の突き
  function thrust(owner, angle, range, width, color) {
    const e = add("thrust", owner.x, owner.y, 0.14);
    if (!e) return;
    e.follow = owner; e.angle = angle; e.range = range; e.size = width; e.color = color;
  }

  // 広がる光の輪
  function ring(x, y, size, color, life) {
    const e = add("ring", x, y, life || 0.25);
    if (!e) return;
    e.size = size; e.color = color;
  }

  // 当たったときの火花
  function sparks(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const e = add("spark", x, y, rand(0.15, 0.3));
      if (!e) return;
      const a = Math.random() * Math.PI * 2, s = rand(60, 160);
      e.vx = Math.cos(a) * s; e.vy = Math.sin(a) * s; e.color = color; e.size = 2;
    }
  }

  // 倒した敵から抜けていく黒い霊
  function spirit(x, y) {
    for (let i = 0; i < 7; i++) {
      const e = add("spirit", x + rand(-6, 6), y + rand(-6, 4), rand(0.8, 1.3));
      if (!e) return;
      e.vx = rand(-12, 12); e.vy = rand(-45, -25); e.size = rand(3, 6);
    }
  }

  // 倒したときにはじける光の輪と火花
  function burst(x, y) {
    ring(x, y, 22, "#e8f0ff");
    sparks(x, y, 10, "#ffffff");
    sparks(x, y, 6, "#b9a4ff");
  }

  function number(x, y, value, color) {
    if (!CONFIG.damageNumbers) return;
    const e = add("text", x + rand(-4, 4), y - 10, 0.6);
    if (!e) return;
    e.vy = -40; e.text = String(Math.round(value)); e.color = color || "#fff";
  }

  function update(dt) {
    for (const e of pool.items) {
      if (!e.active) continue;
      e.life -= dt;
      if (e.life <= 0) { e.active = false; continue; }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.kind === "spark") { e.vx *= 0.9; e.vy *= 0.9; }
      if (e.kind === "spirit") e.vx += Math.sin(e.life * 12) * 4;
      if (e.follow) { e.x = e.follow.x; e.y = e.follow.y; }
    }
  }

  function draw(ctx, cam) {
    for (const e of pool.items) {
      if (!e.active) continue;
      const x = Math.round(e.x - cam.x), y = Math.round(e.y - cam.y);
      const t = e.life / e.max; // 1 → 0
      switch (e.kind) {
        case "arc": {
          ctx.globalAlpha = t * 0.8;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.moveTo(x, y);
          const grow = 0.6 + (1 - t) * 0.4;
          ctx.arc(x, y, e.range * grow, e.angle - e.arc / 2, e.angle + e.arc / 2);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = t;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, e.range * grow, e.angle - e.arc / 2, e.angle + e.arc / 2);
          ctx.stroke();
          break;
        }
        case "thrust": {
          const grow = 0.5 + (1 - t) * 0.5;
          const ux = Math.cos(e.angle), uy = Math.sin(e.angle);
          const len = e.range * grow;
          ctx.globalAlpha = t;
          ctx.strokeStyle = e.color;
          ctx.lineWidth = e.size * (0.5 + t * 0.5);
          ctx.beginPath(); ctx.moveTo(x + ux * 6, y - 2 + uy * 6); ctx.lineTo(x + ux * len, y - 2 + uy * len); ctx.stroke();
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + ux * 10, y - 2 + uy * 10); ctx.lineTo(x + ux * len, y - 2 + uy * len); ctx.stroke();
          break;
        }
        case "ring":
          ctx.globalAlpha = t;
          ctx.strokeStyle = e.color;
          ctx.lineWidth = 1 + t * 3;
          ctx.beginPath(); ctx.arc(x, y, e.size * (1 - t * 0.7), 0, Math.PI * 2); ctx.stroke();
          break;
        case "spark":
          ctx.globalAlpha = t;
          ctx.fillStyle = e.color;
          ctx.fillRect(x - 1, y - 1, e.size, e.size);
          break;
        case "spirit":
          ctx.globalAlpha = t * 0.75;
          ctx.fillStyle = "#1a0f26";
          ctx.beginPath(); ctx.arc(x, y, e.size * (0.5 + t * 0.5), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#5b3b86";
          ctx.fillRect(x - 1, y - 1, 2, 2);
          break;
        case "text":
          ctx.globalAlpha = Math.min(1, t * 2);
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#000";
          ctx.fillText(e.text, x + 1, y + 1);
          ctx.fillStyle = e.color;
          ctx.fillText(e.text, x, y);
          break;
      }
    }
    ctx.globalAlpha = 1;
  }

  // ただよう光の粒（地面より上、画面の前に描く）
  function drawMotes(ctx, cam, vw, vh, time) {
    ctx.fillStyle = "rgba(170, 150, 255, 0.5)";
    for (const m of motes) {
      const px = ((m.x * vw * 1.5 - cam.x * m.s * 0.3 + Math.sin(time * 0.5 + m.ph) * 10) % vw + vw) % vw;
      const py = ((m.y * vh * 1.5 - cam.y * m.s * 0.3 - time * 6 * m.s) % vh + vh) % vh;
      ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(time + m.ph));
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  return {
    init, swing, thrust, ring, sparks, spirit, burst, number, update, draw, drawMotes,
    clear() { pool.clear(); },
  };
})();
