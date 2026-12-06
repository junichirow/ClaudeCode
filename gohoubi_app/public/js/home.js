// ホーム：今週の自分の目標、締め切りまでの残り日数、決まったごほうび、届いた応援スタンプ
import { loadMyGoal, requireLogin } from './supa.js';
import { $, cheerList, friendlyError, groupCheers, h, notice, sourceLabel } from './ui.js';
import { daysLeft, isInputNoticeTime, weekLabel, weekStart } from './week.js';

const { sb, user } = await requireLogin();

$('#logout').addEventListener('click', async () => {
  await sb.auth.signOut();
  location.replace('/login.html');
});

const week = weekStart();
$('#week-label').textContent = `今週：${weekLabel(week)}`;
const left = daysLeft();
$('#days-left').textContent = left === 1 ? '今日（日曜 23:59）が締め切り！' : `締め切りまで あと ${left} 日`;

// 自分の目標に届いたスタンプと、送ってくれた人
async function showCheers(goalId) {
  const [cheers, profiles] = await Promise.all([
    sb.from('cheers').select('stamp, sender_id').eq('goal_id', goalId),
    sb.from('profiles').select('id, display_name'),
  ]);
  if (cheers.error) throw cheers.error;
  if (profiles.error) throw profiles.error;
  const names = new Map(profiles.data.map((p) => [p.id, p.display_name]));
  const groups = groupCheers(cheers.data, names);
  $('#cheers').replaceChildren(
    groups.length ? cheerList(groups) : h('p', { class: 'hint' }, 'まだ届いていません。友だちのページで応援を送ってみよう'),
  );
  $('#cheers-card').hidden = false;
}

try {
  const [{ data: profile }, goal] = await Promise.all([
    sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
    loadMyGoal(sb, user.id, week),
  ]);
  $('#name').textContent = profile?.display_name ?? '';

  if (!goal) {
    $('#no-goal').hidden = false;
  } else {
    $('#goal-card').hidden = false;
    $('#goal-title').textContent = goal.title;
    $('#visibility').textContent = goal.isPublic ? '公開' : '非公開';
    $('#reward-100').textContent = goal.rewards?.r100 ?? '（未設定）';
    if (goal.result) {
      $('#result-box').hidden = false;
      $('#result-percent').textContent = `${goal.result.percent}%`;
      $('#result-source').textContent = sourceLabel(goal.result.source);
      $('#result-reward').textContent = goal.rewards?.[`r${goal.result.percent}`] ?? '';
    }
    await showCheers(goal.id);
  }
  // 日曜 17 時から、まだ達成率を入れていなければ「できたことを入力してね」を出す。
  // 開いたまま 17 時をまたいでも出るよう、1 分ごとに見直す
  const updateNotice = () => {
    $('#sunday-notice').hidden = !(goal && !goal.result && isInputNoticeTime());
  };
  updateNotice();
  setInterval(updateNotice, 60 * 1000);
} catch (error) {
  notice($('#message'), friendlyError(error), 'error');
}
