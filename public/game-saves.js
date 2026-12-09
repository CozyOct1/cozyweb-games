(() => {
  'use strict';

  const games = new Set([
    '2048', 'hexgl', 'radius-raid', 'cinderwatch', 'mah', 'cadenza', 'pokerogue',
  ]);
  let active;
  let opening;

  function failure(message, status) {
    return Object.assign(new Error(message), { status });
  }

  function showControls(game) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = '/game-saves.css';
    document.head.append(stylesheet);

    const controls = document.createElement('aside');
    controls.className = 'cozy-save-controls';
    controls.setAttribute('aria-label', '大厅与云存档');

    const back = document.createElement('a');
    back.href = '/?game=' + encodeURIComponent(game);
    back.title = '返回大厅';
    back.setAttribute('aria-label', '返回大厅');
    back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>';

    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    const action = document.createElement('button');
    action.type = 'button';
    action.hidden = true;

    controls.append(back, status, action);
    document.body.append(controls);

    back.addEventListener('click', async (event) => {
      if (!active?.hasChanges || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      try {
        await active.flush();
        location.assign(back.href);
      } catch {
        // The status control retains the unsaved changes and recovery action.
      }
    });

    return (message, options = {}) => {
      status.textContent = message;
      controls.classList.toggle('cozy-save-error', Boolean(options.error));
      action.hidden = !options.label;
      action.textContent = options.label ?? '';
      action.onclick = options.callback ?? null;
    };
  }

  async function request(path, options = {}) {
    let response;
    try {
      response = await fetch(path, { cache: 'no-store', ...options });
    } catch {
      throw failure('连接中断，存档尚未同步。', 0);
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok && response.status !== 409) {
      throw failure(body.error || '暂时无法同步，请重试。', response.status);
    }
    return { status: response.status, ...body };
  }

  async function makeStore(game, status) {
    const path = '/api/games/' + game + '/save';
    const login = '/?sign-in=1&game=' + encodeURIComponent(game);
    const onExpired = {
      error: true,
      label: '返回登录',
      callback: () => location.assign(login),
    };
    let record;
    try {
      record = await request(path);
      if (!record.data || typeof record.owner !== 'number') throw failure('云存档暂时不可用。', 503);
    } catch (error) {
      if (error.status === 401) status('请登录大厅账号。', onExpired);
      else status(error.message, { error: true, label: '重新加载', callback: () => location.reload() });
      throw error;
    }

    const owner = record.owner;
    let confirmed = new Map(Object.entries(record.data));
    let revision = record.revision;
    const pending = new Map();
    let timer;
    let running;
    let blocked;

    function get(key) {
      return pending.has(key) ? pending.get(key).value : confirmed.get(key) ?? null;
    }

    function beforeLeave(event) {
      if (!pending.size) return;
      event.preventDefault();
      event.returnValue = '';
    }

    function change(key, value) {
      if (!/^[-.A-Za-z0-9_]{1,80}$/.test(key) || (value !== null && typeof value !== 'string')) {
        throw failure('存档键或值有误。', 400);
      }
      if (get(key) === value) return;
      pending.set(key, { value });
      window.addEventListener('beforeunload', beforeLeave);
      if (blocked) return;
      status('正在同步…');
      clearTimeout(timer);
      timer = setTimeout(() => { flush().catch(() => {}); }, 180);
    }

    async function commit(batch) {
      const changes = Object.fromEntries([...batch].map(([key, entry]) => [key, entry.value]));
      for (let attempt = 0; attempt < 4; attempt++) {
        const body = JSON.stringify({ owner, revision, changes });
        const result = await request(path, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: new TextEncoder().encode(body).byteLength < 60 * 1024,
        });
        if (result.status !== 409) {
          revision = result.revision;
          batch.forEach(({ value }, key) => {
            if (value === null) confirmed.delete(key);
            else confirmed.set(key, value);
          });
          return;
        }
        const latest = new Map(Object.entries(result.data));
        const conflict = [...batch].some(([key, { value }]) =>
          (latest.get(key) ?? null) !== (confirmed.get(key) ?? null) &&
          (latest.get(key) ?? null) !== value);
        if (conflict) throw failure('另一设备已更新存档。本次更改尚未保存。', 409);
        confirmed = latest;
        revision = result.revision;
      }
      throw failure('存档正在另一设备更新，请稍后重试。', 503);
    }

    async function persist() {
      try {
        while (pending.size) {
          const batch = new Map(pending);
          await commit(batch);
          batch.forEach((entry, key) => {
            if (pending.get(key) === entry) pending.delete(key);
          });
        }
        status('云端已同步');
        window.removeEventListener('beforeunload', beforeLeave);
      } catch (error) {
        if (error.status === 409) {
          blocked = error;
          status(error.message, { error: true, label: '加载云端进度', callback: () => {
            if (window.confirm('加载云端进度会舍弃此页面尚未同步的更改。继续？')) {
              window.removeEventListener('beforeunload', beforeLeave);
              location.reload();
            }
          }});
        } else if (error.status === 401) {
          blocked = error;
          status(error.message, onExpired);
        } else {
          status(error.message, { error: true, label: '重试', callback: () => flush().catch(() => {}) });
        }
        throw error;
      }
    }

    function flush() {
      clearTimeout(timer);
      if (blocked) return Promise.reject(blocked);
      if (running) return running;
      if (pending.size) {
        running = persist().finally(() => { running = undefined; });
        return running;
      }
      return Promise.resolve();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flush().catch(() => {});
    });
    window.addEventListener('pagehide', () => { flush().catch(() => {}); });
    window.addEventListener('pageshow', event => {
      if (event.persisted && !pending.size) location.reload();
    });
    window.addEventListener('online', () => { flush().catch(() => {}); });

    status('云端已连接');
    return {
      get,
      set: change,
      remove: (key) => change(key, null),
      flush,
      get hasChanges() { return pending.size > 0; },
    };
  }

  window.CozyGameSaves = Object.freeze({
    async open(game) {
      if (!games.has(game) || location.pathname !== '/games/' + game + '/') {
        throw failure('无法识别当前游戏。', 404);
      }
      if (!opening) {
        const ready = document.body ? Promise.resolve() : new Promise(resolve => {
          document.addEventListener('DOMContentLoaded', resolve, { once: true });
        });
        opening = ready.then(async () => {
          const status = showControls(game);
          status('正在连接云存档…');
          active = await makeStore(game, status);
          return active;
        });
      }
      return opening;
    },
  });
})();
