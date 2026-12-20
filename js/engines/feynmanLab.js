/**
 * Engine 5: 파인만 3줄 법리 해체 & 원고·피고 레드팀 3합 공방 + 45대 민법 사고모델 연결망
 */
import { scoreFeynmanAttempt } from "../core/math.js";

export function createFeynmanLabEngine({ mount, store, openArticle }) {
  let subView = "feynman"; // "feynman" | "principles"
  let activeFeynmanId = null;
  let activePrincipleId = "P01";
  let draft = { premise: "", criterion: "", conclusion: "" };
  let evaluation = null;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getFeynmanPool() {
    const filtered = store.filterPool(store.data.feynman);
    return filtered.length > 0 ? filtered : store.data.feynman;
  }

  function ensureActiveFeynman() {
    const pool = getFeynmanPool();
    if (!activeFeynmanId || !store.data.feynman.some((f) => f.id === activeFeynmanId)) {
      const unsolved = pool.filter((f) => !store.state.solved[f.id]);
      const src = unsolved.length > 0 ? unsolved : pool;
      activeFeynmanId = src[Math.floor(Math.random() * src.length)]?.id || store.data.feynman[0]?.id;
      const saved = store.state.feynmanLogs[activeFeynmanId];
      draft = saved
        ? { premise: saved.premise || "", criterion: saved.criterion || "", conclusion: saved.conclusion || "" }
        : { premise: "", criterion: "", conclusion: "" };
      evaluation = null;
    }
  }

  function loadById(id) {
    if (store.data.feynman.some((f) => f.id === id)) {
      subView = "feynman";
      activeFeynmanId = id;
      const saved = store.state.feynmanLogs[id];
      draft = saved
        ? { premise: saved.premise || "", criterion: saved.criterion || "", conclusion: saved.conclusion || "" }
        : { premise: "", criterion: "", conclusion: "" };
      evaluation = null;
      render();
    }
  }

  function focusPrinciple(pid) {
    if (store.data.principles.some((p) => p.id === pid)) {
      subView = "principles";
      activePrincipleId = pid;
      render();
    }
  }

  function pickRandomFeynman() {
    const pool = getFeynmanPool();
    const candidates = pool.filter((f) => f.id !== activeFeynmanId);
    const src = candidates.length > 0 ? candidates : pool;
    const next = src[Math.floor(Math.random() * src.length)];
    if (next) loadById(next.id);
  }

  function renderFeynmanView() {
    ensureActiveFeynman();
    const pool = getFeynmanPool();
    const item = store.data.feynman.find((f) => f.id === activeFeynmanId) || pool[0];

    return `
      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">${escapeHtml(item.part)} · 파인만 압축 & 레드팀 반론 방어</span>
            <h2 class="section-title">[${escapeHtml(item.id)}] ${escapeHtml(item.title)}</h2>
          </div>
          <div class="toolbar-row">
            <button type="button" class="btn-brass btn-sm" id="btn-fy-random">🎲 다른 판례·법리 뽑기</button>
            <select id="sel-fy-jump" class="input-select" style="width:auto;max-width:220px;padding:0.32rem 0.6rem;font-size:0.8rem;" aria-label="해체 주제 선택">
              ${pool
                .map((f) => {
                  const mark = store.state.feynmanLogs[f.id] ? "✓ " : "";
                  return `<option value="${escapeHtml(f.id)}" ${f.id === item.id ? "selected" : ""}>${escapeHtml(mark + f.id + " · " + f.title.slice(0, 26))}</option>`;
                })
                .join("")}
            </select>
          </div>
        </div>

        <div class="case-facts">${escapeHtml(item.doctrineText)}</div>
        <div class="article-chips" style="margin-bottom:0.85rem;">
          ${(item.articles || []).map((a) => `<button type="button" class="art-chip" data-open-art="${escapeHtml(a)}">📜 민법 ${escapeHtml(a)}</button>`).join("")}
        </div>

        <div style="display:flex;flex-direction:column;gap:0.65rem;">
          <div>
            <label for="fy-premise" class="stage-label">1줄 [전제·문제 상황] — 누가 무엇을 두고 부딪히는 상황인가?</label>
            <textarea id="fy-premise" class="input-textarea" placeholder="예: 강행법규를 어기고 계약한 당사자가 나중에 불리해지자 스스로 무효를 주장하는 상황">${escapeHtml(draft.premise)}</textarea>
          </div>
          <div>
            <label for="fy-criterion" class="stage-label">2줄 [판례의 핵심 기준·이유] — 대법원은 어떤 가치·기준으로 승패를 가르는가?</label>
            <textarea id="fy-criterion" class="input-textarea" placeholder="원문을 복사하지 말고 자신의 언어로 핵심 메커니즘을 압축하세요">${escapeHtml(draft.criterion)}</textarea>
          </div>
          <div>
            <label for="fy-conclusion" class="stage-label">3줄 [최종 결론 및 예외] — 그래서 원칙 결론과 주의할 예외는 무엇인가?</label>
            <textarea id="fy-conclusion" class="input-textarea" placeholder="원칙적인 승패 결론과 단서·예외를 한 문장으로 정리">${escapeHtml(draft.conclusion)}</textarea>
          </div>
          <div class="toolbar-row">
            <button type="button" class="btn-primary" id="btn-fy-grade">✍ 3줄 논리 해체 검증 & 모범 뼈대 대조</button>
            <button type="button" class="btn-secondary" id="btn-fy-reveal">바로 모범 3줄·일상 비유 보기</button>
          </div>
        </div>

        ${
          evaluation
            ? `
          <div class="verdict-panel ${evaluation.score >= 70 ? "verdict-pass" : "verdict-fail"}" id="fy-result">
            ${
              !evaluation.revealOnly
                ? `<p class="verdict-headline">파인만 압축 밀도: ${evaluation.score}점 / 100점</p>
                   <div>${evaluation.notes.map((n) => escapeHtml(n)).join(" ")}</div>`
                : `<p class="verdict-headline">모범 3줄 법리 뼈대 & 일상 비유</p>`
            }
            <div class="precedent-quote">
              <strong>① [전제]</strong> ${escapeHtml(item.threeLineModel.premise)}<br>
              <strong>② [기준]</strong> ${escapeHtml(item.threeLineModel.criterion)}<br>
              <strong>③ [결론]</strong> ${escapeHtml(item.threeLineModel.conclusion)}
            </div>
            <div class="intuition-bubble">
              <strong>💡 10초 일상 비유:</strong> ${escapeHtml(item.everydayAnalogy)}
            </div>
            <div class="exam-box">
              <strong>🎯 셀프 인출 체크 질문:</strong> ${escapeHtml(item.selfCheck)}
            </div>
          </div>
        `
            : ""
        }
      </div>

      <div class="surface-card">
        <span class="section-kicker">원고 공격 vs 대법원 판례 방어</span>
        <h3 class="section-title" style="margin-bottom:0.75rem;">3합 레드팀(Red-Team) 반대논거 격파 훈련</h3>
        ${(item.redTeam || [])
          .map(
            (rt, idx) => `
          <details class="redteam-details" ${idx === 0 ? "open" : ""}>
            <summary>⚔ 제${idx + 1}합 공격: ${escapeHtml(rt.attack)}</summary>
            <div class="redteam-defense">🛡 ${escapeHtml(rt.defense)}</div>
          </details>
        `
          )
          .join("")}
      </div>
    `;
  }

  function renderPrinciplesView() {
    const filtered = store.filterPool(store.data.principles);
    const pool = filtered.length > 0 ? filtered : store.data.principles;
    const active = store.data.principles.find((p) => p.id === activePrincipleId) || pool[0];

    return `
      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">총칙·물권·채권·가족 교차 연결망</span>
            <h2 class="section-title">45대 민법 핵심 사고모델 카드 (${escapeHtml(active.id)} · ${escapeHtml(active.name)})</h2>
          </div>
          <button type="button" class="btn-brass btn-sm" id="btn-prin-random">🎲 랜덤 법리모델 뽑기</button>
        </div>

        <div class="filter-bar" style="margin-bottom:1rem;max-height:8.5rem;overflow-y:auto;padding:0.25rem 0;">
          ${pool
            .map(
              (p) =>
                `<button type="button" class="chip-btn ${p.id === active.id ? "is-active" : ""}" data-sel-prin="${escapeHtml(p.id)}">${escapeHtml(p.id)} ${escapeHtml(p.name.slice(0, 14))}</button>`
            )
            .join("")}
        </div>

        <div class="verdict-panel" style="margin-top:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
            <strong style="font-size:1.08rem;">[${escapeHtml(active.id)}] ${escapeHtml(active.name)}</strong>
            <span class="stat-chip">${escapeHtml(active.part)}</span>
          </div>
          <div class="precedent-quote"><strong>핵심 법리 공식:</strong> ${escapeHtml(active.coreRule)}</div>
          <div><strong>⚡ 언제 이 회로를 꺼내는가:</strong> ${escapeHtml(active.whenToInvoke)}</div>
          <div class="intuition-bubble"><strong>⚠ 가장 많이 속는 착각:</strong> ${escapeHtml(active.commonFallacy)}</div>
          <div class="exam-box"><strong>⚖ 대표 기준 사례:</strong> ${escapeHtml(active.caseAnchor)}</div>

          <div class="article-chips">
            <span style="font-size:0.78rem;font-weight:700;color:var(--ink-muted);">근거 조문:</span>
            ${(active.articles || []).map((a) => `<button type="button" class="art-chip" data-open-art="${escapeHtml(a)}">📜 민법 ${escapeHtml(a)}</button>`).join("")}
          </div>

          <div class="article-chips">
            <span style="font-size:0.78rem;font-weight:700;color:var(--ink-muted);">연쇄 작동하는 타 단원 법리모델:</span>
            ${(active.links || [])
              .map((lid) => {
                const target = store.data.principles.find((x) => x.id === lid);
                return `<button type="button" class="chip-btn" data-sel-prin="${escapeHtml(lid)}">🔗 ${escapeHtml(lid)} ${escapeHtml(target ? target.name.slice(0, 16) : "")}</button>`;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    mount.innerHTML = `
      <div class="toolbar-row">
        <button type="button" class="chip-btn ${subView === "feynman" ? "is-active" : ""}" id="btn-sub-feynman" aria-pressed="${subView === "feynman"}">
          ✍ 파인만 3줄 해체 & 레드팀 (${store.data.feynman.length}선)
        </button>
        <button type="button" class="chip-btn ${subView === "principles" ? "is-active" : ""}" id="btn-sub-principles" aria-pressed="${subView === "principles"}">
          🕸 45대 민법 사고모델 연결망 (${store.data.principles.length}선)
        </button>
      </div>
      ${subView === "feynman" ? renderFeynmanView() : renderPrinciplesView()}
    `;

    bindEvents();
  }

  function syncDraftFromInputs() {
    const pEl = mount.querySelector("#fy-premise");
    const cEl = mount.querySelector("#fy-criterion");
    const rEl = mount.querySelector("#fy-conclusion");
    if (pEl) draft.premise = pEl.value;
    if (cEl) draft.criterion = cEl.value;
    if (rEl) draft.conclusion = rEl.value;
  }

  function bindEvents() {
    mount.querySelector("#btn-sub-feynman")?.addEventListener("click", () => {
      subView = "feynman";
      render();
    });
    mount.querySelector("#btn-sub-principles")?.addEventListener("click", () => {
      subView = "principles";
      render();
    });

    mount.querySelector("#btn-fy-random")?.addEventListener("click", pickRandomFeynman);
    mount.querySelector("#sel-fy-jump")?.addEventListener("change", (e) => loadById(e.target.value));

    ["#fy-premise", "#fy-criterion", "#fy-conclusion"].forEach((sel) => {
      mount.querySelector(sel)?.addEventListener("input", syncDraftFromInputs);
    });

    mount.querySelector("#btn-fy-grade")?.addEventListener("click", () => {
      syncDraftFromInputs();
      const item = store.data.feynman.find((f) => f.id === activeFeynmanId) || store.data.feynman[0];
      const res = scoreFeynmanAttempt(draft, item);
      evaluation = { ...res, revealOnly: false };
      if (res.ok) store.recordFeynman(item.id, res, draft);
      render();
    });

    mount.querySelector("#btn-fy-reveal")?.addEventListener("click", () => {
      syncDraftFromInputs();
      evaluation = { ok: true, score: 100, notes: [], revealOnly: true };
      render();
    });

    mount.querySelector("#btn-prin-random")?.addEventListener("click", () => {
      const pool = store.data.principles;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) focusPrinciple(picked.id);
    });

    mount.querySelectorAll("[data-sel-prin]").forEach((btn) => {
      btn.addEventListener("click", () => focusPrinciple(btn.dataset.selPrin));
    });

    mount.querySelectorAll("[data-open-art]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.dataset.openArt));
    });
  }

  return { render, loadById, focusPrinciple };
}
