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
      // 形がおかしいデータや、保存した部屋がデータから消えていたものは使わない
      if (s && typeof s.room === "string" && Object.hasOwn(SCENES.rooms, s.room)
        && Array.isArray(s.items) && s.items.every((i) => typeof i === "string")
        && s.flags && typeof s.flags === "object" && !Array.isArray(s.flags)
        && typeof s.battery === "number" && Number.isFinite(s.battery)) {
        // 今のデータに無いアイテム（なくした「予備の電池」など）は持ち物から外す
        s.items = s.items.filter((i) => Object.hasOwn(ITEMS.list, i));
        return s;
      }
    } catch (e) { /* 壊れたデータは無視 */ }
    return null;
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) { /* 何もしない */ }
  }

  return { write, read, clear, has: () => !!read() };
})();
