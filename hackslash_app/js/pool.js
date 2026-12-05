// ============================================================
// 入れ物の使い回し（オブジェクトプール）と、当たり判定用のマス目（空間グリッド）
// ============================================================
// ゲーム中に毎回 new すると、ブラウザの片付け（ガベージコレクション）でスマホがカクつくので、
// はじめに決まった数だけ作っておき、active の付け外しで使い回す。

function makePool(size, make) {
  const items = [];
  for (let i = 0; i < size; i++) {
    const o = make();
    o.active = false;
    o.id = i;
    items.push(o);
  }
  let cursor = 0;
  return {
    items,
    // 空いている入れ物を 1 つ返す（満杯なら null）
    get() {
      for (let n = 0; n < size; n++) {
        const o = items[cursor];
        cursor = cursor + 1 === size ? 0 : cursor + 1;
        if (!o.active) { o.active = true; return o; }
      }
      return null;
    },
    clear() { for (const o of items) o.active = false; },
  };
}

// 近くのものだけを調べるためのマス目。毎フレーム入れ直す
const Grid = (() => {
  const CELL = 64;
  let cols = 1, rows = 1;
  let cells = [[]];
  const used = [];

  function reset(w, h) {
    cols = Math.ceil(w / CELL) + 1;
    rows = Math.ceil(h / CELL) + 1;
    cells = [];
    for (let i = 0; i < cols * rows; i++) cells.push([]);
    used.length = 0;
  }

  function clear() {
    for (const i of used) cells[i].length = 0;
    used.length = 0;
  }

  function cellIndex(x, y) {
    let cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    if (cx < 0) cx = 0; else if (cx >= cols) cx = cols - 1;
    if (cy < 0) cy = 0; else if (cy >= rows) cy = rows - 1;
    return cy * cols + cx;
  }

  function insert(o) {
    const i = cellIndex(o.x, o.y);
    if (cells[i].length === 0) used.push(i);
    cells[i].push(o);
  }

  // (x, y) から r の範囲にあるマスの中身を out に入れて返す（距離は呼んだ側で確かめる）
  function query(x, y, r, out) {
    out.length = 0;
    const x0 = Math.max(0, Math.floor((x - r) / CELL));
    const x1 = Math.min(cols - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL));
    const y1 = Math.min(rows - 1, Math.floor((y + r) / CELL));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const c = cells[cy * cols + cx];
        for (let k = 0; k < c.length; k++) out.push(c[k]);
      }
    }
    return out;
  }

  return { reset, clear, insert, query };
})();

// よく使う計算
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
function randInt(lo, hi) { return Math.floor(rand(lo, hi + 1)); }
// 角度の差（-π〜π）
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
