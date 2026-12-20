/**
 * Engine 3: 단서 추가형 승소 반전 추론 도장 (Sequential 4-Clue Bayesian Verdict Reversal)
 */
import { diagnoseReversalRun } from "../core/math.js";

export function createClueReversalEngine({ mount, store, openArticle }) {
  let activeId = null;
  let step = 0; // 0: initial prior, 1..4: after clue 1..4, 5: resolved
  let userProbs = [0.5]; // in 0..1
  let currentSlider = 50;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getPool() {
    const filtered = store.filterPool(store.data.reversals);
    return filtered.length > 0 ? filtered : store.data.reversals;
  }

  function resetForItem(item) {
    activeId = item.id;
    step = 0;
    currentSlider = 50;
    userProbs = [];
  }

  function ensureActive() {
    const pool = getPool();
    if (!activeId || !store.data.reversals.some((r) => r.id === activeId)) {
      const unsolved = pool.filter((r) => !store.state.solved[r.id]);
      const src = unsolved.length > 0 ? unsolved : pool;
      const picked = src[Math.floor(Math.random() * src.length)] || store.data.reversals[0];
      resetForItem(picked);
    }
  }

  function loadById(id) {
    const found = store.data.reversals.find((r) => r.id === id);
    if (found) {
      resetForItem(found);
      render();
    }
  }

  function pickRandom() {
    const pool = getPool();
    const candidates = pool.filter((r) => r.id !== activeId);
    const unsolved = candidates.filter((r) => !store.state.solved[r.id]);
    const src = unsolved.length > 0 ? unsolved : candidates.length > 0 ? candidates : pool;
    const next = src[Math.floor(Math.random() * src.length)];
    if (next) loadById(next.id);
  }

  function buildTrajectorySvg(uArr, exactArr) {
    const w = 520;
    const h = 190;
    const padX = 42;
    const padY = 20;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;
    const n = exactArr.length;
    const xAt = (i) => padX + (i / Math.max(1, n - 1)) * innerW;
    const yAt = (p) => padY + (1 - p) * innerH;

    const toPoints = (arr) => arr.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p).toFixed(1)}`).join(" ");

    return `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="190" role="img" aria-label="내 승소 확률 추론 궤적과 베이즈 기준선 비교 그래프" style="display:block;max-width:560px;margin:0.4rem auto;">
        <line x1="${padX}" y1="${yAt(0.5)}" x2="${w - padX}" y2="${yAt(0.5)}" stroke="currentColor" stroke-opacity="0.2" stroke-dasharray="4 4"/>
        <text x="6" y="${yAt(0.95) + 4}" font-size="11" fill="currentColor" opacity="0.65">100%</text>
        <text x="12" y="${yAt(0.5) + 4}" font-size="11" fill="currentColor" opacity="0.65">50%</text>
        <text x="18" y="${yAt(0.05) + 4}" font-size="11" fill="currentColor" opacity="0.65">0%</text>
        <polyline fill="none" stroke="#136843" stroke-width="2.5" stroke-dasharray="5 4" points="${toPoints(exactArr)}"/>
        <polyline fill="none" stroke="#c77d18" stroke-width="3" points="${toPoints(uArr)}"/>
        ${uArr
          .map(
            (p, i) =>
              `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p).toFixed(1)}" r="4.5" fill="#c77d18"/>
               <text x="${xAt(i).toFixed(1)}" y="${h - 3}" font-size="10.5" text-anchor="middle" fill="currentColor" opacity="0.75">${i === 0 ? "초기" : `단서${i}`}</text>`
          )
          .join("")}
      </svg>
      <div style="font-size:0.78rem;color:var(--ink-muted);text-align:center;">
        실선(황동색): 내 승소 확률 업데이트 · 점선(초록색): 요건사실 베이즈 기준 궤적
      </div>
    `;
  }

  function render() {
    ensureActive();
    const pool = getPool();
    const item = store.data.reversals.find((r) => r.id === activeId) || pool[0];
    const totalClues = item.clues.length;
    const isResolved = step > totalClues;
    const blind = store.state.filters.blindMode && !isResolved;

    const visibleClues = item.clues.slice(0, Math.min(step, totalClues));
    let diag = null;
    if (isResolved) {
      diag = diagnoseReversalRun(userProbs, item);
    }

    mount.innerHTML = `
      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">${blind ? "🙈 단원 블라인드 · 단서 반전 도장" : `${escapeHtml(item.part)} · 베이즈 요건사실 업데이트`}</span>
            <h2 class="section-title">${escapeHtml(blind ? item.blindTitle : `[${item.id}] ${item.title}`)}</h2>
          </div>
          <div class="toolbar-row">
            <button type="button" class="btn-brass btn-sm" id="btn-rev-random">🎲 다른 반전 사건 뽑기</button>
            <select id="sel-rev-jump" class="input-select" style="width:auto;max-width:215px;padding:0.32rem 0.6rem;font-size:0.8rem;" aria-label="반전 사건 선택">
              ${pool
                .map((r) => {
                  const mark = store.state.solved[r.id] ? "✓ " : "";
                  const lbl = store.state.filters.blindMode && r.id !== activeId ? `${r.id} · ${r.blindTitle}` : `${r.id} · ${r.title}`;
                  return `<option value="${escapeHtml(r.id)}" ${r.id === item.id ? "selected" : ""}>${escapeHtml(mark + lbl.slice(0, 32))}</option>`;
                })
                .join("")}
            </select>
          </div>
        </div>

        <div class="case-facts">
          <strong>[기본 사실관계]</strong><br>${escapeHtml(item.baseFacts)}
        </div>
        <p class="question-callout">🎯 판정 가설: “${escapeHtml(item.hypothesis)}”</p>

        ${
          visibleClues.length > 0
            ? `<div class="clue-list">
                ${visibleClues
                  .map(
                    (cl, idx) => `
                  <div class="clue-item">
                    <div>${escapeHtml(cl.text)}</div>
                    ${
                      isResolved
                        ? `<div style="margin-top:0.45rem;font-size:0.83rem;color:var(--ink-secondary);">
                            ${cl.isNoise ? `<span class="badge-noise">노이즈 함정 (LR=1.0)</span>` : `<span class="badge-signal">요건사실 신호 (LR=${(cl.pEH / cl.pEnH).toFixed(2)})</span>`}
                            ${escapeHtml(cl.legalNote)}
                          </div>`
                        : ""
                    }
                  </div>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        ${
          !isResolved
            ? `
          <div class="prob-slider-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <label for="rev-prob-range" style="font-weight:700;font-size:0.9rem;">
                ${step === 0 ? "초기 사실관계만 본 현재 가설 성립(승소) 확률은?" : `단서 ${step} 반영 후 승소 확률 업데이트 (노이즈 함정 주의!)`}
              </label>
              <strong id="rev-prob-label" style="font-size:1.15rem;color:var(--accent);">${currentSlider}%</strong>
            </div>
            <input type="range" id="rev-prob-range" class="prob-slider" min="1" max="99" step="1" value="${currentSlider}">
            <div class="toolbar-row" style="justify-content:space-between;margin-top:0.45rem;">
              <span style="font-size:0.78rem;color:var(--ink-muted);">법률상 무관한 노이즈 단서라면 확률을 그대로 유지해야 합니다.</span>
              <button type="button" class="btn-primary" id="btn-rev-commit">
                ${step === 0 ? "초기 확률 확정 & 단서 1 열기 →" : step < totalClues ? `확률 확정 & 단서 ${step + 1} 열기 →` : "최종 확률 확정 & 대법원 판결 확인 →"}
              </button>
            </div>
          </div>
        `
            : `
          <div class="verdict-panel ${diag.brier <= 0.18 ? "verdict-pass" : "verdict-fail"}" id="rev-verdict">
            <p class="verdict-headline">
              최종 판결: 가설 ${item.finalOutcome ? "인용 (원고 승소 · O)" : "기각/배척 (원고 패소 · X)"} · 내 최종 예측 ${Math.round((userProbs[userProbs.length - 1] || 0.5) * 100)}% (Brier ${diag.brier} · ${escapeHtml(diag.tier)})
            </p>
            ${buildTrajectorySvg(userProbs, diag.exact)}
            <div>
              <strong>초기 사전확률 기준(${Math.round(item.prior * 100)}%):</strong> ${escapeHtml(item.priorReason)}
            </div>
            <div>
              <strong>추론 피드백:</strong>
              <ul style="margin:0.35rem 0 0;padding-left:1.2rem;font-size:0.88rem;">
                ${diag.flags.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
              </ul>
            </div>
            <div class="precedent-quote">
              <strong>최종 법리 결론:</strong> ${escapeHtml(item.resolution)}<br>
              <span style="font-size:0.84rem;color:var(--ink-secondary);">${escapeHtml(item.precedent)} (${escapeHtml(item.songRef)})</span>
            </div>
            <div class="article-chips">
              ${(item.articles || []).map((a) => `<button type="button" class="art-chip" data-open-art="${escapeHtml(a)}">📜 민법 ${escapeHtml(a)}</button>`).join("")}
            </div>
            <div class="toolbar-row">
              <button type="button" class="btn-primary" id="btn-rev-next">🎲 다음 반전 사건 뽑기 →</button>
              <button type="button" class="btn-secondary" id="btn-rev-retry">이 사건 다시 추론</button>
            </div>
          </div>
        `
        }
      </div>
    `;

    bindEvents(item, totalClues);
  }

  function bindEvents(item, totalClues) {
    mount.querySelector("#btn-rev-random")?.addEventListener("click", pickRandom);
    mount.querySelector("#btn-rev-next")?.addEventListener("click", pickRandom);
    mount.querySelector("#btn-rev-retry")?.addEventListener("click", () => {
      resetForItem(item);
      render();
    });

    mount.querySelector("#sel-rev-jump")?.addEventListener("change", (e) => loadById(e.target.value));

    const slider = mount.querySelector("#rev-prob-range");
    const label = mount.querySelector("#rev-prob-label");
    slider?.addEventListener("input", () => {
      currentSlider = Number(slider.value);
      if (label) label.textContent = `${currentSlider}%`;
    });

    mount.querySelector("#btn-rev-commit")?.addEventListener("click", () => {
      userProbs.push(currentSlider / 100);
      step += 1;
      if (step > totalClues) {
        const diag = diagnoseReversalRun(userProbs, item);
        const dirOk = item.finalOutcome ? currentSlider >= 55 : currentSlider <= 45;
        store.recordAttempt({
          id: item.id,
          type: "reversal",
          correct: dirOk && diag.brier <= 0.22,
          quality: diag.brier <= 0.1 ? 5 : diag.brier <= 0.22 ? 4 : 2,
          brier: diag.brier,
        });
      }
      render();
    });

    mount.querySelectorAll("[data-open-art]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.dataset.openArt));
    });
  }

  return { render, loadById, pickRandom };
}
