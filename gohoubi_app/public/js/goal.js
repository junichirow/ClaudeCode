// 目標の入力：目標・公開/非公開・6 段階のごほうびを保存する（保存は save_goal 関数でまとめて）。
// AI は「数えられる目標への言い換え」と「80〜0% のごほうびの提案」。どちらも案を出すだけで、決めるのは本人
import { callAi, loadAiRemaining } from './api.js';
import { loadMyGoal, requireLogin } from './supa.js';
import { $, busy, friendlyError, notice } from './ui.js';
import { weekLabel, weekStart } from './week.js';

const REWARD_FIELDS = ['r100', 'r80', 'r60', 'r40', 'r20', 'r0'];

const { sb, user } = await requireLogin();
const form = $('#goal-form');
const f = form.elements; // form.title はフォーム自身の属性になるので、入力欄は elements から読む
const message = $('#message');
const week = weekStart();
$('#week-label').textContent = weekLabel(week);

try {
  const goal = await loadMyGoal(sb, user.id, week);
  if (goal) {
    f.title.value = goal.title;
    f.visibility.value = goal.isPublic ? 'public' : 'private';
    if (goal.rewards) {
      for (const name of REWARD_FIELDS) f[name].value = goal.rewards[name] ?? '';
      f.budget.value = goal.rewards.budget ?? '';
      f.preference.value = goal.rewards.preference ?? '';
    }
    if (goal.result) {
      // 達成率を入れた後は目標を変えられない（データベースの save_goal も断る）
      f.title.readOnly = true;
      $('#title-locked').hidden = false;
      $('#rewrite-row').hidden = true;
    }
  }
  form.hidden = false;
} catch (error) {
  notice(message, friendlyError(error), 'error');
}

// --- AI ---------------------------------------------------------------------

function showLeft(el, left) {
  el.textContent = typeof left === 'number' ? `今週あと ${left} 回` : '';
}

function parseBudget() {
  const text = f.budget.value.trim();
  if (text === '') return null;
  const budget = Number(text);
  return Number.isInteger(budget) && budget >= 0 && budget <= 10000000 ? budget : undefined;
}

loadAiRemaining(sb).then((remaining) => {
  if (!remaining) return;
  showLeft($('#rewrite-left'), remaining.rewrite);
  showLeft($('#rewards-left'), remaining.rewards);
});

let suggestion = '';

$('#rewrite-btn').addEventListener('click', async (event) => {
  const msg = $('#rewrite-msg');
  const goal = f.title.value.trim();
  $('#rewrite-box').hidden = true;
  if (!goal) {
    notice(msg, '先に目標を入れてください', 'error');
    f.title.focus();
    return;
  }
  notice(msg, '');
  busy(event.currentTarget, true, 'AIが考え中…');
  const res = await callAi(sb, 'rewrite', { goal });
  busy(event.currentTarget, false);
  if (!res.ok) {
    notice(msg, res.message, 'error');
    return;
  }
  showLeft($('#rewrite-left'), res.data.remaining);
  if (res.data.countable) {
    notice(msg, 'このままで数えられる目標です。いいね！', 'ok');
    return;
  }
  suggestion = res.data.suggestion;
  $('#rewrite-text').textContent = suggestion;
  $('#rewrite-reason').textContent = res.data.reason;
  $('#rewrite-box').hidden = false;
});

$('#rewrite-use').addEventListener('click', () => {
  f.title.value = suggestion;
  $('#rewrite-box').hidden = true;
  notice($('#rewrite-msg'), 'AIの案にしました（まだ保存していません）', 'ok');
});

$('#rewrite-skip').addEventListener('click', () => {
  $('#rewrite-box').hidden = true;
  notice($('#rewrite-msg'), '');
});

$('#rewards-btn').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const msg = $('#rewards-msg');
  const r100 = f.r100.value.trim();
  const budget = parseBudget();
  if (!r100) {
    notice(msg, '先に「100%できたときのごほうび」を入れてください', 'error');
    f.r100.focus();
    return;
  }
  if (budget === undefined) {
    notice(msg, '予算は 0〜10,000,000 円の数字で入れてください', 'error');
    f.budget.focus();
    return;
  }
  notice(msg, '');
  busy(button, true, 'AIが考え中…');
  const res = await callAi(sb, 'rewards', { r100, budget, preference: f.preference.value.trim() });
  busy(button, false);
  if (!res.ok) {
    notice(msg, res.message, 'error');
    return;
  }
  for (const name of REWARD_FIELDS.slice(1)) f[name].value = res.data[name];
  showLeft($('#rewards-left'), res.data.remaining);
  button.textContent = 'AIに作り直してもらう';
  notice(msg, 'AIの案を入れました。自由に直してから保存してね', 'ok');
});

// --- 保存 ---------------------------------------------------------------------

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type=submit]');
  const title = f.title.value.trim();
  const rewards = Object.fromEntries(REWARD_FIELDS.map((name) => [name, f[name].value.trim()]));
  if (!title) {
    notice(message, '目標を入れてください', 'error');
    f.title.focus();
    return;
  }
  const missing = REWARD_FIELDS.find((name) => !rewards[name]);
  if (missing) {
    notice(message, 'ごほうびを6つとも入れてください', 'error');
    f[missing].focus();
    return;
  }
  const budget = parseBudget();
  if (budget === undefined) {
    notice(message, '予算は 0〜10,000,000 円の数字で入れてください', 'error');
    return;
  }

  busy(button, true, '保存中…');
  const { error } = await sb.rpc('save_goal', {
    p_title: title,
    p_is_public: f.visibility.value === 'public',
    p_budget: budget,
    p_preference: f.preference.value.trim(),
    p_r100: rewards.r100, p_r80: rewards.r80, p_r60: rewards.r60,
    p_r40: rewards.r40, p_r20: rewards.r20, p_r0: rewards.r0,
  });
  busy(button, false);
  if (error) {
    notice(message, friendlyError(error), 'error');
    return;
  }
  notice(message, '保存しました。1週間がんばろう！', 'ok');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
