/**
 * Main Bootstrapper for CIVIL CORTEX PWA & Standalone Offline App.
 * Implements Modern Web Guidance patterns for color-scheme toggle, tablist (hidden="until-found" + beforematch),
 * and native top-layer <dialog> (showModal & popover).
 */
import { CortexStore } from "./core/store.js";
import { createOmniDeckEngine } from "./engines/omniDeck.js";
import { createBattleArenaEngine } from "./engines/battleArena.js";
import { createClueReversalEngine } from "./engines/clueReversal.js";
import { createTrapBlitzEngine } from "./engines/trapBlitz.js";
import { createFeynmanLabEngine } from "./engines/feynmanLab.js";
import { createCodexPatcherEngine } from "./engines/codexPatcher.js";

const TAB_IDS = ["deck", "battle", "reversal", "blitz", "feynman", "codex"];
const THEME_STORAGE_KEY = "civil_cortex_color_scheme";

async function loadBaseDatasets() {
  if (window.__CIVIL_CORTEX_DATA__) {
    return window.__CIVIL_CORTEX_DATA__;
  }
  const [articles, principles, battles, reversals, traps, feynman] = await Promise.all([
    fetch("./data/articles.json").then((r) => r.json()),
    fetch("./data/principles.json").then((r) => r.json()),
    fetch("./data/battles.json").then((r) => r.json()),
    fetch("./data/reversals.json").then((r) => r.json()),
    fetch("./data/traps.json").then((r) => r.json()),
    fetch("./data/feynman.json").then((r) => r.json()),
  ]);
  return { articles, principles, battles, reversals, traps, feynman };
}

function setupThemeToggle() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const btn = document.getElementById("btn-theme-toggle");
  const sysMedia = window.matchMedia("(prefers-color-scheme: dark)");

  const getRenderedScheme = () => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch {}
    return sysMedia.matches ? "dark" : "light";
  };

  const updateBtnLabel = () => {
    if (!btn) return;
    let stored = null;
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {}
    const rendered = getRenderedScheme();
    btn.textContent = stored ? (rendered === "dark" ? "테마: 다크" : "테마: 라이트") : "테마: 자동";
  };

  btn?.addEventListener("click", () => {
    // Modern Web Guidance 2-state / system-aware color-scheme toggle
    const currentRendered = getRenderedScheme();
    const target = currentRendered === "dark" ? "light" : "dark";
    const sysCurrent = sysMedia.matches ? "dark" : "light";
    try {
      if (target === sysCurrent) {
        localStorage.removeItem(THEME_STORAGE_KEY);
        if (meta) meta.content = "light dark";
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, target);
        if (meta) meta.content = target;
      }
    } catch {
      if (meta) meta.content = target;
    }
    updateBtnLabel();
  });

  window.addEventListener("storage", (e) => {
    if (e.key === THEME_STORAGE_KEY && meta) {
      meta.content = e.newValue === "light" || e.newValue === "dark" ? e.newValue : "light dark";
      updateBtnLabel();
    }
  });
  sysMedia.addEventListener("change", updateBtnLabel);
  updateBtnLabel();
}

function setupConfirmModal() {
  const dialog = document.getElementById("confirm-dialog");
  const titleEl = document.getElementById("confirm-dialog-title");
  const bodyEl = document.getElementById("confirm-dialog-body");

  return function confirmModal(title, body) {
    if (!dialog || typeof dialog.showModal !== "function") {
      return Promise.resolve(window.confirm(`${title}\n${body}`));
    }
    titleEl.textContent = title;
    bodyEl.textContent = body;
    dialog.returnValue = "";
    return new Promise((resolve) => {
      const onClose = () => {
        const confirmed = dialog.returnValue === "confirm";
        dialog.returnValue = "";
        dialog.removeEventListener("close", onClose);
        resolve(confirmed);
      };
      dialog.addEventListener("close", onClose);
      dialog.showModal();
    });
  };
}

function showToast(msg) {
  const el = document.getElementById("toast-banner");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    el.hidden = true;
  }, 3600);
}

async function bootstrap() {
  setupThemeToggle();
  const confirmModal = setupConfirmModal();
  const baseData = await loadBaseDatasets();
  const store = new CortexStore(baseData);

  // Apply saved font scale
  document.documentElement.style.setProperty("--font-scale", String(store.state.fontScale || 1));
  document.getElementById("btn-font-down")?.addEventListener("click", () => store.setFontScale((store.state.fontScale || 1) - 0.06));
  document.getElementById("btn-font-up")?.addEventListener("click", () => store.setFontScale((store.state.fontScale || 1) + 0.06));

  // Non-blocking Statute Popover Viewer
  const pop = document.getElementById("article-popover");
  const popMeta = document.getElementById("article-popover-meta");
  const popTitle = document.getElementById("article-popover-title");
  const popBody = document.getElementById("article-popover-body");
  document.getElementById("btn-close-article-popover")?.addEventListener("click", () => {
    if (pop?.hidePopover) pop.hidePopover();
    else if (pop) pop.close?.();
  });

  function openArticle(artId) {
    const cleanId = String(artId || "").trim();
    const hit = store.data.articleMap.get(cleanId);
    if (!pop) return;
    if (hit) {
      popMeta.textContent = `대한민국 민법 [시행 2026. 3. 17.] · ${hit.part} ${hit.chapter || ""}`;
      popTitle.textContent = `${hit.id}${hit.title ? `(${hit.title})` : ""}`;
      popBody.textContent = hit.text;
    } else {
      popMeta.textContent = "조문 조회";
      popTitle.textContent = cleanId;
      popBody.textContent = "내장 민법전에서 해당 조문 원문을 찾지 못했습니다.";
    }
    if (typeof pop.showPopover === "function") {
      try {
        pop.showPopover();
      } catch {
        // already open
      }
    } else if (typeof pop.showModal === "function") {
      if (!pop.open) pop.showModal();
    }
  }

  let activeTab = "deck";
  const engines = {};

  function switchTab(nextTab, focusTabBtn = false) {
    if (!TAB_IDS.includes(nextTab)) return;
    if (activeTab === "blitz" && nextTab !== "blitz") {
      engines.blitz?.stopTimer?.();
    }
    activeTab = nextTab;

    for (const tid of TAB_IDS) {
      const tabBtn = document.getElementById(`tab-${tid}`);
      const panel = document.getElementById(`panel-${tid}`);
      const selected = tid === nextTab;
      if (tabBtn) {
        tabBtn.setAttribute("aria-selected", String(selected));
        tabBtn.tabIndex = selected ? 0 : -1;
        if (selected) {
          tabBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
          if (focusTabBtn) tabBtn.focus();
        }
      }
      if (panel) {
        if (selected) {
          panel.removeAttribute("hidden");
        } else {
          panel.setAttribute("hidden", "until-found");
        }
      }
    }

    document.querySelectorAll("[data-dock-tab]").forEach((btn) => {
      if (btn.dataset.dockTab === nextTab) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    engines[nextTab]?.render?.();
  }

  function navigateToItem(type, id) {
    if (type === "battle") {
      switchTab("battle");
      engines.battle.loadById(id);
    } else if (type === "reversal") {
      switchTab("reversal");
      engines.reversal.loadById(id);
    } else if (type === "blitz") {
      switchTab("blitz");
      engines.blitz.loadById(id);
    } else if (type === "feynman") {
      switchTab("feynman");
      engines.feynman.loadById(id);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function jumpToPrinciple(pid) {
    switchTab("feynman");
    engines.feynman.focusPrinciple(pid);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateHeaderBadge() {
    const badge = document.getElementById("header-stat-badge");
    if (!badge) return;
    const s = store.getSummaryStats();
    badge.textContent = `해결 ${s.solvedCount}/${s.totalTrainable} · 연속 ${s.streakDays}일`;
  }

  function refreshAll() {
    updateHeaderBadge();
    for (const tid of TAB_IDS) {
      engines[tid]?.render?.();
    }
  }

  engines.deck = createOmniDeckEngine({
    mount: document.getElementById("mount-deck"),
    store,
    navigateToItem,
    openArticle,
    showToast,
  });
  engines.battle = createBattleArenaEngine({
    mount: document.getElementById("mount-battle"),
    store,
    openArticle,
    jumpToPrinciple,
  });
  engines.reversal = createClueReversalEngine({
    mount: document.getElementById("mount-reversal"),
    store,
    openArticle,
  });
  engines.blitz = createTrapBlitzEngine({
    mount: document.getElementById("mount-blitz"),
    store,
    openArticle,
  });
  engines.feynman = createFeynmanLabEngine({
    mount: document.getElementById("mount-feynman"),
    store,
    openArticle,
  });
  engines.codex = createCodexPatcherEngine({
    mount: document.getElementById("mount-codex"),
    store,
    confirmModal,
    showToast,
    refreshAll,
  });

  store.subscribe(updateHeaderBadge);

  // Bind top tablist clicks, keyboard arrow navigation (selection follows focus), & hidden="until-found" beforematch
  const tablist = document.querySelector('[role="tablist"]');
  TAB_IDS.forEach((tid, idx) => {
    const btn = document.getElementById(`tab-${tid}`);
    const panel = document.getElementById(`panel-${tid}`);
    btn?.addEventListener("click", () => switchTab(tid, false));
    panel?.addEventListener("beforematch", () => switchTab(tid, false));
    if (btn) btn.tabIndex = idx === 0 ? 0 : -1;
  });

  tablist?.addEventListener("keydown", (e) => {
    const curIdx = TAB_IDS.indexOf(activeTab);
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (curIdx + 1) % TAB_IDS.length;
    else if (e.key === "ArrowLeft") nextIdx = (curIdx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TAB_IDS.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      switchTab(TAB_IDS[nextIdx], true);
    }
  });

  document.querySelectorAll("[data-dock-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.dockTab, false));
  });

  // Render all panels initially so hidden="until-found" browser find-in-page can search across every engine!
  refreshAll();

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

bootstrap().catch((err) => {
  console.error("CIVIL CORTEX bootstrap error:", err);
  const deck = document.getElementById("mount-deck");
  if (deck) {
    deck.innerHTML = `<div class="surface-card"><h2>데이터 로드 오류</h2><p>${String(err?.message || err)}</p></div>`;
  }
});
