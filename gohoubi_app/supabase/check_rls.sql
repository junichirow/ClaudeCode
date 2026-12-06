-- 週刊ごほうび：データベースの守り（RLS・権限）の確認
--
-- schema.sql を実行したあと、Supabase の「SQL Editor」にこのファイルの中身をすべて貼り付けて「Run」。
-- テスト用のユーザー（テストあき・テストゆう・テストしん・匿名ログインの人）を一時的に作り、ログインした人のふりをして
-- 読み書きを試す。最後に全部取り消すので、本物のデータは変わらない（何度実行してもよい）。
--
-- 結果は表で出る。「NG」が 1 つでもあれば、schema.sql が最新でないか途中で失敗している。
-- 表が出ずにエラーになったときも、schema.sql をもう一度実行してから試す。

create temp table if not exists rls_check_result (no integer, item text, ok boolean);
truncate rls_check_result;

do $$
declare
  a uuid := gen_random_uuid();          -- テストあき
  b uuid := gen_random_uuid();          -- テストゆう
  c uuid := gen_random_uuid();          -- テストしん（今週の目標なし）
  z uuid := gen_random_uuid();          -- 匿名ログインのユーザー
  cur date := public.jst_week_start(now());
  old date := public.jst_week_start(now()) - 14;   -- 2 週間前（公開時刻を過ぎている）
  a_goal uuid;
  b_goal uuid;
  a_old uuid;
  b_old uuid;
  items text[] := '{}';
  oks boolean[] := '{}';
  n integer;
  failed boolean;
  v_source text;
begin
  begin
    -- ===== 準備（管理者として） =====
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values
      (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'rls-check-' || a || '@example.invalid', '{"display_name": "テストあき"}', now(), now()),
      (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'rls-check-' || b || '@example.invalid', '{"display_name": "テストゆう"}', now(), now()),
      (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'rls-check-' || c || '@example.invalid', '{"display_name": "テストしん"}', now(), now());

    insert into public.goals (user_id, week_start, is_public) values (a, old, false) returning id into a_old;
    insert into public.goals (user_id, week_start, is_public) values (b, old, true) returning id into b_old;
    insert into public.goal_texts (goal_id, user_id, title)
      values (a_old, a, 'あきの前の目標'), (b_old, b, 'ゆうの前の目標');
    insert into public.results (goal_id, user_id, week_start, percent, source)
      values (a_old, a, old, 80, 'self'), (b_old, b, old, 60, 'ai');
    insert into public.ai_usage (user_id, week_start, kind, count) values (a, cur, 'judge', 1);
    insert into public.rewards (goal_id, user_id, r100, r80, r60, r40, r20, r0)
      values (a_old, a, '前100', '前80', '前60', '前40', '前20', '前0');

    begin
      update public.profiles set display_name = 'テストあき' where id = b;
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '同じ表示名は使えない（友だちのふりができない）';
    oks := oks || failed;

    insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at, is_anonymous)
    values (z, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, now(), now(), true);
    select count(*) into n from public.profiles where id = z;
    items := items || '匿名ログインのユーザーは友だちとして登録されない';
    oks := oks || (n = 0);

    -- ===== テストあきとしてログイン =====
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    set local role authenticated;

    a_goal := public.save_goal('あきの今週のひみつの目標', false, 5000, 'モノ',
      'あき100', 'あき80', 'あき60', 'あき40', 'あき20', 'あき0');
    perform public.save_result(60, '3日やった');

    select source into v_source from public.results where goal_id = a_goal;
    items := items || 'ブラウザから保存した達成率は「自己申告」になる';
    oks := oks || (v_source = 'self');

    select count(*) into n from public.rewards where goal_id = a_goal;
    items := items || '自分のごほうびは読める';
    oks := oks || (n = 1);

    select count(*) into n from public.result_notes where goal_id = a_goal;
    items := items || '自分の「できたこと」は読める';
    oks := oks || (n = 1);

    -- ===== テストゆうとしてログイン =====
    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);

    b_goal := public.save_goal('ゆうの今週の公開の目標', true, null, null,
      'ゆう100', 'ゆう80', 'ゆう60', 'ゆう40', 'ゆう20', 'ゆう0');

    select count(*) into n from public.rewards where goal_id = a_goal;
    items := items || '他人のごほうびは読めない';
    oks := oks || (n = 0);

    update public.rewards set r100 = '書きかえ' where goal_id = a_goal;
    get diagnostics n = row_count;
    items := items || '他人のごほうびは書きかえられない';
    oks := oks || (n = 0);

    select count(*) into n from public.goals where id = a_goal;
    items := items || '他人の非公開の目標も「ある」ことは見える（中身は別の表）';
    oks := oks || (n = 1);

    select count(*) into n from public.goal_texts where goal_id = a_goal;
    items := items || '他人の非公開の目標の中身は読めない';
    oks := oks || (n = 0);

    select count(*) into n from public.goal_texts where goal_id = a_old;
    items := items || '他人の非公開の目標の中身は、前の週の分も読めない';
    oks := oks || (n = 0);

    update public.goals set is_public = true where id = a_goal;
    get diagnostics n = row_count;
    items := items || '他人の目標の公開・非公開は変えられない';
    oks := oks || (n = 0);

    select count(*) into n from public.results where goal_id = a_goal;
    items := items || '他人の今週の達成率は、公開時刻（翌週月曜 10:00）まで読めない';
    oks := oks || (n = 0);

    select count(*) into n from public.results where goal_id = a_old;
    items := items || '他人の前の週の達成率は、公開時刻を過ぎていれば読める（非公開の目標でも）';
    oks := oks || (n = 1);

    select count(*) into n from public.result_notes where goal_id = a_goal;
    items := items || '他人の「できたこと」と AI のひとことは読めない';
    oks := oks || (n = 0);

    select count(*) into n from public.ai_usage where user_id = a;
    items := items || '他人の AI の使用回数は読めない';
    oks := oks || (n = 0);

    begin
      insert into public.goals (user_id, week_start, is_public) values (b, old - 7, true);
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '前の週の目標は作れない';
    oks := oks || failed;

    begin
      insert into public.goals (user_id, week_start, is_public) values (c, cur, true);
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '他人の名前で目標を作れない';
    oks := oks || failed;

    begin
      insert into public.cheers (goal_id, stamp) values (a_goal, 'ganbare');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '友だちの今週の目標に応援スタンプを送れる';
    oks := oks || not failed;

    begin
      insert into public.cheers (goal_id, stamp) values (a_goal, 'ganbare');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '同じスタンプは 2 回送れない';
    oks := oks || failed;

    begin
      insert into public.cheers (goal_id, sender_id, stamp) values (a_goal, a, 'sugoi');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '他人のふりをしてスタンプを送れない';
    oks := oks || failed;

    begin
      insert into public.cheers (goal_id, stamp) values (b_goal, 'sugoi');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '自分の目標にはスタンプを送れない';
    oks := oks || failed;

    begin
      insert into public.cheers (goal_id, stamp) values (a_old, 'sugoi');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '前の週の目標にはスタンプを送れない';
    oks := oks || failed;

    begin
      perform public.use_ai_quota(b, 'judge', 100);
      failed := false;
    exception when others then failed := true;
    end;
    items := items || 'AI の回数の関数はブラウザから呼べない';
    oks := oks || failed;

    begin
      perform public.save_ai_judgement(b, cur, 100, 'ずる', 'ずる');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || 'AI 判定の保存の関数はブラウザから呼べない';
    oks := oks || failed;

    -- ===== もう一度テストあきとしてログイン =====
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

    select count(*) into n from public.goal_texts where goal_id = b_goal;
    items := items || '友だちの公開の目標の中身は読める';
    oks := oks || (n = 1);

    select count(*) into n from public.cheers where goal_id = a_goal and sender_id = b;
    items := items || '届いたスタンプと送った人が見える';
    oks := oks || (n = 1);

    begin
      update public.results set source = 'ai' where goal_id = a_goal;
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '「AI判定」を自分で名乗れない（source は書けない）';
    oks := oks || failed;

    begin
      update public.result_notes set ai_percent = 100, ai_comment = 'ずる' where goal_id = a_goal;
      failed := false;
    exception when others then failed := true;
    end;
    items := items || 'AI の達成率とひとことは自分で書けない';
    oks := oks || failed;

    update public.results set percent = 100 where goal_id = a_old;
    get diagnostics n = row_count;
    items := items || '締め切りを過ぎた週の達成率は直せない';
    oks := oks || (n = 0);

    update public.rewards set r100 = '書きかえ' where goal_id = a_old;
    get diagnostics n = row_count;
    items := items || '前の週のごほうびは直せない';
    oks := oks || (n = 0);

    begin
      update public.goal_texts set title = '書きかえた目標' where goal_id = a_goal;
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '達成率を入れたあとは、目標の文を直接書きかえても変えられない';
    oks := oks || failed;

    begin
      update public.profiles set display_name = 'テストあき2' where id = a;
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '表示名はあとから変えられない';
    oks := oks || failed;

    -- AI 判定のあと：同じ達成率で保存し直すと「AI判定」のまま、違う達成率にすると「自己申告」
    reset role;
    update public.results set source = 'ai' where goal_id = a_goal;
    set local role authenticated;
    perform public.save_result(60, null);
    select source into v_source from public.results where goal_id = a_goal;
    items := items || 'AI 判定と同じ達成率で保存し直しても「AI判定」のまま';
    oks := oks || (v_source = 'ai');
    perform public.save_result(80, null);
    select source into v_source from public.results where goal_id = a_goal;
    items := items || 'AI 判定と違う達成率を選ぶと「自己申告」になる';
    oks := oks || (v_source = 'self');

    -- ===== 匿名ログインのユーザー（is_anonymous が true の JWT） =====
    perform set_config('request.jwt.claims',
      json_build_object('sub', z, 'role', 'authenticated', 'is_anonymous', true)::text, true);

    select count(*) into n from public.goals;
    items := items || '匿名ログインのユーザーは目標の一覧を読めない';
    oks := oks || (n = 0);

    select count(*) into n from public.profiles;
    items := items || '匿名ログインのユーザーは名前を読めない';
    oks := oks || (n = 0);

    begin
      insert into public.cheers (goal_id, stamp) values (b_goal, 'omedeto');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || '匿名ログインのユーザーはスタンプを送れない';
    oks := oks || failed;

    -- ===== ログインしていない人（anon） =====
    reset role;
    perform set_config('request.jwt.claims', '', true);
    set local role anon;

    begin
      select count(*) into n from public.profiles;
      failed := false;
    exception when others then failed := true;
    end;
    items := items || 'ログインしていない人は名前も読めない';
    oks := oks || failed;

    begin
      perform public.save_goal('x', true, null, null, 'a', 'b', 'c', 'd', 'e', 'f');
      failed := false;
    exception when others then failed := true;
    end;
    items := items || 'ログインしていない人は目標を保存できない';
    oks := oks || failed;

    -- ここまでの変更（テストのユーザーとデータ）をすべて取り消す
    raise exception 'rls_check_done';
  exception when raise_exception then
    if sqlerrm <> 'rls_check_done' then
      raise;
    end if;
  end;

  insert into rls_check_result (no, item, ok)
  select i, items[i], oks[i] from generate_subscripts(items, 1) as i;
end
$$;

select no as "番号", item as "確かめたこと", case when ok then 'OK' else 'NG' end as "結果"
from rls_check_result order by no;
