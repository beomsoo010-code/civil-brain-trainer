/**
 * Engine 2: 청구원인·항변·재항변 3단 법정 공방 도장 (36+ Multi-Party Courtroom Battles)
 */

export function createBattleArenaEngine({ mount, store, openArticle, jumpToPrinciple }) {
  let activeId = null;
  let selections = { stage1: null, stage2: null, stage3: null };
  let submitted = false;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getPool() {
    const filtered = store.filterPool(store.data.battles);
    return filtered.length > 0 ? filtered : store.data.battles;
  }

  function ensureActive() {
    const pool = getPool();
    if (!activeId || !store.data.battles.some((b) => b.id === activeId)) {
      const unsolved = pool.filter((b) => !store.state.solved[b.id]);
      const src = unsolved.length > 0 ? unsolved : pool;
      activeId = src[Math.floor(Math.random() * src.length)]?.id || store.data.battles[0]?.id;
      selections = { stage1: null, stage2: null, stage3: null };
      submitted = false;
    }
  }

  function loadById(id) {
    if (store.data.battles.some((b) => b.id === id)) {
      activeId = id;
      selections = { stage1: null, stage2: null, stage3: null };
      submitted = false;
      render();
    }
  }

  function pickRandom() {
    const pool = getPool();
    const candidates = pool.filter((b) => b.id !== activeId);
    const unsolved = candidates.filter((b) => !store.state.solved[b.id]);
    const src = unsolved.length > 0 ? unsolved : candidates.length > 0 ? candidates : pool;
    const next = src[Math.floor(Math.random() * src.length)];
    if (next) loadById(next.id);
  }

  function renderStage(stageKey, battle) {
    const st = battle[stageKey];
    const picked = selections[stageKey];
    return `
      <div class="stage-block">
        <span class="stage-label">${escapeHtml(st.prompt)}</span>
        <div class="option-stack">
          ${st.options
            .map((opt, idx) => {
              let cls = "option-btn";
              if (!submitted && picked === idx) cls += " is-selected";
              if (submitted) {
                if (idx === st.answer) cls += " is-correct";
                else if (picked === idx) cls += " is-wrong";
              }
              return `
                <button type="button" class="${cls}" data-stage="${stageKey}" data-opt="${idx}" ${submitted ? "disabled" : ""}>
                  <span class="option-num">${idx + 1}.</span>
                  <span>${escapeHtml(opt)}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  function render() {
    ensureActive();
    const pool = getPool();
    const battle = store.data.battles.find((b) => b.id === activeId) || pool[0];
    const blind = store.state.filters.blindMode && !submitted;

    const hits =
      (selections.stage1 === battle.stage1.answer ? 1 : 0) +
      (selections.stage2 === battle.stage2.answer ? 1 : 0) +
      (selections.stage3 === battle.stage3.answer ? 1 : 0);
    const allChosen = selections.stage1 !== null && selections.stage2 !== null && selections.stage3 !== null;

    mount.innerHTML = `
      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">${blind ? "🙈 출처·단원 블라인드 추론 모드" : `${escapeHtml(battle.part)} · 난이도 ★${battle.difficulty}`}</span>
            <h2 class="section-title">${escapeHtml(blind ? battle.blindTitle : `[${battle.id}] ${battle.title}`)}</h2>
          </div>
          <div class="toolbar-row">
            <button type="button" class="btn-brass btn-sm" id="btn-battle-random">🎲 무순서 다른 사건 뽑기</button>
            <select id="sel-battle-jump" class="input-select" style="width:auto;max-width:220px;padding:0.32rem 0.6rem;font-size:0.8rem;" aria-label="사건 직접 선택">
              ${pool
                .map((b) => {
                  const solvedMark = store.state.solved[b.id] ? (store.state.solved[b.id].correct ? "✓ " : "↻ ") : "";
                  const label = store.state.filters.blindMode && b.id !== activeId ? `${b.id} · ${b.blindTitle}` : `${b.id} · ${b.title}`;
                  return `<option value="${escapeHtml(b.id)}" ${b.id === battle.id ? "selected" : ""}>${escapeHtml(solvedMark + label.slice(0, 34))}</option>`;
                })
                .join("")}
            </select>
          </div>
        </div>

        <div class="party-diagram" aria-label="당사자 법률관계 도식">${escapeHtml(battle.partyDiagram)}</div>
        <div class="case-facts">${escapeHtml(battle.facts)}</div>
        <p class="question-callout">쟁점 과제: ${escapeHtml(battle.question)}</p>

        ${renderStage("stage1", battle)}
        ${renderStage("stage2", battle)}
        ${renderStage("stage3", battle)}

        <div class="toolbar-row" style="margin-top:1.15rem;">
          ${
            !submitted
              ? `<button type="button" class="btn-primary btn-lg" id="btn-battle-submit" ${!allChosen ? "disabled" : ""}>
                  ⚖ 3단 논리 체인 판결 선고하기 ${!allChosen ? "(1~3단계를 모두 선택하세요)" : ""}
                </button>`
              : `<button type="button" class="btn-primary btn-lg" id="btn-battle-next-rand">🎲 다음 무작위 공방 사건으로 →</button>
                 <button type="button" class="btn-secondary" id="btn-battle-retry">다시 풀기</button>`
          }
        </div>

        ${
          submitted
            ? `
          <div class="verdict-panel ${hits === 3 ? "verdict-pass" : "verdict-fail"}" id="battle-verdict">
            <p class="verdict-headline">
              ${hits === 3 ? "완벽한 승소 논리입니다! (3/3 단계 모두 적중)" : `공방 채점: ${hits} / 3 단계 적중 — 빗나간 단계의 초록색 정논리를 대조하세요`}
            </p>
            <div><strong>법원 판결 해설:</strong> ${escapeHtml(battle.explanation)}</div>
            <div class="precedent-quote">
              <strong>대법원 판례 · 현행 법리 요지:</strong><br>${escapeHtml(battle.precedent)}
              <div style="margin-top:0.35rem;font-size:0.8rem;color:var(--ink-muted);">근거: ${escapeHtml(battle.songRef)}</div>
            </div>
            <div class="exam-dual-grid">
              <div class="exam-box">${escapeHtml(battle.exam1stTrap)}</div>
              <div class="exam-box">${escapeHtml(battle.exam2ndKeyword)}</div>
            </div>
            <div class="article-chips">
              <span style="font-size:0.78rem;font-weight:700;color:var(--ink-muted);">참조 조문 원문 열람:</span>
              ${(battle.articles || [])
                .map((aid) => `<button type="button" class="art-chip" data-open-art="${escapeHtml(aid)}">📜 민법 ${escapeHtml(aid)}</button>`)
                .join("")}
              ${(battle.principles || [])
                .map((pid) => `<button type="button" class="chip-btn" data-jump-prin="${escapeHtml(pid)}">🧠 법리모델 ${escapeHtml(pid)}</button>`)
                .join("")}
            </div>
          </div>
        `
            : ""
        }
      </div>
    `;

    bindEvents(battle);
  }

  function bindEvents(battle) {
    mount.querySelector("#btn-battle-random")?.addEventListener("click", pickRandom);
    mount.querySelector("#btn-battle-next-rand")?.addEventListener("click", pickRandom);
    mount.querySelector("#btn-battle-retry")?.addEventListener("click", () => {
      selections = { stage1: null, stage2: null, stage3: null };
      submitted = false;
      render();
    });

    mount.querySelector("#sel-battle-jump")?.addEventListener("change", (e) => {
      loadById(e.target.value);
    });

    mount.querySelectorAll("[data-stage]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (submitted) return;
        selections[btn.dataset.stage] = Number(btn.dataset.opt);
        render();
      });
    });

    mount.querySelector("#btn-battle-submit")?.addEventListener("click", () => {
      if (selections.stage1 === null || selections.stage2 === null || selections.stage3 === null) return;
      submitted = true;
      const hits =
        (selections.stage1 === battle.stage1.answer ? 1 : 0) +
        (selections.stage2 === battle.stage2.answer ? 1 : 0) +
        (selections.stage3 === battle.stage3.answer ? 1 : 0);
      store.recordAttempt({
        id: battle.id,
        type: "battle",
        correct: hits === 3,
        quality: hits === 3 ? 5 : hits === 2 ? 3 : 1,
      });
      render();
      mount.querySelector("#battle-verdict")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    mount.querySelectorAll("[data-open-art]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.dataset.openArt));
    });

    mount.querySelectorAll("[data-jump-prin]").forEach((btn) => {
      btn.addEventListener("click", () => jumpToPrinciple(btn.dataset.jumpPrin));
    });
  }

  return { render, loadById, pickRandom };
}
