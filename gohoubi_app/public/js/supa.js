// 画面から Supabase につなぐ。URL と anon key は /api/config から受け取る（コードに書かない）。
// anon key は公開してよい鍵で、データはデータベースの RLS が守る。
// supabase-js は index.html などで先に読む vendor/supabase-*.js（グローバル変数 supabase）。

let clientPromise;

export function getClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const res = await fetch('/api/config');
      if (!res.ok) throw new Error('設定を読み込めませんでした');
      const { supabaseUrl, supabaseAnonKey } = await res.json();
      return window.supabase.createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      });
    })();
  }
  return clientPromise;
}

// ログインが必要な画面の最初に呼ぶ。ログインしていなければログイン画面へ移る
export async function requireLogin() {
  const sb = await getClient();
  const { data } = await sb.auth.getSession();
  if (!data.session) {
    location.replace('/login.html');
    return new Promise(() => {}); // 移るまで先に進ませない
  }
  return { sb, user: data.session.user };
}

// 今週の自分の目標を、中身・ご褒美・達成率・できたことと一緒に読む（無ければ null）
export async function loadMyGoal(sb, userId, week) {
  const { data, error } = await sb
    .from('goals')
    .select('id, week_start, is_public, goal_texts(title), rewards(*), results(percent, source), result_notes(done_text, ai_percent, ai_comment)')
    .eq('user_id', userId)
    .eq('week_start', week)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    isPublic: data.is_public,
    title: one(data.goal_texts)?.title ?? '',
    rewards: one(data.rewards),
    result: one(data.results),
    note: one(data.result_notes),
  };
}

// 1 対 1 の埋め込みは、PostgREST の判定によって配列かオブジェクトで返るので、どちらでも 1 つにする
function one(x) {
  return Array.isArray(x) ? (x[0] ?? null) : (x ?? null);
}
