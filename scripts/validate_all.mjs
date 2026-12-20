#!/usr/bin/env node
/**
 * Comprehensive SSOT, Legal Reference, Math, and Security Unit Test Suite for CIVIL CORTEX.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  bayesUpdate,
  computeBayesTrajectory,
  computeBrierScore,
  diagnoseReversalRun,
  sm2Schedule,
  scoreFeynmanAttempt,
} from "../js/core/math.js";
import {
  findDangerousKey,
  validateExpansionPack,
  STARTER_TRIAD_PACK,
} from "../js/core/patchValidator.js";

const ROOT = "/home/antigravity/civil-brain-trainer";
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

const articles = readJson("data/articles.json");
const principles = readJson("data/principles.json");
const battles = readJson("data/battles.json");
const reversals = readJson("data/reversals.json");
const traps = readJson("data/traps.json");
const feynman = readJson("data/feynman.json");

assert.ok(articles.length >= 1190, `Expected >=1190 articles, got ${articles.length}`);
assert.equal(principles.length, 45);
assert.equal(battles.length, 36);
assert.equal(reversals.length, 20);
assert.equal(traps.length, 75);
assert.equal(feynman.length, 24);

// Check 2026 amended Civil Code articles exist verbatim
const artMap = new Map(articles.map((a) => [a.id, a]));
assert.ok(artMap.get("제1004조의2")?.text.includes("6개월"), "제1004조의2 6개월 기간 누락");
assert.ok(artMap.get("제1115조")?.text.includes("가액의 지급"), "제1115조 2026 가액지급 개정 누락");
assert.ok(artMap.get("제1008조")?.text.includes("특별히 부양"), "제1008조 2026 단서 신설 누락");

const pSet = new Set(principles.map((p) => p.id));
const forbidden = /(TODO|FIXME|TBD|lorem\s+ipsum|작성\s*예정|추가\s*예정)/i;

for (const [name, arr] of [
  ["principles", principles],
  ["battles", battles],
  ["reversals", reversals],
  ["traps", traps],
  ["feynman", feynman],
]) {
  assert.ok(!forbidden.test(JSON.stringify(arr)), `Forbidden placeholder in ${name}`);
  const ids = new Set();
  for (const it of arr) {
    assert.ok(!ids.has(it.id), `Duplicate id ${it.id} in ${name}`);
    ids.add(it.id);
    for (const aid of it.articles || []) {
      assert.ok(artMap.has(aid), `${name}:${it.id} references unknown article ${aid}`);
    }
    for (const pid of [...(it.principles || []), ...(it.links || [])]) {
      assert.ok(pSet.has(pid), `${name}:${it.id} references unknown principle ${pid}`);
    }
  }
}

// Math & Bayesian unit tests
const pAfterNoise = bayesUpdate(0.42, 0.5, 0.5);
assert.ok(Math.abs(pAfterNoise - 0.42) < 1e-6, "LR=1 noise clue must preserve prior");
const pAfterStrong = bayesUpdate(0.5, 0.9, 0.1);
assert.ok(Math.abs(pAfterStrong - 0.9) < 1e-6, "LR=9 from 0.5 prior must yield 0.9");
assert.equal(computeBrierScore(0.8, true), 0.04);

const sampleRev = reversals[0];
const traj = computeBayesTrajectory(sampleRev.prior, sampleRev.clues);
assert.equal(traj.length, 5);
const noisyDiag = diagnoseReversalRun([0.35, 0.65, 0.85, 0.85, 0.9], sampleRev);
assert.ok(noisyDiag.flags.some((f) => f.includes("노이즈 과잉반응")), "Must flag noise overreaction");

// SM-2 unit tests
const c1 = sm2Schedule(null, 5, 1000);
assert.equal(c1.reps, 1);
assert.equal(c1.intervalDays, 1);
const c2 = sm2Schedule(c1, 4, 2000);
assert.equal(c2.reps, 2);
assert.equal(c2.intervalDays, 3);
const cFail = sm2Schedule(c2, 1, 3000);
assert.equal(cFail.reps, 0);
assert.equal(cFail.dueAt, 3000);

// Feynman anti-copy-paste & keyword rubric unit tests
const fy0 = feynman[0];
const copyRes = scoreFeynmanAttempt(
  {
    premise: fy0.doctrineText.slice(0, 45),
    criterion: fy0.doctrineText.slice(45, 95),
    conclusion: fy0.doctrineText.slice(95, 145),
  },
  fy0
);
assert.equal(copyRes.ok, false, "Verbatim copy must be rejected");

const goodRes = scoreFeynmanAttempt(
  {
    premise: "강행법규 위반 계약을 한 당사자가 나중에 불리해지자 스스로 계약 무효를 주장하는 사안이다.",
    criterion: "이를 신의칙 금반언으로 막으면 법이 금지한 불법 효과가 실현되어 강행법규의 입법 취지가 무너진다.",
    conclusion: "따라서 특별한 사정이 없는 한 위반자 스스로의 무효 주장은 신의칙에 반하지 않아 허용된다.",
  },
  fy0
);
assert.equal(goodRes.ok, true);
assert.ok(goodRes.score >= 85, `Expected high score, got ${goodRes.score}`);

// Expansion pack validator & security guard unit tests
const starterCheck = validateExpansionPack(STARTER_TRIAD_PACK);
assert.equal(starterCheck.ok, true, `STARTER_TRIAD_PACK failed: ${starterCheck.errors.join(", ")}`);

const polluted = JSON.parse('{"packMeta":{"id":"x","title":"y"},"__proto__":{"polluted":true},"traps":[]}');
assert.ok(findDangerousKey(polluted), "Must detect __proto__ key");
assert.equal(validateExpansionPack(polluted).ok, false);

const totalSsot =
  articles.length +
  principles.length +
  battles.length +
  reversals.length +
  traps.length +
  feynman.length;
console.log(`ALL CHECKS PASSED (${totalSsot} SSOT entries + Core Math + SM-2 + Security Validator verified)`);
