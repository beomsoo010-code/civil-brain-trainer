/**
 * Engine 1 (Landing): 오믹스 랜덤 실전 덱 (Zero-Order Interleaved Deck & 5-Round Sprint)
 */

const PARTS = ["ALL", "민법총칙", "물권법", "채권총론", "채권각론", "친족·상속", "교차복합"];
const SUBJECTS = [
  { code: "ALL", label: "전 과목 통합" },
  { code: "CIV", label: "민법" },
  { code: "EXEC", label: "민사집행법" },
  { code: "REG", label: "부동산등기법" },
  { code: "PROC", label: "민사소송법" },
];

export function createOmniDeckEngine({ mount, store, navigateToItem, openArticle, showToast }) {
  let sprintState = null; // { queue: [...], idx: 0, score: 0, answered: false, userChoice: null }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildOmniPool(preferUnsolved = true) {
    const pool = [
      ...store.filterPool(store.data.battles).map((x) => ({ type: "battle", item: x })),
      ...store.filterPool(store.data.reversals).map((x) => ({ type: "reversal", item: x })),
      ...store.filterPool(store.data.traps).map((x) => ({ type: "blitz", item: x })),
      ...store.filterPool(store.data.feynman).map((x) => ({ type: "feynman", item: x })),
    ];
    if (pool.length === 0) return [];
    if (!preferUnsolved) return pool;
    const unsolved = pool.filter((p) => !store.state.solved[p.item.id]);
    return unsolved.length > 0 ? unsolved : pool;
  }

  function pickRandomAndJump(forceTab = null) {
    let pool = buildOmniPool(true);
    if (forceTab) {
      pool = pool.filter((p) => p.type === forceTab);
      if (pool.length === 0) {
        pool = buildOmniPool(false).filter((p) => p.type === forceTab);
      }
    }
    if (pool.length === 0) {
      showToast("현재 필터에 해당하는 문제가 없습니다. 영역 필터를 '전체 무순서'로 초기화합니다.");
      store.setFilter({ subject: "ALL", part: "ALL" });
      return;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    navigateToItem(chosen.type, chosen.item.id);
  }

  function startFiveRoundSprint() {
    // Mix traps & battle stage-3 quick verdicts for an exhilarating 5-question rapid interleaved workout!
    const traps = store.filterPool(store.data.traps).map((t) => ({ kind: "trap", item: t }));
    const battles = store.filterPool(store.data.battles).map((b) => ({ kind: "battleQuick", item: b }));
    const combined = [...traps, ...battles];
    if (combined.length < 3) {
      showToast("필터 조건의 문항이 부족해 전체 범위로 5연속 스프린트를 시작합니다.");
      store.setFilter({ subject: "ALL", part: "ALL" });
      return startFiveRoundSprint();
    }
    // Fisher-Yates shuffle
    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }
    sprintState = {
      queue: combined.slice(0, 5),
      idx: 0,
      score: 0,
      answered: false,
      lastCorrect: false,
    };
    render();
  }

  function renderSprintCard() {
    if (!sprintState) return "";
    if (sprintState.idx >= sprintState.queue.length) {
      const total = sprintState.queue.length;
      const pct = Math.round((sprintState.score / total) * 100);
      return `
        <div class="surface-card" id="sprint-arena">
          <span class="section-kicker">5연속 교차 스프린트 완주</span>
          <h2 class="section-title">최종 타격 성적: ${sprintState.score} / ${total} (${pct}%)</h2>
          <p class="section-desc">총칙·물권·채권·가족을 순서 없이 넘나들며 전두엽 인출 회로를 가동했습니다. 틀린 문항은 자동으로 간격반복(SM-2) 큐에 등록되었습니다.</p>
          <div class="toolbar-row" style="margin-top:0.9rem;">
            <button type="button" class="btn-primary" id="btn-sprint-restart">⚡ 새 5연속 스프린트</button>
            <button type="button" class="btn-secondary" id="btn-sprint-close">덱으로 돌아가기</button>
          </div>
        </div>
      `;
    }

    const cur = sprintState.queue[sprintState.idx];
    const stepNum = sprintState.idx + 1;
    const blind = store.state.filters.blindMode;

    if (cur.kind === "trap") {
      const t = cur.item;
      return `
        <div class="surface-card" id="sprint-arena">
          <div class="section-head">
            <div>
              <span class="section-kicker">⚡ 교차 스프린트 ${stepNum} / ${sprintState.queue.length} · ${blind && !sprintState.answered ? "영역 블라인드" : escapeHtml(t.part)}</span>
              <h2 class="section-title">상식 vs 판례 즉각 판정</h2>
            </div>
            <button type="button" class="btn-subtle btn-sm" id="btn-sprint-close">스프린트 종료</button>
          </div>
          <div class="intuition-bubble">💭 직관 유혹: ${escapeHtml(t.naiveIntuition)}</div>
          <div class="case-facts">${escapeHtml(t.statement)}</div>
          <div class="ox-grid">
            <button type="button" class="ox-btn" data-sprint-ox="true" ${sprintState.answered ? "disabled" : ""}>⭕ O (맞다)</button>
            <button type="button" class="ox-btn" data-sprint-ox="false" ${sprintState.answered ? "disabled" : ""}>❌ X (틀리다)</button>
          </div>
          ${
            sprintState.answered
              ? `
            <div class="verdict-panel ${sprintState.lastCorrect ? "verdict-pass" : "verdict-fail"}">
              <p class="verdict-headline">${sprintState.lastCorrect ? "정확한 판정입니다!" : "함정에 걸렸습니다!"} — ${escapeHtml(t.verdictHeadline)}</p>
              <div>${escapeHtml(t.explanation)}</div>
              <div class="article-chips">
                ${(t.articles || []).map((a) => `<button type="button" class="art-chip" data-open-art="${escapeHtml(a)}">📜 ${escapeHtml(a)}</button>`).join("")}
              </div>
              <div>
                <button type="button" class="btn-primary" id="btn-sprint-next">${stepNum === sprintState.queue.length ? "결과 보기 →" : "다음 라운드 →"}</button>
              </div>
            </div>`
              : ""
          }
        </div>
      `;
    }

    const b = cur.item;
    const st = b.stage3;
    return `
      <div class="surface-card" id="sprint-arena">
        <div class="section-head">
          <div>
            <span class="section-kicker">⚡ 교차 스프린트 ${stepNum} / ${sprintState.queue.length} · ${blind && !sprintState.answered ? "영역 블라인드" : escapeHtml(b.part)}</span>
            <h2 class="section-title">${escapeHtml(blind && !sprintState.answered ? b.blindTitle : b.title)}</h2>
          </div>
          <button type="button" class="btn-subtle btn-sm" id="btn-sprint-close">스프린트 종료</button>
        </div>
        <div class="case-facts">${escapeHtml(b.facts)}</div>
        <p class="question-callout">${escapeHtml(st.prompt)}</p>
        <div class="option-stack">
          ${st.options
            .map((opt, oi) => {
              let cls = "option-btn";
              if (sprintState.answered) {
                if (oi === st.answer) cls += " is-correct";
                else if (oi === sprintState.userChoice) cls += " is-wrong";
              }
              return `<button type="button" class="${cls}" data-sprint-opt="${oi}" ${sprintState.answered ? "disabled" : ""}>
                <span class="option-num">${oi + 1}.</span>
                <span>${escapeHtml(opt)}</span>
              </button>`;
            })
            .join("")}
        </div>
        ${
          sprintState.answered
            ? `
          <div class="verdict-panel ${sprintState.lastCorrect ? "verdict-pass" : "verdict-fail"}">
            <p class="verdict-headline">${sprintState.lastCorrect ? "판결 적중!" : "법리 재점검 필요"}</p>
            <div>${escapeHtml(b.explanation)}</div>
            <div class="article-chips">
              ${(b.articles || []).map((a) => `<button type="button" class="art-chip" data-open-art="${escapeHtml(a)}">📜 ${escapeHtml(a)}</button>`).join("")}
              <button type="button" class="btn-subtle btn-sm" data-jump-battle="${escapeHtml(b.id)}">3단 전체 공방으로 열기 ↗</button>
            </div>
            <div>
              <button type="button" class="btn-primary" id="btn-sprint-next">${stepNum === sprintState.queue.length ? "결과 보기 →" : "다음 라운드 →"}</button>
            </div>
          </div>`
            : ""
        }
      </div>
    `;
  }

  function render() {
    const stats = store.getSummaryStats();
    const dueCards = store.getDueCards().slice(0, 6);
    const { part, subject, blindMode } = store.state.filters;
    const hasExtraSubjects = store.state.installedPacks.length > 0;

    mount.innerHTML = `
      ${sprintState ? renderSprintCard() : ""}

      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">목차·순서 잠금 ZERO · 교차 인출(Interleaving) 엔진</span>
            <h2 class="section-title">무순서 민법 두뇌 풀가동 덱</h2>
            <p class="section-desc">단원 제목 힌트를 가리고 총칙·물권·채권·친족상속(2026 개정 포함)을 무작위로 섞어 추론할 때 전두엽 작업기억과 실전 판별력이 극대화됩니다.</p>
          </div>
          <button type="button" class="chip-btn ${blindMode ? "is-active" : ""}" id="btn-toggle-blind" aria-pressed="${blindMode}">
            ${blindMode ? "🙈 단원 블라인드 ON" : "👁 단원 표시 중"}
          </button>
        </div>

        <div class="launchpad-grid">
          <div class="hero-action-box">
            <div>
              <strong style="font-size:1.03rem;display:block;margin-bottom:0.25rem;">지금 바로 뇌 회로 깨우기</strong>
              <span style="font-size:0.85rem;color:var(--ink-secondary);">아직 안 푼 문제 중 무작위 1문제를 뽑거나, 3분 컷 5연속 교차 타격으로 워밍업하세요.</span>
            </div>
            <div class="toolbar-row">
              <button type="button" class="btn-primary btn-lg" id="btn-omni-random">🎲 랜덤 1문제 즉시 뽑기</button>
              <button type="button" class="btn-brass btn-lg" id="btn-omni-sprint">⚡ 5연속 교차 스프린트</button>
            </div>
          </div>

          <div class="quick-mode-list">
            <button type="button" class="mode-tile" data-random-mode="battle">
              <strong>⚖ 3단 법정 공방</strong>
              <span>청구원인·항변·재항변 (${store.data.battles.length}선)</span>
            </button>
            <button type="button" class="mode-tile" data-random-mode="reversal">
              <strong>🔍 단서 반전 추론</strong>
              <span>4단계 확률·노이즈 판별 (${store.data.reversals.length}세트)</span>
            </button>
            <button type="button" class="mode-tile" data-random-mode="blitz">
              <strong>⚡ 상식 vs 판례</strong>
              <span>15초 직관 함정 격파 (${store.data.traps.length}문항)</span>
            </button>
            <button type="button" class="mode-tile" data-random-mode="feynman">
              <strong>✍ 3줄 법리 해체</strong>
              <span>파인만·레드팀 (${store.data.feynman.length}선 + 모델 ${store.data.principles.length})</span>
            </button>
          </div>
        </div>

        <div style="margin-top:1rem;padding-top:0.95rem;border-top:1px solid var(--border-hairline);">
          <span style="font-size:0.78rem;font-weight:700;color:var(--ink-muted);display:block;margin-bottom:0.45rem;">출제 범위 필터 (원할 때만 골라 풀기 · 기본은 전체 무순서 셔플)</span>
          <div class="filter-bar" role="group" aria-label="민법 편별 필터">
            ${PARTS.map((p) => {
              const label = p === "ALL" ? "전체 무순서 셔플" : p;
              const active = part === p;
              return `<button type="button" class="chip-btn ${active ? "is-active" : ""}" data-filter-part="${escapeHtml(p)}" aria-pressed="${active}">${escapeHtml(label)}</button>`;
            }).join("")}
          </div>
          ${
            hasExtraSubjects
              ? `<div class="filter-bar" style="margin-top:0.45rem;" role="group" aria-label="확장 과목 필터">
                  ${SUBJECTS.map((s) => {
                    const active = subject === s.code;
                    return `<button type="button" class="chip-btn ${active ? "is-active" : ""}" data-filter-subj="${s.code}" aria-pressed="${active}">${escapeHtml(s.label)}</button>`;
                  }).join("")}
                </div>`
              : ""
          }
        </div>
      </div>

      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">간격반복(SM-2) & 메타인지 약점 추적</span>
            <h2 class="section-title">오늘의 복습 대기 · 고위험 오개념 큐</h2>
          </div>
          <div class="toolbar-row">
            <span class="stat-chip">복습 도래 ${stats.dueCount}건</span>
            <span class="stat-chip">확신 오답 ${stats.highRiskCount}건</span>
            ${stats.avgBrier !== null ? `<span class="stat-chip">평균 Brier ${stats.avgBrier}</span>` : ""}
          </div>
        </div>
        ${
          dueCards.length === 0
            ? `<p class="section-desc" style="margin:0;">현재 밀린 약점 복습 카드가 없습니다. 위에서 <strong>🎲 랜덤 1문제 즉시 뽑기</strong>나 <strong>⚡ 5연속 교차 스프린트</strong>를 돌리면 틀리거나 헷갈린 법리가 이곳에 자동 스케줄링됩니다.</p>`
            : `<div class="table-scroll">
                <table class="clean-table">
                  <thead>
                    <tr>
                      <th>유형</th>
                      <th>쟁점 코드</th>
                      <th>상태</th>
                      <th>바로 가기</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${dueCards
                      .map((c) => {
                        const isHighRisk = Boolean(store.state.highRiskTraps[c.id]);
                        const typeLabel =
                          c.type === "battle"
                            ? "법정 공방"
                            : c.type === "reversal"
                            ? "단서 반전"
                            : c.type === "blitz"
                            ? "함정 블리츠"
                            : "3줄 해체";
                        return `<tr>
                          <td>${typeLabel}</td>
                          <td><strong>${escapeHtml(c.id)}</strong></td>
                          <td>${isHighRisk ? "🔥 확신 오답(고위험)" : `반복 ${c.reps}회 · 재인출 필요`}</td>
                          <td><button type="button" class="btn-subtle btn-sm" data-review-jump="${escapeHtml(c.type)}:${escapeHtml(c.id)}">복습 격파 ↗</button></td>
                        </tr>`;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    mount.querySelector("#btn-omni-random")?.addEventListener("click", () => pickRandomAndJump(null));
    mount.querySelector("#btn-omni-sprint")?.addEventListener("click", startFiveRoundSprint);
    mount.querySelector("#btn-toggle-blind")?.addEventListener("click", () => {
      store.setFilter({ blindMode: !store.state.filters.blindMode });
      render();
    });

    mount.querySelectorAll("[data-random-mode]").forEach((btn) => {
      btn.addEventListener("click", () => pickRandomAndJump(btn.dataset.randomMode));
    });

    mount.querySelectorAll("[data-filter-part]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setFilter({ part: btn.dataset.filterPart });
        render();
      });
    });

    mount.querySelectorAll("[data-filter-subj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setFilter({ subject: btn.dataset.filterSubj });
        render();
      });
    });

    mount.querySelectorAll("[data-review-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [type, id] = btn.dataset.reviewJump.split(":");
        navigateToItem(type, id);
      });
    });

    mount.querySelectorAll("[data-open-art]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.dataset.openArt));
    });

    mount.querySelectorAll("[data-jump-battle]").forEach((btn) => {
      btn.addEventListener("click", () => navigateToItem("battle", btn.dataset.jumpBattle));
    });

    // Sprint interactions
    mount.querySelector("#btn-sprint-close")?.addEventListener("click", () => {
      sprintState = null;
      render();
    });
    mount.querySelector("#btn-sprint-restart")?.addEventListener("click", startFiveRoundSprint);
    mount.querySelector("#btn-sprint-next")?.addEventListener("click", () => {
      if (!sprintState) return;
      sprintState.idx += 1;
      sprintState.answered = false;
      sprintState.userChoice = null;
      render();
    });

    mount.querySelectorAll("[data-sprint-ox]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!sprintState || sprintState.answered) return;
        const cur = sprintState.queue[sprintState.idx];
        const choice = btn.dataset.sprintOx === "true";
        const ok = choice === cur.item.answer;
        sprintState.answered = true;
        sprintState.lastCorrect = ok;
        if (ok) sprintState.score += 1;
        store.recordAttempt({ id: cur.item.id, type: "blitz", correct: ok, quality: ok ? 4 : 1 });
        render();
      });
    });

    mount.querySelectorAll("[data-sprint-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!sprintState || sprintState.answered) return;
        const cur = sprintState.queue[sprintState.idx];
        const oi = Number(btn.dataset.sprintOpt);
        const ok = oi === cur.item.stage3.answer;
        sprintState.answered = true;
        sprintState.userChoice = oi;
        sprintState.lastCorrect = ok;
        if (ok) sprintState.score += 1;
        store.recordAttempt({ id: cur.item.id, type: "battle", correct: ok, quality: ok ? 4 : 1 });
        render();
      });
    });
  }

  return { render };
}
