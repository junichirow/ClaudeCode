// ブラウザ（localStorage）への保存
const Save = (() => {
  const KEY = "hatsukoi-save-v1";

  function write(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 保存できない環境では何もしない */ }
  }

  function read() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      // 保存した部屋がデータから消えていたら使わない
      if (s && s.room && SCENES.rooms[s.room]) return s;
    } catch (e) { /* 壊れたデータは無視 */ }
    return null;
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) { /* 何もしない */ }
  }

  return { write, read, clear, has: () => !!read() };
})();
