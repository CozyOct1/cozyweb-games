
'use strict';

const games = [
  { id:'2048', title:'2048', genre:'解谜', search:'数字 合成', saveLabel:'云端进度' },
  { id:'hexgl', title:'HexGL 反重力竞速', genre:'竞速', search:'飞船 赛车', saveLabel:'云端纪录' },
  { id:'radius-raid', title:'星域突袭', genre:'动作', search:'Radius Raid 街机 射击', saveLabel:'云端战绩' },
  { id:'cinderwatch', title:'烬火守望', genre:'塔防', search:'Cinderwatch 策略 3D 防守', saveLabel:'云端战绩' },
  { id:'mah', title:'麻将连消', genre:'棋牌', search:'Mah Mahjong 上海麻将 消除', saveLabel:'云端存档' },
  { id:'cadenza', title:'琴瀑 Cadenza', genre:'音乐', search:'钢琴 音游 节奏 曲目 音符 黑白键', saveLabel:'云端进度' },
  { id:'pokerogue', title:'PokéRogue', genre:'角色扮演', search:'PokeRogue 宝可梦 抓宠 回合制 肉鸽 闯关', saveLabel:'云端进度' }
];
const gameParams = new URLSearchParams(location.search);
const requestedGame = games.find(game => game.id === gameParams.get('game'));

const byId = id => document.getElementById(id);
const track = byId('track');
const rail = byId('rail');
const directoryList = byId('directory-list');
const directoryFilter = byId('directory-filter');
const arrows = [byId('prev-game'), byId('next-game')];
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let view = 'carousel';
let search = '';
let directoryQuery = '';
let selectedIndex = 0;
let selectedGame = requestedGame?.id ?? '2048';
let account = null;
let saves = {};
let pendingGame;
let busy = false;
const art = id => '/art/' + id + '.webp';

function summary(game) {
  return game && saves[game.id] ? game.saveLabel : null;
}

for (const genre of new Set(games.map(game => game.genre))) {
  directoryFilter.add(new Option(genre, genre));
}

function matching(query, genre = '') {
  return games.filter(game => (!genre || game.genre === genre)
    && (game.title + ' ' + game.genre + ' ' + game.search).toLowerCase().includes(query.toLowerCase()));
}

function items() {
  return matching(search);
}

function renderSelection() {
  const entries = items();
  const item = entries[selectedIndex];
  const save = summary(item);

  byId('selected-title').textContent = item?.title ?? '没有结果';
  byId('metadata').hidden = !save;
  byId('selected-kind').textContent = item?.genre ?? '';
  byId('save-level').textContent = save ?? '';
  const background = byId('backdrop-image');
  background.hidden = !item;
  if (item) background.src = art(item.id);

  const play = byId('play');
  const board = item && saves[item.id]?.board;
  const action = board === 'active' ? '继续游玩' : board === 'over' ? '查看结果' : '开始游戏';
  play.hidden = !item;
  play.setAttribute('aria-label', action);
  play.dataset.hint = action;
  byId('crumb-label').textContent = search ? '搜索结果' : '全部游戏';
  byId('crumb').setAttribute('aria-label', search ? '清除搜索结果' : '查看全部游戏');
  byId('crumb-icon').setAttribute('href', search ? '#icon-back' : '#icon-grid');
  byId('empty').hidden = Boolean(item);
  arrows.forEach(button => { button.disabled = entries.length < 2; });
  [...track.children].forEach((button, index) => {
    const active = selectedIndex === index;
    button.setAttribute('aria-pressed', String(active));
    button.tabIndex = active ? 0 : -1;
  });
  if (item) selectedGame = item.id;
}

function select(index, focus = false, animate = true) {
  const max = items().length - 1;
  if (max < 0) return;
  selectedIndex = Math.min(Math.max(index, 0), max);
  const button = track.children[selectedIndex];
  const left = button.offsetLeft - (rail.clientWidth - button.offsetWidth) / 2;
  renderSelection();
  if (focus) button.focus({ preventScroll:true });
  rail.scrollTo({ left, behavior:animate && !prefersReducedMotion.matches ? 'smooth' : 'instant' });
}

function renderList(preferredId) {
  const entries = items();
  track.replaceChildren(...entries.map((item, index) => {
    const button = document.createElement('button');
    button.className = 'card';
    button.type = 'button';
    const image = document.createElement('img');
    image.src = art(item.id);
    image.alt = '';
    image.width = 508;
    image.height = 508;
    const cover = document.createElement('span');
    cover.className = 'cover';
    cover.append(image);
    const caption = document.createElement('span');
    caption.className = 'caption';
    caption.textContent = item.title;
    button.append(cover, caption);
    button.addEventListener('click', () => {
      if (selectedIndex === index) activate();
      else select(index);
    });
    return button;
  }));
  selectedIndex = Math.max(0, entries.findIndex(item => item.id === preferredId));
  if (entries.length) select(selectedIndex, false, false);
  else renderSelection();
}

function renderDirectory() {
  const entries = matching(directoryQuery, directoryFilter.value);
  const rowTemplate = byId('directory-row');
  directoryList.replaceChildren(...entries.map(game => {
    const row = rowTemplate.content.cloneNode(true);
    const button = row.querySelector('button');
    button.dataset.game = game.id;
    if (game.id === selectedGame) button.setAttribute('aria-current', 'true');
    button.querySelector('img').src = art(game.id);
    button.querySelector('.directory-name').textContent = game.title;
    button.querySelector('.directory-genre').textContent = game.genre;
    const save = button.querySelector('.directory-save');
    save.hidden = !summary(game);
    save.querySelector('span').textContent = summary(game) ?? '';
    button.addEventListener('click', () => showCarousel(game.id));
    return row;
  }));
  byId('directory-empty').hidden = entries.length > 0;
  byId('directory-count').textContent = entries.length + ' 款游戏';
}

function showDirectory() {
  view = 'directory';
  directoryQuery = '';
  directoryFilter.value = '';
  renderDirectory();
  byId('carousel-view').hidden = true;
  byId('directory').hidden = false;
  byId('skip').href = '#directory-list';
  window.scrollTo(0, 0);
  byId('directory-title').focus({ preventScroll:true });
}

function showCarousel(gameId) {
  view = 'carousel';
  if (gameId) search = '';
  byId('directory').hidden = true;
  byId('carousel-view').hidden = false;
  byId('skip').href = '#shelf';
  renderList(gameId ?? selectedGame);
  window.scrollTo(0, 0);
  byId(gameId ? 'play' : 'crumb').focus({ preventScroll:true });
}

function launch(item) {
  location.assign('/games/' + item.id + '/');
}

function activate() {
  if (view === 'directory') {
    const row = document.activeElement.closest('.directory-row') ?? directoryList.querySelector('.directory-row');
    row?.click();
    return;
  }
  const item = items()[selectedIndex];
  if (!item) return;
  if (account) launch(item);
  else {
    pendingGame = item;
    openAccount();
  }
}

function move(step) {
  if (view === 'directory') {
    const rows = [...directoryList.querySelectorAll('.directory-row')];
    if (rows.length === 0) return;
    const focused = rows.indexOf(document.activeElement);
    const next = focused === -1 ? (step > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, focused + step));
    rows[next].focus();
    return;
  }
  const count = items().length;
  if (count) select(((selectedIndex + step) % count + count) % count, true);
}

function resetSearch() {
  if (view === 'directory') {
    directoryQuery = '';
    renderDirectory();
    byId('directory-title').focus({ preventScroll:true });
  } else {
    search = '';
    renderList(selectedGame);
    byId('crumb').focus({ preventScroll:true });
  }
}

function back() {
  const dialog = document.querySelector('dialog[open]');
  if (dialog) dialog.close();
  else if (view === 'directory') showCarousel();
  else if (search) resetSearch();
  else showDirectory();
}

byId('play').addEventListener('click', () => activate());
byId('crumb').addEventListener('click', back);
byId('reset-results').addEventListener('click', resetSearch);
byId('directory-back').addEventListener('click', () => showCarousel());
directoryFilter.addEventListener('change', renderDirectory);
byId('directory-reset').addEventListener('click', () => {
  directoryFilter.value = '';
  resetSearch();
});
arrows.forEach((button, index) => button.addEventListener('click', () => move(index === 0 ? -1 : 1)));
window.addEventListener('resize', () => { if (view === 'carousel') select(selectedIndex, false, false); });
const accountDialog = byId('settings');
const accountForm = byId('account-form');

function renderAccount() {
  accountForm.hidden = Boolean(account);
  byId('account-signed-in').hidden = !account;
  byId('account-name').textContent = account?.username ?? '';
  const label = account ? '账号与设置' : '登录';
  byId('settings-button').setAttribute('aria-label', label);
  byId('settings-button').title = label;
}

function openAccount() {
  renderAccount();
  reportAccount('');
  if (!accountDialog.open) accountDialog.showModal();
  if (!account && matchMedia('(pointer: fine)').matches) byId('username').focus();
}

function reportAccount(message) {
  byId('account-status').textContent = message;
}

async function api(path, data) {
  const options = data === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  };
  let response;
  try {
    response = await fetch('/api/' + path, { cache: 'no-store', ...options });
  } catch {
    throw new Error('连接失败，请重试。');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? '服务暂时不可用，请重试。');
  return result;
}

function applySession(session) {
  account = session.user;
  saves = session.saves;
  renderAccount();
  if (view === 'directory') renderDirectory();
  else renderSelection();
}

let refreshSequence = 0;
async function refreshAccount() {
  if (busy) return;
  const sequence = ++refreshSequence;
  const session = await api('session');
  if (!busy && sequence === refreshSequence) applySession(session);
}

byId('settings-button').addEventListener('click', () => openAccount());
accountDialog.addEventListener('close', () => { pendingGame = undefined; });
accountForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  refreshSequence++;
  const item = pendingGame;
  const submit = byId('account-submit');
  submit.disabled = true;
  reportAccount('');
  try {
    const result = await api('login', {
      username: byId('username').value.trim(),
      password: byId('password').value,
    });
    byId('password').value = '';
    applySession({ user: result.user, saves: {} });
    if (item && accountDialog.open) launch(item);
    else {
      accountDialog.close();
      // Refresh the saved-game badges after signing in from the account button.
      busy = false;
      refreshAccount().catch(() => {});
    }
  } catch (error) {
    reportAccount(error.message);
  } finally {
    busy = false;
    submit.disabled = false;
  }
});

byId('sign-out').addEventListener('click', async event => {
  if (busy) return;
  busy = true;
  refreshSequence++;
  const button = event.currentTarget;
  button.disabled = true;
  reportAccount('');
  try {
    await api('logout', {});
    applySession({ user: null, saves: {} });
    byId('username').focus();
  } catch (error) {
    reportAccount(error.message);
  } finally {
    button.disabled = false;
    busy = false;
  }
});

['fullscreen', 'signed-in-fullscreen'].forEach(id => {
  const button = byId(id);
  button.hidden = !document.fullscreenEnabled;
  button.addEventListener('click', async () => {
    accountDialog.close();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      openAccount();
    }
  });
});

byId('sites-button').addEventListener('click', () => byId('sites').showModal());
byId('search-button').addEventListener('click', () => {
  byId('query').value = view === 'directory' ? directoryQuery : search;
  reportCount();
  byId('search').showModal();
  if (matchMedia('(pointer: fine)').matches) byId('query').focus();
});
byId('query').addEventListener('input', reportCount);
function reportCount() {
  const count = matching(byId('query').value.trim(), view === 'directory' ? directoryFilter.value : '').length;
  byId('search-count').textContent = count + ' 款';
}
byId('search-form').addEventListener('submit', event => {
  event.preventDefault();
  const value = byId('query').value.trim();
  byId('search').close();
  if (view === 'directory') {
    directoryQuery = value;
    renderDirectory();
    byId('directory-title').focus();
  } else {
    search = value;
    renderList(selectedGame);
    (track.children[selectedIndex] ?? byId('crumb')).focus({ preventScroll:true });
  }
});
byId('clear-search').addEventListener('click', () => {
  byId('search').close();
  resetSearch();
});

document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === 'Escape') {
    back();
    event.preventDefault();
    return;
  }
  if (event.target.closest('input,textarea,select,[contenteditable]')) return;

  const horizontal = view === 'carousel';
  if (event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')) move(-1);
  else if (event.key === (horizontal ? 'ArrowRight' : 'ArrowDown')) move(1);
  else if (event.key === 'PageUp') move(-3);
  else if (event.key === 'PageDown') move(3);
  else if (event.key === 'Enter' && !event.target.closest('button,a')) activate();
  else return;
  event.preventDefault();
});

let polling = false;
let previousCommand;
let pressedAt = 0;
function pollGamepad(now) {
  const gamepad = [...(navigator.getGamepads?.() ?? [])].find(pad => pad?.connected && pad.mapping === 'standard');
  if (!gamepad) {
    polling = false;
    previousCommand = undefined;
    return;
  }
  const button = index => Boolean(gamepad.buttons[index]?.pressed);
  const axis = gamepad.axes[0] ?? 0;
  let command;
  if (button(1)) command = 'back';
  else if (button(0)) command = 'activate';
  else if (view === 'directory' && (button(12) || (gamepad.axes[1] ?? 0) < -.55)) command = 'left';
  else if (view === 'directory' && (button(13) || (gamepad.axes[1] ?? 0) > .55)) command = 'right';
  else if (button(14) || axis < -.55) command = 'left';
  else if (button(15) || axis > .55) command = 'right';
  else if (button(4)) command = 'page-left';
  else if (button(5)) command = 'page-right';
  if (command && (command !== previousCommand ||
    (command !== 'activate' && command !== 'back' && now - pressedAt >= 230))) {
    const dialog = document.querySelector('dialog[open]');
    if (command === 'back') back();
    else if (command === 'activate') {
      if (!dialog) activate();
    } else if (!dialog) {
      const steps = { left:-1, right:1, 'page-left':-3, 'page-right':3 };
      move(steps[command]);
    }
    pressedAt = now;
  }
  previousCommand = command;
  requestAnimationFrame(pollGamepad);
}
window.addEventListener('gamepadconnected', () => {
  if (!polling) {
    polling = true;
    requestAnimationFrame(pollGamepad);
  }
});
renderList(selectedGame);
refreshAccount().catch(() => {}).finally(() => {
  if (gameParams.get('sign-in') !== '1' || !requestedGame) return;
  if (account) launch(requestedGame);
  else {
    pendingGame = requestedGame;
    openAccount();
  }
});
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshAccount().catch(() => {});
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshAccount().catch(() => {});
});
