// ============================================================
// 操作（キーボードとスマホのタッチ）
// ============================================================
// スマホは指ごとに pointerId が違うので、スティックとボタンを別々の指で同時に操作できる。

const Input = (() => {
  const KEYMAP = {
    up: ["KeyW", "ArrowUp"],
    down: ["KeyS", "ArrowDown"],
    left: ["KeyA", "ArrowLeft"],
    right: ["KeyD", "ArrowRight"],
    attack: ["KeyJ", "Space"],
    barrier: ["KeyK"],
    magic: ["KeyL"],
    pickup: ["KeyE"],
    pause: ["Escape"],
    choose1: ["Digit1", "Numpad1"],
    choose2: ["Digit2", "Numpad2"],
    choose3: ["Digit3", "Numpad3"],
  };
  const GAME_KEYS = new Set(Object.values(KEYMAP).flat());

  const keys = new Set();
  const pressed = new Set(); // 押した瞬間だけ反応するもの（一時停止・バリアなど）
  const stick = { x: 0, y: 0 };
  const moveOut = { x: 0, y: 0 };
  let touchAttack = false;

  // ---------- キーボード ----------
  addEventListener("keydown", (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    for (const a in KEYMAP) if (KEYMAP[a].includes(e.code)) pressed.add(a);
  });
  addEventListener("keyup", (e) => { keys.delete(e.code); });

  function held(a) {
    const list = KEYMAP[a];
    for (let i = 0; i < list.length; i++) if (keys.has(list[i])) return true;
    return false;
  }

  // 全部はなしたことにする（別のアプリに切り替えたときなど）
  function reset() {
    keys.clear();
    pressed.clear();
    touchAttack = false;
    releaseStick();
    for (const b of document.querySelectorAll(".act.pressed")) b.classList.remove("pressed");
  }
  addEventListener("blur", reset);

  // ---------- タッチ ----------
  const STICK_R = 50;     // スティックを倒しきる距離（CSS の点）
  const DEAD = 0.15;      // これより小さい傾きは無視
  let stickId = null;
  let baseX = 0, baseY = 0;
  let zone, base, knob;

  function placeBase(x, y) {
    base.style.left = x + "px";
    base.style.top = y + "px";
  }
  function defaultBase() {
    const r = zone.getBoundingClientRect();
    placeBase(Math.max(90, r.width * 0.28), r.height - 90);
  }
  function releaseStick() {
    stickId = null;
    stick.x = stick.y = 0;
    if (knob) {
      knob.style.transform = "";
      base.classList.remove("active");
      defaultBase();
    }
  }

  function setupTouch() {
    zone = document.getElementById("stick-zone");
    base = document.getElementById("stick-base");
    knob = document.getElementById("stick-knob");
    defaultBase();
    addEventListener("resize", () => { if (stickId === null) defaultBase(); });

    // 指を置いた所がスティックの中心になる
    zone.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (stickId !== null) return;
      stickId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect();
      baseX = e.clientX - r.left;
      baseY = e.clientY - r.top;
      placeBase(baseX, baseY);
      base.classList.add("active");
    });
    zone.addEventListener("pointermove", (e) => {
      if (e.pointerId !== stickId) return;
      const r = zone.getBoundingClientRect();
      let dx = e.clientX - r.left - baseX;
      let dy = e.clientY - r.top - baseY;
      const len = Math.hypot(dx, dy);
      if (len > STICK_R) { dx = dx / len * STICK_R; dy = dy / len * STICK_R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const m = Math.min(len, STICK_R) / STICK_R;
      if (m < DEAD) { stick.x = stick.y = 0; return; }
      // 少し倒すだけで全速力になる（スマホの小さい画面で歩きやすく）
      const speed = Math.min(1, (m - DEAD) / 0.45);
      stick.x = dx / (len || 1) * speed;
      stick.y = dy / (len || 1) * speed;
    });
    const end = (e) => { if (e.pointerId === stickId) releaseStick(); };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);
    zone.addEventListener("lostpointercapture", end);

    // 攻撃ボタン：押している間ずっと攻撃
    const atk = document.getElementById("btn-attack");
    atk.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      atk.setPointerCapture(e.pointerId);
      touchAttack = true;
      atk.classList.add("pressed");
    });
    const atkEnd = () => { touchAttack = false; atk.classList.remove("pressed"); };
    atk.addEventListener("pointerup", atkEnd);
    atk.addEventListener("pointercancel", atkEnd);
    atk.addEventListener("lostpointercapture", atkEnd);

    // 押した瞬間に反応するボタン
    const tapButtons = { "btn-barrier": "barrier", "btn-magic": "magic", "btn-pickup": "pickup" };
    for (const [id, action] of Object.entries(tapButtons)) {
      const b = document.getElementById(id);
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        pressed.add(action);
        b.classList.add("pressed");
      });
      const up = () => b.classList.remove("pressed");
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
      b.addEventListener("pointerleave", up);
    }

    // 長押しのメニュー・ダブルタップの拡大・ピンチの拡大を止める
    addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("gesturestart", (e) => e.preventDefault());
    document.addEventListener("dblclick", (e) => e.preventDefault());
    document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  }

  // スマホ・タブレットなら操作ボタンを出す
  function isTouch() {
    return matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0 && matchMedia("(hover: none)").matches;
  }

  return {
    setupTouch,
    reset,
    // 操作ボタンを表示したあとに呼ぶ（隠れている間は大きさが測れないため）
    layout() { if (stickId === null && base) defaultBase(); },
    isTouch,
    // 移動の向き（長さ 0〜1）
    move() {
      let x = (held("right") ? 1 : 0) - (held("left") ? 1 : 0);
      let y = (held("down") ? 1 : 0) - (held("up") ? 1 : 0);
      if (x || y) {
        const l = Math.hypot(x, y);
        moveOut.x = x / l; moveOut.y = y / l;
      } else {
        moveOut.x = stick.x; moveOut.y = stick.y;
      }
      return moveOut;
    },
    attackHeld() { return touchAttack || held("attack"); },
    // 押した瞬間を 1 回だけ受け取る
    consume(a) {
      if (pressed.has(a)) { pressed.delete(a); return true; }
      return false;
    },
    clearPressed() { pressed.clear(); },
  };
})();
