// ============================================================
// 画像の読み込み
// ============================================================
// assets/images/ に画像があればそれを、無ければ shapes.js の図形を使う。
// 白く光る・左右反転などの描き分けは、はじめに一度だけ小さな canvas に描いて取っておく
// （毎フレーム描き直さないので、敵が多くても軽い）。

const Assets = (() => {
  const images = {}; // 読み込めた画像
  const cache = {};

  function load() {
    const jobs = Object.entries(ASSET_LIST.images).map(([name, info]) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { images[name] = img; resolve(); };
      img.onerror = () => resolve();
      img.src = "assets/images/" + info.file;
    }));
    return Promise.all(jobs);
  }

  function sizeOf(name) {
    const info = ASSET_LIST.images[name];
    return info && info.size ? info.size : [32, 32];
  }

  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }

  // 元の絵（右向き）。v は "normal" / "sleep" など
  function base(name, v) {
    const key = name + "|" + v;
    if (cache[key]) return cache[key];
    const [w, h] = sizeOf(name);
    const c = canvas(w, h);
    const g = c.getContext("2d");
    const special = v === "normal" ? name : name + "_" + v;
    if (images[special]) {
      g.drawImage(images[special], 0, 0, w, h);
    } else if (images[name]) {
      // 姿ちがいの画像が無いときは、普段の画像の色を変えて使う
      g.drawImage(images[name], 0, 0, w, h);
      if (v === "sleep") tint(g, w, h, "rgba(30, 25, 50, 0.35)");
      if (v === "frozen") tint(g, w, h, "rgba(185, 228, 255, 0.5)");
    } else if (Shapes[name]) {
      Shapes[name](g, w, h, v);
      if (v === "frozen") tint(g, w, h, "rgba(185, 228, 255, 0.5)");
    } else {
      g.fillStyle = "#f0f";
      g.fillRect(4, 4, w - 8, h - 8);
    }
    cache[key] = c;
    return c;
  }

  function tint(g, w, h, color) {
    g.save();
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.restore();
  }

  // 色を変えて作る姿（専用の画像は使わない）
  const TINTS = {
    flash: "rgba(255, 255, 255, 0.85)", // 攻撃が当たった瞬間
    chill: "rgba(140, 210, 255, 0.5)",  // 凍って動きが遅くなっている
  };

  // 描くための絵。variant："normal" / "sleep" / "legend" / "flash"（白く光る）/ "chill"（凍った）、flip：左向き
  function sprite(name, variant, flip) {
    const key = name + "|" + variant + "|" + (flip ? 1 : 0);
    if (cache[key]) return cache[key];
    const b = base(name, TINTS[variant] ? "normal" : variant);
    const c = canvas(b.width, b.height);
    const g = c.getContext("2d");
    if (flip) { g.translate(b.width, 0); g.scale(-1, 1); }
    g.drawImage(b, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (TINTS[variant]) tint(g, b.width, b.height, TINTS[variant]);
    cache[key] = c;
    return c;
  }

  return {
    load,
    sprite,
    image: (name) => images[name] || null,
  };
})();
