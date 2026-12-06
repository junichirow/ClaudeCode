// サーバーの /api/ai/* を呼ぶ。ログインのトークンを付けて送り、サーバーが本人か確かめる。
// Claude API の鍵はサーバーにだけあり、画面からは Claude に直接つながない
import { getClient } from './supa.js';
import { weekStart } from './week.js';

export const AI_UNAVAILABLE = '今は提案できません。自分で入力してください';

// 返り値：{ ok: true, data } か { ok: false, status, message }。例外は投げない
export async function callAi(sb, kind, body) {
  try {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { ok: false, status: 401, message: 'ログインしてください' };
    const res = await fetch(`/api/ai/${kind}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data: json };
    return { ok: false, status: res.status, message: json.error || AI_UNAVAILABLE };
  } catch {
    return { ok: false, status: 0, message: AI_UNAVAILABLE };
  }
}

// 今週の残り回数 { rewrite, rewards, judge }。読めなければ null（ボタンはそのまま使える）
export async function loadAiRemaining(sb) {
  try {
    const res = await fetch('/api/config');
    const { aiLimits } = await res.json();
    const { data, error } = await sb.from('ai_usage').select('kind, count').eq('week_start', weekStart());
    if (error || !aiLimits) return null;
    const remaining = { ...aiLimits };
    for (const row of data) remaining[row.kind] = Math.max(aiLimits[row.kind] - row.count, 0);
    return remaining;
  } catch {
    return null;
  }
}
