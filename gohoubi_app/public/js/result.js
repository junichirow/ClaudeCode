// 達成率の入力：できたことと達成率（20% 刻み）を保存し、決まった段階のごほうびを大きく出す。
// ブラウザから保存した達成率は、データベースのトリガーが「自己申告」にする。
// 「AIに判定してもらう」はサーバーが判定して保存する（「AI判定」になる）
import { callAi, loadAiRemaining } from './api.js';
import { loadMyGoal, requireLogin } from './supa.js';
import { $, PERCENTS, busy, friendlyError, h, notice, sourceLabel } from './ui.js';
import { weekStart } from './week.js';

const { sb, user } = await requireLogin();
const form = $('#result-form');
const f = form.elements;
const message = $('#message');
const week = weekStart();

let goal = null;
let selected = null;

function renderButtons() {
  const box = $('#percent-buttons');
  box.replaceChildren(
    ...PERCENTS.map((percent) =>
      h('button', {
        type: 'button',
        class: `percent${percent === selected ? ' selected' : ''}`,
        role: 'radio',
        'aria-checked': String(percent === selected),
        onclick: () => {
          selected = percent;
          renderButtons();
        },
      }, `${percent}%`),
    ),
  );
}

function showReward(result) {
  const card = $('#reward-card');
  if (!result) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  $('#reward-percent').textContent = `${result.percent}%`;
  $('#reward-source').textContent = sourceLabel(result.source);
  $('#reward-text').textContent = goal.rewards?.[`r${result.percent}`] ?? '（ごほうびが未設定です）';
}

function showJudge(note) {
  const box = $('#judge-box');
  if (note?.ai_percent === null || note?.ai_percent === undefined) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  $('#judge-percent').textContent = `${note.ai_percent}%`;
  $('#judge-comment').textContent = note.ai_comment ?? '';
}

function showLeft(left) {
  $('#judge-left').textContent = typeof left === 'number' ? `今週あと ${left} 回` : '';
}

try {
  goal = await loadMyGoal(sb, user.id, week);
  if (!goal) {
    $('#no-goal').hidden = false;
  } else {
    $('#goal-title').textContent = goal.title;
    f.done.value = goal.note?.done_text ?? '';
    selected = goal.result?.percent ?? null;
    renderButtons();
    form.hidden = false;
    showJudge(goal.note);
    showReward(goal.result);
    loadAiRemaining(sb).then((remaining) => showLeft(remaining?.judge));
  }
} catch (error) {
  notice(message, friendlyError(error), 'error');
}

$('#judge-btn').addEventListener('click', async (event) => {
  const msg = $('#judge-msg');
  const done = f.done.value.trim();
  if (!done) {
    notice(msg, '先に「ここまでできたこと」を書いてください', 'error');
    f.done.focus();
    return;
  }
  notice(msg, '');
  busy(event.currentTarget, true, 'AIが判定中…');
  const res = await callAi(sb, 'judge', { done });
  busy(event.currentTarget, false);
  if (!res.ok) {
    notice(msg, `${res.message}${res.status === 503 ? '（達成率はボタンで選べます）' : ''}`, 'error');
    return;
  }
  showLeft(res.data.remaining);
  // サーバーが保存済み。読み直して、判定した達成率のボタンを選んだ状態にする
  try {
    goal = await loadMyGoal(sb, user.id, week);
    selected = goal.result?.percent ?? res.data.percent;
    renderButtons();
    showJudge(goal.note);
    showReward(goal.result);
    $('#reward-card').scrollIntoView({ behavior: 'smooth' });
  } catch (error) {
    notice(msg, friendlyError(error), 'error');
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (selected === null) {
    notice(message, '達成率を選んでください', 'error');
    return;
  }
  const button = form.querySelector('button[type=submit]');
  busy(button, true, '保存中…');
  const { error } = await sb.rpc('save_result', {
    p_percent: selected,
    p_done_text: f.done.value.trim(),
  });
  busy(button, false);
  if (error) {
    notice(message, friendlyError(error), 'error');
    return;
  }
  // 保存した結果（source はデータベースが決める）を読み直して表示する
  try {
    goal = await loadMyGoal(sb, user.id, week);
    notice(message, '保存しました', 'ok');
    showReward(goal.result);
    $('#reward-card').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    notice(message, friendlyError(err), 'error');
  }
});
