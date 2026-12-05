// ============================================================
// セーブ（ブラウザの localStorage）
// ============================================================
// ステージをクリアするたびに「次に遊ぶステージ・武器・スキル・レベル・経験値」を保存する。
// 読むときは形を確かめ、おかしければ使わない。保存できない環境でも止まらないよう try で囲む。

const Save = (() => {
  const KEY = "kumakuma-fantasy-save-v1";

  // 名前が一覧に本当にあるか（"toString" や "__proto__" のような、どのオブジェクトにもある名前を通さない）
  const has = (obj, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(obj, key);
  const MAX_LEVEL = 999;

  function valid(s) {
    if (!s || typeof s !== "object") return false;
    if (!Number.isInteger(s.stage) || s.stage < 0 || s.stage >= STAGES.length) return false;
    if (!s.weapon || typeof s.weapon !== "object") return false;
    if (!has(WEAPONS, s.weapon.type) || !has(RARITIES, s.weapon.rarity)) return false;
    if (!s.skills || typeof s.skills !== "object" || Array.isArray(s.skills)) return false;
    for (const k of Object.keys(s.skills)) {
      const v = s.skills[k];
      if (!has(SKILLS, k) || !Number.isInteger(v) || v < 0 || v > SKILLS[k].levels.length) return false;
    }
    if (!s.exp || typeof s.exp !== "object") return false;
    const { level, exp } = s.exp;
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return false;
    if (typeof exp !== "number" || !Number.isFinite(exp) || exp < 0) return false;
    return true;
  }

  // 正しい形のものだけを取り出して返す（余計な項目は持ちこまない）
  function clean(s) {
    const skills = {};
    for (const k of Object.keys(s.skills)) if (s.skills[k] > 0) skills[k] = s.skills[k];
    return {
      stage: s.stage,
      weapon: { type: s.weapon.type, rarity: s.weapon.rarity },
      skills,
      // 経験値は「次のレベルまでに必要な量」より少なくそろえる
      // （巨大な数だとレベルアップの計算が終わらなくなる。skills.js の数値を変えたあとの古いセーブもこれで使える）
      exp: { level: s.exp.level, exp: Math.min(s.exp.exp, Math.max(0, LEVEL_UP.first + (s.exp.level - 1) * LEVEL_UP.step - 1)) },
    };
  }

  function read() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      return valid(s) ? clean(s) : null;
    } catch (e) {
      return null;
    }
  }

  function write(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 保存できなくても遊べる */ }
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) { /* 何もしない */ }
  }

  return { read, write, clear };
})();
