/**
 * Quota-safe localStorage state store, SM-2 review queue, streak & calibration analytics,
 * and live Expansion Pack merger/rollback for CIVIL CORTEX.
 */
import { sm2Schedule } from "./math.js";
import { findDangerousKey } from "./patchValidator.js";

const STORAGE_KEY = "civil_cortex_state_v1";

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function defaultState() {
  return {
    version: 1,
    filters: {
      subject: "ALL",
      part: "ALL",
      blindMode: true,
    },
    fontScale: 1,
    streakDays: 0,
    lastActiveDate: null,
    solved: {},          // { "B01": { correct: true, count: 1, lastAt } }
    highRiskTraps: {},   // { "T02": true } (confident + wrong!)
    sm2Cards: {},        // { "B01": { type: "battle", id: "B01", reps, intervalDays, ef, dueAt } }
    brierHistory: [],    // [{ id, brier, at }]
    feynmanLogs: {},     // { "F01": { score, premise, criterion, conclusion, at } }
    installedPacks: [],  // [{ packMeta, payload, installedAt }]
  };
}

export class CortexStore {
  constructor(baseData) {
    this.baseData = baseData; // { articles, principles, battles, reversals, traps, feynman }
    this.state = this._load();
    this.data = this._composeData();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || findDangerousKey(parsed)) return defaultState();
      return {
        ...defaultState(),
        ...parsed,
        filters: { ...defaultState().filters, ...(parsed.filters || {}) },
      };
    } catch {
      return defaultState();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Trim brierHistory if quota tight
      this.state.brierHistory = (this.state.brierHistory || []).slice(-50);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {}
    }
    this._notify();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify() {
    for (const fn of this.listeners) fn(this.state, this.data);
  }

  _composeData() {
    const mergeById = (baseArr, extraLists) => {
      const map = new Map((baseArr || []).map((x) => [x.id, x]));
      for (const arr of extraLists) {
        for (const item of arr || []) {
          if (item && item.id) {
            map.set(item.id, { ...(map.get(item.id) || {}), ...item });
          }
        }
      }
      return [...map.values()];
    };

    const packs = (this.state.installedPacks || []).map((p) => p.payload || {});
    const articles = mergeById(this.baseData.articles, packs.map((p) => p.articles));
    const articleMap = new Map(articles.map((a) => [a.id, a]));

    return {
      articles,
      articleMap,
      principles: mergeById(this.baseData.principles, packs.map((p) => p.principles)),
      battles: mergeById(this.baseData.battles, packs.map((p) => p.battles)),
      reversals: mergeById(this.baseData.reversals, packs.map((p) => p.reversals)),
      traps: mergeById(this.baseData.traps, packs.map((p) => p.traps)),
      feynman: mergeById(this.baseData.feynman, packs.map((p) => p.feynman)),
    };
  }

  _touchStreak() {
    const today = todayKey();
    const prev = this.state.lastActiveDate;
    if (prev === today) return;
    if (!prev) {
      this.state.streakDays = 1;
    } else {
      const diff = Math.round((new Date(today) - new Date(prev)) / 86400000);
      this.state.streakDays = diff === 1 ? (this.state.streakDays || 0) + 1 : 1;
    }
    this.state.lastActiveDate = today;
  }

  setFilter(patch) {
    this.state.filters = { ...this.state.filters, ...patch };
    this.save();
  }

  setFontScale(nextScale) {
    this.state.fontScale = Math.min(1.25, Math.max(0.88, Number(nextScale.toFixed(2))));
    document.documentElement.style.setProperty("--font-scale", String(this.state.fontScale));
    this.save();
  }

  filterPool(items) {
    const { subject, part } = this.state.filters;
    return (items || []).filter((it) => {
      if (subject !== "ALL" && (it.subject || "CIV") !== subject) return false;
      if (part !== "ALL" && it.part !== part) return false;
      return true;
    });
  }

  recordAttempt({ id, type, correct, quality, highRisk = false, brier = null }) {
    this._touchStreak();
    const prevSolved = this.state.solved[id] || { count: 0 };
    this.state.solved[id] = {
      type,
      correct: Boolean(correct),
      count: prevSolved.count + 1,
      lastAt: Date.now(),
    };

    if (highRisk) {
      this.state.highRiskTraps[id] = true;
    } else if (correct && this.state.highRiskTraps[id]) {
      delete this.state.highRiskTraps[id];
    }

    const q = typeof quality === "number" ? quality : (correct ? 4 : 1);
    const prevCard = this.state.sm2Cards[id];
    this.state.sm2Cards[id] = {
      id,
      type,
      ...sm2Schedule(prevCard, q),
    };

    if (typeof brier === "number") {
      this.state.brierHistory.push({ id, brier, at: Date.now() });
    }
    this.save();
  }

  recordFeynman(id, result, inputs) {
    this._touchStreak();
    this.state.feynmanLogs[id] = {
      score: result.score,
      ...inputs,
      at: Date.now(),
    };
    this.recordAttempt({
      id,
      type: "feynman",
      correct: result.score >= 70,
      quality: result.score >= 85 ? 5 : result.score >= 70 ? 4 : 2,
    });
  }

  getDueCards(nowMs = Date.now()) {
    return Object.values(this.state.sm2Cards || {})
      .filter((c) => c.dueAt <= nowMs || c.lastQuality < 3)
      .sort((a, b) => a.dueAt - b.dueAt);
  }

  getSummaryStats() {
    const totalTrainable =
      this.data.battles.length +
      this.data.reversals.length +
      this.data.traps.length +
      this.data.feynman.length;
    const solvedEntries = Object.values(this.state.solved || {});
    const solvedCount = solvedEntries.length;
    const correctCount = solvedEntries.filter((s) => s.correct).length;
    const avgBrier =
      this.state.brierHistory.length > 0
        ? (
            this.state.brierHistory.reduce((acc, x) => acc + x.brier, 0) /
            this.state.brierHistory.length
          ).toFixed(3)
        : null;
    return {
      totalTrainable,
      solvedCount,
      correctCount,
      streakDays: this.state.streakDays || 0,
      dueCount: this.getDueCards().length,
      highRiskCount: Object.keys(this.state.highRiskTraps || {}).length,
      avgBrier,
    };
  }

  installExpansionPack(packPayload) {
    const packId = packPayload.packMeta.id;
    const existingIdx = this.state.installedPacks.findIndex((p) => p.packMeta.id === packId);
    const entry = {
      packMeta: packPayload.packMeta,
      payload: packPayload,
      installedAt: Date.now(),
    };
    if (existingIdx >= 0) this.state.installedPacks[existingIdx] = entry;
    else this.state.installedPacks.push(entry);
    this.data = this._composeData();
    this.save();
  }

  removeExpansionPack(packId) {
    this.state.installedPacks = (this.state.installedPacks || []).filter((p) => p.packMeta.id !== packId);
    this.data = this._composeData();
    this.save();
  }

  exportBackupJson() {
    return JSON.stringify(this.state, null, 2);
  }

  importBackupJson(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("유효한 백업 JSON 객체가 아닙니다.");
    }
    const danger = findDangerousKey(parsed);
    if (danger) {
      throw new Error(`보안 차단 키 감지: ${danger}`);
    }
    this.state = {
      ...defaultState(),
      ...parsed,
      filters: { ...defaultState().filters, ...(parsed.filters || {}) },
    };
    this.data = this._composeData();
    this.save();
  }

  resetProgress() {
    const keepPacks = this.state.installedPacks || [];
    this.state = { ...defaultState(), installedPacks: keepPacks };
    this.data = this._composeData();
    this.save();
  }
}
