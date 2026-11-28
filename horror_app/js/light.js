// 懐中電灯：暗い部屋では画面を黒で覆い、指・マウスの位置だけ丸く見せる。電池は暗い部屋で減る
const Light = (() => {
  const W = 1280;
  const H = 720;
  const DRAIN_PER_SEC = 100 / 300; // 満タンから約 5 分で 0
  const MIN_R = 45;                // 電池 0 でも少しだけ見える（詰まないように）
  const MAX_R = 230;
  let g = null;
  let dark = false;
  let x = W / 2;
  let y = H / 2;
  let lastT = 0;
  let lastKey = "";
  let lastGauge = "";

  function init(canvas) {
    g = canvas.getContext("2d");
    requestAnimationFrame(frame);
  }

  function point(p) { x = p.x; y = p.y; }

  function setDark(d) { dark = d; lastKey = ""; }

  function radius(b) { return MIN_R + (MAX_R - MIN_R) * b / 100; }

  function frame(t) {
    const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0;
    lastT = t;
    const st = Game.state;
    // 会話やイベントの間は減らさない
    if (dark && st && Game.canDrain()) {
      st.battery = Math.max(0, st.battery - DRAIN_PER_SEC * dt);
    }
    const b = st ? st.battery : 0;
    const r = radius(b);
    const key = `${dark}|${Math.round(x)}|${Math.round(y)}|${Math.round(r)}`;
    if (key !== lastKey) { lastKey = key; draw(r); }
    gauge(b);
    requestAnimationFrame(frame);
  }

  function draw(r) {
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, W, H);
    if (!dark) return;
    g.fillStyle = "rgba(0, 0, 0, 0.975)";
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-out";
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(0, 0, 0, 1)");
    grad.addColorStop(0.55, "rgba(0, 0, 0, 0.9)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = "source-over";
  }

  // 右上の電池ゲージ（暗い部屋にいるときだけ出す）
  function gauge(b) {
    const show = dark && !Game.onTitle() && !Danger.isOver();
    const key = show ? String(Math.ceil(b)) : "off";
    if (key === lastGauge) return;
    lastGauge = key;
    document.getElementById("battery").hidden = !show;
    const bar = document.getElementById("battery-bar");
    bar.style.width = `${Math.ceil(b)}%`;
    bar.classList.toggle("low", b < 20);
  }

  return { init, point, setDark };
})();
