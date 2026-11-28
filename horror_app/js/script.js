// 会話・イベントの実行（書き方は data/scenes.js の先頭を参照）
const Script = (() => {
  const $ = (id) => document.getElementById(id);
  const TYPE_MS = 35; // 1 文字を表示する間隔
  let depth = 0;      // 実行中のイベントの数（入れ子あり）
  let gen = 0;        // abort() で増える。古いイベントの続きを止めるため
  let waiter = null;  // 会話のタップ待ち

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

  function stepsOf(ev) {
    if (Array.isArray(ev)) return ev;
    const steps = SCENES.events[ev];
    return steps || [{ text: `（イベント「${ev}」が scenes.js に見つかりません）` }];
  }

  function busy() { return depth > 0; }

  function markBusy() { $("stage").classList.toggle("busy", depth > 0); }

  async function run(ev) {
    const g = gen;
    depth++;
    markBusy();
    try {
      await seq(stepsOf(ev), g);
    } catch (e) {
      console.error(e);
    }
    if (g !== gen) return;
    depth--;
    markBusy();
    if (depth === 0) {
      closeText();
      setFace(null);
      setScene(null);
      Game.afterEvent();
    }
  }

  async function seq(steps, g) {
    for (const s of steps) {
      if (g !== gen) return;
      await step(s, g);
    }
  }

  // 1 行分を実行する。1 行に複数書いたときは「準備 → 暗転 → 待つ → 会話 → 入手 → 移動」の順
  async function step(s, g) {
    const st = Game.state;
    // 唯がいなくなった後（目印 yui_gone）は、唯のセリフを飛ばす
    if (s.who === "唯" && st.flags.yui_gone) return;
    if (s.if) return seq(Game.ok(s.if) ? s.then || [] : s.else || [], g);
    if (s.choice) {
      const opt = await choose(s.choice.filter((o) => Game.ok(o.if)));
      return seq(opt.then || [], g);
    }
    if (s.call) return seq(stepsOf(s.call), g);
    if (s.code) {
      closeText();
      const v = await askCode(String(s.code).length);
      if (g !== gen) return;
      if (v === null) return seq(s.cancel || [], g);
      return seq(v === String(s.code) ? s.then || [] : s.else || [], g);
    }
    if (s.hide) {
      closeText();
      const safe = await Danger.hide(s.hide);
      if (g !== gen) return;
      if (!safe) { Danger.gameOver(); return; }
      return;
    }

    if (s.face !== undefined) setFace(s.face);
    if (s.hideYui) setFace(null);
    if (s.scene !== undefined) setScene(s.scene);
    if (s.flag) for (const f of list(s.flag)) st.flags[f] = true;
    if (s.unflag) for (const f of list(s.unflag)) delete st.flags[f];
    if (s.take) st.items = st.items.filter((i) => !list(s.take).includes(i));
    if (s.battery !== undefined) st.battery = s.battery;
    if (s.flag || s.unflag || s.take) Game.render();
    if (s.sound) Sound.play(s.sound);
    if (s.loop) Sound.loop(s.loop, { fadeIn: s.fadeIn });
    if (s.stopLoop) Sound.stop(s.stopLoop);
    if (s.shake) shake();
    if (s.timer) Danger.startTimer(s.timer);
    if (s.stopTimer) Danger.stopTimer();

    if (s.fade) await fade(s.fade === "out" ? 1 : 0, s.ms ?? 800);
    if (s.wait) await sleep(s.wait);
    if (g !== gen) return;
    if (s.text !== undefined) await say(s.who, s.text);
    if (g !== gen) return;
    if (s.give) {
      for (const id of list(s.give)) {
        if (!st.items.includes(id)) st.items.push(id);
        Game.render();
        Sound.play("pickup");
        await say("", `「${(ITEMS.list[id] || { name: id }).name}」を手に入れた。`);
        if (g !== gen) return;
      }
    }
    if (s.go) await Game.enter(s.go);
    if (s.end) await Game.ending();
  }

  // ---------------- 番号を入れる ----------------
  // 入れた番号（文字）を返す。「やめる」なら null
  function askCode(len) {
    return new Promise((resolve) => {
      const box = $("code");
      const digits = $("code-digits");
      let v = "";
      const show = () => { digits.textContent = (v + "＿＿＿＿＿＿").slice(0, len); };
      const onClick = (e) => {
        const b = e.target.closest("button");
        e.stopPropagation();
        if (!b) return;
        const k = b.dataset.key;
        Sound.play("select");
        if (k === "back") v = v.slice(0, -1);
        else if (k === "cancel" || k === "ok") {
          if (k === "ok" && v.length < len) return;
          box.removeEventListener("click", onClick);
          box.hidden = true;
          codeCancel = null;
          resolve(k === "ok" ? v : null);
          return;
        } else if (v.length < len) v += k;
        show();
      };
      codeCancel = () => { box.removeEventListener("click", onClick); box.hidden = true; };
      box.addEventListener("click", onClick);
      show();
      box.hidden = false;
    });
  }
  let codeCancel = null;

  // ---------------- 会話 ----------------
  function say(who, text) {
    return new Promise((resolve) => {
      $("textbox").hidden = false;
      $("speaker").textContent = who || "";
      $("speaker").hidden = !who;
      const el = $("text");
      const chars = [...text];
      let i = 0;
      el.textContent = "";
      $("next").hidden = true;
      const w = { resolve, typing: true, timer: 0 };
      w.finish = () => {
        clearInterval(w.timer);
        el.textContent = text;
        w.typing = false;
        $("next").hidden = false;
      };
      w.timer = setInterval(() => {
        i++;
        el.textContent = chars.slice(0, i).join("");
        if (i >= chars.length) w.finish();
      }, TYPE_MS);
      waiter = w;
    });
  }

  // 画面のタップ・Enter キーで呼ばれる
  function advance() {
    if (!waiter) return;
    if (waiter.typing) { waiter.finish(); return; }
    const w = waiter;
    waiter = null;
    w.resolve();
  }

  function closeText() {
    $("textbox").hidden = true;
    $("choices").hidden = true;
  }

  function choose(options) {
    return new Promise((resolve) => {
      const box = $("choices");
      box.innerHTML = "";
      $("next").hidden = true;
      for (const o of options) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = o.label;
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          Sound.play("select");
          box.hidden = true;
          box.innerHTML = "";
          resolve(o);
        });
        box.append(b);
      }
      box.hidden = false;
    });
  }

  // ---------------- 見た目 ----------------
  function setFace(face) {
    const y = $("yui");
    if (!face) { y.hidden = true; return; }
    y.src = Assets.url("yui_" + face);
    y.hidden = false;
  }

  function setScene(name) {
    const sc = $("scene");
    if (!name) {
      sc.hidden = true;
      $("stage").classList.remove("in-scene");
      return;
    }
    sc.src = Assets.url(name);
    sc.hidden = false;
    $("stage").classList.add("in-scene");
  }

  function shake() {
    const w = $("world");
    w.classList.remove("shake");
    void w.offsetWidth; // アニメーションをやり直すため
    w.classList.add("shake");
  }

  function fade(opacity, ms) {
    const f = $("fade");
    f.style.transition = ms ? `opacity ${ms}ms` : "none";
    f.style.opacity = String(opacity);
    return sleep(ms);
  }

  // 実行中のイベントをすべて止める（タイトルに戻るとき・ゲームオーバーのとき）
  function abort() {
    gen++;
    depth = 0;
    markBusy();
    if (waiter) { clearInterval(waiter.timer); waiter = null; }
    closeText();
    $("choices").innerHTML = "";
    if (codeCancel) { codeCancel(); codeCancel = null; }
    setFace(null);
    setScene(null);
  }

  return { run, busy, advance, abort, fade, sleep, setScene };
})();
