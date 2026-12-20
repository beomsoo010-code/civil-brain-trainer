/**
 * Live JSON Expansion Pack Validator for CIVIL CORTEX.
 * Supports:
 *   - CIV  (민법 추가 문제팩)
 *   - EXEC (민사집행법: 배당·말소기준권리·보전처분 퍼즐 확장팩)
 *   - REG  (부동산등기법: 등기 가부·순위 추론 확장팩)
 *   - PROC (민사소송법: 기판력·변론주의·당사자적격 공방 확장팩)
 */

const VALID_SUBJECTS = new Set(["CIV", "EXEC", "REG", "PROC"]);
const FORBIDDEN_RE = /(TODO|FIXME|TBD|lorem\s+ipsum|작성\s*예정|추가\s*예정)/i;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function findDangerousKey(node, path = "root") {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const hit = findDangerousKey(node[i], `${path}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }
  for (const k of Object.keys(node)) {
    if (DANGEROUS_KEYS.has(k)) return `${path}.${k}`;
    const hit = findDangerousKey(node[k], `${path}.${k}`);
    if (hit) return hit;
  }
  return null;
}

export function validateExpansionPack(pack) {
  const errors = [];
  if (!pack || typeof pack !== "object" || Array.isArray(pack)) {
    return { ok: false, errors: ["최상위 JSON은 객체({})여야 합니다."], counts: null };
  }

  const danger = findDangerousKey(pack);
  if (danger) {
    return { ok: false, errors: [`보안 차단: 허용되지 않는 키 감지 (${danger})`], counts: null };
  }

  if (FORBIDDEN_RE.test(JSON.stringify(pack))) {
    errors.push("패치 내 미완성 플레이스홀더(TODO/TBD/작성 예정 등)가 포함되어 있습니다.");
  }

  const meta = pack.packMeta;
  if (!meta || typeof meta !== "object" || typeof meta.id !== "string" || typeof meta.title !== "string") {
    errors.push("packMeta.id 및 packMeta.title 문자열이 필요합니다.");
  }

  const keys = ["battles", "reversals", "traps", "feynman", "principles", "articles"];
  const counts = {};
  let total = 0;
  for (const k of keys) {
    if (pack[k] !== undefined) {
      if (!Array.isArray(pack[k])) {
        errors.push(`${k} 필드는 배열([])이어야 합니다.`);
      } else {
        counts[k] = pack[k].length;
        total += pack[k].length;
      }
    }
  }
  if (total === 0) {
    errors.push("battles, reversals, traps, feynman, principles, articles 중 최소 1개 항목이 필요합니다.");
  }

  (pack.battles || []).forEach((b, i) => {
    if (!b?.id || !b?.title || !b?.facts || !b?.explanation) errors.push(`battles[${i}]: id/title/facts/explanation 필수`);
    if (b?.subject && !VALID_SUBJECTS.has(b.subject)) errors.push(`battles[${i}].subject: 허용 과목 코드(CIV/EXEC/REG/PROC) 아님`);
    for (const st of ["stage1", "stage2", "stage3"]) {
      if (!Array.isArray(b?.[st]?.options) || b[st].options.length !== 4 || ![0, 1, 2, 3].includes(b[st].answer)) {
        errors.push(`battles[${i}].${st}: 4지선다 options 및 0..3 answer 필수`);
      }
    }
  });

  (pack.reversals || []).forEach((r, i) => {
    if (!r?.id || !r?.title || !r?.hypothesis || typeof r?.prior !== "number" || typeof r?.finalOutcome !== "boolean") {
      errors.push(`reversals[${i}]: id/title/hypothesis/prior/finalOutcome 필수`);
    }
    if (r?.subject && !VALID_SUBJECTS.has(r.subject)) errors.push(`reversals[${i}].subject: 허용 과목 코드 아님`);
    if (!Array.isArray(r?.clues) || r.clues.length < 2) {
      errors.push(`reversals[${i}].clues: 최소 2개 이상의 단서 배열 필수`);
    }
  });

  (pack.traps || []).forEach((t, i) => {
    if (!t?.id || !t?.statement || typeof t?.answer !== "boolean" || !t?.verdictHeadline) {
      errors.push(`traps[${i}]: id/statement/answer(boolean)/verdictHeadline 필수`);
    }
    if (t?.subject && !VALID_SUBJECTS.has(t.subject)) errors.push(`traps[${i}].subject: 허용 과목 코드 아님`);
  });

  (pack.feynman || []).forEach((f, i) => {
    if (!f?.id || !f?.title || !f?.doctrineText || !Array.isArray(f?.mustKeywords) || !Array.isArray(f?.redTeam)) {
      errors.push(`feynman[${i}]: id/title/doctrineText/mustKeywords/redTeam 필수`);
    }
  });

  return { ok: errors.length === 0, errors, counts };
}

/**
 * Built-in verified starter expansion pack demonstrating 2nd-stage Civil Execution / Registration / Procedure integration.
 */
export const STARTER_TRIAD_PACK = {
  packMeta: {
    id: "triad-starter-v1",
    title: "민사 삼총사(민사집행·부동산등기·민사소송) 시범 확장팩 v1.0",
    author: "CIVIL CORTEX Expansion Slot"
  },
  battles: [
    {
      id: "B-EXEC-01",
      subject: "EXEC",
      part: "민사집행법",
      difficulty: 4,
      title: "[민집+민법 융합] 최선순위 전세권자의 배당요구 유무에 따른 말소기준권리 전환과 후순위 임차인 운명",
      blindTitle: "확장 사건 #E01 — 1순위 전세권자가 경매에서 배당요구를 했을 때 그 뒤 전입한 세입자는 쫓겨날까?",
      partyDiagram: "1순위 을(전세권 2억 · 경매 배당요구 함!) → 2순위 병(주임법 대항력 임차인 1억) → 3순위 정(근저당 1.5억 · 경매신청)",
      facts: "갑 소유 아파트에 ① 2023. 2. 1. 을 명의 전세권(2억 원) 설정등기, ② 2023. 5. 1. 병이 임차보증금 1억 원에 인도·전입신고 완료(확정일자 없음), ③ 2023. 8. 1. 정 명의 근저당권(1.5억 원)이 순차 설정되었다. 정이 임의경매를 신청하자 최선순위 전세권자 을이 배당요구 종기 내에 적법하게 배당요구를 하였고 매각대금은 2억 5,000만 원에 낙찰되었다. 임차인 병이 낙찰자에게 대항력을 주장하며 인도를 거절한다.",
      question: "최선순위 전세권자의 배당요구가 말소기준권리와 후순위 대항력 임차인에게 미치는 효과를 추론하라.",
      stage1: {
        prompt: "1단계 [말소기준권리 판정] 최선순위 전세권자 을이 배당요구를 하지 않았을 때와 배당요구를 했을 때 을 전세권의 운명은?",
        options: [
          "최선순위 전세권은 원칙적으로 매수인이 인수하나, 전세권자 을이 스스로 배당요구를 하면 매각으로 소멸한다(민사집행법 제91조 제4항 단서).",
          "전세권은 용익물권이므로 배당요구를 해도 절대 소멸하지 않고 낙찰자가 인수한다.",
          "3순위 근저당권자가 경매를 신청했으므로 을의 배당요구 유무와 무관하게 당연 소멸한다.",
          "전세권자는 경매신청권만 있고 배당요구권은 없다."
        ],
        answer: 0
      },
      stage2: {
        prompt: "2단계 [임차인 병의 대항력 심사] 1순위 전세권이 배당요구로 소멸할 때 2순위 임차인 병의 대항력은 유지되는가?",
        options: [
          "1순위 전세권이 배당요구로 매각 소멸하더라도 '최선순위 전세권'은 후순위 권리들을 동반 말소시키는 말소기준권리가 되지 않으므로, 말소기준권리는 여전히 '3순위 정 근저당권'이어서 그보다 앞선 2순위 병의 대항력은 소멸하지 않고 낙찰자에게 인수된다!",
          "1순위 전세권이 소멸하는 순간 말소기준권리가 1순위로 올라가 2순위 병의 임차권도 함께 소멸한다.",
          "병에게 확정일자가 없으므로 대항력도 처음부터 인정되지 않는다.",
          "병이 배당요구를 하지 않았으므로 임차권이 당연 소멸한다."
        ],
        answer: 0
      },
      stage3: {
        prompt: "3단계 [최종 결론] 대법원 판례에 따른 배당 및 인도 청구 결론은?",
        options: [
          "매각대금에서 1순위 전세권자 을이 2억 원, 3순위 근저당권자 정이 잔여 5,000만 원을 배당받고 두 권리는 소멸하지만, 말소기준권리(3순위 근저당)보다 선순위인 2순위 임차인 병의 대항력은 유지되어 낙찰자가 보증금 1억 원을 인수해야 하므로 인도청구는 기각된다!",
          "을·병·정 모든 권리가 소멸하고 병은 0원을 배당받으며 즉시 퇴거해야 한다.",
          "병이 을보다 먼저 1억 원을 배당받는다.",
          "낙찰자는 매각허가취소 신청조차 할 수 없다."
        ],
        answer: 0
      },
      articles: ["제303조", "제318조", "제618조"],
      principles: ["P18", "P35"],
      precedent: "대법원은 최선순위 전세권자가 배당요구를 하여 그 전세권이 매각으로 소멸하더라도 그보다 후순위이나 첫 저당권(말소기준권리)보다는 선순위인 대항력 갖춘 주택임차인의 대항력은 소멸하지 않고 매수인에게 인수된다고 판시한다.",
      songRef: "민사집행법 제91조 제4항 단서 및 송덕수 『신민법강의』 전세권·주택임대차 대항력 교차",
      explanation: "경매 함정의 제왕! 최선순위 전세권은 배당요구 시 '자기 자신만' 배당받고 소멸할 뿐 후순위 임차인을 지워버리는 말소기준권리(저당·근저당·압류·가압류·담보가등기·강제경매기입등기 전세권)가 아니다(단, 최선순위 전세권자가 배당요구가 아니라 직접 '전세권 임의경매'를 신청한 경우에만 건물 전체 경매 시 말소기준권리가 됨!).",
      exam1stTrap: "🎯 최선순위 전세권: '배당요구'만 한 경우 = 자기만 소멸(2순위 임차인 대항력 유지·인수!) vs 직접 '임의경매 신청'한 경우 = 말소기준권리 작동!",
      exam2ndKeyword: "✍️ 민사집행법 제91조 제4항 단서 전세권 배당요구 소멸과 말소기준권리 판단"
    }
  ],
  traps: [
    {
      id: "T-REG-01",
      subject: "REG",
      part: "부동산등기법",
      difficulty: 3,
      naiveIntuition: "부동산 일부(방 1칸)에도 전세권 설정등기가 되니까 부동산 일부에 대한 '소유권이전등기'나 '저당권설정등기'도 도면만 첨부하면 되겠지?",
      statement: "[부동산등기법] 1필지 토지의 특정 일부분이나 1동 건물의 특정 일부분에 대해서는 용익물권(지상권·지역권·전세권) 설정등기는 가능하나, 분할등기 없이는 소유권이전등기나 저당권설정등기를 할 수 없다.",
      answer: true,
      verdictHeadline: "O — 부동산 '일부'에는 용익물권·임차권 등기만 가능하고 소유권·저당권(지분은 가능하나 특정 일부는 불가!) 설정은 절대 불가다!",
      explanation: "일물일권주의 및 부동산등기법 원칙상 부동산 특정 일부에는 용익권만 성립하고 소유권 일부 이전이나 저당권 설정은 분필·구분등기 전에는 허용되지 않는다(공유지분 위의 저당권 설정은 O, 특정 물리적 일부 위의 저당권은 X!).",
      articles: ["제185조", "제186조"],
      exam1stPoint: "특정 일부: 용익물권(O) vs 저당권·소유권이전(X) / 공유지분: 저당권·소유권이전(O) vs 용익물권(X) — 완벽 대칭!",
      exam2ndPhrase: "일물일권주의와 부동산 일부 vs 공유지분의 등기 적격 대칭"
    },
    {
      id: "T-PROC-01",
      subject: "PROC",
      part: "민사소송법",
      difficulty: 4,
      naiveIntuition: "소유권이전등기 말소소송에서 패소 확정된 원고가 똑같은 피고를 상대로 '진정명의회복을 원인으로 한 소유권이전등기' 소송을 다시 내면 청구 형식이 다르니까 기판력에 안 걸리겠지?",
      statement: "[민사소송법] 말소등기청구소송에서 패소 확정판결을 받은 후 동일 피고를 상대로 실질적으로 동일한 목적인 '진정명의회복을 원인으로 한 소유권이전등기청구소송'을 제기하는 경우 전소 확정판결의 기판력이 미친다.",
      answer: true,
      verdictHeadline: "O — 대법원 전원합의체! 말소등기청구권과 진정명의회복 이전등기청구권은 목적과 실질이 동일하여 소송물이 실질적으로 같으므로 전소 기판력이 그대로 미친다!",
      explanation: "대법원(2001. 9. 20. 선고 99다37894 전원합의체)은 두 청구가 소유권에 기한 방해배제로서 법적 근거와 목적이 동일하므로 전소 패소 기판력이 후소에 미쳐 모순 판단을 할 수 없다고 판시한다.",
      articles: ["제186조", "제214조"],
      exam1stPoint: "말소등기청구 ↔ 진정명의회복 이전등기청구 = 실질적 동일 소송물(전소 기판력 O, 전합)!",
      exam2ndPhrase: "진정명의회복 소유권이전등기청구와 말소등기청구의 기판력 동일성(전원합의체)"
    }
  ]
};
