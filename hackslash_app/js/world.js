// ============================================================
// 地図：読み込み、壁との当たり、地面の絵、敵の出現、広場、宝箱、出口、天気
// ============================================================

const World = (() => {
  const T = CONFIG.tileSize;
  let cols = 0, rows = 0;
  let solid = new Uint8Array(0);  // 1 = 通れない（木・水・閉じた柵）
  let tiles = [];                 // 地図の文字
  let ground = null;              // 地図全体の絵（ステージ開始時に一度だけ描く）
  let markers = [];               // 地図に置いた敵 { type, x, y, spawned }
  let arenas = [];                // 広場
  let chests = [];                // 宝箱
  let exits = [];                 // 出口のマス
  let ambient = null, ambientT = 0;
  let stage = null, theme = null;
  const start = { x: 0, y: 0 };
  const exitPos = { x: 0, y: 0 };   // 出口（ボスのいるステージではボスの部屋）の位置。矢印で示す
  const bossPos = { x: 0, y: 0 };
  let hasBoss = false;

  // 敵の文字
  const LEGEND = { w: "wolf", c: "crow", o: "owl", b: "boar", f: "frog", s: "stoat" };

  // ステージの雰囲気（色）。groundImage などの画像があれば、そちらを使う
  const THEMES = {
    forest: {
      ground: "#16241c", speck: ["#1d3024", "#111c16", "#22382a"],
      canopy: ["#0f1a15", "#18291f", "#213426"], glow: "#2e2747",
      water: ["#0e1a26", "#16283a"], arena: "rgba(120, 90, 170, 0.10)",
      light: "rgba(150, 230, 255, 0.55)",
      vignette: [10, 5, 30], fence: "#5a4030",
      groundImage: "ground_forest", wallImage: "tree_forest", waterImage: "water_forest",
    },
    swamp: {
      ground: "#1a2421", speck: ["#222f2a", "#141c19", "#2a3830"],
      canopy: ["#121a17", "#1c2622", "#26322b"], glow: "#3a2f4f",
      water: ["#13241f", "#1d3a30"], arena: "rgba(140, 200, 120, 0.08)",
      light: "rgba(170, 255, 170, 0.5)",
      vignette: [8, 18, 14], fence: "#4a4030", weather: "fog",
      groundImage: "ground_swamp", wallImage: "tree_swamp", waterImage: "water_swamp",
    },
    snow: {
      ground: "#4f5d76", speck: ["#5e6c86", "#46526a", "#7a89a6"],
      canopy: ["#141d2a", "#1f2d40", "#c7d4e6"], glow: "#9fb4d0",
      water: ["#3c5a7a", "#5a7ea3"], arena: "rgba(180, 200, 255, 0.12)",
      light: "rgba(200, 240, 255, 0.7)",
      vignette: [10, 16, 40], fence: "#3a4a5e", weather: "snow",
      groundImage: "ground_snow", wallImage: "tree_snow", waterImage: "water_snow",
    },
  };

  // 毎回同じ模様になる乱数（ステージごとに見た目が変わらないように）
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const center = (x, y) => ({ x: x * T + T / 2, y: y * T + T / 2 });

  function load(st) {
    stage = st;
    theme = THEMES[st.theme] || THEMES.forest;
    const lines = st.map;
    rows = lines.length;
    cols = Math.max(...lines.map((l) => l.length));
    solid = new Uint8Array(cols * rows);
    tiles = [];
    markers = []; chests = []; exits = []; arenas = [];
    hasBoss = false;
    spring = null;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let ch = lines[y][x] ?? "#";
        if (ch === "B") { // ボスの現れる場所（広場の床として扱う）
          const c = center(x, y);
          bossPos.x = c.x; bossPos.y = c.y; hasBoss = true;
          ch = ",";
        }
        tiles.push(ch);
        const c = center(x, y);
        if (ch === "#" || ch === "~") solid[y * cols + x] = 1;
        else if (ch === "S") { start.x = c.x; start.y = c.y; }
        else if (ch === "E") exits.push(y * cols + x);
        else if (ch === "C") chests.push({ x: c.x, y: c.y, opened: false });
        else if (LEGEND[ch]) markers.push({ type: LEGEND[ch], x: c.x, y: c.y, spawned: false });
      }
    }
    if (exits.length) {
      const sum = exits.reduce((a, i) => ({ x: a.x + (i % cols), y: a.y + Math.floor(i / cols) }), { x: 0, y: 0 });
      const c = center(sum.x / exits.length, sum.y / exits.length);
      exitPos.x = c.x; exitPos.y = c.y;
    } else if (hasBoss) {
      exitPos.x = bossPos.x; exitPos.y = bossPos.y;
    }
    findArenas();
    ambient = st.ambient || null;
    ambientT = ambient ? ambient.every : 0;
    paint(st.id);
  }

  // 「,」がつながった所を 1 つの広場にし、となりの「G」をその広場の柵にする
  function findArenas() {
    const seen = new Uint8Array(cols * rows);
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] !== "," || seen[i]) continue;
      const cells = [], gates = new Set();
      const q = [i];
      seen[i] = 1;
      while (q.length) {
        const k = q.pop();
        cells.push(k);
        const x = k % cols, y = Math.floor(k / cols);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const n = ny * cols + nx;
            if (tiles[n] === "G") gates.add(n);
            if (tiles[n] === "," && !seen[n] && (dx === 0 || dy === 0)) { seen[n] = 1; q.push(n); }
          }
        }
      }
      // 柵の向こうに続く「G」も同じ柵にまとめる
      const more = [...gates];
      while (more.length) {
        const k = more.pop();
        const x = k % cols, y = Math.floor(k / cols);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = (y + dy) * cols + (x + dx);
          if (tiles[n] === "G" && !gates.has(n)) { gates.add(n); more.push(n); }
        }
      }
      const minX = Math.min(...cells.map((k) => k % cols));
      arenas.push({ cells, cellSet: new Set(cells), gates: [...gates], minX, state: "idle", wave: 0, waves: [] });
    }
    arenas.sort((a, b) => a.minX - b.minX);
    arenas.forEach((a, i) => {
      const d = (stage.arenas && stage.arenas[i]) || {};
      a.boss = !!d.boss;
      a.waves = d.waves || [{ wolf: 6 }];
    });
  }

  function isSolid(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return true;
    return solid[ty * cols + tx] === 1;
  }
  function solidAt(x, y) { return isSolid(Math.floor(x / T), Math.floor(y / T)); }
  function tileAt(x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return "#";
    return tiles[ty * cols + tx];
  }

  // ---------- 地面の絵 ----------
  function paint(id) {
    const th = theme;
    const rnd = seeded([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    ground = document.createElement("canvas");
    ground.width = cols * T;
    ground.height = rows * T;
    const g = ground.getContext("2d");
    const gImg = Assets.image(th.groundImage);
    const wImg = Assets.image(th.wallImage);
    const waImg = Assets.image(th.waterImage);

    // 地面
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = x * T, py = y * T;
        if (gImg) g.drawImage(gImg, px, py, T, T);
        else {
          g.fillStyle = th.ground;
          g.fillRect(px, py, T, T);
          for (let i = 0; i < 6; i++) {
            g.fillStyle = th.speck[Math.floor(rnd() * th.speck.length)];
            g.fillRect(px + Math.floor(rnd() * T), py + Math.floor(rnd() * T), 2, 2);
          }
          if (rnd() < 0.12) { // 草・雪のでこぼこ
            g.fillStyle = th.speck[2];
            const gx = px + rnd() * 24, gy = py + rnd() * 24;
            g.fillRect(gx, gy, 1, 4); g.fillRect(gx + 2, gy - 1, 1, 5); g.fillRect(gx + 4, gy + 1, 1, 3);
          }
        }
        if (tiles[y * cols + x] === ",") { // 広場の床は少しだけ色を変える
          g.fillStyle = th.arena;
          g.fillRect(px, py, T, T);
        }
      }
    }
    // 水
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (tiles[y * cols + x] !== "~") continue;
        const px = x * T, py = y * T;
        if (waImg) { g.drawImage(waImg, px, py, T, T); continue; }
        g.fillStyle = th.water[0];
        g.fillRect(px, py, T, T);
        g.fillStyle = th.water[1];
        for (let i = 0; i < 3; i++) g.fillRect(px + rnd() * 24, py + rnd() * 28, 8, 1);
      }
    }
    // 木（となりのマスに少しはみ出して描き、森らしく見せる）
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (tiles[y * cols + x] !== "#") continue;
        const px = x * T, py = y * T;
        if (wImg) { g.drawImage(wImg, px, py, T, T); continue; }
        const cx = px + T / 2 + (rnd() - 0.5) * 6, cy = py + T / 2 + (rnd() - 0.5) * 6;
        g.fillStyle = "rgba(0, 0, 0, 0.35)";
        g.beginPath(); g.arc(cx + 3, cy + 5, 20, 0, Math.PI * 2); g.fill();
        th.canopy.forEach((col, i) => {
          if (stage.theme === "snow" && i === 2) { // 雪をかぶった木：上に白い雪
            g.fillStyle = col;
            g.beginPath(); g.arc(cx - 5, cy - 7, 7, 0, Math.PI * 2); g.fill();
            return;
          }
          g.fillStyle = col;
          g.beginPath();
          g.arc(cx - i * 2, cy - i * 3, 19 - i * 5, 0, Math.PI * 2);
          g.fill();
        });
        if (rnd() < 0.3) {
          g.fillStyle = th.glow;
          g.beginPath(); g.arc(cx - 6, cy - 8, 3, 0, Math.PI * 2); g.fill();
        }
      }
    }
    // 光るキノコ・氷のかけら（木の近くの地面に少しだけ）
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (solid[y * cols + x] || rnd() > 0.035) continue;
        if (!(solid[y * cols + x - 1] || solid[y * cols + x + 1] || solid[(y - 1) * cols + x])) continue;
        const px = x * T + 6 + rnd() * 20, py = y * T + 6 + rnd() * 20;
        g.fillStyle = "rgba(120, 220, 255, 0.15)";
        g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = th.light;
        g.fillRect(px - 1, py - 1, 3, 2);
        g.fillRect(px + 3, py + 2, 2, 2);
      }
    }
  }

  // ---------- 春（ボスを倒したあと） ----------
  // 同じ地図を春の色で描いておき、だんだん重ねて見せる
  let spring = null;
  const SPRING = {
    ground: "#3f6b3a", speck: ["#4f7d45", "#355d31", "#6a9a4f"],
    canopy: ["#24452a", "#2f5a34", "#4c7f45"], glow: "#f2b8d0",
    water: ["#2f6a8a", "#4f8fb0"], arena: "rgba(255, 240, 200, 0.06)",
    light: "rgba(255, 220, 240, 0.9)",
  };
  function paintSpring() {
    const keep = ground, keepTheme = theme, keepStage = stage;
    theme = Object.assign({}, theme, SPRING, { groundImage: "ground_spring", wallImage: "tree_spring", waterImage: "water_spring" });
    stage = Object.assign({}, stage, { theme: "spring" });
    paint(stage.id + "-spring");
    spring = ground;
    ground = keep; theme = keepTheme; stage = keepStage;
  }

  // 壁にめりこまないように動かす（横と縦を別々に調べて、壁に沿ってすべるようにする）
  function move(e, dx, dy) {
    const r = e.r;
    let hit = false;
    if (dx) {
      e.x += dx;
      const top = Math.floor((e.y - r) / T), bot = Math.floor((e.y + r - 0.01) / T);
      const tx = Math.floor((dx > 0 ? e.x + r : e.x - r) / T);
      for (let ty = top; ty <= bot; ty++) {
        if (isSolid(tx, ty)) {
          e.x = dx > 0 ? tx * T - r - 0.01 : (tx + 1) * T + r + 0.01;
          hit = true;
          break;
        }
      }
    }
    if (dy) {
      e.y += dy;
      const left = Math.floor((e.x - r) / T), right = Math.floor((e.x + r - 0.01) / T);
      const ty = Math.floor((dy > 0 ? e.y + r : e.y - r) / T);
      for (let tx = left; tx <= right; tx++) {
        if (isSolid(tx, ty)) {
          e.y = dy > 0 ? ty * T - r - 0.01 : (ty + 1) * T + r + 0.01;
          hit = true;
          break;
        }
      }
    }
    return hit;
  }

  // ---------- 敵を出す ----------
  // 地図の印にクマが近づいたとき、と、時間ごと（画面の外から）。広場で戦っている間は時間ごとには出さない
  function updateSpawns(dt, p, view) {
    const near = Math.max(view.w, view.h) * 0.6 + 40;
    for (const m of markers) {
      if (m.spawned) continue;
      if (Math.abs(m.x - p.x) < near && Math.abs(m.y - p.y) < near) {
        if (Enemies.spawn(m.type, m.x, m.y)) m.spawned = true;
      }
    }
    if (!ambient || activeArena()) return;
    ambientT -= dt;
    if (ambientT > 0) return;
    ambientT = ambient.every;
    if (Enemies.awakeCount() >= ambient.maxAlive) return;
    // 画面のすぐ外の、通れる場所を探す（広場の中には出さない）
    const n = randInt(ambient.count[0], ambient.count[1]);
    const type = ambient.types[Math.floor(Math.random() * ambient.types.length)];
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.hypot(view.w, view.h) / 2 + 30;
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (solidAt(x, y) || x < T || y < T || x > cols * T - T || y > rows * T - T) continue;
      const ch = tileAt(x, y);
      if (ch === "," || ch === "G") continue;
      for (let i = 0; i < n; i++) {
        const sx = x + rand(-20, 20), sy = y + rand(-20, 20);
        if (!solidAt(sx, sy)) Enemies.spawn(type, sx, sy);
      }
      break;
    }
  }

  // ---------- 広場 ----------
  function activeArena() { return arenas.find((a) => a.state === "active") || null; }

  function setGates(a, closed) {
    for (const k of a.gates) solid[k] = closed ? 1 : 0;
  }

  function spawnWave(a, i, p) {
    const wave = a.waves[a.wave];
    for (const [type, count] of Object.entries(wave)) {
      for (let n = 0; n < count; n++) {
        // クマから離れた広場のマスに出す
        let k = 0;
        for (let tries = 0; tries < 20; tries++) {
          k = a.cells[Math.floor(Math.random() * a.cells.length)];
          const c = center(k % cols, Math.floor(k / cols));
          if (Math.hypot(c.x - p.x, c.y - p.y) > 110) break;
        }
        const c = center(k % cols, Math.floor(k / cols));
        const e = Enemies.spawn(type, c.x + rand(-8, 8), c.y + rand(-8, 8), i);
        if (e) Effects.spirit(e.x, e.y); // 黒い霊とともに現れる
      }
    }
  }

  function updateArenas(p) {
    for (let i = 0; i < arenas.length; i++) {
      const a = arenas[i];
      if (a.state === "idle") {
        // 広場の中まで入ったら柵が閉じる
        const k = Math.floor(p.y / T) * cols + Math.floor(p.x / T);
        if (!a.cellSet.has(k)) continue;
        // 柵の上に敵がいたら広場の外へ押し出すのは難しいので、そのまま閉じる（柵は細いので問題ない）
        a.state = "active"; a.wave = 0;
        setGates(a, true);
        Sound.play("gate");
        if (a.boss) {
          Boss.spawn(bossPos.x, bossPos.y, i);
          Effects.ring(bossPos.x, bossPos.y, 60, "#e8f2ff", 0.6);
          Sound.play("roar");
          Sound.music("bgm_boss");
          Game.banner(BOSS.name, 2.5);
          continue;
        }
        spawnWave(a, i, p);
        Game.banner("広場の敵を すべて倒せ！", 2);
      } else if (a.state === "active") {
        if (a.boss) continue; // ボスの部屋は、ボスを倒したら終わり（main.js）
        if (Enemies.arenaCount(i) > 0) continue;
        a.wave++;
        if (a.wave < a.waves.length) {
          spawnWave(a, i, p);
          Game.banner(`つぎの群れが来る！（${a.wave + 1} / ${a.waves.length}）`, 1.6);
        } else {
          a.state = "done";
          setGates(a, false);
          Sound.play("gate");
          Game.banner("柵が開いた！", 1.6);
        }
      }
    }
  }

  // ボスを倒したら、ボスの部屋の柵を開ける
  function finishBoss() {
    for (const a of arenas) if (a.boss && a.state === "active") { a.state = "done"; setGates(a, false); }
  }

  // 広場の表示用（戦っているときだけ）
  function arenaStatus() {
    const i = arenas.findIndex((a) => a.state === "active" && !a.boss);
    if (i < 0) return null;
    return { left: Enemies.arenaCount(i), wave: arenas[i].wave + 1, waves: arenas[i].waves.length };
  }

  // ---------- 宝箱 ----------
  function updateChests(p) {
    for (const c of chests) {
      if (c.opened) continue;
      if (Math.hypot(c.x - p.x, c.y - p.y) > 24) continue;
      c.opened = true;
      const types = Object.keys(WEAPONS);
      const type = types[Math.floor(Math.random() * types.length)];
      const rarity = Items.rollRarity(stage.chest || { normal: 1 });
      Items.drop(type, rarity, c.x, c.y + 18, true);
      if (stage.chestHeal) {
        p.hp = Math.min(p.maxHp, p.hp + stage.chestHeal);
        Effects.number(p.x, p.y - 10, stage.chestHeal, "#7dff9a");
      }
      Effects.sparks(c.x, c.y, 14, "#ffd34d");
      Effects.ring(c.x, c.y, 26, "#ffd34d", 0.4);
      Sound.play("chest");
    }
  }

  function atExit(p) {
    return tileAt(p.x, p.y) === "E";
  }

  function update(dt, p, view) {
    updateSpawns(dt, p, view);
    updateArenas(p);
    updateChests(p);
  }

  // ---------- 描画 ----------
  function draw(ctx, cam, vw, vh) {
    ctx.drawImage(ground, Math.round(cam.x), Math.round(cam.y), vw, vh, 0, 0, vw, vh);
    if (spring && Game.spring > 0) {
      ctx.globalAlpha = Math.min(1, Game.spring);
      ctx.drawImage(spring, Math.round(cam.x), Math.round(cam.y), vw, vh, 0, 0, vw, vh);
      ctx.globalAlpha = 1;
    }
  }

  // 柵・出口・宝箱（変わるもの）
  function drawObjects(ctx, cam, vw, vh, time) {
    const inView = (x, y) => x > -T && y > -T && x < vw + T && y < vh + T;
    // 出口：青白い光の柱
    for (const k of exits) {
      const x = (k % cols) * T - cam.x, y = Math.floor(k / cols) * T - cam.y;
      if (!inView(x, y)) continue;
      const a = 0.35 + 0.15 * Math.sin(time * 3);
      ctx.fillStyle = `rgba(200, 235, 255, ${a})`;
      ctx.fillRect(Math.round(x), Math.round(y), T, T);
      ctx.fillStyle = `rgba(255, 255, 255, ${a + 0.2})`;
      ctx.fillRect(Math.round(x + T / 2 - 2), Math.round(y - 20), 4, T + 20);
    }
    // 柵（閉じているときだけ）
    for (const a of arenas) {
      if (a.state !== "active") continue;
      for (const k of a.gates) {
        const x = Math.round((k % cols) * T - cam.x), y = Math.round(Math.floor(k / cols) * T - cam.y);
        if (!inView(x, y)) continue;
        ctx.fillStyle = "rgba(160, 90, 255, 0.25)";
        ctx.fillRect(x, y, T, T);
        ctx.fillStyle = theme.fence;
        ctx.fillRect(x + 4, y + 2, 6, T - 4); ctx.fillRect(x + T - 10, y + 2, 6, T - 4);
        ctx.fillRect(x, y + 8, T, 4); ctx.fillRect(x, y + 20, T, 4);
        ctx.fillStyle = `rgba(200, 150, 255, ${0.5 + 0.3 * Math.sin(time * 6)})`;
        ctx.fillRect(x + 6, y + 2, 2, 2); ctx.fillRect(x + T - 8, y + 2, 2, 2);
      }
    }
    // 宝箱
    for (const c of chests) {
      const x = Math.round(c.x - cam.x), y = Math.round(c.y - cam.y);
      if (!inView(x, y)) continue;
      if (!c.opened) { // 光って目立たせる
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(time * 4);
        ctx.fillStyle = "#ffd34d";
        ctx.beginPath(); ctx.ellipse(x, y + 6, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      const img = Assets.sprite(c.opened ? "chest_open" : "chest", "normal", false);
      ctx.drawImage(img, x - img.width / 2, y - img.height / 2);
    }
  }

  // 天気（霧・雪）
  let fog = null;
  const flakes = [];
  function drawWeather(ctx, cam, vw, vh, time) {
    const w = theme && theme.weather;
    if (w === "fog") {
      if (!fog) {
        fog = document.createElement("canvas");
        fog.width = 256; fog.height = 256;
        const g = fog.getContext("2d");
        const r = seeded(5);
        for (let i = 0; i < 18; i++) {
          const x = r() * 256, y = r() * 256, rad = 30 + r() * 50;
          for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
            const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
            grad.addColorStop(0, "rgba(190, 220, 205, 0.35)");
            grad.addColorStop(1, "rgba(190, 220, 205, 0)");
            g.fillStyle = grad;
            g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
          }
        }
      }
      // 2 枚の霧をちがう速さで流す
      for (const [k, sp, al] of [[0.6, 12, 0.32], [0.9, -7, 0.22]]) {
        ctx.globalAlpha = al;
        const ox = -(((cam.x * k + time * sp) % 256) + 256) % 256;
        const oy = -(((cam.y * k) % 256) + 256) % 256;
        for (let x = ox; x < vw; x += 256) for (let y = oy; y < vh; y += 256) ctx.drawImage(fog, Math.round(x), Math.round(y));
      }
      ctx.globalAlpha = 1;
    } else if (w === "snow") {
      if (!flakes.length) for (let i = 0; i < 180; i++) flakes.push({ x: Math.random(), y: Math.random(), s: rand(0.5, 1.3) });
      // 吹雪（ボスの第 3 段階）では雪が増えて速くなり、春になると消えていく
      const bz = Game.blizzard || 0;
      const n = Math.round((90 + bz * 90) * (1 - Math.min(1, Game.spring || 0)));
      const wind = 18 + bz * 140, fall = 40 + bz * 60;
      ctx.fillStyle = "rgba(240, 248, 255, 0.85)";
      for (let i = 0; i < n; i++) {
        const f = flakes[i];
        const px = ((f.x * vw + Math.sin(time + f.s * 9) * 12 - time * wind * f.s - cam.x * 0.2 * f.s) % vw + vw) % vw;
        const py = ((f.y * vh + time * fall * f.s - cam.y * 0.2 * f.s) % vh + vh) % vh;
        const sz = f.s > 1 ? 2 : 1;
        ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
      }
    }
  }

  return {
    load, move, isSolid, finishBoss, solidAt, update, draw, drawObjects, drawWeather, atExit, arenaStatus, start, exitPos, paintSpring,
    clearSpring() { spring = null; },
    theme: () => theme,
    get width() { return cols * T; },
    get height() { return rows * T; },
  };
})();
