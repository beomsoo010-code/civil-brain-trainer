/**
 * Engine 4: 내 상식 vs 대법원 판례 15초 함정 격파 블리츠 (75+ Intuition vs Precedent Drills)
 */

export function createTrapBlitzEngine({ mount, store, openArticle }) {
  let activeId = null;
  let confident = true; // default high-commitment mode to expose high-risk misconceptions!
  let answered = false;
  let userAnswer = null;
  let timerEnabled = false;
  let remainingSec = 15;
  let timerHandle = null;
  let timedOut = false;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function startTimerIfEnabled(trap) {
    stopTimer();
    if (!timerEnabled || answered) return;
    remainingSec = 15;
    timedOut = false;
    timerHandle = setInterval(() => {
      remainingSec -= 1;
      const bar = mount.querySelector("#blitz-timer-fill");
      const txt = mount.querySelector("#blitz-timer-txt");
      if (bar) bar.style.width = `${Math.max(0, (remainingSec / 15) * 100)}%`;
      if (txt) txt.textContent = `${Math.max(0, remainingSec)}초`;
      if (remainingSec <= 0) {
        stopTimer();
        timedOut = true;
        answered = true;
        userAnswer = null;
        store.recordAttempt({
          id: trap.id,
          type: "blitz",
          correct: false,
          quality: 1,
          highRisk: false,
        });
        render();
      }
    }, 1000);
  }

  function getPool() {
    const filtered = store.filterPool(store.data.traps);
    return filtered.length > 0 ? filtered : store.data.traps;
  }

  function ensureActive() {
    const pool = getPool();
    if (!activeId || !store.data.traps.some((t) => t.id === activeId)) {
      const unsolved = pool.filter((t) => !store.state.solved[t.id]);
      const src = unsolved.length > 0 ? unsolved : pool;
      activeId = src[Math.floor(Math.random() * src.length)]?.id || store.data.traps[0]?.id;
      answered = false;
      userAnswer = null;
      timedOut = false;
    }
  }

  function loadById(id) {
    if (store.data.traps.some((t) => t.id === id)) {
      stopTimer();
      activeId = id;
      answered = false;
      userAnswer = null;
      timedOut = false;
      render();
    }
  }

  function pickRandom() {
    stopTimer();
    const pool = getPool();
    const candidates = pool.filter((t) => t.id !== activeId);
    const unsolved = candidates.filter((t) => !store.state.solved[t.id]);
    const src = unsolved.length > 0 ? unsolved : candidates.length > 0 ? candidates : pool;
    const next = src[Math.floor(Math.random() * src.length)];
    if (next) loadById(next.id);
  }

  function submitChoice(trap, boolChoice) {
    if (answered) return;
    stopTimer();
    answered = true;
    userAnswer = boolChoice;
    const ok = boolChoice === trap.answer;
    const isHighRisk = confident && !ok;
    store.recordAttempt({
      id: trap.id,
      type: "blitz",
      correct: ok,
      quality: ok ? (confident ? 5 : 3) : 1,
      highRisk: isHighRisk,
    });
    render();
  }

  function render() {
    ensureActive();
    const pool = getPool();
    const trap = store.data.traps.find((t) => t.id === activeId) || pool[0];
    const blind = store.state.filters.blindMode && !answered;
    const isCorrect = answered && !timedOut && userAnswer === trap.answer;

    mount.innerHTML = `
      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">${blind ? "🙈 단원 블라인드 · 직관 억제(Inhibitory Control) 훈련" : `${escapeHtml(trap.part)} · 난이도 ★${trap.difficulty}`}</span>
            <h2 class="section-title">내 상식 vs 대법원 판례 함정 블리츠 (${escapeHtml(trap.id)})</h2>
          </div>
          <div class="toolbar-row">
            <button type="button" class="chip-btn ${timerEnabled ? "is-active" : ""}" id="btn-blitz-timer" aria-pressed="${timerEnabled}">
              ⏱ 15초 압박 ${timerEnabled ? "ON" : "OFF"}
            </button>
            <button type="button" class="btn-brass btn-sm" id="btn-blitz-random">🎲 무순서 다음 함정</button>
            <select id="sel-blitz-jump" class="input-select" style="width:auto;max-width:190px;padding:0.32rem 0.6rem;font-size:0.8rem;" aria-label="함정 문항 선택">
              ${pool
                .map((t) => {
                  const s = store.state.solved[t.id];
                  const mark = store.state.highRiskTraps[t.id] ? "🔥 " : s ? (s.correct ? "✓ " : "↻ ") : "";
                  return `<option value="${escapeHtml(t.id)}" ${t.id === trap.id ? "selected" : ""}>${escapeHtml(mark + t.id + " · " + (store.state.filters.blindMode && !s ? "블라인드 쟁점" : t.part))}</option>`;
                })
                .join("")}
            </select>
          </div>
        </div>

        ${
          timerEnabled && !answered
            ? `
          <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:700;color:var(--brass);margin-bottom:0.25rem;">
            <span>전두엽 순발력 타이머</span>
            <span id="blitz-timer-txt">${remainingSec}초</span>
          </div>
          <div class="timer-bar-track"><div id="blitz-timer-fill" class="timer-bar-fill" style="width:${(remainingSec / 15) * 100}%;"></div></div>
        `
            : ""
        }

        <div class="intuition-bubble">
          <strong>💭 소박한 상식의 유혹:</strong> “${escapeHtml(trap.naiveIntuition)}”
        </div>

        <div class="case-facts" style="font-size:1.03rem;">
          ${escapeHtml(trap.statement)}
        </div>

        <div class="toolbar-row" style="justify-content:space-between;margin-top:0.75rem;">
          <span style="font-size:0.82rem;font-weight:600;color:var(--ink-secondary);">판정 전 내 확신도(메타인지):</span>
          <div class="filter-bar" role="group" aria-label="확신도 선택">
            <button type="button" class="chip-btn ${confident ? "is-active" : ""}" id="btn-conf-high" aria-pressed="${confident}" ${answered ? "disabled" : ""}>🔥 확신함</button>
            <button type="button" class="chip-btn ${!confident ? "is-active" : ""}" id="btn-conf-low" aria-pressed="${!confident}" ${answered ? "disabled" : ""}>🤔 헷갈림</button>
          </div>
        </div>

        <div class="ox-grid">
          <button type="button" class="ox-btn ${answered && trap.answer === true ? "is-correct" : ""}" id="btn-ox-true" ${answered ? "disabled" : ""}>
            ⭕ O (현행법·판례상 옳다)
          </button>
          <button type="button" class="ox-btn ${answered && trap.answer === false ? "is-correct" : ""}" id="btn-ox-false" ${answered ? "disabled" : ""}>
            ❌ X (현행법·판례상 틀리다)
          </button>
        </div>

        ${
          answered
            ? `
          <div class="verdict-panel ${isCorrect ? "verdict-pass" : "verdict-fail"}" id="blitz-verdict">
            <p class="verdict-headline">
              ${
                timedOut
                  ? "⏱ 15초 시간 초과! — 즉시 핵심 결론을 각인하세요"
                  : isCorrect
                  ? confident
                    ? "정확한 법리 확신! 상식의 함정을 완벽히 격파했습니다."
                    : "정답입니다! (헷갈림 체크 → 3일 뒤 간격반복으로 한 번 더 굳힙니다)"
                  : confident
                  ? "🔥 [고위험 오개념 경보] 확신하고 틀렸습니다! 내 상식과 판례가 충돌한 이 지점이 진짜 점수 상승 포인트입니다."
                  : "아깝습니다! 아래 3초 판결 결론으로 기준점을 고정하세요."
              }
            </p>
            <div style="font-weight:700;font-size:0.96rem;">${escapeHtml(trap.verdictHeadline)}</div>
            <div>${escapeHtml(trap.explanation)}</div>
            <div class="exam-dual-grid">
              <div class="exam-box">🎯 <strong>1차 정오 급소:</strong> ${escapeHtml(trap.exam1stPoint)}</div>
              <div class="exam-box">✍️ <strong>2차 핵심 어구:</strong> ${escapeHtml(trap.exam2ndPhrase)}</div>
            </div>
            <div class="article-chips">
              ${(trap.articles || []).map((a) => `<button type="button" class="art-chip" data-open-art="${escapeHtml(a)}">📜 민법 ${escapeHtml(a)}</button>`).join("")}
            </div>
            <div class="toolbar-row">
              <button type="button" class="btn-primary btn-lg" id="btn-blitz-next">🎲 다음 무순서 함정으로 →</button>
            </div>
          </div>
        `
            : ""
        }
      </div>
    `;

    bindEvents(trap);
    startTimerIfEnabled(trap);
  }

  function bindEvents(trap) {
    mount.querySelector("#btn-blitz-timer")?.addEventListener("click", () => {
      timerEnabled = !timerEnabled;
      stopTimer();
      render();
    });
    mount.querySelector("#btn-blitz-random")?.addEventListener("click", pickRandom);
    mount.querySelector("#btn-blitz-next")?.addEventListener("click", pickRandom);
    mount.querySelector("#sel-blitz-jump")?.addEventListener("change", (e) => loadById(e.target.value));

    mount.querySelector("#btn-conf-high")?.addEventListener("click", () => {
      confident = true;
      render();
    });
    mount.querySelector("#btn-conf-low")?.addEventListener("click", () => {
      confident = false;
      render();
    });

    mount.querySelector("#btn-ox-true")?.addEventListener("click", () => submitChoice(trap, true));
    mount.querySelector("#btn-ox-false")?.addEventListener("click", () => submitChoice(trap, false));

    mount.querySelectorAll("[data-open-art]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.dataset.openArt));
    });
  }

  return { render, loadById, pickRandom, stopTimer };
}
