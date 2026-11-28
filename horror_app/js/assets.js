// 画像の読み込み。assets/images/ にファイルが無ければ、仮の画像をその場で描いて使う
const Assets = (() => {
  const urls = {};
  const placeholder = {};

  function hash(s) {
    let h = 0;
    for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return h;
  }

  // 文字を幅に合わせて折り返す（日本語なので 1 文字ずつ）
  function wrap(g, text, maxW) {
    const lines = [];
    let line = "";
    for (const ch of text) {
      if (g.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
      else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  }

  function draw(name, label) {
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    const hue = hash(name) % 360;
    const font = '"Hiragino Mincho ProN", "Yu Mincho", serif';
    // canvas の大きさを変えると文字の設定が消えるので、大きさを決めてから設定する
    const size = (w, h) => {
      c.width = w; c.height = h;
      g.textAlign = "center";
      g.textBaseline = "middle";
    };

    if (name.startsWith("yui_")) {
      // 唯の立ち絵：縦長のシルエット（背景は透明）
      size(480, 720);
      g.fillStyle = "rgba(190, 170, 185, 0.85)";
      g.beginPath(); g.arc(240, 170, 80, 0, Math.PI * 2); g.fill();
      g.beginPath();
      g.moveTo(150, 270); g.lineTo(330, 270); g.lineTo(400, 720); g.lineTo(80, 720);
      g.closePath(); g.fill();
      g.fillStyle = "#222";
      g.font = `34px ${font}`;
      g.fillText(label, 240, 460);
      g.font = `22px ${font}`;
      g.fillText("（仮の立ち絵）", 240, 510);
    } else if (name.startsWith("item_")) {
      // アイテム：正方形のアイコン
      size(128, 128);
      g.fillStyle = `hsl(${hue}, 25%, 28%)`;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = "#eee";
      g.font = `22px ${font}`;
      const lines = wrap(g, label, 112);
      lines.forEach((l, i) => g.fillText(l, 64, 64 + (i - (lines.length - 1) / 2) * 28));
    } else {
      // 背景・場面：名前を書いた暗い四角（調べる場所と重ならないよう、名前は右下に書く）
      size(1280, 720);
      g.fillStyle = `hsl(${hue}, 22%, 13%)`;
      g.fillRect(0, 0, 1280, 720);
      g.strokeStyle = `hsl(${hue}, 20%, 30%)`;
      g.lineWidth = 6;
      g.strokeRect(20, 20, 1240, 680);
      g.fillStyle = `hsl(${hue}, 25%, 55%)`;
      g.textAlign = "right";
      g.font = `40px ${font}`;
      g.fillText(label, 1240, 600);
      g.font = `24px ${font}`;
      g.fillText("（仮の画像）", 1240, 650);
    }
    return c.toDataURL();
  }

  function load() {
    const jobs = Object.entries(ASSET_LIST.images).map(([name, info]) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { urls[name] = img.src; resolve(); };
      img.onerror = () => {
        urls[name] = draw(name, info.label || name);
        placeholder[name] = true;
        resolve();
      };
      img.src = "assets/images/" + info.file;
    }));
    return Promise.all(jobs);
  }

  function url(name) {
    if (!urls[name]) {
      // 一覧に無い名前：名前をそのまま書いた仮の画像
      urls[name] = draw(name, name);
      placeholder[name] = true;
    }
    return urls[name];
  }

  return { load, url, isPlaceholder: (name) => !!placeholder[name] };
})();
