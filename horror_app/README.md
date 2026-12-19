# 告白（静止画面の謎解きホラー）

HTML・CSS・JavaScript だけで動くブラウザゲームです。サーバーやデータベースは使いません。
スマホ（タップ）とパソコン（クリック）の両方で遊べます。

## フォルダの中身

| 場所 | 中身 |
| --- | --- |
| `index.html` / `style.css` | 画面の土台と見た目 |
| `data/scenes.js` | 部屋・調べる場所・会話・イベント（**文章や配置はここを直す**） |
| `data/items.js` | アイテムの名前・説明・組み合わせ |
| `data/assets.js` | 画像・音のファイル名の一覧 |
| `js/` | プログラム本体（ふだんは触らなくてよい） |
| `assets/images/` | 本番の画像を置く場所 |
| `assets/sounds/` | 本番の音を置く場所 |

---

## 1. 手元のパソコンで動かす

### いちばん簡単な方法
1. Finder で `horror_app` フォルダを開く
2. `index.html` をダブルクリックする（ブラウザで開きます）
3. 「スタート」を押す

### うまく動かないとき（ローカルサーバーで開く）
1. ターミナルを開く
2. 次の 2 行を順に入力して Enter
   ```bash
   cd ~/projects/ClaudeCode/horror_app
   python3 -m http.server 5004
   ```
3. ブラウザで http://127.0.0.1:5004/ を開く
4. 終わるときは、ターミナルで `Ctrl` + `C`

> 途中の進み具合はブラウザに保存されます。最初からやり直したいときは「スタート」を押してください。

---

## 2. 仮の画像・音を本番の素材に差し替える

### やり方
1. 下の表と**同じファイル名**で、画像は `assets/images/`、音は `assets/sounds/` に入れる
2. ブラウザを再読み込みする（ファイルがあればそれが使われ、無いものは仮の素材のまま）
3. 背景を差し替えたら、`data/scenes.js` の調べる場所の座標（`x`, `y`, `w`, `h`）を絵に合わせて直す
   - 画面は横 1280 × 縦 720。左上が `x: 0, y: 0`
   - 仮の画像のときは調べる場所が点線の枠で出るので、差し替える前に位置を確かめておくと楽です

> 拡張子を変えたいとき（`.png` → `.jpg`、`.mp3` → `.wav` など）は、`data/assets.js` の `file` を書きかえてください。

### 画像（`assets/images/`）

大きさの目安：背景・場面は **1280×720 の JPEG（.jpg）**、唯の立ち絵は **480×720 くらいの縦長で背景が透明な PNG**、アイテムは **128×128**。

| ファイル名 | 内容 |
| --- | --- |
| `title.jpg` | タイトル画面 |
| `convenience.jpg` | 深夜のコンビニ（プロローグ） |
| `gate.jpg` | 夜の西小学校・校門（プロローグ） |
| `entrance.jpg` | 昇降口 |
| `hall1.jpg` | 1階廊下 |
| `toilet.jpg` | 女子トイレ（一番奥の個室が閉まっている） |
| `toilet_open.jpg` | 女子トイレ（一番奥の個室が開いている） |
| `staffroom.jpg` | 職員室 |
| `infirmary.jpg` | 保健室 |
| `kitchen.jpg` | 家庭科室 |
| `stairs.jpg` | 階段 |
| `hall2.jpg` | 2階廊下 |
| `class61.jpg` | 6年1組 |
| `music.jpg` | 音楽室 |
| `broadcast.jpg` | 放送室 |
| `hospital.jpg` | 病院の天井（エンディング） |
| `gameover.jpg` | 扉のすき間から包丁の刃先だけが見える（ゲームオーバー） |
| `yui_smile.png` | 唯・笑顔 |
| `yui_nostalgic.png` | 唯・懐かしむ |
| `yui_sad.png` | 唯・沈んだ顔 |
| `yui_blank.png` | 唯・無表情 |
| `yui_kitchen.png` | 唯・家庭科室の姿 |
| `item_flashlight_dim.png` | 電池切れかけの懐中電灯 |
| `item_flashlight.png` | 懐中電灯（点く） |
| `item_coin.png` | 10円玉 |
| `item_memo1.png` | 破れたメモ（前半） |
| `item_memo2.png` | 破れたメモ（後半） |
| `item_memo_full.png` | 健太のメモ |
| `item_nametag.png` | 唯の古い名札 |
| `item_battery.png` | 電池 |
| `item_key.png` | 放送室の鍵 |
| `item_album.png` | 卒業アルバム |

**隠れる場面の手がかり**：正しい隠れ場所には、背景の絵に小さな手がかりを描いてください（仮の画像のときは文字で出ています）。
- 1階廊下：階段下の物置の戸の南京錠が外れている
- 職員室：窓のカーテンだけ床まで届いている
- 2階廊下：掃除用具入れの扉が少し開いている

### 音（`assets/sounds/`）

| ファイル名 | 内容 |
| --- | --- |
| `door_slam.m4a` | 昇降口の扉が閉まる大きな音（びっくり1） |
| `stall_bang.m4a` | トイレの個室を開けた瞬間の大きな音（びっくり2） |
| `noise.m4a` | スピーカーからの大音量のノイズ（びっくり3） |
| `hit.m4a` | 家庭科室で突然暗転するときの音（びっくり4） |
| `stab.m4a` | 刺される音（暗転中） |
| `knife.m4a` | ゲームオーバー（包丁の刃先） |
| `pickup.m4a` | アイテムを手に入れた |
| `unlock.m4a` | 鍵が開く |
| `locked.m4a` | 扉が開かない（ガチャガチャ） |
| `door_open.m4a` | 扉がきしんで開く |
| `select.m4a` | ボタンを押したときの小さな音 |
| `ambient.wav` | 夜の校舎の環境音（ずっとくり返す） |
| `footsteps.wav` | 近づいてくる足音（くり返す） |
| `heartbeat.wav` | 心臓の音（隠れているとき、くり返す） |
| `phone.wav` | スマホの振動（エンディング、くり返す） |

くり返す音は、最初と最後がつながるように作ると自然に聞こえます。

今入っている音は、すべて Codex に Python（標準ライブラリだけ）で計算して合成させたものです（外部の素材は使っていません）。
1 回だけ鳴る音は軽い AAC（`.m4a`）、くり返す音は `.wav` にしています。AAC や MP3 は先頭に短い無音が入り、ループのつなぎ目で途切れることがあるためです。

### 文章を直したいとき
`data/scenes.js` を開いて、`text: "…"` の中を書きかえます。ファイルの先頭に書き方の説明があります。
`"` や `,` を消してしまうと動かなくなるので、文字の中身だけを書きかえるのが安全です。

---

## 3. GitHub へプッシュする

このフォルダは GitHub の `ClaudeCode` リポジトリの中にあります。

1. ターミナルを開く
2. リポジトリのフォルダに移動
   ```bash
   cd ~/projects/ClaudeCode
   ```
3. 変更したファイルを確認
   ```bash
   git status
   ```
4. 記録（コミット）する
   ```bash
   git add horror_app
   git commit -m "告白の素材を差し替える"
   ```
5. GitHub へ送る（プッシュ）
   ```bash
   git push
   ```
6. ブラウザで https://github.com/junichirow/ClaudeCode を開き、`horror_app` フォルダが更新されていれば成功

---

## 4. Vercel で公開する

最初の 1 回だけ設定します。2 回目からは、GitHub にプッシュするだけで自動で公開し直されます。

1. https://vercel.com を開いてログインする（GitHub のアカウントでログインできます）
2. 右上の「Add New…」→「Project」を選ぶ
3. 「Import Git Repository」の一覧から `ClaudeCode` の「Import」を押す
4. 設定画面で次のようにする
   - **Project Name**：好きな名前（例 `kokuhaku`。これが公開アドレスの一部になります）
   - **Framework Preset**：`Other`
   - **Root Directory**：「Edit」を押して `horror_app` を選ぶ
   - **Build and Output Settings**：何も変えない（ビルドは不要です）
5. 「Deploy」を押す
6. 1 分ほどで完成画面が出るので、表示されたアドレス（`https://〜.vercel.app`）を開いて遊べるか確かめる

> すでに Vercel にある「家族のタスク」（`claude-code` プロジェクト）とは別のプロジェクトになります。同じリポジトリから 2 つ公開している形です。
