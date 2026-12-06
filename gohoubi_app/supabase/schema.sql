-- 週刊ごほうび：表・関数・トリガー・行レベルセキュリティ（RLS）
--
-- Supabase の「SQL Editor」にこのファイルの中身をすべて貼り付けて「Run」を押す。
-- 何度実行しても同じ状態になるよう、最初に古いものを消してから作り直す
-- （※ 表を消すので、使い始めてから実行するとデータも消える。最初の 1 回だけ実行する）。
--
-- 守ること（ブラウザから直接読み書きしても、データベースが断る）
--   ・ご褒美（rewards）は本人だけが読み書きできる
--   ・非公開の目標の中身（goal_texts）は本人だけが読める
--   ・友人の達成率（results）は、その週の公開時刻（翌週月曜 10:00）以降だけ読める
--   ・応援スタンプは「目標・送った人・スタンプ」の組み合わせで 1 回まで
--   ・「AI判定」はサーバー（service_role）だけが書ける。ブラウザから書くと「自己申告」になる
--   ・達成率を入れたあとは目標の文を変えられない。前の週の目標・ごほうびは直せない
--   ・表示名は重ならない（友だちのふりをさせない）。登録したあとは変えられない
--   ・匿名ログイン（Supabase の Anonymous sign-ins）のユーザーは何も読み書きできない
--
-- 週は「その週の月曜の日付（日本時間）」で表す（列名 week_start）。

-- ---------------------------------------------------------------------------
-- 作り直すために古いものを消す
-- ---------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists public.cheers, public.result_notes, public.results, public.rewards,
  public.goal_texts, public.goals, public.ai_usage, public.signup_failures, public.profiles cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.results_before_write() cascade;
drop function if exists public.result_notes_before_write() cascade;
drop function if exists public.goal_texts_before_update() cascade;
drop function if exists public.display_name_taken(text);
drop function if exists public.save_goal(text, boolean, integer, text, text, text, text, text, text, text);
drop function if exists public.save_result(integer, text);
drop function if exists public.use_ai_quota(uuid, text, integer);
drop function if exists public.refund_ai_quota(uuid, text, date);
drop function if exists public.ai_goal_title(uuid, date);
drop function if exists public.save_ai_judgement(uuid, date, integer, text, text);
drop function if exists public.signup_blocked(text, integer, integer);
drop function if exists public.record_signup_failure(text);
drop function if exists public.jst_week_start(timestamptz);
drop function if exists public.publish_at(date);
drop function if exists public.deadline(date);

-- ---------------------------------------------------------------------------
-- 週の計算（日本時間）
-- ---------------------------------------------------------------------------

-- その時刻を含む週の月曜の日付。PostgreSQL の date_trunc('week') は月曜はじまり
create function public.jst_week_start(ts timestamptz default now())
returns date language sql stable set search_path = '' as $$
  select date_trunc('week', ts at time zone 'Asia/Tokyo')::date
$$;

-- 締め切り：翌週月曜 0:00（日本時間）。つまり日曜 23:59 まで入力できる
create function public.deadline(week date)
returns timestamptz language sql stable set search_path = '' as $$
  select (week + 7)::timestamp at time zone 'Asia/Tokyo'
$$;

-- みんなの結果の公開時刻：翌週月曜 10:00（日本時間）
create function public.publish_at(week date)
returns timestamptz language sql stable set search_path = '' as $$
  select ((week + 7) + time '10:00') at time zone 'Asia/Tokyo'
$$;

-- RLS のポリシーの中で使うので、ログイン中の人とサーバーが呼べるようにする
grant execute on function public.jst_week_start(timestamptz), public.deadline(date), public.publish_at(date)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 表
-- ---------------------------------------------------------------------------

-- 表示名。ユーザーが作られたとき（auth.users に行が入ったとき）にトリガーで作る
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  created_at timestamptz not null default now()
);
-- 同じ表示名（大文字・小文字の違いも同じとみなす）は使えない。友だちのふりをさせないため
create unique index profiles_display_name_key on public.profiles (lower(display_name));

-- 1 人 1 週 1 つの目標。中身（文）は goal_texts に分けて、非公開なら本人しか読めないようにする
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  week_start date not null,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table public.goal_texts (
  goal_id uuid primary key references public.goals (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200)
);

-- ご褒美（6 段階）と、AI に提案してもらうときの予算・好み。本人だけ
create table public.rewards (
  goal_id uuid primary key references public.goals (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  budget integer check (budget is null or budget between 0 and 10000000),
  preference text check (preference is null or char_length(preference) <= 50),
  r100 text not null check (char_length(r100) between 1 and 100),
  r80 text not null check (char_length(r80) between 1 and 100),
  r60 text not null check (char_length(r60) between 1 and 100),
  r40 text not null check (char_length(r40) between 1 and 100),
  r20 text not null check (char_length(r20) between 1 and 100),
  r0 text not null check (char_length(r0) between 1 and 100)
);

-- 達成率。友人には公開時刻から見せる。source は ai（AI判定）か self（自己申告）
create table public.results (
  goal_id uuid primary key references public.goals (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  percent smallint not null check (percent in (0, 20, 40, 60, 80, 100)),
  source text not null default 'self' check (source in ('ai', 'self')),
  updated_at timestamptz not null default now()
);

-- 「ここまでできたこと」と AI のひとこと。本人だけ
create table public.result_notes (
  goal_id uuid primary key references public.goals (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  done_text text not null default '' check (char_length(done_text) <= 1000),
  ai_percent smallint check (ai_percent is null or ai_percent in (0, 20, 40, 60, 80, 100)),
  ai_comment text check (ai_comment is null or char_length(ai_comment) <= 200),
  updated_at timestamptz not null default now()
);

-- 応援スタンプ。同じ人が同じ目標に同じスタンプを送れるのは 1 回まで
create table public.cheers (
  id bigint generated always as identity primary key,
  goal_id uuid not null references public.goals (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  stamp text not null check (stamp in ('ganbare', 'sugoi', 'oshii', 'nice_fight', 'issho', 'omedeto')),
  created_at timestamptz not null default now(),
  unique (goal_id, sender_id, stamp)
);

-- AI を使った回数（1 人 1 週・種類ごと）。書き込みはサーバーだけ（use_ai_quota 経由）
create table public.ai_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  kind text not null check (kind in ('rewrite', 'rewards', 'judge')),
  count integer not null default 0 check (count >= 0),
  primary key (user_id, week_start, kind)
);

-- 招待コードの入力ミス（総当たり対策）。サーバーだけが使う
create table public.signup_failures (
  id bigint generated always as identity primary key,
  ip text not null,
  created_at timestamptz not null default now()
);
create index signup_failures_ip_created_at on public.signup_failures (ip, created_at);

-- ---------------------------------------------------------------------------
-- トリガー
-- ---------------------------------------------------------------------------

-- ユーザーが作られたら表示名を profiles に入れる（サーバーが user_metadata.display_name を渡す）
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- 匿名ログインのユーザーは友だちとして数えない（profiles を作らない）
  if coalesce(new.is_anonymous, false) then
    return new;
  end if;
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'なまえ未設定'), 20)
  );
  return new;
end
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 達成率を書くとき：持ち主と週は目標から写す（書き換えさせない）。
-- ブラウザ（service_role 以外）からの書き込みは「自己申告」にする。
-- ただし達成率が変わっていなければ元の source のまま（AI判定のまま保存し直せる）
create function public.results_before_write()
returns trigger language plpgsql set search_path = '' as $$
declare
  g record;
begin
  if tg_op = 'UPDATE' and new.goal_id <> old.goal_id then
    raise exception '目標は変えられません';
  end if;
  select user_id, week_start into g from public.goals where id = new.goal_id;
  new.user_id := g.user_id;
  new.week_start := g.week_start;
  new.updated_at := now();
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then
    if tg_op = 'INSERT' or new.percent is distinct from old.percent then
      new.source := 'self';
    else
      new.source := old.source;
    end if;
  end if;
  return new;
end
$$;
create trigger results_before_write
  before insert or update on public.results
  for each row execute function public.results_before_write();

-- 「できたこと」を書くとき：持ち主は目標から写す。AI の判定とひとことはブラウザからは変えられない
create function public.result_notes_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.goal_id <> old.goal_id then
    raise exception '目標は変えられません';
  end if;
  select user_id into new.user_id from public.goals where id = new.goal_id;
  new.updated_at := now();
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then
    if tg_op = 'INSERT' then
      new.ai_percent := null;
      new.ai_comment := null;
    else
      new.ai_percent := old.ai_percent;
      new.ai_comment := old.ai_comment;
    end if;
  end if;
  return new;
end
$$;
create trigger result_notes_before_write
  before insert or update on public.result_notes
  for each row execute function public.result_notes_before_write();

-- 目標の文を直すとき：達成率を入れたあとは変えられない（save_goal を通さず直接書きかえても断る）
create function public.goal_texts_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.goal_id <> old.goal_id then
    raise exception '目標は変えられません';
  end if;
  if new.title is distinct from old.title
     and exists (select 1 from public.results r where r.goal_id = old.goal_id) then
    raise exception '達成率を入力したあとは目標を変えられません';
  end if;
  return new;
end
$$;
create trigger goal_texts_before_update
  before update on public.goal_texts
  for each row execute function public.goal_texts_before_update();

-- ---------------------------------------------------------------------------
-- 行レベルセキュリティ（RLS）
--   ポリシーが無い操作はすべて断られる。anon（ログインしていない人）には何も許さない
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.goals enable row level security;
alter table public.goal_texts enable row level security;
alter table public.rewards enable row level security;
alter table public.results enable row level security;
alter table public.result_notes enable row level security;
alter table public.cheers enable row level security;
alter table public.ai_usage enable row level security;
alter table public.signup_failures enable row level security;

-- profiles：全員の名前を見られる。名前は登録のときに決め、あとから変えられない
-- （変えられると、あとで友だちと同じ名前にしてなりすませるため）
create policy profiles_select on public.profiles
  for select to authenticated using (true);

-- goals：目標が「ある」ことと公開・非公開は全員が見られる（中身は goal_texts）。
-- 作る・変えるのは本人の今週の分だけ
create policy goals_select on public.goals
  for select to authenticated using (true);
create policy goals_insert on public.goals
  for insert to authenticated
  with check (user_id = (select auth.uid()) and week_start = public.jst_week_start(now()));
create policy goals_update on public.goals
  for update to authenticated
  using (user_id = (select auth.uid()) and week_start = public.jst_week_start(now()))
  with check (user_id = (select auth.uid()) and week_start = public.jst_week_start(now()));

-- goal_texts：本人か、目標が公開のときだけ読める。書くのは本人の今週の目標だけ
create policy goal_texts_select on public.goal_texts
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.goals g where g.id = goal_id and g.is_public)
  );
create policy goal_texts_insert on public.goal_texts
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
        and g.week_start = public.jst_week_start(now())
    )
  );
create policy goal_texts_update on public.goal_texts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
        and g.week_start = public.jst_week_start(now())
    )
  );

-- rewards：本人だけ（読む・作る・変える）
create policy rewards_select on public.rewards
  for select to authenticated using (user_id = (select auth.uid()));
-- 作る・直すのは今週の目標の分だけ（前の週のごほうびは直せない）
create policy rewards_insert on public.rewards
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
        and g.week_start = public.jst_week_start(now())
    )
  );
create policy rewards_update on public.rewards
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.week_start = public.jst_week_start(now())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
        and g.week_start = public.jst_week_start(now())
    )
  );

-- results：本人はいつでも、友人は公開時刻（翌週月曜 10:00）から読める。
-- 書くのは本人だけ、締め切り（翌週月曜 0:00）まで。user_id はトリガーが目標から写す
create policy results_select on public.results
  for select to authenticated using (
    user_id = (select auth.uid()) or now() >= public.publish_at(week_start)
  );
create policy results_insert on public.results
  for insert to authenticated
  with check (user_id = (select auth.uid()) and now() < public.deadline(week_start));
create policy results_update on public.results
  for update to authenticated
  using (user_id = (select auth.uid()) and now() < public.deadline(week_start))
  with check (user_id = (select auth.uid()) and now() < public.deadline(week_start));

-- result_notes：本人だけ。書けるのは締め切りまで
create policy result_notes_select on public.result_notes
  for select to authenticated using (user_id = (select auth.uid()));
create policy result_notes_insert on public.result_notes
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and now() < public.deadline(g.week_start)
    )
  );
create policy result_notes_update on public.result_notes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and now() < public.deadline(g.week_start)
    )
  );

-- cheers：全員が見られる（誰が送ったか表示する）。
-- 送れるのは自分として、自分以外の今週の目標にだけ。重複は unique 制約で断る
create policy cheers_select on public.cheers
  for select to authenticated using (true);
create policy cheers_insert on public.cheers
  for insert to authenticated with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id <> (select auth.uid())
        and g.week_start = public.jst_week_start(now())
    )
  );

-- ai_usage：自分の回数だけ見られる（残り回数の表示用）。書くのはサーバーだけ
create policy ai_usage_select on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));

-- signup_failures：ポリシーなし（サーバーの service_role だけが使う）

-- 匿名ログインのユーザー（JWT の is_anonymous が true）は、どの表も読み書きできない。
-- Supabase の「Allow anonymous sign-ins」をうっかりオンにしても、招待コードを通らない人に見せないため。
-- as restrictive のポリシーは、上のポリシーと「かつ」で効く
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'goals', 'goal_texts', 'rewards', 'results',
                           'result_notes', 'cheers', 'ai_usage'] loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated
         using ((select coalesce((auth.jwt() ->> ''is_anonymous'')::boolean, false)) = false)
         with check ((select coalesce((auth.jwt() ->> ''is_anonymous'')::boolean, false)) = false)',
      t || '_no_anonymous', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- 権限（列ごと）
--   Supabase は最初から anon・authenticated に全操作の権限を付けるので、必要なものだけに絞る。
--   RLS が「どの行か」を、ここでは「どの列か」を守る
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.goals, public.goal_texts, public.rewards, public.results,
  public.result_notes, public.cheers, public.ai_usage, public.signup_failures from anon, authenticated;

-- サーバー（service_role）は RLS を通り抜けて全部できる。最初から付く権限に頼らず書いておく
grant select, insert, update, delete on public.profiles, public.goals, public.goal_texts, public.rewards,
  public.results, public.result_notes, public.cheers, public.ai_usage, public.signup_failures to service_role;

grant select on public.profiles, public.goals, public.goal_texts, public.rewards, public.results,
  public.result_notes, public.cheers, public.ai_usage to authenticated;

grant insert (user_id, week_start, is_public) on public.goals to authenticated;
grant update (is_public) on public.goals to authenticated;
grant insert (goal_id, user_id, title) on public.goal_texts to authenticated;
grant update (title) on public.goal_texts to authenticated;
grant insert (goal_id, user_id, budget, preference, r100, r80, r60, r40, r20, r0) on public.rewards to authenticated;
grant update (budget, preference, r100, r80, r60, r40, r20, r0) on public.rewards to authenticated;
grant insert (goal_id, percent) on public.results to authenticated;
grant update (percent) on public.results to authenticated;
grant insert (goal_id, done_text) on public.result_notes to authenticated;
grant update (done_text) on public.result_notes to authenticated;
grant insert (goal_id, sender_id, stamp) on public.cheers to authenticated;

-- ---------------------------------------------------------------------------
-- ブラウザから呼ぶ関数（呼んだ人の権限で動くので RLS がそのまま効く）
-- ---------------------------------------------------------------------------

-- 今週の目標とご褒美をまとめて保存する（途中で失敗したら全部取り消される）。
-- 達成率を入れた後は、目標の文は変えられない
create function public.save_goal(
  p_title text, p_is_public boolean, p_budget integer, p_preference text,
  p_r100 text, p_r80 text, p_r60 text, p_r40 text, p_r20 text, p_r0 text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_week date := public.jst_week_start(now());
  v_goal uuid;
  v_old_title text;
begin
  if v_uid is null then
    raise exception 'ログインしてください';
  end if;

  select g.id, t.title into v_goal, v_old_title
  from public.goals g left join public.goal_texts t on t.goal_id = g.id
  where g.user_id = v_uid and g.week_start = v_week;

  if v_goal is not null
     and v_old_title is distinct from btrim(p_title)
     and exists (select 1 from public.results r where r.goal_id = v_goal) then
    raise exception '達成率を入力したあとは目標を変えられません';
  end if;

  insert into public.goals (user_id, week_start, is_public)
  values (v_uid, v_week, coalesce(p_is_public, true))
  on conflict (user_id, week_start) do update set is_public = excluded.is_public
  returning id into v_goal;

  insert into public.goal_texts (goal_id, user_id, title)
  values (v_goal, v_uid, btrim(p_title))
  on conflict (goal_id) do update set title = excluded.title;

  insert into public.rewards (goal_id, user_id, budget, preference, r100, r80, r60, r40, r20, r0)
  values (
    v_goal, v_uid, p_budget, nullif(btrim(p_preference), ''),
    btrim(p_r100), btrim(p_r80), btrim(p_r60), btrim(p_r40), btrim(p_r20), btrim(p_r0)
  )
  on conflict (goal_id) do update set
    budget = excluded.budget, preference = excluded.preference,
    r100 = excluded.r100, r80 = excluded.r80, r60 = excluded.r60,
    r40 = excluded.r40, r20 = excluded.r20, r0 = excluded.r0;

  return v_goal;
end
$$;

-- 今週の「できたこと」と達成率（自己申告）を保存する。
-- p_percent が null なら達成率は変えない（できたことだけ保存し直す）
create function public.save_result(p_percent integer, p_done_text text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_goal uuid;
begin
  if auth.uid() is null then
    raise exception 'ログインしてください';
  end if;
  select id into v_goal from public.goals
  where user_id = auth.uid() and week_start = public.jst_week_start(now());
  if v_goal is null then
    raise exception '今週の目標がまだありません';
  end if;

  if p_done_text is not null then
    insert into public.result_notes (goal_id, done_text) values (v_goal, btrim(p_done_text))
    on conflict (goal_id) do update set done_text = excluded.done_text;
  end if;

  if p_percent is not null then
    insert into public.results (goal_id, percent) values (v_goal, p_percent)
    on conflict (goal_id) do update set percent = excluded.percent;
  end if;
end
$$;

revoke all on function public.save_goal(text, boolean, integer, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.save_result(integer, text) from public, anon;
grant execute on function public.save_goal(text, boolean, integer, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.save_result(integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- サーバー（service_role）だけが呼ぶ関数
-- ---------------------------------------------------------------------------

-- AI を 1 回使う。上限に達していれば null、使えたら {"week": その週の月曜, "used": 使った回数}。
-- 1 つの文で数えるので、同時に押されても上限を超えない
create function public.use_ai_quota(p_user uuid, p_kind text, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_week date := public.jst_week_start(now());
  v_count integer;
begin
  if p_limit < 1 then
    return null;
  end if;
  insert into public.ai_usage as u (user_id, week_start, kind, count)
  values (p_user, v_week, p_kind, 1)
  on conflict (user_id, week_start, kind) do update set count = u.count + 1
    where u.count < p_limit
  returning u.count into v_count;
  if v_count is null then
    return null;
  end if;
  return jsonb_build_object('week', v_week, 'used', v_count);
end
$$;

-- AI が失敗したときに 1 回分を戻す（失敗で回数が減らないように）
create function public.refund_ai_quota(p_user uuid, p_kind text, p_week date)
returns void language sql security definer set search_path = '' as $$
  update public.ai_usage set count = greatest(count - 1, 0)
  where user_id = p_user and kind = p_kind and week_start = p_week
$$;

-- AI の判定に使う、その人のその週の目標の文（無ければ null）
create function public.ai_goal_title(p_user uuid, p_week date)
returns text language sql stable security definer set search_path = '' as $$
  select t.title from public.goals g join public.goal_texts t on t.goal_id = g.id
  where g.user_id = p_user and g.week_start = p_week
$$;

-- AI の判定を保存する：達成率は「AI判定」、できたこと・AI の達成率・ひとことも残す。
-- 返り値：'ok' / 'no_goal'（目標が無い）/ 'closed'（締め切りを過ぎた）
create function public.save_ai_judgement(
  p_user uuid, p_week date, p_percent integer, p_comment text, p_done_text text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_goal uuid;
begin
  select id into v_goal from public.goals where user_id = p_user and week_start = p_week;
  if v_goal is null then
    return 'no_goal';
  end if;
  if now() >= public.deadline(p_week) then
    return 'closed';
  end if;

  insert into public.result_notes (goal_id, done_text, ai_percent, ai_comment)
  values (v_goal, btrim(p_done_text), p_percent, p_comment)
  on conflict (goal_id) do update set
    done_text = excluded.done_text, ai_percent = excluded.ai_percent, ai_comment = excluded.ai_comment;

  insert into public.results (goal_id, percent, source) values (v_goal, p_percent, 'ai')
  on conflict (goal_id) do update set percent = excluded.percent, source = 'ai';
  return 'ok';
end
$$;

-- その表示名がもう使われているか（新規登録のとき、サーバーが先に確かめる）
create function public.display_name_taken(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where lower(display_name) = lower(btrim(p_name)))
$$;

-- 同じ IP の招待コードの入力ミスが、直近 p_minutes 分で p_max 回以上か
create function public.signup_blocked(p_ip text, p_max integer, p_minutes integer)
returns boolean language sql security definer set search_path = '' as $$
  select count(*) >= p_max from public.signup_failures
  where ip = p_ip and created_at > now() - make_interval(mins => p_minutes)
$$;

-- 入力ミスを記録する。1 日より古い記録はついでに消す
create function public.record_signup_failure(p_ip text)
returns void language sql security definer set search_path = '' as $$
  delete from public.signup_failures where created_at < now() - interval '1 day';
  insert into public.signup_failures (ip) values (p_ip);
$$;

revoke all on function public.use_ai_quota(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.refund_ai_quota(uuid, text, date) from public, anon, authenticated;
revoke all on function public.ai_goal_title(uuid, date) from public, anon, authenticated;
revoke all on function public.save_ai_judgement(uuid, date, integer, text, text) from public, anon, authenticated;
revoke all on function public.display_name_taken(text) from public, anon, authenticated;
revoke all on function public.signup_blocked(text, integer, integer) from public, anon, authenticated;
revoke all on function public.record_signup_failure(text) from public, anon, authenticated;
grant execute on function public.use_ai_quota(uuid, text, integer) to service_role;
grant execute on function public.refund_ai_quota(uuid, text, date) to service_role;
grant execute on function public.ai_goal_title(uuid, date) to service_role;
grant execute on function public.save_ai_judgement(uuid, date, integer, text, text) to service_role;
grant execute on function public.display_name_taken(text) to service_role;
grant execute on function public.signup_blocked(text, integer, integer) to service_role;
grant execute on function public.record_signup_failure(text) to service_role;

-- トリガー用の関数はブラウザから直接呼べないようにする
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.results_before_write() from public, anon, authenticated;
revoke all on function public.result_notes_before_write() from public, anon, authenticated;
revoke all on function public.goal_texts_before_update() from public, anon, authenticated;
