# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

Python の小さな学習・実験用リポジトリ。アプリごとにサブフォルダを分ける方針。

- `now_app/now.py` — 現在の日本時間を `YYYY年MM月DD日 HH時MM分SS秒` 形式で表示する。標準ライブラリのみ
- `todo_app/` — Flask + SQLite の TODO リスト Web アプリ
- `setlist_app/` — バンド向けセットリスト管理 Web アプリ（Flask-Login でユーザーごとにデータを分離。ローカルは SQLite、本番は Render + Supabase PostgreSQL）
- `todo2_app/` — 家族で共有するタスクリスト（Flask + Supabase、Vercel で公開。PWA でホーム画面に追加できる）。詳細は `todo2_app/README.md`
- `gohoubi_app/` — 友だち同士の「週刊ごほうび」（1 週間の目標と 6 段階のごほうび。Flask + Supabase（RLS）+ Claude API、Vercel で公開する想定）。詳細と初心者向けの公開手順は `gohoubi_app/README.md`
- `game_app/` — HTML/CSS/JS（Canvas）だけのシューティングゲーム。ビルド不要
- `game2_app/` — 同じく Canvas だけの横スクロールアクション（クマがパンチ・ジャンプ・レーザーで戦う全 4 ステージ。1 面は森でシロクマ、2 面は竹林でパンダ、3 面は水中（重力が弱くジャンプがゆるやか）でサメ、4 面は 1 面を難しくした夕暮れの森でパワーアップしたシロクマがボス）。PC はキーボード、スマホは画面下のボタンで操作
- `horror_app/` — 静止画面の謎解きホラー「告白」（HTML/CSS/JS だけ、ビルド不要。Vercel の静的サイトとして公開、Root Directory `horror_app`）。遊び方・素材の差し替え・公開手順は `horror_app/README.md`
- `hackslash_app/` — 見下ろし型ハック＆スラッシュ「クマクマファンタジー」（HTML/CSS/JS（Canvas）だけ、ビルド不要。Vercel の静的サイトとして公開する想定、Root Directory `hackslash_app`）。遊び方・数値の調整・素材の差し替え・公開手順は `hackslash_app/README.md`
- `sleep_app/` — 自分専用の睡眠記録＋アラーム（Next.js App Router・TypeScript + Neon（`@neondatabase/serverless`）、Vercel で公開する想定、Root Directory `sleep_app`）。詳細と公開手順は `sleep_app/README.md`
- `alcohol_app/` — 自分専用の飲酒量記録「飲酒ログ」（Next.js App Router・TypeScript・Tailwind CSS 4。データは localStorage だけで、ログイン・DB・外部 API なし。Vercel で公開する想定、Root Directory `alcohol_app`）。詳細と公開手順は `alcohol_app/README.md`
- `4tr_app/` — ギタリスト用の 4 トラック多重録音「4トラック MTR」（HTML/CSS/JS だけ、ビルド不要。データは IndexedDB と localStorage だけでサーバーなし。Vercel の静的サイトとして公開する想定、Root Directory `4tr_app`）。使い方・ズレ補正・公開手順は `4tr_app/README.md`
- 2つのゲームは `.github/workflows/pages.yml` で `main` へのプッシュ時に GitHub Pages へ公開（`game_app` がサイトのトップ、`game2_app` が `/game2/`）
  - 公開アドレス：https://junichirow.github.io/ClaudeCode/ （シューティング）、https://junichirow.github.io/ClaudeCode/game2/ （クマクマ大冒険）

## 環境

- Python 3.15（ルートの `.venv/` を全アプリで共有）
- 依存はアプリごとの `requirements.txt` に書く（`todo_app/requirements.txt`）
- リンター設定はまだ無い

## コマンド

```bash
source .venv/bin/activate                 # 仮想環境を有効化
python now_app/now.py                     # 時刻表示

pip install -r todo_app/requirements.txt  # TODOアプリの依存をインストール
cd todo_app && python app.py              # http://127.0.0.1:5001 で起動（debug モード。5000 は macOS の AirPlay と衝突するため避ける）
cd todo_app && python -m unittest -v      # テスト（標準の unittest）
cd todo_app && python -m unittest test_app.TodoAppTest.test_削除  # 単一テスト

pip install -r setlist_app/requirements.txt
cp setlist_app/.env.example setlist_app/.env  # SECRET_KEY を入れる
cd setlist_app && python app.py           # http://127.0.0.1:5002 で起動
cd setlist_app && python -m unittest -v   # テスト

pip install -r todo2_app/requirements.txt
cp todo2_app/.env.example todo2_app/.env  # SECRET_KEY と FAMILY_PASSWORD を入れる
cd todo2_app && python app.py             # http://127.0.0.1:5003 で起動
cd todo2_app && python -m unittest -v     # テスト

pip install -r gohoubi_app/requirements.txt
cp gohoubi_app/.env.example gohoubi_app/.env  # Supabase の URL・鍵 2 つ、INVITE_CODE、ANTHROPIC_API_KEY（空でも可）
cd gohoubi_app && python app.py           # http://127.0.0.1:5004 で起動
cd gohoubi_app && python -m unittest -v   # テスト（Supabase と Claude は偽物）

cd sleep_app && npm install               # Node.js は Homebrew の node
cp sleep_app/.env.example sleep_app/.env.local  # DATABASE_URL・APP_PASSWORD・SESSION_SECRET
cd sleep_app && npm run dev               # http://localhost:5005 で起動
cd sleep_app && npm test                  # テスト（vitest。DB は使わない）
cd sleep_app && npm run build             # 型チェックとビルド

cd alcohol_app && npm install
cd alcohol_app && npm run dev             # http://localhost:5006 で起動（環境変数は不要）
cd alcohol_app && npm test                # テスト（vitest）
cd alcohol_app && npm run build           # 型チェックとビルド
```

## setlist_app の構成

- `app.py` の `create_app(test_config=None)` がアプリファクトリ。`.env` を python-dotenv で読み、`SECRET_KEY` が無ければ起動時に例外
- `DATABASE_URL` が無ければ `setlist_app/setlist.db`（SQLite、`.gitignore` 済み）。あれば `normalize_database_url()` で `postgres://` / `postgresql://` を `postgresql+psycopg://`（psycopg 3）に変換
- 本番の Supabase は **Session pooler（ポート 5432）** の接続文字列を使う。直接接続は IPv6 専用で Render から届かず、Transaction pooler（6543）は psycopg のプリペアドステートメントと相性が悪い
- テーブルは `db.create_all()` で作成（マイグレーションの仕組みは無い）。後から足した列は `app.py` の `ADDED_COLUMNS` に書くと、起動時に `add_missing_columns()` が無ければ `ALTER TABLE ... ADD COLUMN` する（本番 DB にも自動で反映）。列の削除・型変更は手で直す必要がある
- PostgreSQL のときは起動時に `enable_row_level_security()` が全テーブルの RLS を有効にする（ポリシーは作らない）。Supabase は public スキーマを REST API で公開するので、RLS が無効だと anon key で誰でも読み書きできてしまうため。アプリは postgres ユーザーで直接つなぐので RLS の影響を受けない。新しいテーブルも `db.metadata` にあれば自動で対象になる
- 機能ごとに Blueprint：`auth.py` / `songs.py` / `setlists.py` / `export.py`。モデルは `models.py`、演奏時間の変換は `durations.py`（DB には秒で保存）
- 歌詞は `Song.lyrics`（Text）。曲の一覧の「歌詞」ボタンから `/songs/<id>/lyrics` の画面で書く（曲の編集フォームとは別。改行は `\n` にそろえて保存）。ライブ表示では歌詞のある曲に `<details class="lyrics">` の「歌詞」ボタンが付き、その場で開閉する（JS なし）。CSV と印刷には含めない
- 新規ユーザー登録は無効。`/register` は GET・POST とも `/login` へリダイレクトするだけで、ユーザーは作られない（ログイン画面の登録リンクも削除済み）。ユーザーを足すときは DB に直接 `User` を作る（パスワードは `generate_password_hash` でハッシュ化。テストの `create_user()` と同じ）
- ユーザーごとの分離：取得はすべて `user_id=current_user.id` で絞り、他人の ID は 404
- CSRF は Flask-WTF の `CSRFProtect`。フォームには `{{ csrf_token() }}` の hidden を入れる（テストでは `WTF_CSRF_ENABLED=False`）
- ライブ表示（`setlists/show.html`）でテンポのある曲は曲名が `button.beat-toggle[data-bpm]` になり、`static/metronome.js` が赤い点（`.beat-dot`、光っている間は `.beat-on`）を 16 回光らせ、同時に Web Audio API で「ピッ」（1000Hz のサイン波）を鳴らす。音は 16 回分を AudioContext の時計でまとめて予約し、光り始めも同じだけ（`LEAD_SEC`）遅らせてそろえる。光は開始からの経過時間で拍を計算するのでずれない。テンポのある曲が入っているセットリストだけ、上部に音のオン／オフボタン（`button.sound-toggle`）が出る。状態は localStorage（`metronome-sound`）に保存し、点滅中に切り替えると残りの拍の音を予約し直す／取り消す。`.flash` はフラッシュメッセージ用のクラスなので使わない
- ライブ表示を開いている間は `static/keep-awake.js` が Screen Wake Lock で画面をスリープさせない（テンポの有無に関係なく、ページを開いている間ずっと）。別アプリに切り替えると OS が解除するので、戻ったときとタップのたびにかけ直す。非対応ブラウザでは何もしない
- 印刷・PDF は `/setlists/<id>/print`（`setlists/print.html` + `static/print.css`、base.html を継承しない単独ページ）。PDF はブラウザの印刷の「PDF に保存」に任せ、サーバー側で PDF は作らない。1 曲を「1 行目に曲名、2 行目にキー・チューニング・テンポ・演奏時間、3 行目にメモ」で並べ、曲数とメモの行数から文字サイズを 4 段階に切り替える（`setlists.py` の `print_size()`。しきい値と比率は A4 1 枚に収まる曲数を Chrome で実測して決めた）
- ホーム画面に追加してアプリのように使える（PWA）。`static/manifest.webmanifest` と `static/sw.js` を、Service Worker のスコープのため `app.py` のルートでサイトのルート（`/manifest.webmanifest`・`/sw.js`）から出す。登録は `base.html` で読む `static/pwa.js`。アイコンは `static/icons/`（`icon.svg` が元。PNG は Chrome のヘッドレスで描き出した）
  - `sw.js` は `/static/` をキャッシュ優先＋裏で更新、画面（HTML）はネット優先で、4 秒で返らない・つながらないときは前に開いたときの保存分を出す（ライブ会場で電波が弱くてもセットリストを見られるように）。ログインしていない画面では `pwa.js` が画面の保存分（`setlist-pages`）を消す（`body[data-logged-in]` で判別）
  - `/static/` のファイルを足したり変えたりしたら、`sw.js` の `STATIC_CACHE` の番号を上げる
- 二重送信対策：`base.html` で読む `static/submit-once.js` が、1回送信したフォームを再送信できなくしてボタンを無効にする（全ページ共通）。さらに `/songs/new` は全項目が同じ曲がすでにあれば作らない（`songs.py` の `_find_same_song()`）
- 曲順は `SetlistItem.position`。並べ替えは ↑↓ ボタン（POST）で隣と入れ替え、削除時は `Setlist.renumber()` で振り直す
- Render 上（環境変数 `RENDER` あり）では `ProxyFix` で HTTPS を判別し、クッキーを Secure にする。`after_request` で `X-Frame-Options` などのセキュリティヘッダーを付け、`MAX_CONTENT_LENGTH` は 1MB
- Render の Web サービスは `render.yaml` ではなくダッシュボードで手動作成（Root Directory `setlist_app`、Python は `.python-version` で 3.13）

## todo2_app の構成

- Vercel の Flask ランタイムで動かす。入口は `app.py`（モジュールの `app` を Vercel が読む）で、ファクトリ `create_app()` は `webapp.py`。テストは `webapp` から import するので `app.py` は読まない
- ログインは家族共通の合言葉（環境変数 `FAMILY_PASSWORD`）。セッションに `logged_in` を入れ、1 年有効。ユーザーの区別は無く全データを家族で共有
  - セッションには合言葉から作った目印（`pw`、`SECRET_KEY` で HMAC）も入れ、毎リクエスト照合する。合言葉を変えると全員ログアウトされる
  - 入力ミスは `LoginFailure` 表に記録し、同じ IP で 15 分に 10 回で 429（サーバーレスでメモリに持てないので DB）
  - Vercel 上では `SECRET_KEY` 32 文字未満・`FAMILY_PASSWORD` 8 文字未満だと起動時に例外
  - CSP は `script-src 'self'` などで厳しくしているので、テンプレートにインラインの `<script>` や `style=` を書かない
- 本番 DB は Supabase の **Transaction pooler（6543）**。サーバーレスなので `NullPool`、pooler 用に psycopg の `prepare_threshold=None` でプリペアドステートメントを切る（`webapp.py` の `engine_options()`。接続文字列が PostgreSQL のときだけ付け、テストで SQLite に差しかえたときは付けない）。setlist_app と同じく起動時に `create_all()` と RLS の有効化をする
- 静的ファイルは `public/`（Vercel は CDN から配信）。Flask も `static_folder="public", static_url_path=""` で同じ URL（`/style.css` など）で出す。`manifest.webmanifest` と `sw.js` はスコープのためサイトのルートに置く
- 完了の切り替えは `public/app.js` が fetch（`Accept: application/json` と `X-CSRFToken`）で送り、その場で `.task.done` を付け外しする。二重線は CSS の背景グラデーションで描く
- 公開アドレス：https://claude-code-psi-two.vercel.app/ （Vercel のプロジェクト名は `claude-code`）
- Vercel のビルドは `app.py` の `app = create_app()` という形を静的に探す。try で囲む・別の関数を通すとビルドが `FLASK_ENTRYPOINT_NOT_FOUND` で失敗するので、`app.py` はこの形のまま変えない
- ログは Vercel CLI（`brew install --cask vercel`）で `vercel logs --scope junichirow --project claude-code`（Hobby プランは直近 30 分ほどしか残らない）。ビルドログは `vercel inspect <デプロイの URL> --logs`
- `vercel.json` で関数のリージョンをソウル（`icn1`）にしている（本番の Supabase がソウル `ap-northeast-2` のため。DB と同じ場所に置く）。Vercel のプロジェクトはダッシュボードで作成（Root Directory `todo2_app`）

## gohoubi_app の構成

- 画面（`public/`）は HTML/CSS/JS だけで、ブラウザが supabase-js（`public/vendor/` に同梱した UMD 版、グローバル `supabase`）でログイン中の JWT のまま Supabase を直接読み書きする。**守りはデータベースの RLS と列ごとの権限**（`supabase/schema.sql`）なので、画面で隠すだけの実装にしない
  - ごほうび（`rewards`）・できたこと（`result_notes`）は本人だけ。非公開の目標の文（`goal_texts`）は本人だけ。友だちの達成率（`results`）は `publish_at(week_start)`（翌週月曜 10:00）から。スタンプ（`cheers`）は unique(goal_id, sender_id, stamp)
  - ブラウザからの達成率の書き込みはトリガーが `source='self'` にする（達成率が変わらなければ元のまま）。`source='ai'` と AI の列はサーバー（service_role / security definer 関数）だけが書ける
  - 達成率を入れたあとの目標の文の変更はトリガー（`goal_texts_before_update`）が断る。前の週の目標・ごほうびは直せない
  - 表示名は `lower(display_name)` で unique、登録後は変えられない（なりすまし対策。`/api/signup` が先に `display_name_taken` で確かめる）
  - 匿名ログイン（JWT の `is_anonymous`）は全表の restrictive ポリシー `*_no_anonymous` で締め出す。新しい表を足したらここにも足す
  - 週は `week_start`（その週の月曜の日付、日本時間）。DB の `jst_week_start()`・`deadline()`・`publish_at()`、`weeks.py`、`public/js/week.js` の 3 か所で同じ決まりを持つので、変えるときはそろえる
  - `schema.sql` は全部を消して作り直す（再実行でデータが消える）。表やポリシーを変えたら `supabase/check_rls.sql`（SQL Editor で流す確認、最後にロールバック）も直す
- サーバー（Flask）は秘密の値が要る処理だけ。入口は `app.py` の `app = create_app()`（todo2_app と同じく、この形を変えない）、本体は `webapp.py`
  - `/api/signup`：招待コード（環境変数 `INVITE_CODE`）を `hmac.compare_digest` で確かめ、Supabase の管理 API でユーザーを作る（Supabase の「Allow new users to sign up」はオフの前提）。ミスは IP ごとに DB で数え、15 分に 10 回で 429
  - `/api/ai/*`：`Authorization: Bearer <Supabase のトークン>` を `/auth/v1/user` で確かめる。回数は `use_ai_quota`（DB で 1 文で数える）→ 失敗したら `refund_ai_quota`。上限は `webapp.py` の `AI_LIMITS`
  - Supabase の呼び出しは `supabase_admin.py`（httpx）。新形式の鍵（`sb_secret_…`）は JWT ではないので `apikey` ヘッダーだけで送る
- AI は `ai.py`（`claude-haiku-5-5`、`output_config` の JSON スキーマ + 自前の検証）。拒否・途中で切れた・形が崩れた・API エラーはすべて `AIUnavailable` → 503「今は提案できません」。AI に名前やメールを送らない。利用者の文は `<input>` で囲み、`<` `>` を全角にして囲みを抜けられないようにしている
- `ANTHROPIC_API_KEY` が無くても起動する（AI だけ 503）。テストは `make_app(fake, ai)` で `SUPABASE_CLIENT`・`AI_CLIENT` を偽物に差しかえる
- CSP は `script-src 'self'` などで厳しい（`vercel.json` と `webapp.py` の `CSP` の 2 か所）。インラインの `<script>` や `style=` を書かない。利用者の文字は必ず `textContent`（`ui.js` の `h()`）で入れる
- 日曜 17:00〜23:59 はホームに「できたことを入力してね」（`week.js` の `isInputNoticeTime()`）。PWA はマニフェストとアイコンだけ（Service Worker は無い）。アイコンは `public/icons/icon.svg` が元で、PNG は Chrome のヘッドレスで描き出した
- `vercel.json` で関数のリージョンは東京（`hnd1`）。Supabase も東京にする前提

## horror_app の構成

- 1280×720 の `#stage` を CSS 変数 `--s` で拡大縮小。座標はすべて 1280×720 基準。操作は click（スマホのタップも同じ）、懐中電灯は pointermove で追う
- 部屋・イベント・会話は `data/scenes.js`、アイテムと組み合わせは `data/items.js`、素材のファイル名は `data/assets.js`。どれも `<script>` で読むグローバル変数（`fetch` を使わないので index.html を直接開いても動く）。イベントの書き方は `scenes.js` の先頭のコメント
- 素材は `assets/images/`・`assets/sounds/` に置けば使われ、無ければ `js/assets.js` が canvas で仮の画像を描き、`js/sound.js` が Web Audio で仮の音を合成する。仮の画像のときだけ調べる場所に点線の枠と名前が出る
- `js/script.js` がイベントを 1 行ずつ実行（入れ子可。`abort()` で世代番号を進めて途中のイベントを止める）。目印 `yui_gone` の間は `who: "唯"` の行を自動で飛ばす
- 後半の危険（隠れる・息を殺す・30 秒探索・ゲームオーバー）は `js/danger.js`。ゲームオーバーは部屋に入ったときの状態（`Game.checkpoint`）に戻す
- セーブは localStorage（`kokuhaku-save-v1`）。部屋に入ったときとイベントが終わるたびに書く
  - 読むときは形（`room`・`items`・`flags`・`battery`）を確かめ、おかしければ使わない。localStorage が使えない環境でも止まらないよう、読み書きは try で囲む
- `vercel.json` で CSP（`script-src 'self'` など。画像は仮の画像のため `data:` も許可）とセキュリティヘッダーを付けている。インラインの `<script>` や `style=` を HTML に書かない（JS から `el.style` を変えるのは可）。外部のサイトから読み込むものを足すときは CSP も直す

## hackslash_app の構成

- ライブラリは使わない。`index.html` が `data/*.js`（数値）→ `js/*.js` の順に `<script>` で読み、どれもグローバル変数（`fetch` を使うのは音のファイルだけ）。読む順番に意味があるので、ファイルを足したら `index.html` の順番も直す
- 数値はすべて `data/`（武器・敵・ボス・スキル・ステージ・素材の一覧・クレジット）。コードに数値を書かず、`data/` に足して日本語の説明を付ける
- 画面は高さ 280 点で描いて CSS で拡大（横は画面の形に合わせて 380〜620 点。`data/config.js` の `viewHeight` を小さくするほど大きく映る）。座標はすべてこの点の単位。更新は 1/60 秒の固定ステップ
- スマホで敵が多くても重くならないよう、敵・弾・演出・経験値はプール（`js/pool.js` の `makePool`）で使い回し、当たり判定は `Grid`（64 点のマス目）で近くだけ調べる。ゲーム中のループで配列やオブジェクトを新しく作らない
- 素材は `data/assets.js` の一覧にある名前で `assets/images/`・`assets/sounds/` に置くと使われる。無ければ `js/shapes.js` の図形・`js/sound.js` の合成音。一覧に無い画像は読み込まれない（`_sleep`・`_frozen`・`_legend` の付いた姿も一覧に載せる）
- 音楽は MP3 が無ければ `data/music.js`（音符の文字列）を `js/sound.js` のシーケンサーが合成して流す（少し先までの音符を AudioContext の時計で予約）。リポジトリは公開なので、フリー素材の MP3 は再配布を禁じる規約に当たりやすく、入れていない
- 地図は `data/stages.js` の文字の地図（`#` 木、`~` 水、`,` 広場の床、`G` 広場の柵、`S` スタート、`E` 出口、`C` 宝箱、`B` ボス、小文字は敵）。広場は `,` のつながりごとで、左から順に `arenas` の設定が対応する
- 敵は `js/enemies.js` の `BEHAVIOR` に種類ごとの関数（state と t で動く）。攻撃の前には必ず合図（「！」・影・赤い範囲）を出す。ボスは `js/boss.js` が `Enemies.register()` で動きと合図の描き方を足している
- 画面（タイトル・一時停止・レベルアップなど）は `index.html` の `<section class="screen">` で、`main.js` の `setMode()` が切り替える
- セーブは localStorage（`kumakuma-fantasy-save-v1`）。ステージクリア時に書き、読むときは `js/save.js` の `valid()` で形を確かめ（名前は `hasOwnProperty` で一覧にあるかを見る。`toString` などを通さない）、`clean()` で必要な項目だけ取り出して経験値を上限で切りそろえる。ゲームオーバーは `Game.snapshot`（ステージ開始時の武器・スキル・経験値）に戻す
- `vercel.json` の CSP は `script-src 'self'` などで厳しくしているので、HTML にインラインの `<script>` や `style=` を書かない（JS から `el.style` を変えるのは可）
- ためし用：`?fps`（fps 表示）、`?stage=1`（ステージ 2 から開始）、`?bench=80`（敵を 80 体出す。上限 200）。数字でない値は 0 として扱う

## 4tr_app の構成

- `app.js` 1 つをページの `<script>` と `audioWorklet.addModule("app.js")` の両方で読む。先頭の `typeof registerProcessor === "function"` で、Worklet の中なら録音係（`mtr-recorder`）だけ登録し、ページならアプリ本体（`startApp()`）を動かす。Blob URL を使わないので CSP は `script-src 'self'` のまま。どちらでも読めるよう `import` は使わない
- 時刻はすべて AudioContext の時計。録音係はまとまりごとに `currentFrame` を付けて送り、ページ側で曲の頭 `t0` より前を捨てて録音の頭を `t0` にそろえる。ほかのトラックの再生・メトロノーム（25ms ごとに 0.1 秒先まで予約）・カウントも `t0` 基準
- ズレ補正は再生と書き出しのときに `start(t0, 共通＋微調整)` で頭を飛ばすだけで、録音データは変えない（合計が負なら開始を遅らせる）。波形も補正後の位置に描く
- 保存：IndexedDB `mtr4`（`tracks` 設定、`audio` 録音の Float32Array、`kv` メモ、`attachments` 写真・動画の Blob）、localStorage `mtr4-settings`（メトロノーム・補正・全体音量）。読むときは形を確かめる
- スマホ向け（幅 700px 以下）：再生バー（`.transport-bar`）を画面の下に固定し、メモの入力中は `body.typing` で隠す。メトロノーム・ズレ補正は `<details>` で、見出しの横に今の設定（`updateSummaries()`、`saveSettings()` のたびに更新）。スマホではメトロノームを閉じて開く。`visibilitychange` で隠れたら再生・録音を止める（録音はそこまで保存）
- ホーム画面に追加できる（PWA）：`manifest.webmanifest`、`sw.js`、`icons/`（`icon.svg` が元。PNG は Chrome のヘッドレスで描き出した）。`sw.js` は自分のサイトの GET をネット優先（4 秒で返らなければ保存分）で返し、取れたら保存し直すので、ファイルを変えても番号を上げなくてよい。ファイルを足したら `sw.js` の `FILES` にも足す。Worklet が読む `app.js` も同じく保存分から出せるので、オフラインでも録音できる
- マイクは録音・自動測定のあいだだけ開き、終わるたびに `releaseMic()` で閉じる。`ensureMic()` は開いている途中の Promise を共有して二重に開かない。始められなかったときは `releaseMicIfUnused()`（録音中・測定中なら閉じない）
- AudioContext の `latencyHint` は設定の「音の出し方」（`settings.outputMode`：`playback` 安定・`balanced` 標準・`interactive` 低遅延、初期値は `playback`）。どの値でもズレ補正で打ち消せる。「🔊 音のテスト」で確かめられる
- Android の Chrome で Bluetooth のイヤホンのマイクを開くと、イヤホンが通話用に切り替わり、このページの音（Web Audio も `<audio>` も）が何も聞こえなくなり、マイクを閉じても Chrome を開き直すまで戻らなかった（`latencyHint` は関係なかった）。対策は「録音に使うマイク」（`settings.micId`、`getUserMedia` の `deviceId: { exact }`。見つからなければおまかせで開き直す）でスマホ本体のマイクを選ぶこと。録音後に使ったマイクの名前を出し、`BLUETOOTH_NAME` に当たれば注意を出す。マイクの名前は許可のあとでないと読めないので、マイクを開いたあとと `devicechange` で `refreshMicList()` する
- 「音が出ないときの診断」（`#diag-panel`）は、アプリ本体とは別にその場で出口を作って閉じ、A：いまの設定の Web Audio、B：44.1kHz、C：`MediaStreamDestination` → `<audio>`、D：WAV を `<audio>` で鳴らす（YouTube と同じ鳴らし方）の 4 通りを試す。上の Bluetooth の件を調べるために足した
- 出口（AudioContext）は `buildContext()` で音量のつまみ一式ごと作り直せる。音の出し方を変えたとき、`devicechange`、マイクを閉じたとき（Bluetooth の通話用／音楽用の切り替えに備えて）に `ctxStale` を立て、次の再生・録音の最初（タップの直後）に `ensureContext()` が作り直す。録音・測定はマイクを開いて `MIC_SETTLE_MS` 待ってから `renewContextAfterMic()` で作り直し、新しい出口が動かなければ（iPhone はタップの直後でないと動かせない）前の出口を使う。準備中は `preparing` でほかの操作を受け付けない
- 自動測定は、中央値から ±20ms に 3 回以上そろわなければ設定しない（周りの規則的な音を取り違えるため）
- 音声入力（Web Speech API）は声がブラウザの提供元に送られるので、画面と README に注意書きがある。始めるときは録音用のマイクを閉じる（取り合い防止）
- `vercel.json` の CSP は `script-src 'self'`、画像・動画は `blob:` を許可。`Permissions-Policy` でマイク・カメラを自分のサイトだけに許可。インラインの `<script>` や `style=` を HTML に書かない（JS から `el.style` を変えるのは可）

## sleep_app の構成

- 寝ている間はページを開いたまま画面をつけっぱなしにする前提。アラームはブラウザの中（`setInterval` で毎秒 `Date.now() >= 鳴らす時刻` を判定）で鳴らし、プッシュ通知は使わない。鳴らす時刻は localStorage（`sleep-alarm-at`）に置き、再読み込みしても続きから鳴る（ただし音の許可を取り直すタップが要る）
- 音は `src/client/alarm.ts`。「おやすみ」のタップの中で await より前に `unlock()` を呼んで再生許可を取る。音は必ず `<audio loop>` で流す（Web Audio だけだとマナーモードで鳴らないことがあった）。標準の音は `src/client/sounds.ts` が数種類の WAV をその場で作る（足すときは `SOUND_PRESETS` に足す。最初と最後を無音にしてループのつなぎ目で鳴らないようにする）。好きな音は IndexedDB（`src/client/soundStore.ts`、サーバーに送らない）。どれを鳴らすかは localStorage（`sleep-alarm-sound`、`"custom"` で好きな音）。`<audio>` が失敗したときだけ Web Audio で合成する
- アラームは `fadeVolume()` で 15 秒かけて 20% → 100%（指数カーブ）。設定の「ためしに鳴らす」は `start(false)` で最初から 100%
- キャラクターは `src/components/Buddy.tsx`（16×16 の文字の地図で描くオリジナルのドット絵。`awake`・`sleeping`・`ringing`）
- 画面のスリープ止めは `src/client/wakeLock.ts`（setlist_app の `keep-awake.js` と同じく、戻ったとき・タップのたびにかけ直す）
- ログインは `APP_PASSWORD` 1 つ。Cookie は `有効期限.HMAC`（鍵は `SESSION_SECRET` と `APP_PASSWORD`。パスワードを変えると全員ログアウト）。API はすべて先頭で `guard()`（`src/lib/auth.ts`）を呼び、GET 以外は `Origin` と `Host` の一致も確かめる。入力ミスは `login_failures` 表で IP ごとに数え、15 分に 10 回で 429
- DB は `db/schema.sql` を Neon の SQL Editor で手で流す（マイグレーションの仕組みは無い）。時刻は timestamptz で保存し、表示と計算は `src/lib/time.ts`（日本時間 = UTC+9 で計算）
- PWA はマニフェスト（`src/app/manifest.ts`）とアイコン（`public/icons/`、`icon.svg` が元。PNG は Chrome のヘッドレスで描き出した。絵はキャラクターの寝ている姿）だけで、Service Worker は無い
- Next.js 16 なので `cookies()` と route の `params` は Promise（await する）

## alcohol_app の構成

- データは localStorage のキー `alcohol-app-v1` の 1 つに `AppData`（`src/lib/types.ts`）を JSON で入れる。読み書きは `src/client/store.ts` だけが行い、画面は `useAppData()` で読み `updateData()` で変える。サーバーでの描画では `null`（「読み込み中…」を出す）
- データの変更は `src/lib/data.ts` の純粋な関数、計算は `src/lib/calc.ts`、日付は `src/lib/time.ts`（日本時間の `YYYY-MM-DD` の文字列で扱う。日の区切りは 0 時、週は月曜始まり）
- 記録は飲んだ時点の値のコピー。マスタへの参照は持たない。量を直したときに計算し直せるよう `kcalPer100` も持つ
- 丸めは必ず `roundTo()`（小数の誤差を消してから四捨五入）。合計は丸めたあとの値を足す
- 「飲まなかった日」は昨日までの終わった日だけ。使い始めの日（`startedOn`。それより前の記録があればその日）より前は数えない。度数 0% だけの日は飲まなかった日とする
- `AppData` の形を変えるときは `parseData()` も直す（保存データと読み込むファイルの両方を検証している）。読めないデータは `alcohol-app-v1-broken` に残してはじめの状態で開くので、`version` を上げるなら古い形からの変換を書く
- `src/lib/defaults.ts` の飲み物の数値は食品標準成分表から換算したものなので変えない（ビールの度数 5%・チューハイの度数 7% だけは利用者の指定。前の度数 4.6%・7.1% で保存されたマスタと記録は、`parseData()` が印 `abvRevised` の無いデータのときだけ直す）
- 色は `globals.css` の役割名の変数（`--primary` など）を Tailwind の色（`bg-primary` など）にして使う。ダークモードは端末の設定に合わせて変数だけ切り替える
- CSP などのヘッダーは `next.config.ts`。外部のサイトから読み込むものや通信先を足すときは CSP も直す（Next.js がインラインの `<script>` を出すので `script-src` に `'unsafe-inline'` が入っている）
- PWA は `public/manifest.json` とアイコン（`public/icons/`、`icon.svg` が元。PNG は Chrome のヘッドレスで描き出した）だけで、Service Worker は無い

## todo_app の構成

- `app.py` の `create_app(database)` がアプリファクトリ。DB パスを引数で受け取るので、テストは一時ディレクトリの DB を渡して本番の `todo_app/todo.db` に触れない
- DB 接続はリクエストごとに `flask.g` に保持し、`teardown_appcontext` で閉じる。テーブルは `create_app` 内で `CREATE TABLE IF NOT EXISTS` により作成（マイグレーションの仕組みは無い）
- 更新系（追加・完了切替・削除）はすべて POST で、処理後 `/` にリダイレクトする。存在しない ID は 404
- `todo.db` は `.gitignore` 済み
- テストメソッド名は日本語
- `before_request` で2つのチェックをする：
  - Basic 認証（`APP_USERNAME` / `APP_PASSWORD`）。`APP_PASSWORD` 未設定なら認証なし（本番 Render も現在は認証なしで公開）
  - CSRF 対策として、POST の `Origin`/`Referer` が自ホストと一致するか確認

## デプロイ（Render）

- ルートの `render.yaml`（Blueprint）で定義。`rootDir: todo_app`、本番は `gunicorn "app:create_app()"` で起動（`app.run(debug=True)` は使われない）
- 無料プランのためファイルシステムは揮発性で、再デプロイ・再起動で `todo.db` の内容は消える（了承済み）
- `main` へのプッシュで自動デプロイされる

## 規約

- コメント・コミットメッセージ・出力文字列は日本語を使っている
- タイムゾーンは `ZoneInfo("Asia/Tokyo")` で明示する（システムのローカル時刻に依存しない）
