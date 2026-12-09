/* CozyWeb's Chinese menu, playback and account save with the original HexGL engine. */
(function () {
  'use strict';

  const element = (id) => document.getElementById(id);
  const panels = [1, 2, 3, 4, 5].map((number) => element('step-' + number));
  const controlNames = { 0: '键盘', 1: '触屏', 3: '手柄' };
  const controlOptions = [
    { title: '键盘', help: ['↑ 加速　↓ 减速', '← / → 转向　A / D 漂移', 'Esc 重新开始'] },
    { title: '触屏', help: ['滑动屏幕左半边转向', '长按屏幕右半边加速', '三指轻触重新开始'] },
    { title: '手柄', help: ['左摇杆转向　A / × 键加速', 'LT / RT 漂移　返回键重新开始'] }
  ];
  const settings = [
    { id: 'controlType', label: '操作', values: controlNames },
    { id: 'quality', label: '画质', values: { 0: '低', 1: '中', 2: '高', 3: '极高' } },
    { id: 'hud', label: '仪表', values: { 0: '关', 1: '开' } }
  ];
  const touchDevice = navigator.maxTouchPoints > 0;
  const defaultSettings = { controlType: touchDevice ? 1 : 0, quality: touchDevice ? 1 : 2, hud: 1 };
  const replayFrameSize = 18;
  const maxReplayFrames = 3000;
  let preferences;
  let cloud;
  let best;
  let replay;

  function showPanel(index) {
    for (let number = 0; number < panels.length; number++) {
      panels[number].hidden = number !== index;
    }
  }

  function readJSON(key) {
    try {
      return JSON.parse(cloud.get(key));
    } catch {
      return null;
    }
  }

  function readPreferences() {
    const stored = readJSON('preferences');
    return Object.fromEntries(settings.map(({ id, values }) => [
      id, Number.isInteger(stored?.[id]) && Object.hasOwn(values, stored[id]) ? stored[id] : defaultSettings[id]
    ]));
  }

  function formatTime(ms) {
    const { m, s, ms: fraction } = bkcore.Timer.msToTimeString(ms);
    return m + ':' + s + '.' + fraction;
  }

  function encodeReplay(frames) {
    if (frames.length < 2) return null;
    const stride = Math.ceil((frames.length - 1) / (maxReplayFrames - 1));
    const sampled = frames.filter((_, index) => index % stride === 0 || index === frames.length - 1);
    const view = new DataView(new ArrayBuffer(sampled.length * replayFrameSize));
    sampled.forEach(([time, ...coordinates], index) => {
      const offset = index * replayFrameSize;
      view.setUint32(offset, Math.round(time));
      coordinates.forEach((coordinate, component) => {
        const scale = component < 3 ? 8 : 32767;
        const fixed = Math.max(-32768, Math.min(32767, Math.round(coordinate * scale)));
        view.setInt16(offset + 4 + component * 2, fixed);
      });
    });
    const bytes = new Uint8Array(view.buffer);
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 4096) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 4096));
    }
    return btoa(binary);
  }

  function decodeReplay(encoded) {
    if (typeof encoded !== 'string' || encoded.length > maxReplayFrames * replayFrameSize * 4 / 3) return null;
    try {
      const binary = atob(encoded);
      if (binary.length % replayFrameSize || binary.length < replayFrameSize * 2) return null;
      const view = new DataView(Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer);
      const frames = [];
      for (let offset = 0; offset < view.byteLength; offset += replayFrameSize) {
        const time = view.getUint32(offset);
        if (frames.length && time <= frames[frames.length - 1][0]) return null;
        const frame = [time];
        for (let component = 0; component < 7; component++) {
          frame.push(view.getInt16(offset + 4 + component * 2) / (component < 3 ? 8 : 32767));
        }
        frames.push(frame);
      }
      return frames;
    } catch {
      return null;
    }
  }

  function hasWebGL() {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  }

  function renderPreferences() {
    for (const { id, label, values } of settings) {
      element('s-' + id).textContent = label + '：' + values[preferences[id]];
    }
  }

  function renderRecord() {
    element('personal-best').hidden = !best;
    element('personal-best').textContent = best ? '个人最佳　' + formatTime(best.time) : '';
    element('replay').hidden = !best?.replay;
  }

  function preview(mode) {
    replay = mode === 'replay' ? decodeReplay(best?.replay) : null;
    if (mode === 'replay' && !replay) {
      element('save-status').textContent = '本次回放无法读取。';
      return;
    }
    const controls = controlOptions[preferences.controlType === 3 ? 2 : preferences.controlType];
    element('controls-title').textContent = mode === 'replay' ? '最佳回放' : controls.title + '操作';
    const instructions = mode === 'replay' ? ['观看账号中最近一次最佳成绩的比赛路线。'] : controls.help;
    element('controls').replaceChildren(...instructions.map((instruction) => {
      const line = document.createElement('li');
      line.textContent = instruction;
      return line;
    }));
    showPanel(1);
    element('continue').focus();
  }

  function showLoadError() {
    element('load-status').textContent = '游戏资源载入失败。请返回菜单重试。';
    element('load-back').hidden = false;
  }

  function startRace() {
    showPanel(2);
    const { controlType, quality, hud } = preferences;
    try {
      bkcore.Audio.init();
      bkcore.Audio._ctx?.resume().catch(() => {});
      const game = new bkcore.hexgl.HexGL({
        document,
        width: window.innerWidth,
        height: window.innerHeight,
        container: element('main'),
        overlay: element('overlay'),
        mode: replay ? 'replay' : 'timeattack',
        replay,
        hud: hud === 1 || Boolean(replay),
        controlType,
        quality,
        track: 'Cityscape',
        onFinish: showResult
      });
      window.hexGL = game;
      game.load({
        onLoad: () => {
          try {
            showPanel(3);
            game.init();
            game.start();
          } catch (error) {
            console.error(error);
            showPanel(2);
            showLoadError();
          }
        },
        onError: showLoadError,
        onProgress: (progress) => {
          element('progressbar').value = progress.loaded / progress.total * 100;
        }
      });
    } catch (error) {
      console.error(error);
      showLoadError();
    }
  }

  async function showResult({ result, results, finishTime, lapTimes, raceData, mode }) {
    const completed = result === results.FINISH && lapTimes.length === 3;
    const isReplay = mode === 'replay';
    element('result-title').textContent = isReplay ? '回放结束' : completed ? '比赛完成' : '赛车损毁';
    element('time').textContent = isReplay ? formatTime(best.time) : Number.isFinite(finishTime) ? formatTime(finishTime) : '';
    element('lap-times').replaceChildren(...(isReplay ? best.laps : lapTimes).map((time, index) => {
      const line = document.createElement('li');
      line.textContent = '第 ' + (index + 1) + ' 圈　' + formatTime(time);
      return line;
    }));
    showPanel(4);

    if (!completed || (best && best.time <= finishTime)) return;

    best = { time: finishTime, laps: lapTimes, replay: encodeReplay(raceData.export()) };
    cloud.set('best-race', JSON.stringify(best));
    const status = element('result-status');
    status.textContent = '刷新个人纪录，正在同步…';
    try {
      await cloud.flush();
      status.textContent = '新的个人纪录已同步。';
    } catch {
      status.textContent = '新的个人纪录尚未同步，请保持页面开启。';
    }
  }

  async function prepareMenu() {
    element('save-status').textContent = '正在读取账号存档…';
    element('save-actions').hidden = true;
    element('menu').hidden = true;
    try {
      cloud = await window.CozyGameSaves.open('hexgl');
    } catch (error) {
      element('save-status').textContent = error?.status === 401
        ? '请登录 CozyWeb 账号后开始比赛。'
        : '暂时无法读取账号存档。';
      element('save-actions').hidden = Boolean(window.CozyGameSaves);
      return;
    }

    preferences = readPreferences();
    best = readJSON('best-race');
    if (!Number.isFinite(best?.time) || !Array.isArray(best?.laps) || best.laps.length !== 3 ||
      best.laps.some((time) => !Number.isFinite(time))) best = null;
    renderPreferences();
    renderRecord();
    element('save-status').textContent = '';
    element('menu').hidden = false;
    if (!hasWebGL()) {
      element('save-status').textContent = '此浏览器未启用 WebGL，无法运行比赛。';
      element('start').disabled = true;
      element('replay').disabled = true;
    }
  }

  for (const { id, values } of settings) {
    element('s-' + id).onclick = async () => {
      const choices = Object.keys(values).map(Number);
      preferences[id] = choices[(choices.indexOf(preferences[id]) + 1) % choices.length];
      renderPreferences();
      cloud.set('preferences', JSON.stringify(preferences));
      try {
        await cloud.flush();
        element('save-status').textContent = '';
      } catch {
        element('save-status').textContent = '设置暂未同步，请保持页面开启。';
      }
    };
  }
  element('retry').onclick = () => window.location.reload();
  element('start').onclick = () => preview('timeattack');
  element('replay').onclick = () => preview('replay');
  element('controls-back').onclick = () => showPanel(0);
  element('continue').onclick = startRace;
  element('load-back').onclick = () => window.location.reload();
  prepareMenu();
})();
