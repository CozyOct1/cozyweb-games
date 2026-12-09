// CozyWeb 账号存档。保留上游版本化的数据结构。

import { CONFIG } from './config.js';
import { SONGS } from './data/songs/index.js';

const KEY = 'cadenza.save.v1';
let account;

const DEFAULTS = () => ({
  ver: 1,
  songs: {},          // id → {best, stars, crowns, plays}
  exp: 0,
  ach: [],            // 已解锁成就 id
  stats: { plays: 0, taps: 0, perfects: 0, maxCombo: 0, maxLap: 1, playMs: 0, fullCrowns: 0 },
  settings: { volume: 0.9, lang: 'zh', particles: true, revive: true, unlockAll: false },
});

function count(value, fallback = 0, max = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value >= 0 ? Math.min(value, max) : fallback;
}

function load(raw) {
  const defaults = DEFAULTS();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return defaults;
  }
  if (data?.ver !== defaults.ver) return defaults;

  for (const { id } of SONGS) {
    const record = data.songs?.[id];
    if (!record || typeof record !== 'object') continue;
    defaults.songs[id] = {
      best: count(record.best),
      stars: count(record.stars, 0, 3),
      crowns: count(record.crowns, 0, CONFIG.MAX_CROWNS),
      plays: count(record.plays),
    };
  }
  if (typeof data.exp === 'number' && Number.isFinite(data.exp)) {
    defaults.exp = Math.min(Math.max(0, data.exp), Number.MAX_SAFE_INTEGER);
  }
  if (Array.isArray(data.ach)) {
    defaults.ach = [...new Set(data.ach.filter((id) => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id)))].slice(0, 100);
  }
  for (const key of Object.keys(defaults.stats)) {
    defaults.stats[key] = count(data.stats?.[key], defaults.stats[key]);
  }

  const settings = data.settings;
  if (typeof settings?.volume === 'number' && settings.volume >= 0 && settings.volume <= 1) {
    defaults.settings.volume = settings.volume;
  }
  defaults.settings.lang = settings?.lang === 'en' ? 'en' : 'zh';
  for (const key of ['particles', 'revive', 'unlockAll']) {
    if (typeof settings?.[key] === 'boolean') defaults.settings[key] = settings[key];
  }
  return defaults;
}

export function connectStore(cloud) {
  account = cloud;
  store.state = load(account.get(KEY));
}

export const store = {
  state: DEFAULTS(),

  persist() {
    account.set(KEY, JSON.stringify(this.state));
  },

  flush() {
    return account.flush();
  },

  reset() {
    this.state = DEFAULTS();
    account.remove(KEY);
  },

  // ── 歌曲成绩 ──
  song(id) {
    return this.state.songs[id] || { best: 0, stars: 0, crowns: 0, plays: 0 };
  },

  /** 记录一局结果,返回 {newBest} */
  recordResult(id, { score, stars, crowns }) {
    const cur = this.song(id);
    const newBest = score > cur.best;
    this.state.songs[id] = {
      best: Math.max(cur.best, score),
      stars: Math.max(cur.stars, stars),
      crowns: Math.max(cur.crowns, crowns),
      plays: cur.plays + 1,
    };
    this.persist();
    return { newBest };
  },

  totalStars() {
    return Object.values(this.state.songs).reduce((s, x) => s + (x.stars || 0), 0);
  },
  totalCrowns() {
    return Object.values(this.state.songs).reduce((s, x) => s + (x.crowns || 0), 0);
  },

  // ── 经验 / 等级:升到 L+1 级需 LEVEL_STEP × L 经验 ──
  addExp(score) {
    this.state.exp += score * CONFIG.EXP_PER_SCORE;
    this.persist();
  },
  levelInfo() {
    const step = CONFIG.LEVEL_STEP;
    const level = Math.floor((1 + Math.sqrt(1 + 8 * this.state.exp / step)) / 2);
    const used = (level - 1) * level * step / 2;
    return { level, cur: this.state.exp - used, need: step * level };
  },

  // ── 统计 ──
  bumpStats(patch) {
    const s = this.state.stats;
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'maxCombo' || k === 'maxLap') s[k] = Math.max(s[k] || 0, v);
      else s[k] = (s[k] || 0) + v;
    }
    this.persist();
  },

  // ── 成就 ──
  hasAch(id) { return this.state.ach.includes(id); },
  unlockAch(id) {
    if (this.hasAch(id)) return false;
    this.state.ach.push(id);
    this.persist();
    return true;
  },

  // ── 设置 ──
  setting(k) { return this.state.settings[k]; },
  setSetting(k, v) {
    this.state.settings[k] = v;
    this.persist();
  },
};
