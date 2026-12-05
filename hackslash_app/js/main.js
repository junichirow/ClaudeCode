// ============================================================
// 起動・ゲームループ・画面の切り替え
// ============================================================

const Game = {
  // title / story（はじまりのお話）/ credits / play / paused / choose（武器を持ち替えるか選ぶ）/ levelup / clear / gameover / ending
  mode: "title",
  inGame: false,       // ステージを遊んでいる途中か（タイトルの絵を出すかどうか）
  stageIndex: 0,
  cam: { x: 0, y: 0 },
  viewW: 640, viewH: 360,
  time: 0,
  shake: 0,
  hurtFlash: 0,
  hitStop: 0,
  purifyFlash: 0,
  bannerText: "", bannerT: 0,
  blizzard: 0, blizzardTarget: 0, // 吹雪の強さ（ボスの第 3 段階で 1 に近づく）
  spring: 0,                       // 春になった度合い（ボスを倒すと 0 → 1）
  ending: false, endingT: 0,
  // ボスを倒した：呪いがとけて、冬が終わる
  onBossDefeated() {
    this.ending = true;
    this.endingT = 0;
    this.blizzardTarget = 0;
    Enemies.sleepAll();
    Hazards.clear();
    World.paintSpring();
    World.finishBoss();
    Player.inv = 999;
    Sound.stopMusic();
    Sound.play("roar");
    this.shake = 0.6;
    this.banner("永遠の冬の呪いが とけた…", 3);
  },
  // 画面の上のほうに少しの間だけ文字を出す
  banner(text, time) { this.bannerText = text; this.bannerT = time; },
};

(() => {
  const STEP = 1 / 60; // 1 回の更新で進める時間（端末の速さで動きが変わらないよう固定）
  const canvas = document.getElementById("screen");
  const ctx = canvas.getContext("2d", { alpha: false });
  let vignette = null;
  const params = new URLSearchParams(location.search);
  const showFps = params.has("fps");
  // 数字でないとき・大きすぎるときは使わない
  const intParam = (name, max) => {
    const v = parseInt(params.get(name) || "0", 10);
    return Number.isFinite(v) ? clamp(v, 0, max) : 0;
  };
  const bench = intParam("bench", 200);                  // ?bench=80 で敵をたくさん出して重さを確かめる
  const testStage = intParam("stage", STAGES.length - 1); // ?stage=2 で「スタート」をステージ 3 から始める（ためし用）

  // ---------- 画面の大きさ ----------
  function resize() {
    const ww = innerWidth, wh = innerHeight;
    const vh = CONFIG.viewHeight;
    const vw = clamp(Math.round(vh * ww / wh), CONFIG.viewMinWidth, CONFIG.viewMaxWidth);
    canvas.width = vw;
    canvas.height = vh;
    const scale = Math.min(ww / vw, wh / vh);
    canvas.style.width = vw * scale + "px";
    canvas.style.height = vh * scale + "px";
    canvas.style.left = (ww - vw * scale) / 2 + "px";
    canvas.style.top = (wh - vh * scale) / 2 + "px";
    ctx.imageSmoothingEnabled = false;
    Game.viewW = vw;
    Game.viewH = vh;
    makeVignette();
  }

  // 画面のふちを暗くする（ステージの雰囲気に合わせた色。一度だけ描いておく）
  function makeVignette() {
    const th = World.theme();
    const [r, g0, b] = th ? th.vignette : [10, 5, 30];
    vignette = document.createElement("canvas");
    vignette.width = Game.viewW;
    vignette.height = Game.viewH;
    const g = vignette.getContext("2d");
    const cx = Game.viewW / 2, cy = Game.viewH / 2;
    const grad = g.createRadialGradient(cx, cy, Game.viewH * 0.25, cx, cy, Game.viewW * 0.62);
    grad.addColorStop(0, `rgba(${r}, ${g0}, ${b}, 0)`);
    grad.addColorStop(0.6, `rgba(${r}, ${g0}, ${b}, 0.35)`);
    grad.addColorStop(1, `rgba(${r >> 1}, ${g0 >> 1}, ${b >> 1}, 0.85)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, Game.viewW, Game.viewH);
  }

  // ---------- 画面（タイトルなど）の切り替え ----------
  const screens = ["screen-title", "screen-story", "screen-credits", "screen-pause", "screen-weapon", "screen-levelup", "screen-clear", "screen-gameover", "screen-ending"];
  function showScreen(id) {
    for (const s of screens) document.getElementById(s).hidden = s !== id;
  }

  function setMode(mode) {
    Game.mode = mode;
    Input.reset();
    Hud.show(Game.inGame && mode !== "ending" && mode !== "credits");
    const touchUi = document.getElementById("touch");
    touchUi.hidden = !(mode === "play" && document.body.classList.contains("touch"));
    if (!touchUi.hidden) Input.layout();
    if (mode === "title") { updateTitle(); Game.inGame = false; Sound.music("bgm_title"); }
    showScreen({ title: "screen-title", story: "screen-story", credits: "screen-credits", ending: "screen-ending", paused: "screen-pause", choose: "screen-weapon", levelup: "screen-levelup", clear: "screen-clear", gameover: "screen-gameover" }[mode] || null);
  }

  // ステージを始めたときの状態（ゲームオーバーのときにここへ戻す）
  function takeSnapshot() {
    Game.snapshot = {
      weapon: { type: Weapons.current.type, rarity: Weapons.current.rarity },
      skills: Skills.save(),
      exp: Exp.save(),
    };
  }
  function restoreSnapshot() {
    const s = Game.snapshot;
    if (!s) return;
    Weapons.equip(s.weapon.type, s.weapon.rarity);
    Skills.load(s.skills);
    Exp.load(s.exp);
  }

  // はじめから遊ぶ（先にはじまりのお話を見せる）
  function openStory() { setMode("story"); }
  function newGame() {
    Weapons.equip("sword", "normal");
    Skills.load({});
    Exp.load({ level: 1, exp: 0 });
    startStage(testStage, false);
  }

  // つづきから（セーブしたステージの最初から）
  function continueGame() {
    const s = Save.read();
    if (!s) return;
    Weapons.equip(s.weapon.type, s.weapon.rarity);
    Skills.load(s.skills);
    Exp.load(s.exp);
    startStage(s.stage, false);
  }

  function updateTitle() {
    document.getElementById("btn-load").disabled = !Save.read();
    document.getElementById("btn-title-sound").textContent = Sound.isMuted() ? "音：オフ" : "音：オン";
  }

  // クレジット（data/credits.js から作る）
  let creditsFrom = "title";
  function openCredits() {
    creditsFrom = Game.mode;
    const box = document.getElementById("credits-list");
    box.textContent = "";
    for (const c of CREDITS) {
      const h = document.createElement("h3");
      h.textContent = c.title;
      box.appendChild(h);
      for (const line of c.lines) {
        const p = document.createElement("p");
        p.textContent = line;
        box.appendChild(p);
      }
    }
    setMode("credits");
  }

  // retry：同じステージをやり直す（武器などを始めたときの状態に戻す）
  function startStage(i, retry) {
    if (retry) restoreSnapshot(); else takeSnapshot();
    Game.stageIndex = i;
    const stage = STAGES[i];
    World.load(stage);
    Grid.reset(World.width, World.height);
    Enemies.clear();
    Enemies.setStage(stage);
    Hazards.clear();
    Boss.reset();
    Game.inGame = true;
    Game.blizzard = 0; Game.blizzardTarget = 0; Game.spring = 0;
    Game.ending = false; Game.endingT = 0;
    Effects.clear();
    Projectiles.clear();
    Exp.clear();
    Skills.resetTimers();
    Items.loadStage(stage);
    pickupShown = null;
    Player.reset(World.start.x, World.start.y);
    Game.shake = 0; Game.hurtFlash = 0; Game.hitStop = 0; Game.purifyFlash = 0;
    updateCamera(true);
    makeVignette();
    Game.banner(stage.name, 2.5);
    if (bench > 0) {
      for (let k = 0; k < bench; k++) {
        const a = Math.random() * Math.PI * 2, d = rand(120, 300);
        const x = Player.x + Math.cos(a) * d, y = Player.y + Math.sin(a) * d;
        if (!World.solidAt(x, y)) Enemies.spawn("wolf", x, y);
      }
    }
    Sound.music(stage.music);
    setMode("play");
  }

  // ---------- 更新 ----------
  function update(dt) {
    Game.time += dt;
    if (Game.hitStop > 0) { Game.hitStop -= dt; return; }
    World.update(dt, Player, { w: Game.viewW, h: Game.viewH });
    Player.update(dt);
    Skills.update(dt, Player);
    Items.update(dt, Player);
    Enemies.update(dt, Player);
    Projectiles.update(dt, Player);
    Hazards.update(dt, Player);
    Exp.update(dt, Player);
    Effects.update(dt);
    if (Game.bannerT > 0) Game.bannerT -= dt;
    Game.blizzard += (Game.blizzardTarget - Game.blizzard) * Math.min(1, dt * 1.5);
    if (Game.ending) {
      // 冬が終わり、だんだん春になる → エンディングの画面
      Game.endingT += dt;
      if (Game.endingT > 1.5) {
        if (Game.spring === 0) Sound.play("spring");
        Game.spring = Math.min(1, Game.spring + dt / 3.5);
      }
      if (Game.endingT > 7) { setMode("ending"); Sound.music("bgm_ending"); }
      updateCamera(false);
      return;
    }
    if (Game.shake > 0) Game.shake -= dt;
    if (Game.hurtFlash > 0) Game.hurtFlash -= dt;
    if (Game.purifyFlash > 0) Game.purifyFlash -= dt;
    updateCamera(false);
    if (Player.down && Player.downT > 1.6) {
      setMode("gameover");
      Sound.stopMusic();
    } else if (!Player.down && World.atExit(Player)) {
      stageClear();
    }
  }

  // ---------- ステージクリア ----------
  function stageClear() {
    const i = Game.stageIndex;
    const last = i >= STAGES.length - 1;
    // 次のステージから遊べるように保存（最後のステージはボスの前なので、そのステージを保存）
    Save.write({
      stage: last ? i : i + 1,
      weapon: { type: Weapons.current.type, rarity: Weapons.current.rarity },
      skills: Skills.save(),
      exp: Exp.save(),
    });
    document.getElementById("clear-name").textContent = STAGES[i].name;
    document.getElementById("clear-sub").textContent = last
      ? "北の王シロクマのもとへ…"
      : "次は「" + STAGES[i + 1].name.replace(/^ステージ \d+　/, "") + "」へ";
    document.getElementById("btn-next").textContent = last ? "タイトルへ" : "つぎのステージへ";
    Sound.stopMusic();
    Sound.play("clear");
    setMode("clear");
  }

  function nextStage() {
    const i = Game.stageIndex;
    if (i >= STAGES.length - 1) { setMode("title"); return; }
    startStage(i + 1, false);
  }

  function updateCamera(snap) {
    const tx = clamp(Player.x - Game.viewW / 2, 0, Math.max(0, World.width - Game.viewW));
    const ty = clamp(Player.y - Game.viewH / 2, 0, Math.max(0, World.height - Game.viewH));
    if (snap) { Game.cam.x = tx; Game.cam.y = ty; return; }
    Game.cam.x += (tx - Game.cam.x) * 0.2;
    Game.cam.y += (ty - Game.cam.y) * 0.2;
  }

  // ---------- 描画 ----------
  function render() {
    const vw = Game.viewW, vh = Game.viewH;
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, vw, vh);
    if (!Game.inGame) { drawTitleScene(vw, vh); return; }

    const cam = { x: Game.cam.x, y: Game.cam.y };
    if (Game.shake > 0) { cam.x += rand(-3, 3); cam.y += rand(-3, 3); }

    World.draw(ctx, cam, vw, vh);
    Hazards.draw(ctx, cam, Game.time);
    World.drawObjects(ctx, cam, vw, vh, Game.time);
    Items.draw(ctx, cam, vw, vh, !document.body.classList.contains("touch"));
    Exp.draw(ctx, cam, vw, vh, Game.time);
    Enemies.draw(ctx, cam, vw, vh, Game.time);
    Skills.drawBack(ctx, cam, Player, Game.time);
    Player.draw(ctx, cam);
    Skills.drawFront(ctx, cam);
    Projectiles.draw(ctx, cam);
    Effects.draw(ctx, cam);
    World.drawWeather(ctx, cam, vw, vh, Game.time);
    ctx.drawImage(vignette, 0, 0);
    if (World.theme().weather !== "snow") Effects.drawMotes(ctx, cam, vw, vh, Game.time);
    if (Game.blizzard > 0.01) { // 吹雪：画面が暗くなる
      ctx.fillStyle = `rgba(8, 12, 28, ${0.45 * Game.blizzard})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (Game.spring > 0) drawPetals(vw, vh);
    if (!Game.ending) drawGuide(cam, vw, vh);
    else if (Game.bannerT > 0) drawGuide(cam, vw, vh);
    if (Game.purifyFlash > 0) {
      ctx.fillStyle = `rgba(235, 225, 255, ${Game.purifyFlash})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (Game.hurtFlash > 0) {
      ctx.fillStyle = `rgba(200, 20, 50, ${Game.hurtFlash})`;
      ctx.fillRect(0, 0, vw, vh);
    }
  }

  // ---------- タイトルの絵（assets/images/title.png があればそれを使う） ----------
  const titleFlakes = [];
  const titleEyes = [];
  function drawTitleScene(vw, vh) {
    const t = performance.now() / 1000;
    const img = Assets.image("title");
    if (img) {
      const s = Math.max(vw / img.width, vh / img.height);
      ctx.drawImage(img, (vw - img.width * s) / 2, (vh - img.height * s) / 2, img.width * s, img.height * s);
      return;
    }
    // 夜空
    const sky = ctx.createLinearGradient(0, 0, 0, vh);
    sky.addColorStop(0, "#0b0a1c"); sky.addColorStop(0.6, "#1d1a3a"); sky.addColorStop(1, "#2a2a4a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, vw, vh);
    // 月
    ctx.fillStyle = "rgba(220, 230, 255, 0.12)";
    ctx.beginPath(); ctx.arc(vw * 0.78, vh * 0.2, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8eeff";
    ctx.beginPath(); ctx.arc(vw * 0.78, vh * 0.2, 26, 0, Math.PI * 2); ctx.fill();
    // 遠くと近くの木
    for (const [base, h, col, step] of [[vh * 0.72, 70, "#161631", 26], [vh * 0.82, 95, "#0c0c1c", 34]]) {
      ctx.fillStyle = col;
      for (let x = -20, i = 0; x < vw + 40; x += step, i++) {
        const hh = h * (0.7 + ((i * 37) % 10) / 25);
        ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + step * 0.7, base - hh); ctx.lineTo(x + step * 1.4, base); ctx.closePath(); ctx.fill();
      }
      ctx.fillRect(0, base, vw, vh - base);
    }
    // 雪の地面
    ctx.fillStyle = "#3a4560";
    ctx.fillRect(0, vh * 0.88, vw, vh * 0.12);
    // 森の奥で光る赤い目
    if (!titleEyes.length) for (let i = 0; i < 7; i++) titleEyes.push({ x: Math.random(), y: 0.62 + Math.random() * 0.2, ph: Math.random() * 10 });
    for (const e of titleEyes) {
      if (Math.sin(t * 0.7 + e.ph) < 0.3) continue; // ときどきまばたき
      const x = Math.round(e.x * vw), y = Math.round(e.y * vh);
      ctx.fillStyle = "rgba(255, 40, 70, 0.3)";
      ctx.fillRect(x - 2, y - 2, 11, 5);
      ctx.fillStyle = "#ff3a52";
      ctx.fillRect(x, y, 2, 1); ctx.fillRect(x + 5, y, 2, 1);
    }
    // クマ（大きく）
    const bear = Assets.sprite("bear", "normal", false);
    const s = 3;
    ctx.drawImage(bear, Math.round(vw * 0.16 - bear.width * s / 2), Math.round(vh * 0.9 - bear.height * s + 6), bear.width * s, bear.height * s);
    // 雪
    if (!titleFlakes.length) for (let i = 0; i < 70; i++) titleFlakes.push({ x: Math.random(), y: Math.random(), s: rand(0.4, 1.2) });
    ctx.fillStyle = "rgba(240, 248, 255, 0.8)";
    for (const f of titleFlakes) {
      const x = ((f.x * vw + Math.sin(t + f.s * 7) * 10 - t * 10 * f.s) % vw + vw) % vw;
      const y = ((f.y * vh + t * 25 * f.s) % vh + vh) % vh;
      ctx.fillRect(Math.round(x), Math.round(y), f.s > 0.9 ? 2 : 1, f.s > 0.9 ? 2 : 1);
    }
  }

  // 春の花びら
  const petals = [];
  function drawPetals(vw, vh) {
    if (!petals.length) for (let i = 0; i < 50; i++) petals.push({ x: Math.random(), y: Math.random(), s: rand(0.5, 1.2), ph: Math.random() * 6 });
    const t = Game.time;
    ctx.globalAlpha = Math.min(1, Game.spring) * 0.9;
    ctx.fillStyle = "#ffc8dc";
    for (const p of petals) {
      const x = ((p.x * vw + Math.sin(t * 1.5 + p.ph) * 14 + t * 14 * p.s) % vw + vw) % vw;
      const y = ((p.y * vh + t * 22 * p.s) % vh + vh) % vh;
      ctx.fillRect(Math.round(x), Math.round(y), 2, 1);
      ctx.fillRect(Math.round(x) + 1, Math.round(y) + 1, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  // 画面の文字（ステージ名・広場ののこり）と、出口の方向の矢印
  function drawGuide(cam, vw, vh) {
    ctx.textAlign = "center";
    if (Game.bannerT > 0) {
      ctx.globalAlpha = Math.min(1, Game.bannerT * 2);
      ctx.font = "bold 18px sans-serif";
      ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
      ctx.fillText(Game.bannerText, vw / 2 + 1, vh * 0.3 + 1);
      ctx.fillStyle = "#eef2ff";
      ctx.fillText(Game.bannerText, vw / 2, vh * 0.3);
      ctx.globalAlpha = 1;
    }
    const a = World.arenaStatus();
    if (a) {
      const text = `のこり ${a.left}　（群れ ${a.wave} / ${a.waves}）`;
      ctx.font = "bold 11px sans-serif";
      const w = ctx.measureText(text).width + 16;
      ctx.fillStyle = "rgba(40, 10, 40, 0.75)";
      ctx.fillRect(vw / 2 - w / 2, 44, w, 18);
      ctx.fillStyle = "#ffb3c0";
      ctx.fillText(text, vw / 2, 57);
    }
    // 出口（ボスの部屋）が画面の外にあるときは、画面のふちに矢印。ボス戦の間は出さない
    if (Boss.current()) return;
    const ex = World.exitPos.x - cam.x, ey = World.exitPos.y - cam.y;
    if (ex < 0 || ey < 0 || ex > vw || ey > vh) {
      const px = Player.x - cam.x, py = Player.y - cam.y;
      const ang = Math.atan2(ey - py, ex - px);
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let t = Infinity; // クマから出口の方向に進んで、画面のふち（少し内側）にぶつかる所
      if (dx > 0) t = Math.min(t, (vw - 24 - px) / dx);
      if (dx < 0) t = Math.min(t, (24 - px) / dx);
      if (dy > 0) t = Math.min(t, (vh - 24 - py) / dy);
      if (dy < 0) t = Math.min(t, (70 - py) / dy);
      const ax = px + dx * t, ay = py + dy * t;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.globalAlpha = 0.45 + 0.25 * Math.sin(Game.time * 4);
      ctx.fillStyle = "#cfe8ff";
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-2, 0); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // ---------- ゲームループ ----------
  let last = performance.now(), acc = 0;
  let fpsFrames = 0, fpsT = 0, worst = 0;
  const fpsEl = document.getElementById("fps");

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (Game.mode === "play") {
      if (Input.consume("pause")) pause();
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 5) {
        update(STEP);
        acc -= STEP;
        steps++;
      }
      if (steps === 5) acc = 0;
      Hud.update(Player);
      updatePickup();
      if (Game.mode === "play" && !Player.down && Exp.takePending()) openLevelUp();
    } else {
      acc = 0;
      if (Game.mode === "paused" && Input.consume("pause")) resume();
      if (Game.mode === "levelup") {
        for (let i = 0; i < 3; i++) if (Input.consume("choose" + (i + 1))) pickSkill(i);
      }
      if (Game.mode === "choose") {
        if (Input.consume("pickup")) swapWeapon();
        else if (Input.consume("pause")) keepWeapon();
      }
      Input.clearPressed();
    }
    const t0 = performance.now();
    render();
    if (showFps) {
      worst = Math.max(worst, performance.now() - t0);
      fpsFrames++; fpsT += dt;
      if (fpsT >= 1) {
        fpsEl.textContent = `${fpsFrames} fps / 描画 最大 ${worst.toFixed(1)}ms / 敵 ${Enemies.awakeCount()}`;
        fpsFrames = 0; fpsT = 0; worst = 0;
      }
    }
    requestAnimationFrame(frame);
  }

  // ---------- レベルアップ ----------
  let skillChoices = [];
  let levelUpAt = 0; // 画面が出た直後の押しまちがいを防ぐため

  function openLevelUp() {
    skillChoices = Skills.choices();
    document.getElementById("levelup-lv").textContent = "Lv " + Exp.state.level;
    const box = document.getElementById("choices");
    box.textContent = "";
    skillChoices.forEach((name, i) => {
      const d = Skills.describe(name);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice";
      for (const [cls, text] of [["c-key", String(i + 1)], ["c-icon", d.icon], ["c-name", d.name], ["c-level", d.level], ["c-text", d.text]]) {
        const s = document.createElement("span");
        s.className = cls;
        s.textContent = text;
        b.appendChild(s);
      }
      b.addEventListener("click", () => pickSkill(i));
      box.appendChild(b);
    });
    Effects.ring(Player.x, Player.y, 40, "#ffd34d", 0.4);
    Sound.play("levelup");
    levelUpAt = performance.now();
    setMode("levelup");
  }

  function pickSkill(i) {
    if (Game.mode !== "levelup" || !skillChoices[i]) return;
    if (performance.now() - levelUpAt < 400) return;
    Skills.learn(skillChoices[i], Player);
    Sound.play("pickup");
    skillChoices = [];
    setMode("play");
    last = performance.now();
  }

  // ---------- 武器を拾う ----------
  let pickupShown = null;   // 「拾う」ボタンを出しているか
  let choosing = null;      // 持ち替えるか選んでいる武器
  const pickupBtn = document.getElementById("btn-pickup");

  function updatePickup() {
    const it = Player.down ? null : Items.nearest();
    if (pickupShown !== !!it) {
      pickupShown = !!it;
      pickupBtn.hidden = !it;
    }
    if (it && Input.consume("pickup")) openChoose(it);
    else Input.consume("pickup"); // 近くに無いときに押した分は捨てる
  }

  function fillCard(id, w) {
    const card = document.getElementById(id);
    card.className = "card " + w.rarity;
    card.querySelector(".card-name").textContent = Hud.weaponLabel(w);
    const ul = card.querySelector("ul");
    ul.textContent = "";
    for (const line of Weapons.describe(w)) {
      const li = document.createElement("li");
      li.textContent = line;
      ul.appendChild(li);
    }
  }

  function openChoose(it) {
    choosing = it;
    fillCard("card-now", Weapons.current);
    fillCard("card-new", it);
    Sound.play("click");
    setMode("choose");
  }

  function swapWeapon() {
    if (!choosing) return;
    const old = { type: Weapons.current.type, rarity: Weapons.current.rarity };
    Weapons.equip(choosing.type, choosing.rarity);
    Items.take(choosing);
    Items.drop(old.type, old.rarity, Player.x, Player.y + 4, false); // 前の武器は足元に置く（また拾える）
    Effects.ring(Player.x, Player.y, 26, RARITIES[choosing.rarity].color, 0.35);
    Sound.play("pickup");
    choosing = null;
    setMode("play");
    last = performance.now();
  }

  function keepWeapon() {
    choosing = null;
    setMode("play");
    last = performance.now();
  }

  function pause() {
    if (Game.mode !== "play") return;
    setMode("paused");
  }
  function resume() {
    if (Game.mode !== "paused") return;
    setMode("play");
    last = performance.now();
  }

  // ---------- ボタン ----------
  function onClick(id, fn) {
    document.getElementById(id).addEventListener("click", () => {
      Sound.unlock();
      Sound.play("click");
      fn();
    });
  }

  function setup() {
    if (Input.isTouch()) document.body.classList.add("touch");
    addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" && !document.body.classList.contains("touch")) {
        document.body.classList.add("touch");
        if (Game.mode === "play") { document.getElementById("touch").hidden = false; Input.layout(); }
      }
    });
    Input.setupTouch();
    Effects.init();
    Enemies.init();
    Projectiles.init();
    Exp.init();
    Hud.init();

    onClick("btn-start", openStory);
    onClick("btn-begin", newGame);
    onClick("btn-credits", openCredits);
    onClick("btn-ending-credits", openCredits);
    onClick("btn-credits-back", () => setMode(creditsFrom === "ending" ? "ending" : "title"));
    onClick("btn-ending-title", () => setMode("title"));
    document.getElementById("btn-title-sound").addEventListener("click", () => {
      Sound.unlock();
      Sound.toggle();
      Hud.updateSound();
      updateTitle();
      Sound.play("click");
    });
    onClick("btn-load", continueGame);
    onClick("btn-next", nextStage);
    onClick("btn-resume", resume);
    onClick("btn-retry", () => startStage(Game.stageIndex, true));
    onClick("btn-to-title", () => { Sound.stopMusic(); setMode("title"); });
    onClick("btn-continue", () => startStage(Game.stageIndex, true));
    document.getElementById("btn-swap").addEventListener("click", swapWeapon);
    onClick("btn-keep", keepWeapon);
    onClick("btn-gameover-title", () => setMode("title"));
    document.getElementById("btn-pause").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (Game.mode === "play") pause(); else if (Game.mode === "paused") resume();
    });
    document.getElementById("btn-sound").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      Sound.unlock();
      Sound.toggle();
      Hud.updateSound();
    });
    // どこかをタップしたら音を有効にする（ブラウザの決まり）
    addEventListener("pointerdown", () => Sound.unlock(), { once: true });
    addEventListener("keydown", () => Sound.unlock(), { once: true });

    // 別のアプリに切り替えた・縦向きにしたときは一時停止
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    matchMedia("(orientation: portrait)").addEventListener("change", (e) => {
      if (e.matches && document.body.classList.contains("touch")) pause();
    });

    if (showFps) document.getElementById("fps").hidden = false;
    addEventListener("resize", resize);
    resize();
    setMode("title");
    requestAnimationFrame(frame);
  }

  Sound.preload();
  Assets.load().then(setup);
})();
