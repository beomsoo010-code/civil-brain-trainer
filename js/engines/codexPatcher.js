/**
 * Engine 6: 2026 현행 민법전(1,200조문) 초고속 오프라인 검색기 & 민집·부등·민소 확장팩 패처·백업
 */
import { validateExpansionPack, STARTER_TRIAD_PACK } from "../core/patchValidator.js";

const CODE_PARTS = ["ALL", "제1편 총칙", "제2편 물권", "제3편 채권", "제4편 친족", "제5편 상속"];

export function createCodexPatcherEngine({ mount, store, confirmModal, showToast, refreshAll }) {
  let query = "";
  let codePart = "ALL";
  let randomArtId = null;
  let patchDraft = "";
  let patchFeedback = null;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function matchArticles() {
    const all = store.data.articles || [];
    if (randomArtId && !query) {
      const hit = all.find((a) => a.id === randomArtId);
      if (hit) return { total: 1, list: [hit] };
    }
    const q = query.trim();
    const numOnly = q.replace(/\s+/g, "").replace(/^민법/, "");
    const filtered = all.filter((a) => {
      if (codePart !== "ALL" && !String(a.part || "").startsWith(codePart)) return false;
      if (!q) return true;
      if (/^\d+(?:의\d+)?$/.test(numOnly)) {
        const targetId = numOnly.includes("의")
          ? `제${numOnly.split("의")[0]}조의${numOnly.split("의")[1]}`
          : `제${numOnly}조`;
        return a.id === targetId || a.id.startsWith(`제${numOnly}조`);
      }
      const hay = `${a.id} ${a.title} ${a.text}`;
      return hay.includes(q);
    });
    return { total: filtered.length, list: filtered.slice(0, 40) };
  }

  function buildAiExpansionPrompt() {
    return `당신은 대법원 재판연구관 출신 법무사 수석 출제위원입니다.
CIVIL CORTEX 무순서 두뇌트레이닝 앱에 바로 붙여넣어 장착할 수 있는 JSON 확장팩을 아래 스키마에 맞춰 순수 JSON 코드블록 하나로 생성하세요.
- 대상 과목 코드(subject): "CIV"(민법 심화), "EXEC"(민사집행법 배당·보전 퍼즐), "REG"(부동산등기법 등기 가부), "PROC"(민사소송법 기판력·변론주의) 중 선택
- 미완성 플레이스홀더(TODO/작성 예정) 절대 금지, 현행 법률(2026.3.17. 시행 민법 포함) 및 대법원 판례 엄수

{
  "packMeta": {
    "id": "custom-pack-01",
    "title": "민사집행법·민법 배당&경매 실전 추론 확장팩 1호",
    "author": "Custom AI Pack"
  },
  "battles": [
    {
      "id": "B-CUSTOM-01",
      "subject": "EXEC",
      "part": "민사집행법",
      "difficulty": 4,
      "title": "사건 정식 제목",
      "blindTitle": "단원 힌트 없는 블라인드 사건 제목",
      "partyDiagram": "갑 ──매매──▶ 을 ──압류──▶ 병",
      "facts": "구체적 사실관계 서술",
      "question": "핵심 추론 질문",
      "stage1": { "prompt": "1단계 청구원인 질문", "options": ["정답선지", "오답1", "오답2", "오답3"], "answer": 0 },
      "stage2": { "prompt": "2단계 항변 질문", "options": ["오답1", "정답선지", "오답2", "오답3"], "answer": 1 },
      "stage3": { "prompt": "3단계 판결 결론 질문", "options": ["오답1", "오답2", "정답선지", "오답3"], "answer": 2 },
      "articles": ["제366조", "제214조"],
      "principles": ["P17"],
      "precedent": "대법원 판례 핵심 요지",
      "songRef": "근거 조문 및 기본서 출처",
      "explanation": "상세 판결 이유",
      "exam1stTrap": "🎯 1차 객관식 함정 요약",
      "exam2ndKeyword": "✍️ 2차 핵심 법리 키워드"
    }
  ],
  "traps": [
    {
      "id": "T-CUSTOM-01",
      "subject": "REG",
      "part": "부동산등기법",
      "difficulty": 3,
      "naiveIntuition": "일반인이 속기 쉬운 직관 함정 질문",
      "statement": "정오 판별 대상 법률·판례 명제",
      "answer": false,
      "verdictHeadline": "X — 3초 핵심 판정 결론",
      "explanation": "정확한 조문·판례 근거 설명",
      "articles": ["제186조"],
      "exam1stPoint": "1차 급소",
      "exam2ndPhrase": "2차 현출 어구"
    }
  ]
}`;
  }

  function renderArticleResults() {
    const { total, list } = matchArticles();
    if (list.length === 0) {
      return `<p class="section-desc">검색 조건에 일치하는 조문이 없습니다. 조문 번호(예: 108, 406, 1004의2, 1115)나 키워드(예: 유류분, 선의의 제삼자)를 입력해 보세요.</p>`;
    }
    return `
      <div style="font-size:0.78rem;color:var(--ink-muted);margin-bottom:0.45rem;">
        검색 결과 ${total}개 조항 ${total > 40 ? "(상위 40개 표시)" : ""} · 기준: 대한민국 민법 [시행 2026. 3. 17.] [법률 제21454호]
      </div>
      <div class="codex-results">
        ${list
          .map(
            (a) => `
          <article class="codex-article-item">
            <div class="codex-article-head">
              <strong>${escapeHtml(a.id)}${a.title ? `(${escapeHtml(a.title)})` : ""}</strong>
              <span class="stat-chip">${escapeHtml(a.part)} ${escapeHtml(a.chapter || "")}</span>
            </div>
            <div class="codex-article-body">${escapeHtml(a.text)}</div>
          </article>
        `
          )
          .join("")}
      </div>
    `;
  }

  function render() {
    const installed = store.state.installedPacks || [];
    const triadInstalled = installed.some((p) => p.packMeta.id === STARTER_TRIAD_PACK.packMeta.id);

    mount.innerHTML = `
      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">오프라인 내장 법전 · 법률 제21454호 (2026. 3. 17. 시행)</span>
            <h2 class="section-title">현행 민법 전 조문(${store.data.articles.length}개 조항) 초고속 검색기</h2>
            <p class="section-desc">문제 풀이 중 언제든 조문 번호(예: <code>108</code>, <code>1004의2</code>, <code>1115</code>)나 법리 어구를 치면 인터넷 없이도 즉시 원문을 대조합니다.</p>
          </div>
          <button type="button" class="btn-brass btn-sm" id="btn-codex-random">🎲 랜덤 조문 1개 뽑기</button>
        </div>

        <div class="toolbar-row" style="margin-bottom:0.65rem;">
          <input type="search" id="inp-codex-search" class="input-text" style="flex:1;min-width:210px;" placeholder="조문 번호(108, 406, 1115) 또는 검색어(유류분, 유치권, 대항하지 못한다)" value="${escapeHtml(query)}" aria-label="민법 조문 검색">
          ${query || randomArtId ? `<button type="button" class="btn-subtle" id="btn-codex-clear">초기화</button>` : ""}
        </div>

        <div class="filter-bar" style="margin-bottom:0.85rem;" role="group" aria-label="민법 편별 조문 필터">
          ${CODE_PARTS.map((cp) => {
            const lbl = cp === "ALL" ? "전 편(제1~1118조)" : cp;
            return `<button type="button" class="chip-btn ${codePart === cp ? "is-active" : ""}" data-code-part="${escapeHtml(cp)}">${escapeHtml(lbl)}</button>`;
          }).join("")}
        </div>

        <div id="codex-results-mount">${renderArticleResults()}</div>
      </div>

      <div class="surface-card">
        <div class="section-head">
          <div>
            <span class="section-kicker">2단계 확장 슬롯 (민사집행법 · 부동산등기법 · 민사소송법 · 민법 심화)</span>
            <h2 class="section-title">무코드 지식 확장팩 패처 & 스냅샷 롤백</h2>
            <p class="section-desc">민법 본체 위에 경매 배당 퍼즐(민사집행법), 등기 가부(부동산등기법), 기판력·변론주의 공방(민사소송법) 문제팩을 JSON 하나로 즉시 합체하거나 되돌릴 수 있습니다.</p>
          </div>
          <div class="toolbar-row">
            <button type="button" class="btn-brass btn-sm" id="btn-install-triad" ${triadInstalled ? "disabled" : ""}>
              ${triadInstalled ? "✓ 민사 삼총사 시범팩 장착됨" : "📦 민사 삼총사(민집·부등·민소) 시범팩 1클릭 장착"}
            </button>
            <button type="button" class="btn-subtle btn-sm" id="btn-copy-ai-prompt">📋 AI 확장팩 생성 프롬프트 복사</button>
          </div>
        </div>

        ${
          installed.length > 0
            ? `
          <div class="table-scroll" style="margin-bottom:0.9rem;">
            <table class="clean-table">
              <thead>
                <tr><th>장착된 확장팩</th><th>ID</th><th>관리</th></tr>
              </thead>
              <tbody>
                ${installed
                  .map(
                    (p) => `
                  <tr>
                    <td><strong>${escapeHtml(p.packMeta.title)}</strong></td>
                    <td><code>${escapeHtml(p.packMeta.id)}</code></td>
                    <td><button type="button" class="btn-subtle btn-sm" data-remove-pack="${escapeHtml(p.packMeta.id)}">제거(롤백)</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>`
            : ""
        }

        <label for="txt-patch-json" class="stage-label">JSON 확장팩 직접 붙여넣기 검증·병합</label>
        <textarea id="txt-patch-json" class="input-textarea" placeholder='{"packMeta":{"id":"my-pack-1","title":"민사집행 배당 10선"},"battles":[...],"traps":[...]}'>${escapeHtml(patchDraft)}</textarea>
        <div class="toolbar-row" style="margin-top:0.55rem;">
          <button type="button" class="btn-primary" id="btn-apply-patch">검증 후 확장팩 장착</button>
          <label class="btn-secondary" style="cursor:pointer;">
            📂 JSON 파일 불러오기
            <input type="file" id="file-patch-json" accept="application/json,.json" hidden>
          </label>
        </div>

        ${
          patchFeedback
            ? `<div class="verdict-panel ${patchFeedback.ok ? "verdict-pass" : "verdict-fail"}">
                <p class="verdict-headline">${escapeHtml(patchFeedback.headline)}</p>
                ${patchFeedback.details ? `<div>${escapeHtml(patchFeedback.details)}</div>` : ""}
              </div>`
            : ""
        }
      </div>

      <div class="surface-card">
        <span class="section-kicker">로컬 영구 보관 & 기기 간 이동</span>
        <h2 class="section-title">훈련 기록·간격반복(SM-2) 백업 및 초기화</h2>
        <p class="section-desc">외부 서버로 데이터를 일절 전송하지 않는 100% 브라우저 로컬 구조입니다. 스마트폰·PC 간 기록을 옮길 때 JSON 백업을 활용하세요.</p>
        <div class="toolbar-row" style="margin-top:0.8rem;">
          <button type="button" class="btn-secondary" id="btn-export-backup">💾 훈련 기록 JSON 다운로드</button>
          <label class="btn-secondary" style="cursor:pointer;">
            📥 백업 JSON 복원
            <input type="file" id="file-import-backup" accept="application/json,.json" hidden>
          </label>
          <button type="button" class="btn-subtle" id="btn-reset-progress">풀이 기록 초기화</button>
        </div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const searchInp = mount.querySelector("#inp-codex-search");
    searchInp?.addEventListener("input", () => {
      query = searchInp.value;
      randomArtId = null;
      const resMount = mount.querySelector("#codex-results-mount");
      if (resMount) resMount.innerHTML = renderArticleResults();
    });

    mount.querySelector("#btn-codex-clear")?.addEventListener("click", () => {
      query = "";
      randomArtId = null;
      render();
    });

    mount.querySelector("#btn-codex-random")?.addEventListener("click", () => {
      const pool = store.data.articles.filter((a) => a.text && !a.text.startsWith("삭제"));
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) {
        query = "";
        codePart = "ALL";
        randomArtId = picked.id;
        render();
      }
    });

    mount.querySelectorAll("[data-code-part]").forEach((btn) => {
      btn.addEventListener("click", () => {
        codePart = btn.dataset.codePart;
        randomArtId = null;
        render();
      });
    });

    mount.querySelector("#btn-install-triad")?.addEventListener("click", () => {
      store.installExpansionPack(STARTER_TRIAD_PACK);
      patchFeedback = {
        ok: true,
        headline: "민사 삼총사(민사집행·부동산등기·민사소송) 시범 확장팩 장착 완료!",
        details: "이제 랜덤 덱에서 과목 필터(민사집행법·부동산등기법·민사소송법)를 선택하거나 전체 무순서 셔플로 함께 훈련할 수 있습니다.",
      };
      refreshAll();
    });

    mount.querySelectorAll("[data-remove-pack]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pid = btn.dataset.removePack;
        const ok = await confirmModal("확장팩 제거(롤백)", `확장팩(${pid})을 제거하고 기본 민법 데이터셋 상태로 되돌릴까요?`);
        if (ok) {
          store.removeExpansionPack(pid);
          patchFeedback = null;
          showToast(`확장팩(${pid})이 롤백되었습니다.`);
          refreshAll();
        }
      });
    });

    mount.querySelector("#btn-copy-ai-prompt")?.addEventListener("click", async () => {
      const promptTxt = buildAiExpansionPrompt();
      try {
        await navigator.clipboard.writeText(promptTxt);
        showToast("AI 확장팩 생성 프롬프트가 클립보드에 복사되었습니다!");
      } catch {
        patchDraft = promptTxt;
        render();
        showToast("아래 입력창에 AI 확장팩 생성 프롬프트를 출력했습니다.");
      }
    });

    const patchTxtEl = mount.querySelector("#txt-patch-json");
    patchTxtEl?.addEventListener("input", () => {
      patchDraft = patchTxtEl.value;
    });

    mount.querySelector("#btn-apply-patch")?.addEventListener("click", () => {
      patchDraft = patchTxtEl?.value || "";
      try {
        const parsed = JSON.parse(patchDraft);
        const check = validateExpansionPack(parsed);
        if (!check.ok) {
          patchFeedback = { ok: false, headline: "확장팩 스키마 검증 실패", details: check.errors.join(" / ") };
        } else {
          store.installExpansionPack(parsed);
          patchDraft = "";
          patchFeedback = {
            ok: true,
            headline: `확장팩 [${parsed.packMeta.title}] 검증 통과 및 즉시 병합 완료!`,
            details: `추가 항목: ${ JSON.stringify(check.counts) }`,
          };
          refreshAll();
          return;
        }
      } catch (err) {
        patchFeedback = { ok: false, headline: "JSON 파싱 오류", details: err.message };
      }
      render();
    });

    mount.querySelector("#file-patch-json")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      patchDraft = await file.text();
      render();
    });

    mount.querySelector("#btn-export-backup")?.addEventListener("click", () => {
      const blob = new Blob([store.exportBackupJson()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `civil-cortex-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("훈련 기록 JSON 백업 파일을 다운로드했습니다.");
    });

    mount.querySelector("#file-import-backup")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const raw = await file.text();
        store.importBackupJson(raw);
        showToast("백업 기록이 성공적으로 복원되었습니다.");
        refreshAll();
      } catch (err) {
        showToast(`복원 실패: ${err.message}`);
      }
    });

    mount.querySelector("#btn-reset-progress")?.addEventListener("click", async () => {
      const ok = await confirmModal(
        "훈련 기록 초기화",
        "풀이 이력과 SM-2 복습 큐를 초기화할까요? (장착된 확장팩은 그대로 보존됩니다.)"
      );
      if (ok) {
        store.resetProgress();
        showToast("풀이 기록이 초기화되었습니다.");
        refreshAll();
      }
    });
  }

  return { render };
}
