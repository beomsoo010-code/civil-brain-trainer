#!/usr/bin/env python3
"""
Builds CIVIL_CORTEX_PRINT.html, CIVIL_BRAIN_TRAINING_COMPLETE.pdf (A4 Edition),
and CIVIL_BRAIN_TRAINING_MOBILE.pdf (Smartphone Large-Type Edition) via Headless Chrome.
"""
import html
import json
import os
import random
import subprocess

ROOT = "/home/antigravity/civil-brain-trainer"
DATA = os.path.join(ROOT, "data")

articles = {a["id"]: a for a in json.load(open(os.path.join(DATA, "articles.json"), encoding="utf-8"))}
principles = json.load(open(os.path.join(DATA, "principles.json"), encoding="utf-8"))
battles = json.load(open(os.path.join(DATA, "battles.json"), encoding="utf-8"))
reversals = json.load(open(os.path.join(DATA, "reversals.json"), encoding="utf-8"))
traps = json.load(open(os.path.join(DATA, "traps.json"), encoding="utf-8"))
feynman = json.load(open(os.path.join(DATA, "feynman.json"), encoding="utf-8"))

def esc(s):
  return html.escape(str(s or ""))

# Deterministic interleaved shuffle order for the "Random Omnibus Workout" experience in the book!
rng_b = random.Random("civil-cortex-book-battles")
shuffled_battles = list(battles)
rng_b.shuffle(shuffled_battles)

rng_r = random.Random("civil-cortex-book-reversals")
shuffled_reversals = list(reversals)
rng_r.shuffle(shuffled_reversals)

rng_t = random.Random("civil-cortex-book-traps")
shuffled_traps = list(traps)
rng_t.shuffle(shuffled_traps)

# Collect all referenced Civil Code articles for Appendix
ref_art_ids = set()
for ds in (principles, battles, reversals, traps, feynman):
  for it in ds:
    for aid in it.get("articles", []):
      if aid in articles:
        ref_art_ids.add(aid)

def art_num_sort_key(aid):
  import re
  m = re.match(r"제(\d+)조(?:의(\d+))?", aid)
  if not m:
    return (9999, 0)
  return (int(m.group(1)), int(m.group(2) or 0))

sorted_ref_arts = [articles[k] for k in sorted(ref_art_ids, key=art_num_sort_key)]

def build_book_html(mobile_mode=False):
  page_css = (
    "@page { size: 108mm 192mm; margin: 10mm 8mm 12mm 8mm; }"
    if mobile_mode
    else "@page { size: A4; margin: 18mm 16mm 20mm 16mm; }"
  )
  base_font = "11.2pt" if mobile_mode else "10.2pt"

  parts_html = []

  # Cover Page
  parts_html.append(f"""
  <section class="cover-page">
    <div class="cover-frame">
      <div class="cover-kicker">ZERO-ORDER INTERLEAVED LEGAL COGNITION OS</div>
      <h1 class="cover-title">CIVIL CORTEX<br><span>송덕수 민법 기반 무순서 두뇌트레이닝 전집</span></h1>
      <p class="cover-sub">목차·단원 힌트를 지우고 총칙·물권·채권·친족상속(2026. 3. 17. 시행 개정 민법 반영)을 무작위 교차 추론으로 격파하는 실전 리걸마인드 훈련 북</p>
      <div class="cover-meta-box">
        <div><strong>법령 기준</strong> · 대한민국 민법 [시행 2026. 3. 17.] [법률 제21454호]</div>
        <div><strong>법리 기준</strong> · 송덕수 『신민법강의』 전 편 &amp; 대법원 전원합의체·리딩 판례</div>
        <div><strong>수록 구성</strong> · 3단 법정 공방 36선 · 단서 반전 20세트(80단서) · 상식 vs 판례 블리츠 75문항 · 파인만 3줄 해체 &amp; 레드팀 24선 · 45대 민법 사고모델 · 핵심 참조 조문록 ({len(sorted_ref_arts)}개 조문)</div>
        <div><strong>에디션</strong> · {"스마트폰 모바일 큰글씨 에디션 (Mobile Portrait Edition)" if mobile_mode else "출판급 A4 마스터 완전판 (Complete A4 Edition)"}</div>
      </div>
    </div>
  </section>
  """)

  # TOC & How to Use
  parts_html.append(f"""
  <section class="chapter-sec">
    <h2>사용 안내 및 무순서 교차 훈련(Interleaving) 원리</h2>
    <p>1장부터 순서대로 읽는 기본서 학습(Blocked Practice)에서는 뇌가 ‘지금은 통정허위표시 단원이니까 정답도 제108조 제2항’이라고 단원 제목에 기대어 추론을 생략하는 착각된 유창성(Illusion of Competence)이 발생합니다. 반대로 <strong>본 전집의 제1부~제3부는 의도적으로 단원 순서를 완전히 해체·셔플하여 배치</strong>했습니다.</p>
    <ul>
      <li><strong>아무 페이지나 펼쳐도 됩니다:</strong> 번호 순서대로 풀 필요 없이 손이 가는 페이지 어디서든 하루 3~5문항만 추론해도 전두엽 작업기억과 청구권 탐색 회로가 즉각 활성화됩니다.</li>
      <li><strong>스포일러 방지 편집:</strong> 각 사건의 상단은 단원명을 숨긴 <em>블라인드 사건</em>과 공방 선택지로 구성되어 있고, 정답과 송덕수 기본서·판례 해설은 하단 <strong>[판결 및 법리 해설]</strong> 박스에 분리되어 있습니다. 종이나 손으로 해설 박스를 가리고 먼저 결론을 내린 뒤 대조하십시오.</li>
    </ul>
    <div class="toc-box">
      <h3>전집 구성 목차</h3>
      <ol>
        <li><strong>제1부. 무순서 3단 법정 공방 도장 (36선 · 오믹스 셔플 배치)</strong> — 청구원인 · 항변 · 재항변 조립</li>
        <li><strong>제2부. 단서 추가형 승소 반전 추론 (20세트 · 80단서)</strong> — 요건사실 신호 vs 법률 노이즈 판별</li>
        <li><strong>제3부. 내 상식 vs 대법원 판례 함정 블리츠 (75문항 · 무순서 배치)</strong> — 직관 오개념 즉시 교정</li>
        <li><strong>제4부. 파인만 3줄 법리 해체 &amp; 원고·피고 3합 레드팀 공방 (24선)</strong></li>
        <li><strong>제5부. 45대 민법 핵심 사고모델 총람 (P01~P45)</strong></li>
        <li><strong>부록. 수록 쟁점 참조 현행 민법 조문 원문록 ({len(sorted_ref_arts)}개 조항 · 2026. 3. 17. 시행)</strong></li>
      </ol>
    </div>
  </section>
  """)

  # Part 1: 36 Shuffled Courtroom Battles
  b_cards = []
  for idx, b in enumerate(shuffled_battles, 1):
    s1_opts = "".join(f"<li>({i+1}) {esc(o)}</li>" for i, o in enumerate(b["stage1"]["options"]))
    s2_opts = "".join(f"<li>({i+1}) {esc(o)}</li>" for i, o in enumerate(b["stage2"]["options"]))
    s3_opts = "".join(f"<li>({i+1}) {esc(o)}</li>" for i, o in enumerate(b["stage3"]["options"]))
    b_cards.append(f"""
    <article class="item-card page-break-item">
      <div class="item-kicker">무순서 공방 #{idx:02d} (코드: {esc(b['id'])} · 난이도 ★{b['difficulty']})</div>
      <h3 class="item-title">{esc(b['blindTitle'])}</h3>
      <pre class="diagram-box">{esc(b['partyDiagram'])}</pre>
      <div class="facts-box">{esc(b['facts'])}</div>
      <p class="q-line"><strong>추론 과제:</strong> {esc(b['question'])}</p>
      <div class="stages-box">
        <div><strong>{esc(b['stage1']['prompt'])}</strong><ul class="opt-list">{s1_opts}</ul></div>
        <div><strong>{esc(b['stage2']['prompt'])}</strong><ul class="opt-list">{s2_opts}</ul></div>
        <div><strong>{esc(b['stage3']['prompt'])}</strong><ul class="opt-list">{s3_opts}</ul></div>
      </div>
      <div class="answer-box">
        <div class="ans-head">⚖ [판결 정답] 1단계 ({b['stage1']['answer']+1})번 · 2단계 ({b['stage2']['answer']+1})번 · 3단계 ({b['stage3']['answer']+1})번 | 출처 영역: {esc(b['part'])} ({esc(b['title'])})</div>
        <p>{esc(b['explanation'])}</p>
        <p class="prec-line"><strong>판례·근거:</strong> {esc(b['precedent'])} <em>({esc(b['songRef'])} · 참조: {', '.join(b['articles'])})</em></p>
        <div class="dual-tip">{esc(b['exam1stTrap'])}<br>{esc(b['exam2ndKeyword'])}</div>
      </div>
    </article>
    """)
  parts_html.append(f"<section class='chapter-sec'><h2>제1부. 무순서 3단 법정 공방 도장 (36선)</h2>{''.join(b_cards)}</section>")

  # Part 2: 20 Bayesian Clue Reversals
  r_cards = []
  for idx, r in enumerate(shuffled_reversals, 1):
    clues_q = "".join(f"<li>{esc(c['text'])}</li>" for c in r["clues"])
    clues_a = "".join(
      f"<li><strong>단서 {ci+1} [{'노이즈 LR=1.0' if c['isNoise'] else ('요건신호 LR=' + format(c['pEH']/c['pEnH'], '.2f'))}]:</strong> {esc(c['legalNote'])}</li>"
      for ci, c in enumerate(r["clues"])
    )
    r_cards.append(f"""
    <article class="item-card page-break-item">
      <div class="item-kicker">단서 반전 #{idx:02d} (코드: {esc(r['id'])})</div>
      <h3 class="item-title">{esc(r['blindTitle'])}</h3>
      <div class="facts-box"><strong>[기본 사실]</strong> {esc(r['baseFacts'])}</div>
      <p class="q-line"><strong>판정 가설:</strong> “{esc(r['hypothesis'])}”</p>
      <ol class="clue-ol">{clues_q}</ol>
      <div class="answer-box">
        <div class="ans-head">🔍 [최종 판결] 가설 {'인용 (원고 승소 · O)' if r['finalOutcome'] else '기각/배척 (원고 패소 · X)'} | 영역: {esc(r['part'])} ({esc(r['title'])})</div>
        <ul class="opt-list">{clues_a}</ul>
        <p><strong>종합 결론:</strong> {esc(r['resolution'])} <em>({esc(r['songRef'])} · {', '.join(r['articles'])})</em></p>
      </div>
    </article>
    """)
  parts_html.append(f"<section class='chapter-sec'><h2>제2부. 단서 추가형 승소 반전 추론 (20세트 · 80단서)</h2>{''.join(r_cards)}</section>")

  # Part 3: 75 Shuffled Blitz Traps (Problem block followed by clean answer block per item, compact layout)
  t_cards = []
  for idx, t in enumerate(shuffled_traps, 1):
    t_cards.append(f"""
    <article class="trap-card">
      <div class="item-kicker">함정 블리츠 #{idx:02d} ({esc(t['id'])}) · 💭 직관 유혹: “{esc(t['naiveIntuition'])}”</div>
      <p class="trap-stmt"><strong>[O / X 판정]</strong> {esc(t['statement'])}</p>
      <div class="trap-ans">
        <strong>정답: {'O' if t['answer'] else 'X'}</strong> ({esc(t['part'])} · {', '.join(t['articles'])}) — {esc(t['verdictHeadline'])}<br>
        <span>{esc(t['explanation'])} | 🎯 {esc(t['exam1stPoint'])} | ✍️ {esc(t['exam2ndPhrase'])}</span>
      </div>
    </article>
    """)
  parts_html.append(f"<section class='chapter-sec'><h2>제3부. 내 상식 vs 대법원 판례 함정 블리츠 (75문항 · 무순서 셔플)</h2>{''.join(t_cards)}</section>")

  # Part 4: 24 Feynman 3-Line Deconstructions & Red-Team
  f_cards = []
  for f in feynman:
    rts = "".join(
      f"<li><strong>공격 {i+1}:</strong> {esc(rt['attack'])}<br><strong>방어 {i+1}:</strong> {esc(rt['defense'])}</li>"
      for i, rt in enumerate(f["redTeam"])
    )
    f_cards.append(f"""
    <article class="item-card">
      <div class="item-kicker">{esc(f['id'])} · {esc(f['part'])} · 참조: {', '.join(f['articles'])}</div>
      <h3 class="item-title">{esc(f['title'])}</h3>
      <div class="facts-box">{esc(f['doctrineText'])}</div>
      <div class="answer-box">
        <div class="ans-head">✍ 파인만 3줄 법리 압축 &amp; 일상 비유</div>
        <p><strong>① [전제]</strong> {esc(f['threeLineModel']['premise'])}<br>
           <strong>② [기준]</strong> {esc(f['threeLineModel']['criterion'])}<br>
           <strong>③ [결론]</strong> {esc(f['threeLineModel']['conclusion'])}</p>
        <p><strong>💡 일상 비유:</strong> {esc(f['everydayAnalogy'])}</p>
        <ul class="opt-list">{rts}</ul>
        <p class="dual-tip"><strong>셀프 체크:</strong> {esc(f['selfCheck'])}</p>
      </div>
    </article>
    """)
  parts_html.append(f"<section class='chapter-sec'><h2>제4부. 파인만 3줄 법리 해체 &amp; 3합 레드팀 공방 (24선)</h2>{''.join(f_cards)}</section>")

  # Part 5: 45 Core Legal Cognitive Principles
  p_cards = []
  for p in principles:
    p_cards.append(f"""
    <article class="trap-card">
      <div class="item-kicker">{esc(p['id'])} · {esc(p['part'])} · 조문: {', '.join(p['articles'])} · 연결모델: {', '.join(p['links'])}</div>
      <h3 class="item-title" style="margin:0.15rem 0 0.35rem;">{esc(p['name'])}</h3>
      <p style="margin:0.2rem 0;"><strong>핵심 법리:</strong> {esc(p['coreRule'])}</p>
      <p style="margin:0.2rem 0;"><strong>발동 조건:</strong> {esc(p['whenToInvoke'])}</p>
      <p style="margin:0.2rem 0;color:#7c2d12;"><strong>흔한 착각:</strong> {esc(p['commonFallacy'])}</p>
      <p style="margin:0.2rem 0;font-size:0.9em;color:#334155;"><strong>기준 사례:</strong> {esc(p['caseAnchor'])}</p>
    </article>
    """)
  parts_html.append(f"<section class='chapter-sec'><h2>제5부. 45대 민법 핵심 사고모델 총람 (P01~P45)</h2>{''.join(p_cards)}</section>")

  # Appendix: Verbatim 2026 Civil Code Referenced Articles
  a_cards = []
  for a in sorted_ref_arts:
    title_str = f"({a['title']})" if a.get("title") else ""
    a_cards.append(f"""
    <div class="art-entry">
      <strong>{esc(a['id'])}{esc(title_str)}</strong> <span class="art-part">[{esc(a['part'])}]</span>
      <div class="art-body">{esc(a['text'])}</div>
    </div>
    """)
  parts_html.append(f"<section class='chapter-sec'><h2>부록. 핵심 참조 현행 민법 조문 원문록 (2026. 3. 17. 시행 법률 제21454호)</h2>{''.join(a_cards)}</section>")

  return f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>CIVIL CORTEX — 송덕수 민법 기반 무순서 두뇌트레이닝 전집</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;600;700&family=Noto+Serif+KR:wght@500;700&display=swap" rel="stylesheet">
  <style>
    {page_css}
    body {{
      font-family: "Noto Sans KR", sans-serif;
      font-size: {base_font};
      line-height: 1.62;
      color: #161d29;
      margin: 0;
      padding: 0;
    }}
    .cover-page {{
      page-break-after: always;
      padding: 12mm 4mm;
    }}
    .cover-frame {{
      border: 2px solid #183d6e;
      padding: 14mm 10mm;
      border-radius: 8px;
      background: #faf8f3;
    }}
    .cover-kicker {{
      font-size: 0.8em;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #8d550e;
      margin-bottom: 0.6rem;
    }}
    .cover-title {{
      font-family: "Noto Serif KR", serif;
      font-size: 2.1em;
      line-height: 1.25;
      margin: 0 0 0.8rem;
      color: #14253e;
    }}
    .cover-title span {{
      display: block;
      font-size: 0.58em;
      margin-top: 0.35rem;
      color: #1f2937;
    }}
    .cover-sub {{
      font-size: 0.98em;
      color: #374151;
      margin-bottom: 1.4rem;
    }}
    .cover-meta-box {{
      border-top: 1px solid #cbd5e1;
      padding-top: 0.9rem;
      font-size: 0.88em;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }}
    .chapter-sec {{
      page-break-before: always;
    }}
    h2 {{
      font-family: "Noto Serif KR", serif;
      font-size: 1.42em;
      color: #14253e;
      border-bottom: 2px solid #183d6e;
      padding-bottom: 0.3rem;
      margin-top: 0;
    }}
    .toc-box {{
      background: #f8f6f0;
      border: 1px solid #d6d0c2;
      border-radius: 6px;
      padding: 0.8rem 1rem;
      margin-top: 0.9rem;
    }}
    .item-card {{
      border: 1px solid #d4cec0;
      border-radius: 7px;
      padding: 0.8rem 0.95rem;
      margin-bottom: 0.95rem;
      background: #ffffff;
    }}
    .page-break-item {{
      break-inside: avoid-page;
    }}
    .item-kicker {{
      font-size: 0.78em;
      font-weight: 700;
      color: #8d550e;
    }}
    .item-title {{
      font-size: 1.08em;
      margin: 0.2rem 0 0.5rem;
      color: #111827;
    }}
    .diagram-box {{
      font-family: monospace;
      font-size: 0.84em;
      background: #f7f5ef;
      border: 1px solid #e2dccf;
      padding: 0.5rem 0.65rem;
      border-radius: 4px;
      white-space: pre-wrap;
      margin: 0.4rem 0;
    }}
    .facts-box {{
      font-family: "Noto Serif KR", serif;
      font-size: 0.94em;
      background: #fbfaf7;
      border-left: 3px solid #183d6e;
      padding: 0.55rem 0.75rem;
      margin: 0.45rem 0;
    }}
    .q-line {{
      margin: 0.45rem 0;
      font-size: 0.94em;
    }}
    .stages-box {{
      font-size: 0.88em;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }}
    .opt-list, .clue-ol {{
      margin: 0.2rem 0 0.4rem;
      padding-left: 1.25rem;
    }}
    .opt-list li, .clue-ol li {{
      margin-bottom: 0.16rem;
    }}
    .answer-box {{
      margin-top: 0.6rem;
      padding: 0.6rem 0.75rem;
      background: #f3f6fa;
      border: 1px dashed #94a3b8;
      border-radius: 5px;
      font-size: 0.88em;
    }}
    .ans-head {{
      font-weight: 700;
      color: #183d6e;
      margin-bottom: 0.3rem;
    }}
    .prec-line {{
      font-size: 0.94em;
      color: #334155;
      margin: 0.3rem 0;
    }}
    .dual-tip {{
      background: #fffbeb;
      border: 1px solid #fde68a;
      padding: 0.4rem 0.55rem;
      border-radius: 4px;
      font-size: 0.92em;
    }}
    .trap-card {{
      border-bottom: 1px solid #dcd6c8;
      padding: 0.55rem 0;
      break-inside: avoid;
    }}
    .trap-stmt {{
      font-family: "Noto Serif KR", serif;
      margin: 0.25rem 0;
      font-size: 0.96em;
    }}
    .trap-ans {{
      background: #f6f8fa;
      padding: 0.42rem 0.6rem;
      border-radius: 4px;
      font-size: 0.86em;
    }}
    .art-entry {{
      border-bottom: 1px solid #e5e7eb;
      padding: 0.42rem 0;
      break-inside: avoid;
      font-size: 0.88em;
    }}
    .art-part {{
      font-size: 0.84em;
      color: #64748b;
    }}
    .art-body {{
      font-family: "Noto Serif KR", serif;
      white-space: pre-line;
      margin-top: 0.15rem;
    }}
  </style>
</head>
<body>
  {''.join(parts_html)}
</body>
</html>
"""

a4_html_path = os.path.join(ROOT, "CIVIL_CORTEX_PRINT.html")
mob_html_path = "/tmp/civil_cortex_mobile_print.html"
with open(a4_html_path, "w", encoding="utf-8") as f:
  f.write(build_book_html(mobile_mode=False))
with open(mob_html_path, "w", encoding="utf-8") as f:
  f.write(build_book_html(mobile_mode=True))

a4_pdf = os.path.join(ROOT, "CIVIL_BRAIN_TRAINING_COMPLETE.pdf")
mob_pdf = os.path.join(ROOT, "CIVIL_BRAIN_TRAINING_MOBILE.pdf")

for src_html, dst_pdf in [(a4_html_path, a4_pdf), (mob_html_path, mob_pdf)]:
  subprocess.check_call([
    "google-chrome",
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--no-pdf-header-footer",
    f"--print-to-pdf={dst_pdf}",
    f"file://{src_html}",
  ])
  import pymupdf
  doc = pymupdf.open(dst_pdf)
  sz_mb = os.path.getsize(dst_pdf) / (1024 * 1024)
  print(f"Built {os.path.basename(dst_pdf)}: {len(doc)} pages ({sz_mb:.2f} MB)")
