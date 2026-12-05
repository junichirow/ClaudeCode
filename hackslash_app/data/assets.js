// ============================================================
// 画像と音の一覧
// ============================================================
// ・画像は assets/images/、音は assets/sounds/ に、file に書いた名前で置くと使われます。
// ・ファイルが無いときは、自動で図形（画像）・合成音（音）になります。
// ・画像は size の大きさ（横, 縦）に合わせて表示されます。ドット絵はこの大きさで描くときれいです。
// ・キャラクターは「右向き」で描いてください（左向きは自動で反転します）。
// ・名前に _sleep が付く画像は、倒されて眠っている姿です。無ければ普段の姿を暗くして使います。
// ・左側の名前（bear や wolf）はプログラムから呼ぶための名前なので変えないでください。
// ・拡張子を変えたいとき（.png → .webp、.mp3 → .ogg など）は、ここの file を書きかえてください。
// ============================================================

window.ASSET_LIST = {
  images: {
    // ---- キャラクター（右向き、背景は透明の PNG） ----
    bear:          { file: "bear.png",          size: [32, 32] },
    bear_sleep:    { file: "bear_sleep.png",    size: [32, 32] },
    wolf:          { file: "wolf.png",          size: [32, 32] },
    wolf_sleep:    { file: "wolf_sleep.png",    size: [32, 32] },
    crow:          { file: "crow.png",          size: [24, 24] },
    crow_sleep:    { file: "crow_sleep.png",    size: [24, 24] },
    owl:           { file: "owl.png",           size: [28, 28] },
    owl_sleep:     { file: "owl_sleep.png",     size: [28, 28] },
    boar:          { file: "boar.png",          size: [40, 32] },
    boar_sleep:    { file: "boar_sleep.png",    size: [40, 32] },
    frog:          { file: "frog.png",          size: [24, 24] },
    frog_sleep:    { file: "frog_sleep.png",    size: [24, 24] },
    stoat:         { file: "stoat.png",         size: [24, 20] },
    stoat_sleep:   { file: "stoat_sleep.png",   size: [24, 20] },
    // ステージ 3 の凍った色違い。無ければ普段の絵を青白くして使う
    wolf_frozen:   { file: "wolf_frozen.png",   size: [32, 32] },
    crow_frozen:   { file: "crow_frozen.png",   size: [24, 24] },
    owl_frozen:    { file: "owl_frozen.png",    size: [28, 28] },
    boar_frozen:   { file: "boar_frozen.png",   size: [40, 32] },
    frog_frozen:   { file: "frog_frozen.png",   size: [24, 24] },

    // ---- ボス ----
    polarBear:       { file: "polar_bear.png",       size: [64, 64] }, // 北の王シロクマ
    polarBear_sleep: { file: "polar_bear_sleep.png", size: [64, 64] }, // 倒されて眠った姿

    // ---- タイトル画面の背景（無ければ図形で描く） ----
    title:         { file: "title.png",         size: [640, 360] },

    // ---- 宝箱 ----
    chest:         { file: "chest.png",         size: [24, 20] },
    chest_open:    { file: "chest_open.png",    size: [24, 20] },

    // ---- 武器（右向きに水平に置いた絵。持っているときは攻撃の向きに回る） ----
    // 普通とレアは同じ絵で、光の色で見分ける。伝説は _legend の付いた絵（無ければ普通の絵）
    weapon_sword:        { file: "weapon_sword.png",        size: [24, 24] },
    weapon_spear:        { file: "weapon_spear.png",        size: [32, 32] },
    weapon_gun:          { file: "weapon_gun.png",          size: [24, 24] },
    weapon_sword_legend: { file: "weapon_sword_legend.png", size: [24, 24] },
    weapon_spear_legend: { file: "weapon_spear_legend.png", size: [32, 32] },
    weapon_gun_legend:   { file: "weapon_gun_legend.png",   size: [24, 24] },

    // ---- スキル ----
    shark:         { file: "shark.png",         size: [24, 14] }, // 霊のサメ（右向き。半透明で表示される）

    // ---- 地面と木（1 マス分、すき間なく並べられる絵） ----
    ground_forest: { file: "ground_forest.png", size: [32, 32] },
    tree_forest:   { file: "tree_forest.png",   size: [32, 32] },
    water_forest:  { file: "water_forest.png",  size: [32, 32] },
    ground_swamp:  { file: "ground_swamp.png",  size: [32, 32] },
    tree_swamp:    { file: "tree_swamp.png",    size: [32, 32] },
    water_swamp:   { file: "water_swamp.png",   size: [32, 32] },
    ground_snow:   { file: "ground_snow.png",   size: [32, 32] },
    tree_snow:     { file: "tree_snow.png",     size: [32, 32] },
    water_snow:    { file: "water_snow.png",    size: [32, 32] },
    ground_spring: { file: "ground_spring.png", size: [32, 32] }, // ボスを倒したあと、春になった雪原
    tree_spring:   { file: "tree_spring.png",   size: [32, 32] },
    water_spring:  { file: "water_spring.png",  size: [32, 32] },
  },

  // volume は音の大きさ（0〜1）
  sounds: {
    swing:       { file: "swing.mp3",       volume: 0.6 }, // 剣を振る
    hit:         { file: "hit.mp3",         volume: 0.7 }, // 攻撃が当たる
    hurt:        { file: "hurt.mp3",        volume: 0.8 }, // クマがダメージを受ける
    sleep:       { file: "sleep.mp3",       volume: 0.6 }, // 敵が眠る（霊が抜ける）
    wolf_attack: { file: "wolf_attack.mp3", volume: 0.5 }, // オオカミが飛びかかる
    thrust:      { file: "thrust.mp3",      volume: 0.6 }, // 槍で突く
    shoot:       { file: "shoot.mp3",       volume: 0.4 }, // 銃を撃つ
    special:     { file: "special.mp3",     volume: 0.7 }, // 伝説の武器の特別な攻撃
    drop:        { file: "drop.mp3",        volume: 0.6 }, // 武器が落ちる
    pickup:      { file: "pickup.mp3",      volume: 0.7 }, // 武器を拾う
    exp:         { file: "exp.mp3",         volume: 0.3 }, // 経験値の玉を拾う
    levelup:     { file: "levelup.mp3",     volume: 0.8 }, // レベルアップ
    shark:       { file: "shark.mp3",       volume: 0.5 }, // 霊のサメが噛みつく
    barrier:     { file: "barrier.mp3",     volume: 0.7 }, // バリア
    purify:      { file: "purify.mp3",      volume: 0.8 }, // 浄化の魔法
    feather:     { file: "feather.mp3",     volume: 0.5 }, // カラスが羽を飛ばす
    owl:         { file: "owl.mp3",         volume: 0.6 }, // フクロウが急降下の構え
    boar:        { file: "boar.mp3",        volume: 0.6 }, // イノシシが突進の構え
    bubble:      { file: "bubble.mp3",      volume: 0.5 }, // カエルが泡を吐く
    mound:       { file: "mound.mp3",       volume: 0.6 }, // オコジョの雪が盛り上がる
    chest:       { file: "chest.mp3",       volume: 0.8 }, // 宝箱を開ける
    gate:        { file: "gate.mp3",        volume: 0.8 }, // 広場の柵が閉じる・開く
    clear:       { file: "clear.mp3",       volume: 0.8 }, // ステージクリア
    boss_wind:   { file: "boss_wind.mp3",   volume: 0.7 }, // シロクマが前足を振り上げる
    roar:        { file: "roar.mp3",        volume: 0.9 }, // シロクマがほえる
    slam:        { file: "slam.mp3",        volume: 0.9 }, // 地面を叩く・木にぶつかる
    icicle:      { file: "icicle.mp3",      volume: 0.5 }, // つららが落ちる
    spring:      { file: "spring.mp3",      volume: 0.8 }, // 冬が終わり春が戻る
    click:       { file: "click.mp3",       volume: 0.6 }, // ボタン
    gameover:    { file: "gameover.mp3",    volume: 0.8 }, // ゲームオーバー

    // ---- 音楽（くり返し流れる） ----
    bgm_forest:  { file: "bgm_forest.mp3",  volume: 0.45, loop: true }, // ステージ 1
    bgm_swamp:   { file: "bgm_swamp.mp3",   volume: 0.45, loop: true }, // ステージ 2
    bgm_snow:    { file: "bgm_snow.mp3",    volume: 0.45, loop: true }, // ステージ 3
    bgm_title:   { file: "bgm_title.mp3",   volume: 0.45, loop: true }, // タイトル
    bgm_boss:    { file: "bgm_boss.mp3",    volume: 0.5,  loop: true }, // ボス戦
    bgm_ending:  { file: "bgm_ending.mp3",  volume: 0.5,  loop: true }, // エンディング
  },
};
