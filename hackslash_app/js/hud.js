// ============================================================
// 画面上部の表示（体力・経験値・武器）
// ============================================================
// 値が変わったときだけ書きかえる（毎フレーム書きかえるとスマホで重くなる）

const Hud = (() => {
  const el = {};
  const last = {};

  function init() {
    for (const id of ["hud", "hp-fill", "hp-text", "xp-fill", "lv-text", "weapon-dot", "weapon-name", "btn-sound",
      "skill-list", "btn-barrier", "btn-magic", "boss-bar", "boss-name", "boss-fill"]) {
      el[id] = document.getElementById(id);
    }
    updateSound();
  }

  function set(key, value, fn) {
    if (last[key] === value) return;
    last[key] = value;
    fn(value);
  }

  function update(p) {
    set("hp", Math.ceil(p.hp) + "/" + p.maxHp, (v) => {
      el["hp-fill"].style.transform = `scaleX(${p.hp / p.maxHp})`;
      el["hp-text"].textContent = v;
    });
    const ex = Exp.state;
    set("xp", ex.level + ":" + Math.floor(ex.exp), () => {
      el["xp-fill"].style.transform = `scaleX(${Math.min(1, ex.exp / Exp.need())})`;
      el["lv-text"].textContent = "Lv " + ex.level;
    });
    updateSkills();
    // ボスの体力
    const b = Boss.current();
    set("boss", b ? Math.ceil(b.hp) : -1, () => {
      el["boss-bar"].hidden = !b;
      if (!b) return;
      el["boss-name"].textContent = BOSS.name;
      el["boss-fill"].style.transform = `scaleX(${Math.max(0, b.hp / b.maxHp)})`;
    });
    const w = Weapons.current;
    set("weapon", w.type + w.rarity, () => {
      el["weapon-name"].textContent = weaponLabel(w);
      el["weapon-name"].className = w.rarity;
      el["weapon-dot"].className = w.rarity;
    });
  }

  // 覚えたスキルの一覧と、バリア・魔法の待ち時間
  function updateSkills() {
    const st = Skills.status();
    const sec = (v) => (v > 0 ? Math.ceil(v) : 0);
    const key = Skills.learned().map((s) => s.key + s.level).join() +
      "|" + (st.barrier ? sec(st.barrier.cd) + (st.barrier.active ? "on" : "") : "-") +
      "|" + (st.purify ? sec(st.purify.cd) : "-");
    set("skills", key, () => {
      const list = el["skill-list"];
      list.textContent = "";
      for (const s of Skills.learned()) {
        const chip = document.createElement("span");
        chip.className = "chip";
        let text = SKILLS[s.key].icon + s.level;
        chip.title = SKILLS[s.key].name + " Lv " + s.level;
        // パソコンでは、ボタンで使うスキルのキーと待ち時間も出す
        const active = s.key === "barrier" ? st.barrier : s.key === "purify" ? st.purify : null;
        if (active) {
          const k = s.key === "barrier" ? "K" : "L";
          const wait = sec(active.cd);
          chip.classList.add(wait ? "wait" : "ready");
          // スマホは画面のボタンに待ち時間が出るので、キーはパソコンのときだけ
          text += wait ? ` ${wait}` : document.body.classList.contains("touch") ? "" : ` ${k}`;
        }
        chip.textContent = text;
        list.appendChild(chip);
      }
      button(el["btn-barrier"], st.barrier);
      button(el["btn-magic"], st.purify);
      el["btn-barrier"].classList.toggle("on", !!(st.barrier && st.barrier.active));
    });
  }

  function button(b, st) {
    b.hidden = !st;
    if (!st) return;
    const wait = st.cd > 0 ? Math.ceil(st.cd) : 0;
    b.classList.toggle("cooling", wait > 0);
    b.querySelector(".cd").textContent = wait || "";
  }

  // 「レアの槍」のような名前（普通は武器の名前だけ）
  function weaponLabel(w) {
    const name = WEAPONS[w.type].name;
    return w.rarity === "normal" ? name : RARITIES[w.rarity].name + "の" + name;
  }

  function updateSound() {
    el["btn-sound"].classList.toggle("off", Sound.isMuted());
  }

  return {
    init, update, updateSound, weaponLabel,
    show(v) { el.hud.hidden = !v; },
  };
})();
