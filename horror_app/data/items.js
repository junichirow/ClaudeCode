// ============================================================
// アイテムの一覧
// ============================================================
// name  … アイテム欄で選んだときに出る名前
// image … data/assets.js の images にある名前
// text  … 説明文（\n で改行）
// use   … 「使う」ボタンを出すときに、押したら実行するイベント名（scenes.js の events）
// ============================================================

window.ITEMS = {
  list: {
    flashlight_dim: {
      name: "電池切れかけの懐中電灯",
      image: "item_flashlight_dim",
      text: "家から持ってきた懐中電灯。光が弱い。\nそろそろ電池が切れそうだ。",
    },
    flashlight: {
      name: "懐中電灯",
      image: "item_flashlight",
      text: "新しい電池を入れた懐中電灯。しっかり照らせる。",
    },
    coin: {
      name: "10円玉",
      image: "item_coin",
      text: "財布に入っていた10円玉。",
    },
    memo1: {
      name: "破れたメモ（前半）",
      image: "item_memo1",
      text: "昇降口に落ちていた紙切れ。\n「コンビニもトイレの話も、全部俺の」\n……ここで破れている。どこかで見た字だ。",
    },
    memo2: {
      name: "破れたメモ（後半）",
      image: "item_memo2",
      text: "放送室に落ちていた紙切れ。\n「仕込み。唯、最近元気ないらしいから励ましてやれよ」",
    },
    memo_full: {
      name: "健太のメモ",
      image: "item_memo_full",
      text: "「コンビニもトイレの話も、全部俺の仕込み。\n唯、最近元気ないらしいから励ましてやれよ」\n——健太の字だ。",
    },
    nametag: {
      name: "唯の古い名札",
      image: "item_nametag",
      text: "女子トイレの個室に落ちていた名札。\n「6ねん1くみ　ゆい」と、小学生の字で書いてある。",
    },
    battery: {
      name: "電池",
      image: "item_battery",
      text: "保健室の薬棚にあった新品の電池。\n懐中電灯と組み合わせられそうだ。",
    },
    spare_battery: {
      name: "予備の電池",
      image: "item_spare_battery",
      text: "職員室の机にあった電池。\n使うと、懐中電灯の電池を入れかえられる。",
      use: "use_spare_battery",
    },
    key: {
      name: "放送室の鍵",
      image: "item_key",
      text: "職員室の鍵ボックスに入っていた鍵。\n「放送室」の札がついている。",
    },
    album: {
      name: "卒業アルバム",
      image: "item_album",
      text: "6年1組の教室にあった、西小学校の卒業アルバム。\n裏表紙に「3月15日 卒業」と書いてある。",
    },
  },

  // 組み合わせ：items の2つを選ぶと、event（scenes.js の events）を実行する。順番はどちらでもよい
  combos: [
    { items: ["flashlight_dim", "battery"], event: "combine_flashlight" },
    { items: ["flashlight_dim", "spare_battery"], event: "use_spare_battery" },
    { items: ["flashlight", "spare_battery"], event: "use_spare_battery" },
    { items: ["memo1", "memo2"], event: "combine_memo" },
  ],

  // 組み合わせられないときの文
  failText: "うまく組み合わせられない。",
};
