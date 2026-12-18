# 睡眠アプリ（アラーム付き）

自分専用の睡眠記録とアラーム。Android の Chrome で、寝るときにこのページを開いたまま（充電しながら、画面をつけたまま）使います。

- Next.js（App Router・TypeScript）
- データベース：Neon（Postgres）。`@neondatabase/serverless` でつなぐ
- 公開先：Vercel

## できること

- **おやすみ／おはよう**：ボタンで就寝・起床の時刻を記録し、睡眠時間を計算して表示
- **記録の一覧**：新しい順。「修正」で時刻の書きかえと削除
- **アラーム**：設定した時刻（日本時間）に音を繰り返し鳴らす。小さい音から始めて、15 秒かけて 100% まで大きくする（`src/client/alarm.ts` の `START_VOLUME`・`FADE_SECONDS`）
  - 「おやすみ」を押すと、画面がスリープしないようにする（Screen Wake Lock）。対応していないブラウザでは注意を表示
  - 「おやすみ」を押したときに音の再生許可を取っておくので、ブラウザの自動再生の制限で鳴らない、ということを防ぐ
- **アラームの音**：標準の音（ピピピッ 3 種類・チャイム・ベル・小鳥のさえずり・マリンバ）から選べる。どれも `src/client/sounds.ts` がその場で WAV を作る。選んだ音はこの端末の localStorage（`sleep-alarm-sound`）に置く
- **好きな音**：設定で音声ファイル（mp3 など）を選ぶと、このスマホの中（IndexedDB）にだけ保存して使う。サーバーには送らない
- **キャラクター**：ドット絵のオリジナルキャラ（`src/components/Buddy.tsx`）。起きている＝にこにこ、寝ている＝ナイトキャップで Zzz、鳴っている＝ぴょんぴょん跳ねる
- **アプリとして追加（PWA）**：Mac の Chrome・Edge ならアドレスバーの右の「インストール」ボタン（またはメニューの「キャスト、保存、共有」→「ページをアプリとしてインストール」）、Android の Chrome ならメニューの「ホーム画面に追加」→「インストール」で、アプリのように独立した窓で開ける。アイコンはキャラクターの寝ている姿。デスクトップで使うときは、Mac がスリープすると鳴らないのでふたを閉じない
- **スヌーズ**：音を止めて、設定の分数（はじめは 10 分）後にまた鳴らす。「止める」で完全に止めて起床時刻を記録

## 使うときの注意

- 画面が消える・別のアプリに切り替える・Chrome を閉じると、アラームは鳴りません（ブラウザの中で鳴らしているため）。寝るときは **このページを前に出したまま、充電しながら** 置いてください
- 寝ている途中でページを読み込み直したときは「タップしてアラームを有効にする」が出ます。タップしないと音が鳴らせません
- 音は「メディアの音量」で鳴ります。メディアの音量が 0 だと聞こえません。ふつうの Android はマナーモード（バイブ・サイレント）でもメディアの音は鳴りますが、機種によってはマナーモードでメディアの音も消す設定があります（その場合はブラウザからは鳴らせないので、スマホの設定でメディアの音を消さないようにしてください）。寝る前に、マナーモードにした状態で設定の「ためしに鳴らす」で確かめてください（「ためしに鳴らす」は最初から 100% の音量）

## ファイルの構成

```
db/schema.sql                 テーブルを作る SQL（Neon で 1 回だけ実行）
src/app/page.tsx              トップ（ログインしていなければ /login へ）
src/app/login/page.tsx        ログイン画面
src/app/api/...               データの読み書き（すべてログインが必要）
src/app/manifest.ts           アプリとして追加するためのマニフェスト（/manifest.webmanifest）
public/icons/                 アイコン（icon.svg が元。PNG は Chrome のヘッドレスで描き出した）
src/lib/auth.ts               パスワードの確認と Cookie の署名
src/lib/db.ts                 Neon への接続
src/lib/time.ts               日本時間の表示・睡眠時間・次のアラーム時刻の計算
src/components/SleepApp.tsx   画面全体（起きている／寝ている／鳴っている）
src/client/alarm.ts           アラームの音（再生許可の取り方・だんだん大きくする音量もここ）
src/client/sounds.ts          標準の音（何種類か）の WAV をその場で作る
src/components/Buddy.tsx      ドット絵のキャラクター
src/client/wakeLock.ts        画面のスリープを止める
src/client/soundStore.ts      好きな音を IndexedDB に、どの音を使うかを localStorage に保存
tests/                        テスト（vitest）
```

## .env.local の書き方

パソコンで動かすときは、`sleep_app/.env.local` というファイルを作って次のように書きます（値は例です。自分のものに置きかえてください）。
このファイルは `.gitignore` に入っているので、GitHub には上がりません。

```
DATABASE_URL=postgresql://neondb_owner:abcdefg@ep-example-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
APP_PASSWORD=my-sleep-password-123
SESSION_SECRET=Vq3x9Lk2Pz7Rw1Nc5Ht8Jy4Bm6Fd0Gs2Qa
```

| 名前 | 中身 |
| --- | --- |
| `DATABASE_URL` | Neon の接続文字列 |
| `APP_PASSWORD` | ログインのパスワード（8 文字以上）。変えると、今ログインしている端末はすべてログアウトされる |
| `SESSION_SECRET` | ログイン状態の Cookie に署名するための、でたらめな文字列（32 文字以上）。ターミナルで `openssl rand -base64 32` を実行すると作れる |

## パソコンで動かす

```bash
cd sleep_app
npm install        # 最初の 1 回だけ
npm run dev        # http://localhost:5005 で起動
npm test           # テスト
npm run build      # 公開前の確認（型チェックとビルド）
```

## 公開の手順

### Neon（データベース）

1. https://neon.tech にアクセスし、GitHub アカウントなどでサインアップする
2. 「New Project」でプロジェクトを作る。名前は `sleep-app` など。Region（場所）は日本に近い Asia Pacific のもの（Tokyo があれば Tokyo、無ければ Singapore）を選ぶ
3. 左のメニューの「SQL Editor」を開き、`db/schema.sql` の中身を全部貼り付けて「Run」を押す
4. 左のメニューの「Tables」で `sleep_records`・`settings`・`login_failures` の 3 つができていることを確かめる
5. プロジェクトのトップ（Dashboard）の「Connect」ボタンを押し、表示された接続文字列（`postgresql://` で始まるもの）をコピーする。これが `DATABASE_URL` になる。パスワードが入っているので、人に見せない

### GitHub に push

6. ターミナルでリポジトリのいちばん上（`ClaudeCode`）に移動する
7. `git status` で、`sleep_app/` が追加されていること、`.env.local` や `node_modules/` が **含まれていない** ことを確かめる
8. 次を実行する

   ```bash
   git add sleep_app .gitignore CLAUDE.md
   git commit -m "睡眠アプリ（アラーム付き）を追加する"
   git push origin main
   ```

### Vercel に公開

9. https://vercel.com に GitHub アカウントでログインし、「Add New…」→「Project」を押す
10. 一覧から `ClaudeCode` リポジトリの「Import」を押す
11. 「Root Directory」の「Edit」を押して `sleep_app` を選ぶ。Framework Preset が「Next.js」になっていることを確かめる
12. 「Environment Variables」を開き、`DATABASE_URL`・`APP_PASSWORD`・`SESSION_SECRET` の 3 つを入れる（値は手順 5 と、自分で決めたもの）
13. 「Deploy」を押す。数分で `https://〜.vercel.app` のアドレスができる
14. （おすすめ）プロジェクトの「Settings」→「Functions」→「Function Region」を、Neon と同じか近い場所（Tokyo なら `hnd1`、Singapore なら `sin1`）にして、もう一度デプロイする。DB と近いほど速くなる
15. 以後は `main` に push するたびに、Vercel が自動で公開し直す

### スマホで使い始める

16. Android の Chrome で公開したアドレスを開き、`APP_PASSWORD` でログインする
17. （おすすめ）Chrome のメニュー「︙」→「ホーム画面に追加」でアイコンを作っておく
18. 「設定」でアラームの時刻を決めて「保存」。好きな音があれば選び、「ためしに鳴らす」で音量を確かめる
19. 試しに 2〜3 分後にアラームを設定して「おやすみ」→ 鳴る → 「スヌーズ」→ もう一度鳴る → 「止める」で、記録に起床時刻が入ることを確かめる

## 環境変数を変えたとき

Vercel の「Settings」→「Environment Variables」で値を変えたら、「Deployments」から最新のデプロイの「︙」→「Redeploy」を押さないと反映されません。
