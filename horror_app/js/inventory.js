// アイテム欄：タップで説明、別のアイテムをタップすると組み合わせる
const Inventory = (() => {
  const $ = (id) => document.getElementById(id);
  let selected = null;

  function init() {
    $("item-close").addEventListener("click", (e) => { e.stopPropagation(); deselect(); });
    $("item-use").addEventListener("click", (e) => {
      e.stopPropagation();
      const it = ITEMS.list[selected];
      deselect();
      if (it && it.use && !Script.busy()) Script.run(it.use);
    });
    $("item-info").addEventListener("click", (e) => e.stopPropagation());
  }

  function render() {
    const box = $("items");
    box.innerHTML = "";
    const st = Game.state;
    if (!st) { selected = null; showInfo(); return; }
    if (selected && !st.items.includes(selected)) selected = null;
    for (const id of st.items) {
      const it = ITEMS.list[id] || { name: id, image: "item_" + id };
      const b = document.createElement("button");
      b.type = "button";
      b.className = "item" + (id === selected ? " selected" : "");
      b.setAttribute("aria-label", it.name);
      const img = document.createElement("img");
      img.src = Assets.url(it.image);
      img.alt = "";
      b.append(img);
      b.addEventListener("click", (e) => {
        if (Script.busy()) return; // 会話中は外側のクリック（次へ進む）に任せる
        e.stopPropagation();
        tap(id);
      });
      box.append(b);
    }
    showInfo();
  }

  function tap(id) {
    Sound.play("select");
    if (selected === null) {
      selected = id;
    } else if (selected === id) {
      selected = null;
    } else {
      const a = selected;
      selected = null;
      render();
      combine(a, id);
      return;
    }
    render();
  }

  function combine(a, b) {
    const c = ITEMS.combos.find((x) =>
      (x.items[0] === a && x.items[1] === b) || (x.items[0] === b && x.items[1] === a));
    Script.run(c ? c.event : [{ text: ITEMS.failText }]);
  }

  function showInfo() {
    const it = selected && ITEMS.list[selected];
    if (!it) { $("item-info").hidden = true; return; }
    $("item-info-name").textContent = it.name;
    $("item-info-text").textContent = it.text;
    $("item-use").hidden = !it.use;
    $("item-info").hidden = false;
  }

  function deselect() {
    if (selected === null) return;
    selected = null;
    render();
  }

  return { init, render, deselect };
})();
