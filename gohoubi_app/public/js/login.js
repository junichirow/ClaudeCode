// ログイン・新規登録。新規登録はサーバー（/api/signup）が招待コードを確かめてからユーザーを作る
import { getClient } from './supa.js';
import { $, busy, friendlyError, notice } from './ui.js';

const message = $('#message');
const loginForm = $('#login-form');
const signupForm = $('#signup-form');

function selectTab(name) {
  const isLogin = name === 'login';
  loginForm.hidden = !isLogin;
  signupForm.hidden = isLogin;
  $('#tab-login').classList.toggle('active', isLogin);
  $('#tab-signup').classList.toggle('active', !isLogin);
  $('#tab-login').setAttribute('aria-selected', String(isLogin));
  $('#tab-signup').setAttribute('aria-selected', String(!isLogin));
  notice(message, '');
}

$('#tab-login').addEventListener('click', () => selectTab('login'));
$('#tab-signup').addEventListener('click', () => selectTab('signup'));

async function signIn(email, password) {
  const sb = await getClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(
      /invalid login credentials/i.test(error.message)
        ? 'メールアドレスかパスワードが違います'
        : friendlyError(error),
    );
  }
  location.replace('/');
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type=submit]');
  const email = loginForm.email.value.trim();
  const password = loginForm.password.value;
  if (!email || !password) {
    notice(message, 'メールアドレスとパスワードを入れてください', 'error');
    return;
  }
  busy(button, true, 'ログイン中…');
  try {
    await signIn(email, password);
  } catch (error) {
    notice(message, error.message, 'error');
    busy(button, false);
  }
});

signupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = signupForm.querySelector('button[type=submit]');
  const body = {
    inviteCode: signupForm.inviteCode.value.trim(),
    displayName: signupForm.displayName.value.trim(),
    email: signupForm.email.value.trim(),
    password: signupForm.password.value,
  };
  if (!body.inviteCode || !body.displayName || !body.email || body.password.length < 8) {
    notice(message, 'すべての欄を入れてください（パスワードは8文字以上）', 'error');
    return;
  }
  busy(button, true, '登録中…');
  try {
    const res = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '登録できませんでした');
    await signIn(body.email, body.password);
  } catch (error) {
    notice(message, friendlyError(error), 'error');
    busy(button, false);
  }
});

// すでにログインしていればホームへ
getClient()
  .then((sb) => sb.auth.getSession())
  .then(({ data }) => {
    if (data.session) location.replace('/');
  })
  .catch(() => notice(message, '設定を読み込めませんでした。少し待ってから開き直してください', 'error'));
