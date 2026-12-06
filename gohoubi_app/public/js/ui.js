// 画面の共通部品。利用者が入力した文字は必ず textContent で入れる（innerHTML は使わない）

export const PERCENTS = [100, 80, 60, 40, 20, 0];

export function $(selector) {
  return document.querySelector(selector);
}

// お知らせの欄に文字を出す（空なら隠す）。kind は info / error / ok
export function notice(el, text, kind = 'info') {
  el.textContent = text || '';
  el.className = `notice ${kind}`;
  el.hidden = !text;
}

// 送信中はボタンを押せなくする（二重送信を防ぐ）
export function busy(button, on, label) {
  if (on) {
    button.dataset.label = button.textContent;
    button.textContent = label || '送信中…';
  } else if (button.dataset.label) {
    button.textContent = button.dataset.label;
  }
  button.disabled = on;
}

// Supabase のエラーを日本語のひとことにする
export function friendlyError(error) {
  const message = (error && error.message) || String(error || '');
  // データベースの関数（save_goal など）が日本語で返したものはそのまま出す
  if (/[ぁ-んァ-ン一-龥]/.test(message)) return message;
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) {
    return 'つながりませんでした。電波のよいところでもう一度試してください';
  }
  if (/row-level security|permission denied/i.test(message)) {
    return '保存できませんでした（締め切りを過ぎたか、権限がありません）';
  }
  if (/check constraint|violates/i.test(message)) {
    return '入力の長さや形を確かめてください';
  }
  if (/JWT|session/i.test(message)) {
    return 'ログインの期限が切れました。もう一度ログインしてください';
  }
  return 'うまくいきませんでした。もう一度試してください';
}

// 要素を作る小さな関数。children の文字列は textContent として入る
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function sourceLabel(source) {
  return source === 'ai' ? 'AI判定' : '自己申告';
}

// 応援スタンプ（データベースの cheers.stamp の check と同じ 6 種類）
export const STAMPS = [
  { key: 'ganbare', label: 'がんばれ！', emoji: '📣' },
  { key: 'sugoi', label: 'すごい！', emoji: '🤩' },
  { key: 'oshii', label: 'おしい！', emoji: '🥲' },
  { key: 'nice_fight', label: 'ナイスファイト', emoji: '👊' },
  { key: 'issho', label: '一緒にがんばろう', emoji: '🤝' },
  { key: 'omedeto', label: 'おめでとう', emoji: '🎉' },
];

// 届いたスタンプを「スタンプごとに、送った人の名前の一覧」にまとめる（送られていないスタンプは除く）
export function groupCheers(cheers, names) {
  return STAMPS.map((stamp) => ({
    ...stamp,
    senders: cheers.filter((c) => c.stamp === stamp.key).map((c) => names.get(c.sender_id) ?? '（退会した人）'),
  })).filter((group) => group.senders.length > 0);
}

// 届いたスタンプの一覧（<ul>）。名前は textContent で入る
export function cheerList(groups) {
  return h('ul', { class: 'cheer-list' },
    groups.map((g) => h('li', {},
      h('span', { class: 'cheer-stamp' }, `${g.emoji} ${g.label}`),
      h('span', { class: 'cheer-from' }, g.senders.join('、')),
    )),
  );
}

// 1 対 1 の埋め込みは配列かオブジェクトで返るので、どちらでも 1 つにする
export function one(x) {
  return Array.isArray(x) ? (x[0] ?? null) : (x ?? null);
}
