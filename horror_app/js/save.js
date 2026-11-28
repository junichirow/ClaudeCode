// ブラウザ（localStorage）への保存
const Save = (() => {
  const KEY = "kokuhaku-save-v1";
  const OLD_KEY = "hatsukoi-save-v1"; // タイトルが「初恋」だったころのセーブ

  // 前の名前で保存したセーブがあれば、新しい名前へ移す
  try {
    const old = localStorage.getItem(OLD_KEY);
    if (old !== null) {
      if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, old);
      localStorage.removeItem(OLD_KEY);
    }
  } catch (e) { /* 保存できない環境では何もしない */ }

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
