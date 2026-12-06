// 友だち：今週の友だちの目標（非公開は「ひみつの目標」）と応援スタンプ。
// 非公開の目標の文はデータベースの RLS が返さないので、画面に届かない（隠しているだけではない）
import { requireLogin } from './supa.js';
import { $, STAMPS, cheerList, friendlyError, groupCheers, h, notice, one } from './ui.js';
import { weekLabel, weekStart } from './week.js';

const { sb, user } = await requireLogin();
const week = weekStart();
const message = $('#message');
const list = $('#friends');
$('#week-label').textContent = weekLabel(week);

let names = new Map();

function goalCard(goal) {
  const title = one(goal.goal_texts)?.title;
  const sentByMe = new Set(goal.cheers.filter((c) => c.sender_id === user.id).map((c) => c.stamp));
  const groups = groupCheers(goal.cheers, names);
  const card = h('section', { class: 'card friend' },
    h('div', { class: 'card-head' },
      h('h2', {}, names.get(goal.user_id) ?? ''),
      h('span', { class: 'badge' }, goal.is_public ? '公開' : '非公開'),
    ),
    goal.is_public && title
      ? h('p', { class: 'goal-title' }, title)
      : h('p', { class: 'goal-title secret' }, '🔒 ひみつの目標'),
    h('div', { class: 'stamp-buttons' },
      STAMPS.map((stamp) => {
        const sent = sentByMe.has(stamp.key);
        return h('button', {
          type: 'button',
          class: `stamp${sent ? ' sent' : ''}`,
          disabled: sent,
          'aria-pressed': String(sent),
          title: sent ? '送りました' : `${stamp.label} を送る`,
          onclick: (event) => sendStamp(goal, stamp, event.currentTarget, card),
        }, h('span', { class: 'stamp-emoji' }, stamp.emoji), stamp.label);
      }),
    ),
    groups.length ? cheerList(groups) : h('p', { class: 'hint' }, 'まだスタンプはありません'),
  );
  return card;
}

async function sendStamp(goal, stamp, button, card) {
  button.disabled = true;
  const { error } = await sb.from('cheers').insert({ goal_id: goal.id, stamp: stamp.key });
  if (error && error.code !== '23505') {
    // 23505 は「もう送ってある」（unique 制約）。そのときは送った扱いで表示する
    button.disabled = false;
    notice(message, friendlyError(error), 'error');
    return;
  }
  notice(message, '');
  goal.cheers.push({ stamp: stamp.key, sender_id: user.id });
  card.replaceWith(goalCard(goal));
}

try {
  const [profiles, goals] = await Promise.all([
    sb.from('profiles').select('id, display_name'),
    sb.from('goals')
      .select('id, user_id, is_public, goal_texts(title), cheers(stamp, sender_id)')
      .eq('week_start', week),
  ]);
  if (profiles.error) throw profiles.error;
  if (goals.error) throw goals.error;
  names = new Map(profiles.data.map((p) => [p.id, p.display_name]));

  const others = goals.data
    .filter((g) => g.user_id !== user.id)
    .sort((a, b) => (names.get(a.user_id) ?? '').localeCompare(names.get(b.user_id) ?? '', 'ja'));
  const withGoal = new Set(goals.data.map((g) => g.user_id));
  const noGoal = profiles.data
    .filter((p) => p.id !== user.id && !withGoal.has(p.id))
    .map((p) => p.display_name)
    .sort((a, b) => a.localeCompare(b, 'ja'));

  list.replaceChildren(
    ...others.map(goalCard),
    others.length ? '' : h('section', { class: 'card empty' }, h('p', {}, '今週の目標を立てた友だちはまだいません')),
    noGoal.length
      ? h('section', { class: 'card' },
          h('h2', {}, 'まだ目標を立てていない友だち'),
          h('p', { class: 'reward-line' }, noGoal.join('、')))
      : '',
  );
} catch (error) {
  notice(message, friendlyError(error), 'error');
}
