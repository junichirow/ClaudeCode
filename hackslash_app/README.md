# クマクマファンタジー

スマホとパソコンのブラウザで遊べる、1 人用の見下ろし型ハック＆スラッシュ。
HTML・CSS・JavaScript（Canvas）だけで作っていて、ビルドもサーバーもいりません。

北の王シロクマが「永遠の冬」の呪いをかけ、森の動物たちが心を失って暴れ出した。
冬眠から目覚めたクマだけが呪いを受けず、春を取り戻すため北へ向かう。

## 遊び方

| | スマホ（横向き） | パソコン |
|---|---|---|
| 移動 | 画面の左半分に指を置いて動かす | W A S D ／ 矢印キー |
| 攻撃 | 右下の「攻撃」（押しっぱなしで攻撃し続ける） | J ／ スペース |
| バリア | 「バリア」（覚えたときだけ出る） | K |
| 浄化の魔法 | 「魔法」（覚えたときだけ出る） | L |
| 武器を拾う | 「拾う」（武器の近くでだけ出る） | E |
| 一時停止 | 右上の II | Esc |

- ステージは 3 つ（夜の森 → 霧の沼 → 凍てつく雪原）。左のスタートから右の出口へ進む。最後はボスの北の王シロクマ
- 「広場」に入ると柵が閉じ、敵をすべて倒すまで出られない
- 宝箱をさわると武器が出て、体力も回復する
- 武器は 1 つだけ持てる（剣・槍・銃）。光の色が強さ：白＝普通、青＝レア、金＝伝説
- レベルアップすると 3 つの候補からスキルを 1 つ選ぶ（同じスキルは最大レベル 3）
- ステージをクリアするたびに自動で保存され、タイトルの「つづきから」で続きを遊べる
- ゲームオーバーになると、そのステージの最初から（武器・スキルもそのステージを始めたときに戻る）

## 手元で動かす

```bash
cd hackslash_app
python3 -m http.server 8080
```

- パソコン：http://localhost:8080
- スマホ：Mac と同じ Wi-Fi につなぎ、`http://<Mac の IP>:8080` を開く（Mac の IP は `ipconfig getifaddr en0` で調べる）

**注意**：このサーバーは、動かしている間、同じ Wi-Fi のだれからでも見られます。
- 必ず `hackslash_app` フォルダの中で動かす。リポジトリの一番上（`ClaudeCode`）で動かすと、ほかのアプリの `.env`（パスワードや秘密の鍵）まで見えてしまう
- カフェなどの共用の Wi-Fi では使わない。パソコンだけで遊ぶときは `python3 -m http.server 8080 --bind 127.0.0.1` にすると、ほかの機械からは見えない
- 遊び終わったら `Ctrl + C` で止める

`index.html` をダブルクリックで開いても遊べますが、その場合は `assets/sounds/` の音が読めません（ブラウザの決まりで、ファイルを直接開くと音のファイルを読み込めないため。仮の合成音になります）。

ためし用に、アドレスの最後に次を付けられます。

| 付けるもの | 動き |
|---|---|
| `?fps` | 左下に fps（1 秒に描く回数）と描画にかかった時間を出す |
| `?stage=1` | 「スタート」をステージ 2 から始める（`?stage=2` ならステージ 3） |
| `?bench=80` | 最初からオオカミを 80 体出す（重さの確認用） |

組み合わせるときは `?stage=2&fps` のように `&` でつなぎます。

## 数値を変える（data/ フォルダ）

コードを読まなくても、`data/` のファイルの数字を書きかえて保存し、ブラウザを再読み込みすれば変わります。どのファイルも日本語の説明付きです。

| ファイル | 中身 |
|---|---|
| `data/config.js` | クマの体力・速さ、敵の同時に出る数の上限、手ごたえ（止まる時間・画面のゆれ） |
| `data/weapons.js` | 剣・槍・銃の攻撃力・範囲・速さ、強さの 3 段階の倍率、追加効果、伝説の特別な攻撃、敵が落とす武器の割合 |
| `data/enemies.js` | 6 種類の敵の体力・速さ・攻撃力・経験値・合図の長さ、凍った色違いの倍率 |
| `data/boss.js` | シロクマの体力、段階が変わる割合、各攻撃の強さと合図の長さ |
| `data/skills.js` | 6 種類のスキルのレベルごとの数値と説明、レベルアップに必要な経験値 |
| `data/stages.js` | 3 ステージの地図（文字で描く）、外から湧く敵、広場の敵の波、宝箱の中身 |
| `data/assets.js` | 画像と音のファイル名と大きさ |
| `data/music.js` | 音楽のファイルが無いときに流れる、合成の曲（音符・速さ・音色） |
| `data/credits.js` | クレジット画面の文章 |

## 画像と音を差し替える

画像は `assets/images/`、音は `assets/sounds/` に、下の表のファイル名で置くだけで使われます（コードの書きかえはいりません）。置いていないものは、今までどおり図形・合成音のままです。

- 画像は背景が透明の PNG。キャラクターと武器は**右向き**で描く（左向きは自動で反転）
- 表の大きさで描くと、ぼやけずにきれいに出ます（違う大きさでも、表の大きさに縮めて・広げて表示）
- `_sleep` は倒されて眠っている姿、`_frozen` はステージ 3 の凍った色違い。無ければ普段の絵の色を変えて使う
- 地面・木・水は 1 マス分（32×32）で、上下左右にすき間なく並べられる絵
- 音は MP3。名前や拡張子を変えたいときは `data/assets.js` の `file` を書きかえる
- 素材を使ったら、作者名とサイト名を `data/credits.js` に書く

### 画像（assets/images/）

| ファイル名 | 大きさ | 何の絵か |
|---|---|---|
| `bear.png` / `bear_sleep.png` | 32×32 | クマ（主人公）／ 倒れた姿 |
| `wolf.png` / `wolf_sleep.png` / `wolf_frozen.png` | 32×32 | オオカミ |
| `crow.png` / `crow_sleep.png` / `crow_frozen.png` | 24×24 | カラス |
| `owl.png` / `owl_sleep.png` / `owl_frozen.png` | 28×28 | フクロウ |
| `boar.png` / `boar_sleep.png` / `boar_frozen.png` | 40×32 | イノシシ |
| `frog.png` / `frog_sleep.png` / `frog_frozen.png` | 24×24 | カエル |
| `stoat.png` / `stoat_sleep.png` | 24×20 | オコジョ |
| `polar_bear.png` / `polar_bear_sleep.png` | 64×64 | ボス・北の王シロクマ |
| `weapon_sword.png` / `weapon_sword_legend.png` | 24×24 | 剣（普通・レア）／ 伝説の剣 |
| `weapon_spear.png` / `weapon_spear_legend.png` | 32×32 | 槍 |
| `weapon_gun.png` / `weapon_gun_legend.png` | 24×24 | 銃 |
| `shark.png` | 24×14 | 霊のサメ（半透明で表示される） |
| `chest.png` / `chest_open.png` | 24×20 | 宝箱（閉じた・開いた） |
| `ground_forest.png` / `tree_forest.png` / `water_forest.png` | 32×32 | ステージ 1 の地面・木・水 |
| `ground_swamp.png` / `tree_swamp.png` / `water_swamp.png` | 32×32 | ステージ 2 の地面・木・水 |
| `ground_snow.png` / `tree_snow.png` / `water_snow.png` | 32×32 | ステージ 3 の地面・木・凍った池 |
| `ground_spring.png` / `tree_spring.png` / `water_spring.png` | 32×32 | ボスを倒して春になった雪原 |
| `title.png` | 640×360 | タイトル画面の背景 |

### 音（assets/sounds/）

| ファイル名 | いつ鳴るか |
|---|---|
| `bgm_title.mp3` | タイトル（くり返し） |
| `bgm_forest.mp3` / `bgm_swamp.mp3` / `bgm_snow.mp3` | ステージ 1・2・3（くり返し） |
| `bgm_boss.mp3` | ボス戦（くり返し） |
| `bgm_ending.mp3` | エンディング（くり返し） |
| `swing.mp3` / `thrust.mp3` / `shoot.mp3` | 剣を振る / 槍で突く / 銃を撃つ |
| `special.mp3` | 伝説の武器の特別な攻撃 |
| `hit.mp3` | 攻撃が当たる |
| `hurt.mp3` | クマがダメージを受ける |
| `sleep.mp3` | 敵が眠る（黒い霊が抜ける） |
| `wolf_attack.mp3` | オオカミが飛びかかる |
| `feather.mp3` | カラスが羽を飛ばす |
| `owl.mp3` | フクロウが急降下の構え |
| `boar.mp3` | イノシシ・シロクマが突進の構え |
| `bubble.mp3` | カエルが毒の泡を吐く |
| `mound.mp3` | オコジョの雪が盛り上がる |
| `boss_wind.mp3` | シロクマが前足を振り上げる |
| `roar.mp3` | シロクマがほえる |
| `slam.mp3` | シロクマが地面を叩く・木にぶつかる |
| `icicle.mp3` | つららが落ちる |
| `drop.mp3` / `pickup.mp3` | 武器が落ちる / 武器を拾う |
| `exp.mp3` / `levelup.mp3` | 経験値の玉を拾う / レベルアップ |
| `shark.mp3` / `barrier.mp3` / `purify.mp3` | 霊のサメが噛む / バリア / 浄化の魔法 |
| `chest.mp3` / `gate.mp3` | 宝箱を開ける / 広場の柵が閉じる・開く |
| `clear.mp3` / `gameover.mp3` / `spring.mp3` | ステージクリア / ゲームオーバー / 春が戻る |
| `click.mp3` | ボタン |

音の大きさは `data/assets.js` の `volume`（0〜1）で変えられます。

音楽（`bgm_〇〇.mp3`）が無いときは、`data/music.js` に音符で書いた曲をブラウザで合成して流します。MP3 を置けばそちらが優先されます。曲の書き方は `data/music.js` の先頭に書いてあります。

**フリー素材の音楽について**：このリポジトリは公開なので、`assets/sounds/` に入れた MP3 はだれでもダウンロードできます。フリー素材のサイトの多くは「音楽ファイルそのものを配ること」を禁止しているので、置く前にそのサイトの利用規約を確認してください。

## 公開（Vercel）

1. GitHub にプッシュしておく
2. https://vercel.com にログインし、「Add New…」→「Project」で、このリポジトリを「Import」
3. 「Root Directory」の「Edit」で `hackslash_app` を選ぶ
4. 「Framework Preset」は「Other」のまま、Build Command などは空のままで「Deploy」
5. 表示されたアドレス（`https://〜.vercel.app`）を開けば遊べる。以後は `main` にプッシュするたびに自動で更新される

`vercel.json` で、外部のサイトから何も読み込ませない設定（CSP）などのセキュリティヘッダーを付けています。HTML にインラインの `<script>` や `style=` を書くと動かなくなるので、JavaScript と CSS は別のファイルに書いてください。

## ファイル構成

| 場所 | 中身 |
|---|---|
| `index.html` / `style.css` | 画面の骨組み（HUD・ボタン・各画面）と見た目 |
| `js/main.js` | 起動・ゲームループ（1/60 秒ずつ更新）・画面の切り替え・ステージ・エンディング |
| `js/input.js` | キーボードとタッチ（指ごとに区別して同時操作） |
| `js/world.js` | 地図・壁との当たり・地面の絵・広場・宝箱・出口・霧と雪 |
| `js/player.js` / `js/weapons.js` | クマ / 武器の攻撃 |
| `js/enemies.js` / `js/boss.js` | 6 種類の敵 / シロクマ |
| `js/skills.js` / `js/exp.js` | スキル / 経験値とレベル |
| `js/items.js` / `js/projectiles.js` / `js/hazards.js` | 落ちている武器 / 飛ぶもの / 毒沼・つらら |
| `js/effects.js` / `js/hud.js` | 演出 / 画面上部の表示 |
| `js/assets.js` / `js/shapes.js` / `js/sound.js` | 画像の読み込み / 仮の図形 / 音（無いときは合成音） |
| `js/save.js` / `js/pool.js` | セーブ / 入れ物の使い回しと当たり判定のマス目 |

敵が多くてもスマホでなめらかに動くよう、画面は 280 点の高さで描いて拡大し、敵・弾・演出は入れ物を使い回し（ゲーム中に新しく作らない）、当たり判定は近くのマス目だけ調べています。
