// みんなの結果：週ごとに全員の達成率（AI判定／自己申告）と未入力の人。
// 友だちの達成率は公開時刻（翌週月曜 10:00）まで、データベースの RLS が返さない。
// その週の終わりまでに登録していた人のうち、達成率が無い人（目標なしも含む）を「未入力」にする
import { requireLogin } from './supa.js';
import { $, friendlyError, h, notice, one, sourceLabel } from './ui.js';
import { addWeeks, deadline, publishAt, weekLabel, weekStart } from './week.js';

const { sb, user } = await requireLogin();
const message = $('#message');
const thisWeek = weekStart();

let profiles = [];
let firstWeek = thisWeek;
let week = pickWeek();

// ?week=YYYY-MM-DD があればその週（月曜で、今週より前か今週のときだけ）。無ければ先週
function pickWeek() {
  const asked = new URLSearchParams(location.search).get('week');
  if (asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && weekStart(new Date(`${asked}T12:00:00+09:00`)) === asked && asked <= thisWeek) {
    return asked;
  }
  return addWeeks(thisWeek, -1);
}

function formatPublish(date) {
  const j = new Date(date.getTime() + 9 * 3600 * 1000);
  return `${j.getUTCMonth() + 1}/${j.getUTCDate()}（月）10:00`;
}

function row({ name, title, isPublic, hasGoal, result, isMe, hidden }) {
  let status;
  if (result) {
    status = h('span', { class: 'result-status' },
      h('strong', { class: 'result-percent' }, `${result.percent}%`),
      h('span', { class: `badge ${result.source === 'ai' ? 'ai' : ''}` }, sourceLabel(result.source)));
  } else if (hidden) {
    status = h('span', { class: 'result-status muted' }, '公開前');
  } else {
    status = h('span', { class: 'result-status missing' }, '未入力');
  }
  let goalText = '目標なし';
  if (hasGoal) goalText = isPublic || isMe ? title || '' : '🔒 ひみつの目標';
  return h('li', { class: `result-row${isMe ? ' me' : ''}` },
    h('div', { class: 'result-who' },
      h('span', { class: 'result-name' }, isMe ? `${name}（自分）` : name),
      h('span', { class: 'result-goal' }, goalText)),
    status,
  );
}

async function render() {
  $('#week-label').textContent = weekLabel(week);
  $('#prev').disabled = week <= firstWeek;
  $('#next').disabled = week >= thisWeek;
  history.replaceState(null, '', `?week=${week}`);

  const published = new Date() >= publishAt(week);
  const note = $('#publish-note');
  notice(note, published ? '' : `この週の友だちの達成率は ${formatPublish(publishAt(week))} に公開されます。いまは自分の分だけ見えます`);

  const { data: goals, error } = await sb
    .from('goals')
    .select('id, user_id, is_public, goal_texts(title), results(percent, source)')
    .eq('week_start', week);
  if (error) throw error;
  const byUser = new Map(goals.map((g) => [g.user_id, g]));

  const end = deadline(week);
  const rows = profiles
    .filter((p) => new Date(p.created_at) < end || byUser.has(p.id))
    .map((p) => {
      const goal = byUser.get(p.id);
      const isMe = p.id === user.id;
      const hidden = !published && !isMe;
      return {
        name: p.display_name,
        isMe,
        hasGoal: Boolean(goal),
        isPublic: goal?.is_public,
        title: one(goal?.goal_texts)?.title,
        // 公開前の友だちの達成率は RLS が返さない。念のため画面でも出さない
        result: hidden ? null : one(goal?.results),
        hidden,
      };
    });
  // 達成率の高い順、同じなら名前順。未入力・公開前は最後
  rows.sort((a, b) => (b.result?.percent ?? -1) - (a.result?.percent ?? -1) || a.name.localeCompare(b.name, 'ja'));

  const entered = rows.filter((r) => r.result).length;
  const missing = rows.filter((r) => !r.result && !r.hidden).length;
  $('#summary').textContent = published ? `${rows.length}人中 入力 ${entered}人・未入力 ${missing}人` : '';
  $('#results').replaceChildren(
    ...(rows.length ? rows.map(row) : [h('li', { class: 'card empty' }, 'この週はまだだれもいませんでした')]),
  );
}

async function go(delta) {
  week = addWeeks(week, delta);
  try {
    notice(message, '');
    await render();
  } catch (error) {
    notice(message, friendlyError(error), 'error');
  }
}

$('#prev').addEventListener('click', () => go(-1));
$('#next').addEventListener('click', () => go(1));

try {
  const res = await sb.from('profiles').select('id, display_name, created_at');
  if (res.error) throw res.error;
  profiles = res.data;
  // いちばん早く登録した人の週より前には戻れない
  const earliest = Math.min(Date.now(), ...profiles.map((p) => Date.parse(p.created_at)));
  firstWeek = weekStart(new Date(earliest));
  if (week < firstWeek) week = firstWeek;
  await render();
} catch (error) {
  notice(message, friendlyError(error), 'error');
}
