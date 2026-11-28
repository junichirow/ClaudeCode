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
//        ※ 唯がいなくなった後（目印 yui_gone がついている間）は、who: "唯" の行は自動で飛ばされる
//   { hideYui: true }                 … 唯の立ち絵を消す（イベントが終わると自動で消える）
//   { scene: "convenience" }          … 部屋の上に場面の絵を出す。{ scene: null } で消す
//   { give: "アイテム" }              … アイテムを渡す（「〜を手に入れた。」と自動で出る）
//   { take: "アイテム" }              … アイテムを取り上げる
//   { flag: "目印" } / { unflag: "目印" } … 目印をつける・消す（進み具合の記録）
//   { battery: 100 }                  … 懐中電灯の電池の残量（0〜100）
//   { sound: "音の名前" }             … 音を 1 回鳴らす
//   { loop: "音の名前" } / { stopLoop: "音の名前" } … くり返し鳴らす・止める（fadeIn: 秒 でだんだん大きく）
//   { shake: true }                   … 画面を揺らす
//   { fade: "out", ms: 800 } / { fade: "in", ms: 800 } … 暗転する・明るく戻す（ms はミリ秒）
//   { wait: 1000 }                    … 待つ（ミリ秒）
//   { go: "部屋" }                    … 部屋を移る
//   { if: {条件}, then: [ … ], else: [ … ] } … 条件で分ける
//   { choice: [ { label: "選択肢", then: [ … ] }, … ] } … 選択肢
//   { call: "イベント名" }            … ほかのイベントを実行する
//   { code: "0315", then: [ … ], else: [ … ] } … 番号を入れる画面。合えば then、違えば else
//   { hide: { seconds: 5, hold: 6, spots: [ … ] } } … 隠れる（下の hide_ で始まるイベントを参照）
//        spots の safe: true が正しい隠れ場所。clue は仮の画像のときだけ出る小さな手がかり
//        間違い・時間切れ・息を殺している間に画面に触るとゲームオーバー
//   { timer: 30 } / { stopTimer: true } … 時間制限の探索を始める・止める（0 秒でゲームオーバー）
//   { end: true }                     … エンディングの「おわり」を出す（セーブは消える）
//
// ■ ゲームオーバーになると、最後に部屋に入ったときの状態からやり直す
// ============================================================

window.SCENES = {
  // 最初の持ち物・電池の残量・最初のイベント
  startItems: ["flashlight_dim", "coin"],
  startBattery: 25,
  start: "prologue",

  // エンドロールに流す文字（1 つが 1 行。"" で空き行）
  credits: ["制作　Junichirow"],

  rooms: {
    // ================ 1階 ================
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
          need: { has: "memo_full" }, blocked: "kitchen_closed" },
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

    staffroom: {
      name: "職員室",
      image: "staffroom",
      dark: false,
      enter: "enter_staffroom",
      spots: [
        { name: "予定表の黒板", x: 160, y: 110, w: 460, h: 150,
          steps: [
            { text: "行事予定の黒板。来週は「6年生を送る会」と書いてある。" },
            { face: "nostalgic", who: "唯", text: "送る会、私たちのときもやったね" },
          ] },
        { name: "先生たちの机", x: 160, y: 320, w: 520, h: 200,
          steps: [
            { text: "先生たちの机が並んでいる。テストの束、マグカップ、子どもの描いた絵。" },
          ] },
        { name: "机の上の電池", x: 740, y: 330, w: 160, h: 90,
          text: "机の上に、電池がひとつ転がっている。……使い切った古い電池だ。" },
        { name: "鍵ボックス", x: 980, y: 140, w: 220, h: 240, event: "staff_lockbox" },
      ],
      exits: [
        { name: "▼ 廊下へ", x: 40, y: 610, w: 220, h: 70, to: "hall1" },
      ],
    },

    infirmary: {
      name: "保健室",
      image: "infirmary",
      dark: false,
      spots: [
        { name: "ベッド", x: 100, y: 300, w: 520, h: 240,
          steps: [
            { text: "白いカーテンで仕切られたベッド。シーツがきちんと整えられている。" },
            { face: "nostalgic", who: "唯", text: "私、よく仮病でここに来てたんだ。先生、気づいてたと思うけど" },
          ] },
        { name: "身長計", x: 680, y: 140, w: 130, h: 400,
          steps: [
            { text: "古い身長計。柱に、えんぴつの線がいくつも残っている。" },
          ] },
        { name: "薬棚", x: 880, y: 120, w: 300, h: 380, event: "infirmary_shelf" },
      ],
      exits: [
        { name: "▼ 廊下へ", x: 40, y: 610, w: 220, h: 70, to: "hall1" },
      ],
    },

    kitchen: {
      name: "家庭科室",
      image: "kitchen",
      dark: false,
      enter: "ending",
      spots: [],
      exits: [],
    },

    // ================ 階段 ================
    stairs: {
      name: "階段",
      image: "stairs",
      dark: true,
      enter: "enter_stairs",
      spots: [
        { name: "踊り場の鏡", x: 480, y: 200, w: 300, h: 220,
          steps: [
            { text: "踊り場の大きな鏡。……懐中電灯を向けるのは、やめておいた。" },
          ] },
      ],
      exits: [
        { name: "▲ 2階へ", x: 900, y: 150, w: 240, h: 70, to: "hall2",
          need: { has: "flashlight" }, blocked: "stairs_dark" },
        { name: "▼ 1階廊下へ", x: 520, y: 610, w: 240, h: 70, to: "hall1" },
      ],
    },

    // ================ 2階 ================
    hall2: {
      name: "2階廊下",
      image: "hall2",
      dark: true,
      enter: "enter_hall2",
      spots: [
        { name: "窓のカーテン", x: 60, y: 360, w: 260, h: 220,
          steps: [
            { text: "窓のカーテン。すそが床から浮いている。" },
          ] },
        { name: "掃除用具入れ", x: 820, y: 330, w: 160, h: 240,
          steps: [
            { text: "掃除用具入れ。扉が、少しだけ開いている。" },
            { text: "中のほうきがよけてあって、人がひとり入れそうなすき間がある。" },
          ] },
      ],
      exits: [
        { name: "◀ 6年1組", x: 40, y: 250, w: 200, h: 70, to: "class61" },
        { name: "音楽室 ▶", x: 1040, y: 250, w: 200, h: 70, to: "music" },
        { name: "▲ 放送室", x: 520, y: 110, w: 240, h: 70, to: "broadcast",
          need: { has: "key" }, blocked: "broadcast_locked" },
        { name: "▼ 階段", x: 520, y: 610, w: 240, h: 70, to: "stairs" },
      ],
    },

    class61: {
      name: "6年1組",
      image: "class61",
      dark: false,
      enter: "enter_class61",
      spots: [
        { name: "黒板", x: 280, y: 110, w: 720, h: 220, event: "class_board" },
        { name: "後ろの棚の作文", x: 40, y: 330, w: 220, h: 240, event: "class_essay" },
        { name: "窓", x: 1050, y: 120, w: 190, h: 300,
          steps: [
            { text: "窓の外に、校庭が月明かりで白く浮かんでいる。" },
          ] },
        { name: "教卓", x: 500, y: 380, w: 260, h: 140,
          steps: [
            { text: "教卓。出席簿と、チョークの箱。" },
          ] },
        { name: "卒業アルバム", x: 800, y: 400, w: 180, h: 110, event: "class_album",
          show: { flag: "class_talk_done", notFlag: "got_album" } },
      ],
      exits: [
        { name: "廊下へ ▶", x: 1000, y: 610, w: 240, h: 70, to: "hall2" },
      ],
    },

    music: {
      name: "音楽室",
      image: "music",
      dark: true,
      spots: [
        { name: "肖像画", x: 200, y: 100, w: 700, h: 130,
          steps: [
            { text: "壁に並んだ音楽家の肖像画。" },
            { text: "……一瞬、目が合った気がした。" },
          ] },
        { name: "ピアノ", x: 300, y: 290, w: 480, h: 230, event: "music_piano" },
        { name: "窓", x: 1000, y: 140, w: 220, h: 300,
          steps: [
            { text: "窓に、自分の影がうっすら映っている。" },
          ] },
      ],
      exits: [
        { name: "◀ 廊下へ", x: 40, y: 610, w: 220, h: 70, to: "hall2" },
      ],
    },

    broadcast: {
      name: "放送室",
      image: "broadcast",
      dark: true,
      enter: "enter_broadcast",
      spots: [
        { name: "机の下", x: 120, y: 250, w: 280, h: 180, event: "broadcast_memo",
          show: { notFlag: "got_memo2" } },
        { name: "マイク", x: 460, y: 260, w: 300, h: 180,
          steps: [{ text: "マイクのスイッチが入れっぱなしになっている。……切っておいた。" }] },
        { name: "散らばった原稿", x: 120, y: 480, w: 300, h: 150,
          steps: [{ text: "放送の原稿だ。「下校の時刻になりました」……関係ない。" }] },
        { name: "倒れた椅子", x: 820, y: 420, w: 220, h: 200,
          steps: [{ text: "倒れた椅子。誰かが慌てて立ち上がったみたいだ。" }] },
        { name: "機材の棚", x: 960, y: 120, w: 260, h: 260,
          steps: [{ text: "放送機材の棚。小さなランプがひとつ、赤く点いている。" }] },
      ],
      exits: [
        { name: "▼ 廊下へ", x: 520, y: 610, w: 240, h: 70, to: "hall2" },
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
      { if: { flag: "yui_gone" },
        then: [{ who: "零", text: "（唯を置いて、帰れるわけがない）" }],
        else: [
          { if: { flag: "toilet_done" },
            then: [{ who: "零", text: "（……まだ帰るわけにはいかない）" }],
            else: [{ who: "零", text: "（せっかく来たんだ。トイレを確かめてからにしよう）" }] },
        ] },
    ],

    entrance_shoebox: [
      { text: "小さな下駄箱が、ずらりと並んでいる。" },
      { face: "nostalgic", who: "唯", text: "6年1組はこのへんだったよね。零くん、いつも上履きのかかと踏んでた" },
      { if: { notFlag: "yui_gone" }, then: [{ who: "零", text: "……よく覚えてるな" }] },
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
      // 放送のあと、はじめて 1階廊下に来たとき
      { if: { flag: "yui_gone", notFlag: "hide_hall1_done" }, then: [{ call: "hide_hall1" }] },
    ],

    toilet_first: [
      { face: "smile", who: "唯", text: "先にトイレ見に行こうよ。そのために来たんだから" },
    ],

    kitchen_closed: [
      { if: { notFlag: "toilet_done" }, then: [{ call: "toilet_first" }], else: [
        { sound: "locked", text: "家庭科室。扉が開かない。" },
        { if: { flag: "yui_gone" }, then: [{ text: "……中から、かすかに水の音がした気がする。" }] },
      ] },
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

    // ======== 保健室 ========
    infirmary_shelf: [
      { if: { flag: "got_battery" }, then: [
        { text: "薬棚。もう使えそうなものはない。" },
      ], else: [
        { text: "薬棚。ばんそうこう、消毒液、体温計……" },
        { text: "いちばん下の段に、新品の電池がある。" },
        { flag: "got_battery", give: "battery" },
        { face: "smile", who: "唯", text: "懐中電灯に使えるんじゃない？" },
        { text: "（アイテム欄で 2 つを順に選ぶと、組み合わせられる）" },
      ] },
    ],

    // ======== 職員室 ========
    enter_staffroom: [
      { if: { notFlag: "staffroom_seen" }, then: [
        { flag: "staffroom_seen" },
        { text: "職員室。非常灯の緑の光で、ぼんやりと明るい。" },
        { face: "blank", who: "唯", text: "職員室って、今でもちょっと緊張するね" },
      ] },
    ],

    staff_lockbox: [
      { if: { has: "key" }, then: [
        { text: "鍵ボックス。中は空っぽだ。" },
      ], else: [
        { text: "壁に、4桁の番号で開ける鍵ボックスがある。" },
        { face: "blank", who: "唯", text: "番号なんて、わかんないよね" },
        { code: "0315",
          then: [
            { sound: "unlock", text: "カチッ。……開いた。" },
            { text: "中には、「放送室」の札がついた鍵が下がっている。" },
            { give: "key" },
            { if: { flag: "yui_gone" }, then: [{ call: "hide_staffroom" }] },
          ],
          else: [
            { sound: "locked", text: "開かない。番号が違うみたいだ。" },
          ] },
      ] },
    ],

    // ======== 階段 ========
    enter_stairs: [
      { if: { notFlag: "stairs_seen" }, then: [
        { flag: "stairs_seen" },
        { text: "階段。上のほうは、まったく光が届かない。" },
      ] },
    ],

    stairs_dark: [
      { text: "階段の上は真っ暗で、足元がまったく見えない。" },
      { who: "零", text: "（この明かりじゃ無理だ。新しい電池があれば……）" },
    ],

    // ======== 2階廊下 ========
    enter_hall2: [
      { if: { notFlag: "hall2_seen" }, then: [
        { flag: "hall2_seen" },
        { face: "nostalgic", who: "唯", text: "2階だ。6年生の教室、この階だったよね" },
      ] },
      // 6年1組で昔話をしたあと、廊下に出たとき（びっくり3）
      { if: { flag: "class_talk_done", notFlag: "yui_gone" }, then: [{ call: "broadcast_noise" }] },
      // 放送室の鍵を持って戻ってきたとき
      { if: { has: "key", notFlag: "hide_hall2_done" }, then: [{ call: "hide_hall2" }] },
    ],

    broadcast_locked: [
      { sound: "locked", text: "放送室。鍵がかかっている。" },
      { if: { flag: "yui_gone" }, then: [
        { who: "零", text: "（放送室の鍵……職員室にあるはずだ）" },
      ] },
    ],

    // びっくり3：大音量のノイズ。唯がいなくなる
    broadcast_noise: [
      { text: "教室を出て、廊下を歩き出した、そのとき――" },
      { sound: "noise", shake: true, text: "ザッ……ザザ……ガサガサガサッ……！！" },
      { text: "天井のスピーカーから、割れたノイズが廊下じゅうに響きわたる。" },
      { wait: 1500 },
      { text: "……ノイズが、ぷつりと止んだ。" },
      { who: "零", text: "唯、今の……" },
      { flag: "yui_gone", text: "振り返ると、唯はいなかった。" },
      { who: "零", text: "……唯？" },
      { text: "返事はない。暗い廊下に、自分の声だけが響く。" },
      { who: "零", text: "（今のは校内放送だ。……誰かが、放送室にいる）" },
    ],

    // ======== 6年1組 ========
    enter_class61: [
      { if: { notFlag: "class_talk_done", has: "nametag" }, then: [{ call: "class_talk" }] },
    ],

    // 昔話のイベント（名札を持っていると始まる）
    class_talk: [
      { face: "nostalgic", who: "唯", text: "6年1組……。私の席、窓側の一番後ろだったんだ" },
      { who: "零", text: "俺はその前だった" },
      { who: "唯", text: "そう。だから、零くんの背中ばっかり見てた" },
      { text: "唯は、名札を指でなぞりながら笑った。" },
      { face: "smile", who: "唯", text: "この名札をつけてたころはさ、何も考えなくても、毎日楽しかったな" },
      { who: "零", text: "今は？" },
      { face: "sad", who: "唯", text: "……今は、ね" },
      { who: "唯", text: "仕事、うまくいかなくて。家にも、あんまり帰りたくなくて" },
      { who: "唯", text: "朝、目が覚めるたびに、ああ、また一日が始まるんだって思うの" },
      { who: "唯", text: "生きてるのって、こんなに疲れるんだね" },
      { who: "零", text: "唯……" },
      { who: "零", text: "……話してくれて、ありがとう" },
      { face: "blank", who: "唯", text: "……ごめん。せっかく会えたのに、暗い話して" },
      { face: "smile", who: "唯", text: "ほら、卒業アルバムとか、ないかな。教卓のとこ" },
      { flag: "class_talk_done" },
    ],

    // 違和感：新しい相合傘の落書き
    class_board: [
      { flag: "saw_board", text: "黒板の隅に、相合傘の落書きがある。「れい」「ゆい」。" },
      { text: "チョークの粉が、まだ新しい。……今日、書かれたものだ。" },
      { face: "smile", who: "唯", text: "……誰のいたずら？　小学生みたい" },
      { who: "零", text: "（俺じゃない。……誰が書いたんだ）" },
    ],

    // 違和感：唯の作文だけ最近塗りつぶされている
    class_essay: [
      { text: "後ろの棚に、卒業生の作文集「将来の夢」がある。12年前の、俺たちの学年のものだ。" },
      { flag: "saw_essay", text: "唯のページだけ、黒いペンで塗りつぶされている。" },
      { text: "インクは、まだ新しい。" },
      { face: "blank", who: "唯", text: "………" },
      { who: "唯", text: "……昔の夢なんて、恥ずかしいじゃん" },
    ],

    class_album: [
      { text: "教卓の横に、西小学校の卒業アルバムがある。12年前の、俺たちの代だ。" },
      { flag: "got_album", give: "album" },
      { face: "nostalgic", who: "唯", text: "わあ、みんな若い……。健太くん、このころから声大きかったよね" },
      { text: "裏表紙に、卒業式の日付が書いてある。「3月15日」。" },
    ],

    // ======== 音楽室 ========
    music_piano: [
      { if: { flag: "music_done" }, then: [
        { text: "ピアノの上の、卒業式で歌った曲の楽譜。これだけ、真新しい。" },
      ], else: [
        { flag: "music_done", text: "ピアノの上に、楽譜が1枚置いてある。" },
        { text: "……新しい。ほかの楽譜は日に焼けているのに、これだけ真っ白だ。" },
        { text: "曲は、卒業式で歌った合唱曲だった。" },
        // 唯がいなくなった後に来たときは、零ひとりの場面にする（唯の行は飛ばされ、返事だけ残ってしまうため）
        { if: { flag: "yui_gone" }, then: [
          { who: "零", text: "（卒業式で歌ったやつだ。……練習のとき、俺はずっと口パクだった）" },
          { who: "零", text: "（隣の唯に、ばればれだったっけ）" },
          { text: "誰もいない音楽室に、自分の息の音だけが聞こえる。" },
          { who: "零", text: "（……唯。どこにいるんだ）" },
        ], else: [
          { face: "nostalgic", who: "唯", text: "これ、卒業式で歌ったやつ！　零くん、練習のときずっと口パクだったよね" },
          { who: "零", text: "……バレてたのか" },
          { face: "smile", who: "唯", text: "ばればれ。隣で、笑いをこらえるの大変だったんだから" },
          { face: "nostalgic", who: "唯", text: "……あのころに、戻れたらいいのにね" },
        ] },
      ] },
    ],

    // ======== 放送室 ========
    enter_broadcast: [
      { if: { notFlag: "got_memo2" }, then: [
        { if: { notFlag: "broadcast_seen" }, then: [
          { flag: "broadcast_seen", text: "放送室。……誰もいない。" },
          { text: "マイクのスイッチが入れっぱなしだ。椅子が倒れ、原稿が床に散らばっている。" },
          { text: "誰かが、慌てて逃げ出したみたいだ。" },
        ] },
        { text: "――遠くで、足音がした。こっちへ戻ってくる。" },
        { who: "零", text: "（急がないと。30秒で調べよう）" },
        { timer: 30 },
      ] },
    ],

    broadcast_memo: [
      { stopTimer: true, text: "机の下に、破れた紙切れが落ちていた。" },
      { flag: "got_memo2", give: "memo2" },
      { text: "そばに、見覚えのあるキーホルダーが落ちている。健太がいつも鍵につけていたやつだ。" },
      { who: "零", text: "（健太が、ここにいた……？　このメモ、昇降口で拾ったのと同じ紙だ）" },
      { text: "……足音は、いつの間にか聞こえなくなっていた。" },
    ],

    // ======== 隠れる（放送のあと） ========
    // 正しい場所（safe: true）には、背景の絵に小さな手がかりを描いておく
    hide_hall1: [
      { loop: "footsteps", fadeIn: 5, text: "……足音。" },
      { text: "階段のほうから、誰かがゆっくり降りてくる。" },
      { who: "零", text: "（隠れないと――！）" },
      { hide: { seconds: 5, hold: 6, spots: [
        { name: "窓のカーテンの裏", x: 60, y: 360, w: 300, h: 220 },
        { name: "掲示板の陰", x: 740, y: 340, w: 260, h: 200 },
        { name: "階段下の物置", x: 1020, y: 380, w: 220, h: 230, safe: true, clue: "物置の戸の南京錠が外れている" },
      ] } },
      { flag: "hide_hall1_done", text: "足音は、昇降口のほうへ遠ざかっていった。" },
    ],

    hide_staffroom: [
      { loop: "footsteps", fadeIn: 5, text: "――廊下から、足音が近づいてくる。" },
      { text: "職員室の前で、止まった。" },
      { hide: { seconds: 5, hold: 6, spots: [
        { name: "先生の机の下", x: 160, y: 380, w: 320, h: 180 },
        { name: "掃除用具のロッカー", x: 600, y: 360, w: 200, h: 260 },
        { name: "窓のカーテンの裏", x: 1000, y: 400, w: 220, h: 260, safe: true, clue: "カーテンが床まで届いている" },
      ] } },
      { text: "扉が少しだけ開き……また閉まった。" },
      { text: "足音が、遠ざかっていく。" },
    ],

    hide_hall2: [
      { loop: "footsteps", fadeIn: 5, text: "2階に上がったとたん、廊下の奥で足音がした。" },
      { text: "こっちへ、来る。" },
      { hide: { seconds: 5, hold: 6, spots: [
        { name: "窓のカーテンの裏", x: 60, y: 360, w: 260, h: 220 },
        { name: "掃除用具入れ", x: 820, y: 330, w: 160, h: 240, safe: true, clue: "扉が少し開いていて、中にすき間がある" },
        { name: "廊下の端の暗がり", x: 1040, y: 380, w: 200, h: 220 },
      ] } },
      { flag: "hide_hall2_done", text: "足音は、階段のほうへ消えていった。" },
    ],

    // ======== アイテムの組み合わせ・使う ========
    combine_flashlight: [
      { take: ["flashlight_dim", "battery"] },
      { battery: 100, give: "flashlight" },
      { text: "電池を入れかえると、懐中電灯がしっかり明るくなった。" },
    ],

    combine_memo: [
      { take: ["memo1", "memo2"] },
      { give: "memo_full" },
      { text: "破れたメモを合わせると、一枚になった。" },
      { text: "「コンビニもトイレの話も、全部俺の仕込み。\n唯、最近元気ないらしいから励ましてやれよ」" },
      { who: "零", text: "……健太の字だ" },
      { who: "零", text: "（あいつが全部仕組んだのか。俺と唯を、会わせるために）" },
      { who: "零", text: "（放送を入れたのも、たぶん、隠れていた健太だ。……じゃあ、唯はどこへ）" },
      { wait: 800 },
      { sound: "door_open", text: "――1階のほうで、扉のきしむ音がした。" },
      { who: "零", text: "（家庭科室のほうだ）" },
    ],

    // ======== 家庭科室（結末） ========
    ending: [
      { unflag: "yui_gone" },
      { sound: "door_open", text: "家庭科室の扉が、少しだけ開いていた。" },
      { text: "月明かりの中、調理台の前に、誰かが立っている。" },
      { text: "流しの蛇口から、ぽたり、ぽたりと水が落ちている。" },
      { who: "零", text: "……唯？" },
      { face: "kitchen", who: "唯", text: "……零くん。来てくれたんだ" },
      { who: "零", text: "急にいなくなるから……心配したんだぞ" },
      { who: "唯", text: "ごめんね。あの放送を聞いたら、なんだか、ここに来なきゃって思って" },
      { text: "唯は、片手を背中に回したまま、調理台のふちをそっとなでた。" },
      { face: "nostalgic", who: "唯", text: "覚えてる？　6年生の調理実習。同じ班で、カレー作ったよね" },
      { who: "零", text: "……俺が玉ねぎ切って、泣いてたやつか" },
      { face: "smile", who: "唯", text: "そう。みんなに笑われて、零くん、耳まで真っ赤になってた" },
      { face: "nostalgic", who: "唯", text: "あの日のカレー、すごくおいしかったな。……あのころは、何でもおいしかった" },
      { who: "零", text: "唯、聞いてくれ。さっきの放送、健太だったんだ。全部、あいつが仕組んだことだった" },
      { who: "零", text: "コンビニで会ったのも、トイレの噂も。俺たちを、会わせようとして" },
      { who: "零", text: "唯が最近元気ないって、あいつ、ずっと気にしてたんだよ" },
      { face: "kitchen", who: "唯", text: "……うん。なんとなく、知ってたよ" },
      { who: "唯", text: "健太くん、昔から嘘が下手だもん" },
      { face: "blank", who: "唯", text: "でもね。私が辛いのは、本当なんだ" },
      { who: "唯", text: "……私ね、今日の夕方、ひとりでここに来たの" },
      { who: "唯", text: "最後に、もう一回だけ、見ておきたくて" },
      { who: "零", text: "最後……？" },
      // 6年1組で見たものによって変わる
      { if: { flag: "saw_board" }, then: [
        { who: "唯", text: "教室の黒板の相合傘。あれ、書いたの私なんだ" },
        { who: "零", text: "……誰のいたずら、って言ってたじゃないか" },
        { who: "唯", text: "うん。嘘ついた。……ごめんね" },
      ] },
      { if: { flag: "saw_essay" }, then: [
        { who: "唯", text: "作文を塗りつぶしたのも、私。「将来の夢」なんて、もう読みたくなかった" },
      ] },
      { if: { flag: "music_done" }, then: [
        { who: "唯", text: "音楽室の楽譜も。……卒業式の日に、戻りたかったの" },
      ] },
      { who: "唯", text: "みんな、元気出してって言う。健太くんも、零くんも、優しいね" },
      { face: "sad", who: "唯", text: "……優しいから。ひとりで行くのは、さびしいなって" },
      { who: "零", text: "唯……？" },
      { who: "零", text: "なあ、帰ろう。健太にも連絡して、三人でちゃんと話そう" },
      { who: "零", text: "辛いなら、俺も一緒に考えるから。……ひとりで抱えるなよ" },
      { face: "kitchen", who: "唯", text: "……やっぱり、零くんは優しいね" },
      { text: "唯が、一歩こちらへ近づいた。背中に回した手は、そのままだ。" },
      { who: "唯", text: "ねえ、零くん。小学生のとき、私のこと好きだったでしょ" },
      { who: "零", text: "……ああ。好きだった。卒業式の日、言おうと思ってたんだ" },
      { who: "零", text: "結局、何も言えなかったけど" },
      { who: "唯", text: "知ってたよ。卒業式の日、ずっとこっち見てたもん" },
      { who: "唯", text: "私もね、好きだったよ" },
      { who: "零", text: "唯……" },
      { who: "唯", text: "だから、待ってたの。零くんが、ここに来てくれるのを" },
      // びっくり4：会話の途中で突然暗転
      { hideYui: true, fade: "out", ms: 0, sound: "hit", shake: true },
      { text: "――突然、目の前が真っ暗になった。" },
      { text: "手から落ちた懐中電灯が、床の上で、あさっての方向を照らしている。" },
      { who: "唯", text: "だから――" },
      { who: "唯", text: "一緒に、死んで" },
      { sound: "stab", wait: 1800 },
      { text: "……お腹のあたりが、焼けるように熱い。" },
      { text: "唯の声が、遠くなっていく。" },
      { wait: 2500 },
      { stopLoop: "ambient", scene: "hospital" },
      { fade: "in", ms: 2500 },
      { text: "……白い天井。" },
      { text: "消毒液のにおい。規則正しい、機械の音。" },
      { loop: "phone", text: "枕元で、スマホが震えている。" },
      { text: "健太からの着信が、何度も光っていた。" },
      { fade: "out", ms: 2500 },
      { stopLoop: "phone", end: true },
    ],
  },
};
