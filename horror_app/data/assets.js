// ============================================================
// 画像と音の一覧
// ============================================================
// ・画像は assets/images/、音は assets/sounds/ に、file に書いた名前で置くと使われます。
// ・ファイルが無いときは、自動で仮の画像（label の文字を書いた暗い四角）・仮の音（合成音）になります。
// ・拡張子を変えたいとき（.png → .jpg、.mp3 → .wav など）は、ここの file を書きかえてください。
// ・左側の名前（title や entrance）は、scenes.js から呼ぶための名前なので変えないでください。
//
// 画像の大きさの目安
//   背景・場面：1280×720（16:9）の JPEG（PNG より軽く、スマホでも早く開ける）
//   唯の立ち絵（yui_ で始まるもの）：480×720 くらいの縦長。背景を透明にした PNG
//   アイテム（item_ で始まるもの）：128×128 の正方形
// ============================================================

window.ASSET_LIST = {
  images: {
    // ---- タイトル・物語の場面 ----
    title:        { file: "title.jpg",        label: "タイトル画面" },
    convenience:  { file: "convenience.jpg",  label: "深夜のコンビニ" },
    gate:         { file: "gate.jpg",         label: "夜の西小学校（校門）" },
    hospital:     { file: "hospital.jpg",     label: "病院の天井" },
    gameover:     { file: "gameover.jpg",     label: "扉のすき間から包丁の刃先" },

    // ---- 1階 ----
    entrance:     { file: "entrance.jpg",     label: "昇降口" },
    hall1:        { file: "hall1.jpg",        label: "1階廊下" },
    toilet:       { file: "toilet.jpg",       label: "女子トイレ（一番奥）" },
    toilet_open:  { file: "toilet_open.jpg",  label: "女子トイレ（個室が開いている）" },
    staffroom:    { file: "staffroom.jpg",    label: "職員室" },
    infirmary:    { file: "infirmary.jpg",    label: "保健室" },
    kitchen:      { file: "kitchen.jpg",      label: "家庭科室" },

    // ---- 2階 ----
    stairs:       { file: "stairs.jpg",       label: "階段" },
    hall2:        { file: "hall2.jpg",        label: "2階廊下" },
    class61:      { file: "class61.jpg",      label: "6年1組" },
    music:        { file: "music.jpg",        label: "音楽室" },
    broadcast:    { file: "broadcast.jpg",    label: "放送室" },

    // ---- 唯の立ち絵（表情5種） ----
    yui_smile:     { file: "yui_smile.png",     label: "唯（笑顔）" },
    yui_nostalgic: { file: "yui_nostalgic.png", label: "唯（懐かしむ）" },
    yui_sad:       { file: "yui_sad.png",       label: "唯（沈んだ顔）" },
    yui_blank:     { file: "yui_blank.png",     label: "唯（無表情）" },
    yui_kitchen:   { file: "yui_kitchen.png",   label: "唯（家庭科室）" },

    // ---- アイテム ----
    item_flashlight_dim: { file: "item_flashlight_dim.png", label: "懐中電灯（切れかけ）" },
    item_flashlight:     { file: "item_flashlight.png",     label: "懐中電灯" },
    item_coin:           { file: "item_coin.png",           label: "10円玉" },
    item_memo1:          { file: "item_memo1.png",          label: "メモ（前半）" },
    item_memo2:          { file: "item_memo2.png",          label: "メモ（後半）" },
    item_memo_full:      { file: "item_memo_full.png",      label: "健太のメモ" },
    item_nametag:        { file: "item_nametag.png",        label: "唯の名札" },
    item_battery:        { file: "item_battery.png",        label: "電池" },
    item_spare_battery:  { file: "item_spare_battery.png",  label: "予備の電池" },
    item_key:            { file: "item_key.png",            label: "放送室の鍵" },
    item_album:          { file: "item_album.png",          label: "卒業アルバム" },
  },

  sounds: {
    // ---- びっくり演出 ----
    door_slam:  { file: "door_slam.mp3",  label: "昇降口の扉が閉まる大きな音（びっくり1）" },
    stall_bang: { file: "stall_bang.mp3", label: "トイレの個室を開けた瞬間の大きな音（びっくり2）" },
    noise:      { file: "noise.mp3",      label: "スピーカーからの大音量のノイズ（びっくり3）" },
    hit:        { file: "hit.mp3",        label: "家庭科室で突然暗転するときの音（びっくり4）" },
    // ---- 効果音 ----
    stab:       { file: "stab.mp3",       label: "刺される音（暗転中）" },
    knife:      { file: "knife.mp3",      label: "ゲームオーバー（包丁の刃先）" },
    pickup:     { file: "pickup.mp3",     label: "アイテムを手に入れた" },
    unlock:     { file: "unlock.mp3",     label: "鍵が開く" },
    locked:     { file: "locked.mp3",     label: "扉が開かない（ガチャガチャ）" },
    door_open:  { file: "door_open.mp3",  label: "扉がきしんで開く" },
    select:     { file: "select.mp3",     label: "ボタンを押したときの小さな音" },
    // ---- くり返し鳴る音（ループ） ----
    ambient:    { file: "ambient.mp3",    label: "夜の校舎の環境音（ずっと流れる）" },
    footsteps:  { file: "footsteps.mp3",  label: "近づいてくる足音" },
    heartbeat:  { file: "heartbeat.mp3",  label: "心臓の音（隠れているとき）" },
    phone:      { file: "phone.mp3",      label: "スマホの振動（エンディング）" },
  },
};
