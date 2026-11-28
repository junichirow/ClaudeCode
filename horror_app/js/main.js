// 起動・タイトル・部屋の表示と移動
const Game = (() => {
  const W = 1280;
  const H = 720;
  const $ = (id) => document.getElementById(id);
  const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  let state = null;      // { room, items, flags, battery }
  let checkpoint = null; // 今の部屋に入ったときの状態（ゲームオーバーでここに戻す）
  let onTitle = true;

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function newState() {
    return {
      room: null,
      items: SCENES.startItems.slice(),
      flags: {},
      battery: SCENES.startBattery,
    };
  }

  // 条件 { has, notHas, flag, notFlag } を満たすか
  function ok(c) {
    if (!c) return true;
    const items = state ? state.items : [];
    const flags = state ? state.flags : {};
    return list(c.has).every((i) => items.includes(i))
      && list(c.notHas).every((i) => !items.includes(i))
      && list(c.flag).every((f) => flags[f])
      && list(c.notFlag).every((f) => !flags[f]);
  }

  function room() { return state && SCENES.rooms[state.room]; }

  function roomImage(r) {
    for (const a of r.altImages || []) if (ok(a.if)) return a.image;
    return r.image;
  }

  function place(el, o) {
    el.style.left = `${o.x}px`;
    el.style.top = `${o.y}px`;
    el.style.width = `${o.w}px`;
    el.style.height = `${o.h}px`;
  }

  // 今の部屋を描き直す
  function render() {
    const spots = $("spots");
    const exits = $("exits");
    spots.innerHTML = "";
    exits.innerHTML = "";
    Inventory.render();
    const r = room();
    if (!r) {
      $("bg").hidden = true;
      $("roomname").textContent = "";
      Light.setDark(false);
      return;
    }
    const img = roomImage(r);
    $("bg").src = Assets.url(img);
    $("bg").hidden = false;
    $("roomname").textContent = r.name;
    const debug = Assets.isPlaceholder(img);
    for (const s of r.spots || []) {
      if (!ok(s.show)) continue;
      const d = document.createElement("div");
      d.className = "spot" + (debug ? " debug" : "");
      place(d, s);
      if (debug) d.textContent = s.name;
      d.addEventListener("click", (e) => {
        if (Script.busy()) return;
        e.stopPropagation();
        Inventory.deselect();
        Script.run(s.event || s.steps || [{ text: s.text }]);
      });
      spots.append(d);
    }
    for (const x of r.exits || []) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "exit";
      b.textContent = x.name;
      place(b, x);
      b.addEventListener("click", (e) => {
        if (Script.busy()) return;
        e.stopPropagation();
        Inventory.deselect();
        useExit(x);
      });
      exits.append(b);
    }
    Light.setDark(!!r.dark);
  }

  function useExit(x) {
    if (!ok(x.need)) {
      Script.run(x.blocked || [{ sound: "locked", text: "今は進めない。" }]);
    } else if (!SCENES.rooms[x.to]) {
      Script.run([{ text: "（この先はまだ作っていません）" }]);
    } else {
      Script.run([{ go: x.to }]);
    }
  }

  // 部屋に入る（イベントの go から呼ばれる）
  async function enter(id) {
    Danger.reset(); // 部屋を出たら時間制限などは止める
    await Script.fade(1, 250);
    state.room = id;
    render();
    checkpoint = clone(state);
    Save.write(state);
    await Script.fade(0, 350);
    const r = room();
    if (r.enter) await Script.run(r.enter);
  }

  // イベントが全部終わったとき
  function afterEvent() {
    if (onTitle || !state) return;
    render();
    if (state.room) Save.write(state);
  }

  // ゲームオーバーの「やり直す」：最後に部屋に入ったときの状態に戻す
  function restoreCheckpoint() {
    if (!checkpoint) { showTitle(); return; }
    state = clone(checkpoint);
    Sound.loop("ambient");
    Script.run([{ go: state.room }]);
  }

  // エンディングの最後（イベントの { end: true }）：エンドロールを流してから「タイトルへ」を出す
  const CREDITS_SPEED = 80; // 1 秒に進むピクセル数
  function ending() {
    Save.clear();
    Sound.stopAll();
    const credits = $("credits");
    const menu = $("ending-menu");
    credits.textContent = (SCENES.credits || []).join("\n");
    menu.hidden = true;
    $("ending").hidden = false;
    // 画面の高さ＋文字の高さ分を、一定の速さで流す
    const seconds = (H + credits.offsetHeight) / CREDITS_SPEED;
    credits.style.animationDuration = `${seconds}s`;
    credits.classList.remove("roll");
    void credits.offsetWidth; // アニメーションを最初からやり直すため
    credits.classList.add("roll");
    credits.onanimationend = () => { menu.hidden = false; };
    return new Promise(() => {}); // 「タイトルへ」を押すまで先へ進まない
  }

  // ---------------- タイトル ----------------
  function showTitle() {
    Script.abort();
    Danger.reset();
    $("ending").hidden = true;
    $("gameover").hidden = true;
    Sound.stopAll();
    onTitle = true;
    state = null;
    checkpoint = null;
    render();
    $("title-bg").src = Assets.url("title");
    $("btn-continue").disabled = !Save.has();
    $("title").hidden = false;
    Script.fade(0, 0);
  }

  function hideTitle() {
    onTitle = false;
    $("title").hidden = true;
    Sound.loop("ambient");
  }

  function start() {
    if (Save.has() && !confirm("最初から始めますか？\n「つづきから」のデータは消えます。")) return;
    Save.clear();
    state = newState();
    hideTitle();
    render();
    Script.run(SCENES.start);
  }

  function cont() {
    const s = Save.read();
    if (!s) return;
    state = s;
    hideTitle();
    Script.run([{ go: s.room }]);
  }

  // ---------------- 画面の大きさと操作 ----------------
  function fit() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    $("stage").style.setProperty("--s", String(s));
  }

  function toStage(e) {
    const rect = $("stage").getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * W,
      y: (e.clientY - rect.top) / rect.height * H,
    };
  }

  function updateSoundButton() {
    $("sound-btn").textContent = Sound.muted ? "音：オフ" : "音：オン";
  }

  async function init() {
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("orientationchange", fit);

    // 最初のタップ（クリック・キー）で音を有効にする
    document.addEventListener("pointerdown", Sound.unlock);
    document.addEventListener("keydown", Sound.unlock);

    // 懐中電灯は指・マウスの位置を追う
    const follow = (e) => Light.point(toStage(e));
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerdown", follow);

    // 画面のどこかをタップ：会話中なら次へ、そうでなければアイテムの選択を外す
    $("stage").addEventListener("click", () => {
      if (Script.busy()) Script.advance();
      else Inventory.deselect();
    });
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && Script.busy()) {
        e.preventDefault();
        Script.advance();
      }
    });

    $("sound-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      Sound.setMuted(!Sound.muted);
      updateSoundButton();
    });
    $("btn-start").addEventListener("click", (e) => { e.stopPropagation(); start(); });
    $("btn-continue").addEventListener("click", (e) => { e.stopPropagation(); cont(); });
    $("btn-ending-title").addEventListener("click", (e) => { e.stopPropagation(); showTitle(); });

    Sound.init();
    Inventory.init();
    Danger.init();
    updateSoundButton();
    await Assets.load();
    Light.init($("light"));
    showTitle();
  }

  window.addEventListener("DOMContentLoaded", init);

  return {
    get state() { return state; },
    get checkpoint() { return checkpoint; },
    onTitle: () => onTitle,
    // 電池が減ってよいとき（自由に調べている間だけ）
    canDrain: () => !onTitle && !Script.busy() && !Danger.isOver() && $("ending").hidden,
    roomImage: () => (room() ? roomImage(room()) : ""),
    ok, render, enter, afterEvent, showTitle, restoreCheckpoint, ending,
  };
})();
