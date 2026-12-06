# 週刊ごほうび

友だち同士で使う、1週間の目標とごほうびの Web アプリ（スマホ向け）。

- 1週間に1つ目標を立て、達成率（20%刻み）に応じて6段階のごほうびがもらえる（0%でも小さなごほうび）
- 週は月曜はじまり・日曜締め。時刻はすべて日本時間
- AI（Claude Haiku 5.5）が、目標の言い換え・ごほうびの提案・達成率の判定を手伝う
- 友だちに応援スタンプを送れる。みんなの結果は翌週の月曜 10:00 に公開
- ログインとデータは Supabase、公開は Vercel

## 1週間の流れ

| いつ | すること |
|---|---|
| 月曜 | 目標と 100% のごほうびを入れる。AI が「数えられる目標」への言い換えと、80〜0% のごほうびを提案（使うかは自分で決める） |
| 月〜日曜 | 友だちから応援スタンプが届く |
| 日曜 17:00〜 | ホームに「できたことを入力してね」が出る |
| 日曜 23:59 まで | 「ここまでできたこと」を入れる → AI が達成率を判定（ボタンで選び直しも可）→ ごほうびが決まる |
| 翌週月曜 10:00 | 先週の「みんなの結果」が公開される |

## 画面

| 画面 | ファイル | 内容 |
|---|---|---|
| ログイン／新規登録 | `login.html` | 新規登録は招待コードが必要 |
| ホーム | `index.html` | 今週の目標・締め切りまでの日数・決まったごほうび・届いた応援・日曜 17 時のお知らせ |
| 目標 | `goal.html` | 目標・公開／非公開・6 段階のごほうび（AI の言い換え・提案） |
| 達成率 | `result.html` | できたこと・達成率（AI 判定か、ボタンで自己申告） |
| 友だち | `friends.html` | 友だちの今週の目標（非公開は「ひみつの目標」）と応援スタンプ 6 種 |
| 結果 | `results.html` | 週ごとのみんなの達成率（AI判定／自己申告・未入力）。前の週も見られる |

- ごほうびは、どの画面でも本人にしか見えない
- 友だちの達成率は、その週の翌週月曜 10:00 から見られる（それまではデータベースが返さない）
- 「未入力」は、その週の終わりまでに登録していた人のうち、達成率が無い人（目標なしも含む）
- スマホのブラウザの「ホーム画面に追加」で、アプリのように開ける

## しくみ

- 画面（`public/`）は HTML・CSS・JS だけ（ビルドなし）。ブラウザから Supabase を直接読み書きし、
  **データベースの行レベルセキュリティ（RLS）** が「ごほうびは本人だけ」などを守る（`supabase/schema.sql`）
- サーバー（Flask、`app.py` → `webapp.py`）がするのは、秘密の値が要る処理だけ
  - `GET /api/config`：Supabase の URL と anon key（公開してよい値）と AI の回数の上限を画面に渡す
  - `POST /api/signup`：招待コードを確かめてからユーザーを作る（Supabase 側の「誰でも登録」はオフ）
  - `POST /api/ai/rewrite`・`/api/ai/rewards`・`/api/ai/judge`：AI の 3 機能（`ai.py`）
    - ログインのトークンを Supabase で確かめてから使う。回数はデータベース（`ai_usage`）で数える：
      1 人 1 週に 言い換え 5 回・ごほうびの提案 3 回・判定 2 回（`webapp.py` の `AI_LIMITS`）。失敗した分は数えない
    - 返事は JSON の形を決めて受け取り、サーバーでも確かめる。崩れていたら「今は提案できません」で手入力に戻る
    - AI に送るのは目標・ごほうび・できたことの文だけ（名前やメールは送らない）
    - 判定はサーバーがデータベースの目標を読んで行い、達成率を「AI判定」で保存する。
      本人がボタンで違う達成率を選んで保存すると「自己申告」になる
- 秘密の値（Claude API キー・Supabase の管理用の鍵・招待コード）は環境変数だけに置き、ブラウザには出さない

---

# はじめての人向け：動かして公開するまで

上から順に進めてください。全部で 1 時間くらいです。

用意するもの：パソコン（Mac）、GitHub のアカウント、メールアドレス。
Supabase・Vercel は無料プラン、Claude API は使った分だけ（数百円分のクレジットで十分）です。

## 1. Supabase の準備（データベースとログイン）

1. https://supabase.com で「Start your project」からアカウントを作る（GitHub でログインできる）
2. 「New project」でプロジェクトを作る
   - Name：`gohoubi` など好きな名前
   - Database Password：「Generate a password」で作り、どこかに控える（このアプリでは使わないが、あとで要ることがある）
   - Region：**Northeast Asia (Tokyo)**（Vercel の関数も東京に置くので、そろえると速い）
3. 左のメニューの「SQL Editor」を開き、`supabase/schema.sql` の中身を**全部**貼り付けて「Run」
   - 「Success. No rows returned」と出れば OK
   - 表を作り直すので、**使い始めてから実行するとデータが消える**。最初の 1 回だけ実行する
4. 守り（RLS）を確かめる：SQL Editor の「+」で新しいタブを開き、`supabase/check_rls.sql` の中身を貼り付けて「Run」
   - 39 行の表が出て、「結果」がすべて **OK** なら大丈夫（テストのデータは最後に全部取り消される）
   - NG やエラーが出たら、3 をもう一度実行してから試す
5. 左のメニューの「Authentication」→「Sign In / Providers」で
   - 「**Allow new users to sign up**」を **オフ** にして「Save」
     （招待コードを通らない登録を止める。このアプリはサーバーからだけユーザーを作る）
   - 「**Allow anonymous sign-ins**」が **オフ** になっていることを確かめる（最初からオフ）
   - 下の一覧では「Email」だけをオンにする（Google などほかのログイン方法はオンにしない）
6. あとで使う 3 つの値を控える（「Project Settings」（歯車）から）
   - **Project URL**：「Data API」の画面（`https://xxxx.supabase.co`）
   - **公開してよい鍵**：「API Keys」の Publishable key（`sb_publishable_…`）。古い画面なら「Legacy API Keys」の `anon`
   - **管理用の鍵**：「API Keys」の Secret key（`sb_secret_…`、「Reveal」で表示）。古い画面なら `service_role`。
     **これは何でも読み書きできる鍵。人に見せない・GitHub に入れない**

## 2. Claude API キーの取得と Vercel の環境変数

### Claude API キー

1. https://platform.claude.com で Claude Console のアカウントを作る（claude.ai のアカウントとは別）
2. 「Billing」でクレジットを購入する（最低額で十分）
   - モデルは安い Claude Haiku 5.5。1 回あたり 1 円もかからず、回数の上限もあるので、
     10 人で 1 か月使っても数十円ほどの見込み
   - 念のため「Limits」で 1 か月の使用額の上限を低く決めておくと安心
3. 「API Keys」→「Create Key」で鍵を作り、表示された値（`sk-ant-…`）をコピーする
   - 鍵は**この 1 回しか表示されない**。なくしたら作り直す
   - 人に見せない・GitHub に入れない・画面のコードに書かない

### 招待コードを作る

ターミナルで次を実行すると、ランダムな招待コードが出る（12 文字ほど）：

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(9))"
```

### 環境変数（5 つ）

| 名前 | 値 |
|---|---|
| `SUPABASE_URL` | 1-6 の Project URL |
| `SUPABASE_ANON_KEY` | 1-6 の公開してよい鍵 |
| `SUPABASE_SERVICE_ROLE_KEY` | 1-6 の管理用の鍵 |
| `INVITE_CODE` | 上で作った招待コード（本番は 8 文字以上でないと起動しない） |
| `ANTHROPIC_API_KEY` | Claude API キー |

Vercel への入れ方は 4 で説明します（手元では `.env` ファイルに入れる → 3）。

## 3. 手元（自分のパソコン）で動かす

ターミナルで、リポジトリ（`ClaudeCode`）のフォルダから：

```bash
source .venv/bin/activate          # Python の仮想環境に入る（共通の .venv）
cd gohoubi_app
pip install -r requirements.txt    # 使う部品を入れる（最初の 1 回）
cp .env.example .env               # 設定ファイルを作る
```

`.env` をエディターで開き、2 の 5 つの値を `=` の後ろに入れて保存する。
（`.env` は `.gitignore` に入っているので GitHub には上がらない。`ANTHROPIC_API_KEY` は空でも動き、AI のボタンが「今は提案できません」になる）

```bash
python app.py                      # 起動。止めるときは Ctrl + C
```

ブラウザで http://127.0.0.1:5004 を開き、「新規登録」→ 招待コード・表示名・メール・パスワード → 目標とごほうび → 達成率、と試す。
友だちの機能は、別のブラウザ（またはシークレットウィンドウ）でもう 1 人登録すると試せる。

テスト（Supabase と Claude は偽物に差しかえるので、ネットにつながず料金もかからない）：

```bash
python -m unittest -v
```

## 4. GitHub に上げて Vercel で公開する

### GitHub

```bash
cd ..                                  # リポジトリのいちばん上へ
git status                             # .env が一覧に出ていないことを確かめる
git add gohoubi_app
git commit -m "週刊ごほうびを追加する"
git push
```

`git status` に `gohoubi_app/.env` が出ていたら止めて、`.gitignore` を確かめる（鍵が公開されてしまう）。

### Vercel

1. https://vercel.com に GitHub でログイン
2. 「Add New…」→「Project」→ GitHub のリポジトリ（`ClaudeCode`）の「Import」
3. 設定
   - **Root Directory**：「Edit」で `gohoubi_app` を選ぶ
   - Framework Preset：Flask（自動で選ばれる。違えば Flask にする）
   - **Environment Variables**：2 の表の 5 つを、名前と値の組で 1 つずつ入れる。
     `SUPABASE_SERVICE_ROLE_KEY`・`INVITE_CODE`・`ANTHROPIC_API_KEY` は「Sensitive」にする
     （あとから画面で値を見られなくなり、うっかり見せてしまうのを防げる）
4. 「Deploy」。1〜2 分で `https://〜.vercel.app` のアドレスができる
5. スマホでそのアドレスを開いて新規登録できれば完成
   - iPhone は Safari の共有ボタン →「ホーム画面に追加」、Android は Chrome のメニュー →「ホーム画面に追加」

あとから：

- `git push` するたびに自動で公開し直される
- 環境変数を変えたときは、「Deployments」→ いちばん上の「…」→「Redeploy」で公開し直さないと反映されない
- AI が「今は提案できません」ばかりになるときは、`ANTHROPIC_API_KEY` とクレジットの残りを確かめる。
  エラーの記録は Vercel のプロジェクトの「Logs」で見られる

## 5. 友だちに招待コードを渡すときの注意

- **招待コードを知っている人は、だれでも登録できて、みんなの目標と達成率を見られる**。
  LINE の個別のトークなど、渡したい人にだけ送る（SNS・大人数のグループ・スクリーンショットに載せない）
- 漏れたかもと思ったら、Vercel の `INVITE_CODE` を新しいコードに変えて「Redeploy」。
  すでに登録した人はそのまま使える（新しく登録する人だけ新しいコードが要る）
- 知らない人が登録していたら、Supabase の「Authentication」→「Users」でその人の「…」→「Delete user」。
  その人の目標・達成率・スタンプも消える
- 招待コードを 15 分に 10 回まちがえると、同じ回線（同じ Wi-Fi など）からはしばらく登録できなくなる
- パスワードを忘れたときの機能は無い。上の方法でユーザーを消して、登録し直してもらう（それまでの記録は消える）
- 友だちに伝えておくとよいこと
  - ごほうびは自分にしか見えない。非公開の目標は、友だちには「ひみつの目標」と達成率だけが見える
  - 表示名は、ほかの人と同じ名前にできず、登録したあとは変えられない（友だちのふりをさせないため）
  - 達成率は翌週の月曜 10:00 に「結果」でみんなに公開される
  - 目標やできたことは AI（Claude）に送られる。名前や住所など個人のことは書かない
- Supabase の無料プランは、しばらく（1 週間ほど）だれも使わないと一時停止する。
  止まったら Supabase のプロジェクトの画面で「Restore」を押す
