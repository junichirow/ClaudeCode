// ============================================================
// 部屋・調べる場所・会話（イベント）
// ============================================================
// ■ 座標について
//   画面は横 1280 × 縦 720。左上が x:0, y:0。
//   x, y は四角の左上の位置、w は幅、h は高さ。
//   画像を差し替えたら、ここの数字を絵に合わせて直してください。
//   （仮の画像のときは、調べる場所が点線の枠と名前で表示されます）
//
// ■ 部屋（rooms）の書き方
//   name      … 画面上に出る部屋の名前
//   image     … data/assets.js の images にある名前
//   altImages … 条件を満たすと背景を替える [{ if: {条件}, image: "名前" }]
//   dark      … true にすると真っ暗で、懐中電灯の明かりの中だけ見える
//   enter     … 部屋に入るたびに実行するイベント名
//   spots     … 調べる場所。event（イベント名）か steps（その場に書く会話）か text（ひとこと）
//               show: {条件} を書くと、条件を満たすときだけ現れる
//   exits     … 出口（いつも見えるボタン）。to に行き先の部屋
//               need: {条件} を満たさないと進めず、代わりに blocked のイベントを実行する
//
// ■ 条件の書き方（どれも 1 つなら "文字"、複数なら ["a", "b"]）
//   has: "アイテム"     … 持っている      notHas: "アイテム" … 持っていない
//   flag: "目印"        … 目印がついている notFlag: "目印"   … 目印がついていない
//
// ■ イベント（events）の書き方：上から順に 1 行ずつ実行する
//   { who: "唯", face: "smile", text: "セリフ" }   … 会話（タップで次へ）。who を書かないと地の文
//        face（唯の表情）: smile 笑顔 / nostalgic 懐かしむ / sad 沈んだ顔 / blank 無表情 / kitchen 家庭科室の姿
//   { hideYui: true }                 … 唯の立ち絵を消す（イベントが終わると自動で消える）
//   { scene: "convenience" }          … 部屋の上に場面の絵を出す。{ scene: null } で消す
//   { give: "アイテム" }              … アイテムを渡す（「〜を手に入れた。」と自動で出る）
//   { take: "アイテム" }              … アイテムを取り上げる
//   { flag: "目印" } / { unflag: "目印" } … 目印をつける・消す（進み具合の記録）
//   { battery: 100 }                  … 懐中電灯の電池の残量（0〜100）
//   { sound: "音の名前" }             … 音を 1 回鳴らす
//   { loop: "音の名前" } / { stopLoop: "音の名前" } … くり返し鳴らす・止める
//   { shake: true }                   … 画面を揺らす
//   { fade: "out", ms: 800 } / { fade: "in", ms: 800 } … 暗転する・明るく戻す（ms はミリ秒）
//   { wait: 1000 }                    … 待つ（ミリ秒）
//   { go: "部屋" }                    … 部屋を移る
//   { if: {条件}, then: [ … ], else: [ … ] } … 条件で分ける
//   { choice: [ { label: "選択肢", then: [ … ] }, … ] } … 選択肢
//   { call: "イベント名" }            … ほかのイベントを実行する
// ============================================================

window.SCENES = {
  // 最初の持ち物・電池の残量・最初のイベント
  startItems: ["flashlight_dim", "coin"],
  startBattery: 20,
  start: "prologue",

  rooms: {
    // ---------------- 1階 ----------------
    entrance: {
      name: "昇降口",
      image: "entrance",
      dark: false,
      enter: "enter_entrance",
      spots: [
        { name: "ガラス戸", x: 40, y: 110, w: 260, h: 420, event: "entrance_door" },
        { name: "下駄箱", x: 340, y: 110, w: 520, h: 380, event: "entrance_shoebox" },
        { name: "泥の足跡", x: 420, y: 530, w: 380, h: 120, event: "entrance_footprints" },
      ],
      exits: [
        { name: "1階廊下へ ▶", x: 990, y: 300, w: 250, h: 80, to: "hall1" },
      ],
    },

    hall1: {
      name: "1階廊下",
      image: "hall1",
      dark: true,
      enter: "enter_hall1",
      spots: [
        { name: "窓", x: 60, y: 380, w: 300, h: 160,
          steps: [
            { text: "窓の外は真っ暗だ。ガラスに、懐中電灯の明かりだけが映っている。" },
          ] },
        { name: "掲示板", x: 760, y: 360, w: 230, h: 150,
          steps: [
            { text: "掲示板。「ろうかは走らない」「手洗い・うがい」……" },
            { face: "nostalgic", who: "唯", text: "書いてあること、私たちのころと変わってないね" },
          ] },
        { name: "消火器", x: 1060, y: 420, w: 120, h: 150, text: "赤い消火器。点検の日付は先月だ。" },
      ],
      exits: [
        { name: "▲ 女子トイレ（一番奥）", x: 500, y: 110, w: 300, h: 70, to: "toilet" },
        { name: "◀ 職員室", x: 40, y: 250, w: 200, h: 70, to: "staffroom",
          need: { flag: "toilet_done" }, blocked: "toilet_first" },
        { name: "◀ 保健室", x: 260, y: 250, w: 200, h: 70, to: "infirmary",
          need: { flag: "toilet_done" }, blocked: "toilet_first" },
        { name: "◀ 家庭科室", x: 480, y: 250, w: 200, h: 70, to: "kitchen",
          need: { flag: "toilet_done" }, blocked: "toilet_first" },
        { name: "階段 ▶", x: 1040, y: 250, w: 200, h: 70, to: "stairs",
          need: { flag: "toilet_done" }, blocked: "toilet_first" },
        { name: "▼ 昇降口", x: 520, y: 610, w: 240, h: 70, to: "entrance" },
      ],
    },

    toilet: {
      name: "女子トイレ",
      image: "toilet",
      altImages: [{ if: { flag: "stall_open" }, image: "toilet_open" }],
      dark: true,
      enter: "enter_toilet",
      spots: [
        { name: "鏡", x: 60, y: 120, w: 300, h: 250,
          steps: [
            { text: "洗面台の鏡。懐中電灯の光が、ぼんやり跳ね返る。" },
            { text: "……自分の顔しか映っていない。当たり前だ。" },
          ] },
        { name: "手前の個室", x: 420, y: 140, w: 220, h: 400, text: "手前の個室。中には何もない。" },
        { name: "真ん中の個室", x: 670, y: 140, w: 220, h: 400, text: "真ん中の個室。古い芳香剤のにおいがする。" },
        { name: "一番奥の個室", x: 920, y: 140, w: 250, h: 400, event: "toilet_stall" },
        { name: "床の名札", x: 970, y: 560, w: 160, h: 80, event: "toilet_nametag",
          show: { flag: "stall_open", notFlag: "got_nametag" } },
      ],
      exits: [
        { name: "▼ 廊下へ", x: 40, y: 610, w: 220, h: 70, to: "hall1" },
      ],
    },
  },

  events: {
    // ======== プロローグ ========
    prologue: [
      { fade: "out", ms: 0 },
      { scene: "convenience" },
      { fade: "in", ms: 1200 },
      { text: "深夜、仕事帰りに寄った駅前のコンビニ。" },
      { who: "？？？", text: "……零くん？　もしかして、零くんだよね？" },
      { face: "smile", who: "唯", text: "やっぱり！　私、唯。西小で一緒だった" },
      { who: "零", text: "……唯？" },
      { text: "唯。小学生のころ、ずっと好きだった人だ。\n結局、何も言えないまま卒業した。" },
      { face: "nostalgic", who: "唯", text: "卒業してから、もう12年かな。零くん、ぜんぜん変わってないね" },
      { who: "零", text: "唯こそ。……健太とはたまに飲むけど、唯の話も出てたよ" },
      { face: "smile", who: "唯", text: "健太くん、元気？　……ねえ、覚えてる？　西小の、あの噂" },
      { who: "唯", text: "1階の一番奥の女子トイレ。一番奥の個室に、小さな女の子の幽霊がいるの" },
      { who: "唯", text: "目が合うと、個室の中に引きずり込まれるんだって" },
      { who: "零", text: "あったな。みんな怖がって、あの個室だけ誰も使わなかった" },
      { face: "nostalgic", who: "唯", text: "この前ね、たまたまその話を聞いて、ずっと思い出してたんだ" },
      { face: "smile", who: "唯", text: "……ねえ、今から確かめに行かない？　西小、ここから歩いてすぐだし" },
      { who: "零", text: "今から？　夜中の学校だぞ" },
      { face: "blank", who: "唯", text: "……いいじゃん。今夜は、なんだか帰りたくないの" },
      { fade: "out", ms: 1000 },
      { hideYui: true, scene: "gate" },
      { fade: "in", ms: 1000 },
      { text: "夜の西小学校。廃校ではない。昼間は今も、子どもたちが通っている。" },
      { face: "smile", who: "唯", text: "うわあ、なつかしい……。校舎って、こんなに小さかったっけ" },
      { who: "零", text: "昇降口、閉まってるだろ。……あれ" },
      { text: "昇降口のガラス戸に、鍵はかかっていなかった。" },
      { who: "唯", text: "開いてる……。ラッキー、だね" },
      { fade: "out", ms: 700 },
      { hideYui: true, scene: null },
      { go: "entrance" },
    ],

    // ======== 昇降口 ========
    enter_entrance: [
      { if: { notFlag: "entrance_seen" }, then: [
        { flag: "entrance_seen" },
        { face: "smile", who: "唯", text: "おじゃましまーす……。夜の学校って、こんなに静かなんだ" },
        { who: "零", text: "下駄箱、こんなに低かったんだな" },
        { wait: 700 },
        // びっくり1：背後で扉が閉まる
        { sound: "door_slam", shake: true, text: "――バタンッ！！" },
        { face: "sad", who: "唯", text: "ひっ……！　な、なに!?" },
        { text: "振り返ると、入ってきたガラス戸が閉まっていた。" },
        { who: "零", text: "……風だよ。風で閉まっただけだ" },
        { face: "smile", who: "唯", text: "もう……心臓止まるかと思った" },
      ] },
    ],

    entrance_door: [
      { text: "さっき閉まったガラス戸。外の街灯がにじんで見える。" },
      { if: { flag: "toilet_done" },
        then: [{ who: "零", text: "（……まだ帰るわけにはいかない）" }],
        else: [{ who: "零", text: "（せっかく来たんだ。トイレを確かめてからにしよう）" }] },
    ],

    entrance_shoebox: [
      { text: "小さな下駄箱が、ずらりと並んでいる。" },
      { face: "nostalgic", who: "唯", text: "6年1組はこのへんだったよね。零くん、いつも上履きのかかと踏んでた" },
      { who: "零", text: "……よく覚えてるな" },
    ],

    entrance_footprints: [
      { if: { flag: "got_memo1" },
        then: [{ text: "下駄箱の前の泥の足跡。校舎の奥へ続いている。" }],
        else: [
          { text: "下駄箱の前に、泥の足跡がある。" },
          { text: "まだ乾いていない。……新しい足跡だ。" },
          { face: "sad", who: "唯", text: "警備員さん……かな。私たちのほかにも、誰かいるの？" },
          { text: "足跡のそばに、破れた紙切れが落ちている。" },
          { flag: "got_memo1", give: "memo1" },
          { who: "零", text: "（この字……どこかで見たような）" },
        ] },
    ],

    // ======== 1階廊下 ========
    enter_hall1: [
      { if: { notFlag: "hall1_seen" }, then: [
        { flag: "hall1_seen" },
        { face: "sad", who: "唯", text: "うわ、真っ暗……" },
        { who: "零", text: "懐中電灯、つけるか。……電池、切れかけだな" },
        { text: "（画面を指でなぞる・マウスを動かすと、その場所を照らせる）" },
        { face: "smile", who: "唯", text: "一番奥の女子トイレ、行ってみよ" },
      ] },
    ],

    toilet_first: [
      { face: "smile", who: "唯", text: "先にトイレ見に行こうよ。そのために来たんだから" },
    ],

    // ======== 女子トイレ ========
    enter_toilet: [
      { if: { notFlag: "toilet_seen" }, then: [
        { flag: "toilet_seen" },
        { face: "blank", who: "唯", text: "……ここだよね。一番奥の個室" },
        { who: "零", text: "ただの噂だよ" },
        { text: "どこかで、水の落ちる音がしている。" },
      ] },
    ],

    toilet_stall: [
      { if: { flag: "stall_open" }, then: [
        { text: "一番奥の個室。中には何もない。" },
        { text: "……さっき見えた上履きは、どこへ行ったんだろう。" },
      ], else: [
        { sound: "locked", text: "一番奥の個室。……鍵がかかっている。" },
        { text: "扉の下のすき間から、小さな上履きが見える。" },
        { face: "blank", who: "唯", text: "……ねえ。誰か、いるの？" },
        { text: "返事はない。" },
        { who: "零", text: "（このつまみ、外から硬貨で回せる鍵だ）" },
        { if: { has: "coin" }, then: [
          { choice: [
            { label: "10円玉で鍵を回す", then: [
              { sound: "unlock", text: "10円玉をみぞに差しこんで回すと、カチリと鍵が外れた。" },
              { face: "sad", who: "唯", text: "ほんとに開けるの……？" },
              { who: "零", text: "（目が合うと、引きずり込まれる――）" },
              { choice: [
                { label: "目をつぶって開ける", then: [
                  { hideYui: true, text: "目をつぶったまま、扉を引いた。" },
                  { call: "toilet_open_scare" },
                  { text: "……おそるおそる、目を開ける。" },
                ] },
                { label: "そのまま開ける", then: [
                  { hideYui: true, text: "息を止めて、扉を引いた。" },
                  { call: "toilet_open_scare" },
                  { text: "扉が、内側の壁にぶつかった音だった。" },
                ] },
              ] },
              { flag: "stall_open" },
              { text: "中には、何もいなかった。" },
              { text: "さっきの上履きも、どこにもない。" },
              { face: "smile", who: "唯", text: "……なーんだ。やっぱりただの噂じゃん" },
              { text: "……床に、何か落ちている。" },
            ] },
            { label: "やめておく", then: [
              { who: "零", text: "（……もう少し、ほかを見てからにしよう）" },
            ] },
          ] },
        ], else: [
          { who: "零", text: "（硬貨があれば開けられそうだ）" },
        ] },
      ] },
    ],

    // びっくり2：個室を開けた瞬間の大きな音
    toilet_open_scare: [
      { sound: "stall_bang", shake: true, text: "――バンッ！！" },
    ],

    toilet_nametag: [
      { text: "古い名札だ。「6ねん1くみ　ゆい」と書いてある。" },
      { flag: "got_nametag", give: "nametag" },
      { face: "nostalgic", who: "唯", text: "うそ……これ、私の？" },
      { who: "唯", text: "6年生のとき、なくしたやつだ。なんでこんなところに……" },
      { face: "blank", who: "唯", text: "………" },
      { face: "smile", who: "唯", text: "ねえ、せっかくだし、ほかも見て回ろうよ。6年1組とか" },
      { flag: "toilet_done" },
    ],

    // ======== アイテムの組み合わせ・使う ========
    combine_flashlight: [
      { take: ["flashlight_dim", "battery"] },
      { battery: 100, give: "flashlight" },
      { text: "電池を入れかえると、懐中電灯がしっかり明るくなった。" },
    ],

    use_spare_battery: [
      { if: { has: "flashlight_dim" }, then: [
        { take: ["flashlight_dim", "spare_battery"] },
        { battery: 100, give: "flashlight" },
        { text: "電池を入れかえると、懐中電灯がしっかり明るくなった。" },
      ], else: [
        { take: "spare_battery", battery: 100 },
        { text: "懐中電灯の電池を入れかえた。明るさが戻った。" },
      ] },
    ],

    combine_memo: [
      { take: ["memo1", "memo2"] },
      { give: "memo_full" },
      { text: "破れたメモを合わせると、一枚になった。" },
      { text: "「コンビニもトイレの話も、全部俺の仕込み。\n唯、最近元気ないらしいから励ましてやれよ」" },
      { who: "零", text: "……健太の字だ" },
    ],
  },
};
