// 後半の危険な仕組み：隠れる・息を殺す・時間制限の探索・ゲームオーバー
const Danger = (() => {
  const $ = (id) => document.getElementById(id);
  let over = false;     // ゲームオーバー画面を出している間
  let timer = null;     // 時間制限の探索 { left, id }
  let hideCleanup = null;

  function showTimer(text) {
    $("timer").textContent = text;
    $("timer").hidden = false;
  }

  function hideTimerText() { $("timer").hidden = true; }

  // ---------------- 隠れる → 息を殺す ----------------
  // opt: { seconds: 選ぶ時間, hold: 息を殺す時間, spots: [{ name, x, y, w, h, safe, clue }] }
  // 助かったら true、見つかったら false
  function hide(opt) {
    const seconds = opt.seconds ?? 5;
    const hold = opt.hold ?? 6;
    return new Promise((resolve) => {
      const layer = $("hide");
      layer.innerHTML = "";
      const debug = Assets.isPlaceholder(Game.roomImage());
      let left = seconds;
      let done = false;

      const finish = (result) => {
        if (done) return;
        done = true;
        cleanup();
        resolve(result);
      };

      const tick = setInterval(() => {
        left -= 1;
        showTimer(`隠れる場所を選べ　${Math.max(0, left)}`);
        if (left <= 0) finish(false);
      }, 1000);

      const cleanup = () => {
        clearInterval(tick);
        layer.innerHTML = "";
        layer.hidden = true;
        hideTimerText();
        hideCleanup = null;
      };
      hideCleanup = () => { done = true; cleanup(); };

      for (const s of opt.spots) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "hide-spot";
        b.style.left = `${s.x}px`;
        b.style.top = `${s.y}px`;
        b.style.width = `${s.w}px`;
        b.style.height = `${s.h}px`;
        b.textContent = s.name;
        // 正しい場所の手がかりは本番の画像に描く。仮の画像のときだけ小さく文字で出す
        if (debug && s.clue) {
          const c = document.createElement("small");
          c.textContent = s.clue;
          b.append(c);
        }
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          if (done) return;
          Sound.play("select");
          clearInterval(tick);
          layer.hidden = true;
          if (!s.safe) { finish(false); return; }
          holdBreath(hold).then(finish);
        });
        layer.append(b);
      }
      layer.hidden = false;
      showTimer(`隠れる場所を選べ　${left}`);
    });
  }

  // 画面に触らずに待つ。触ったら false
  function holdBreath(sec) {
    return new Promise((resolve) => {
      Script.fade(0.85, 400);
      Sound.loop("heartbeat");
      showTimer("息を殺して……（画面に触らないで）");
      let ended = false;
      const end = (result) => {
        if (ended) return;
        ended = true;
        clearTimeout(t);
        window.removeEventListener("pointerdown", touched, true);
        Sound.stop("heartbeat");
        Sound.stop("footsteps");
        hideTimerText();
        hideCleanup = null;
        if (result) Script.fade(0, 600);
        resolve(result);
      };
      const touched = (e) => {
        // 音のボタンだけは押してもよい
        if (e.target.closest && e.target.closest("#sound-btn")) return;
        end(false);
      };
      // 隠れ場所を押した指が離れる前に反応しないよう、少し待ってから見張る
      setTimeout(() => { if (!ended) window.addEventListener("pointerdown", touched, true); }, 400);
      const t = setTimeout(() => end(true), sec * 1000);
      hideCleanup = () => end(true);
    });
  }

  // ---------------- 時間制限の探索 ----------------
  // 会話やイベントの間は止まる
  function startTimer(sec) {
    stopTimer();
    timer = { left: sec };
    showTimer(`のこり ${sec} 秒`);
    timer.id = setInterval(() => {
      if (Script.busy() || over) return;
      timer.left -= 0.1;
      showTimer(`のこり ${Math.max(0, Math.ceil(timer.left))} 秒`);
      if (timer.left <= 0) {
        stopTimer();
        gameOver();
      }
    }, 100);
  }

  function stopTimer() {
    if (!timer) return;
    clearInterval(timer.id);
    timer = null;
    hideTimerText();
  }

  // ---------------- ゲームオーバー ----------------
  async function gameOver() {
    if (over) return;
    over = true;
    reset();
    Script.abort();
    Sound.stop("footsteps");
    Sound.stop("heartbeat");
    await Script.fade(0, 0);
    Script.setScene("gameover");
    Sound.play("knife");
    await Script.sleep(2200);
    await Script.fade(1, 1200);
    $("gameover").hidden = false;
  }

  function retry() {
    $("gameover").hidden = true;
    over = false;
    Script.setScene(null);
    Game.restoreCheckpoint();
  }

  // 実行中の仕掛けを全部止める（部屋を移るとき・タイトルに戻るとき）
  function reset() {
    stopTimer();
    if (hideCleanup) hideCleanup();
    $("hide").hidden = true;
    $("hide").innerHTML = "";
    hideTimerText();
  }

  function init() {
    $("btn-retry").addEventListener("click", (e) => { e.stopPropagation(); retry(); });
    $("btn-gameover-title").addEventListener("click", (e) => {
      e.stopPropagation();
      $("gameover").hidden = true;
      over = false;
      Game.showTitle();
    });
  }

  return { init, hide, startTimer, stopTimer, gameOver, reset, isOver: () => over };
})();
