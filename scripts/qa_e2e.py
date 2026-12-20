#!/usr/bin/env python3
"""
End-to-End Playwright Browser Verification across:
  1) HTTP PWA mode (Desktop + Mobile iPhone 390x844)
  2) Offline file://standalone.html mode
  3) Print HTML layout verification (CIVIL_CORTEX_PRINT.html)
Asserts 0 console errors and 0 page errors across all 6 engines.
"""
import functools
import http.server
import os
import socketserver
import threading
from playwright.sync_api import sync_playwright

ROOT = "/home/antigravity/civil-brain-trainer"

class QuietHandler(http.server.SimpleHTTPRequestHandler):
  def log_message(self, fmt, *args):
    pass

def start_server():
  handler = functools.partial(QuietHandler, directory=ROOT)
  httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
  port = httpd.server_address[1]
  t = threading.Thread(target=httpd.serve_forever, daemon=True)
  t.start()
  return httpd, port

def run_full_flow(page, url, label):
  console_errors = []
  page_errors = []
  page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
  page.on("pageerror", lambda err: page_errors.append(str(err)))

  page.goto(url, wait_until="networkidle")
  assert "CIVIL CORTEX" in page.title(), f"{label}: title mismatch"

  # 1. Omni Deck: run 5-round sprint start & 1 answer
  page.click("#btn-omni-sprint")
  page.wait_for_selector("#sprint-arena")
  if page.locator("[data-sprint-ox]").count() > 0:
    page.locator("[data-sprint-ox]").first.click()
  else:
    page.locator("[data-sprint-opt]").first.click()
  assert page.locator("#btn-sprint-next").is_visible(), f"{label}: sprint verdict did not appear"
  page.click("#btn-sprint-close")

  # 2. Tab 2: 3-Stage Courtroom Battle + Civil Code Popover
  page.click("#tab-battle")
  page.wait_for_selector('[data-stage="stage1"]')
  page.locator('[data-stage="stage1"][data-opt="0"]').click()
  page.locator('[data-stage="stage2"][data-opt="0"]').click()
  page.locator('[data-stage="stage3"][data-opt="0"]').click()
  page.click("#btn-battle-submit")
  page.wait_for_selector("#battle-verdict")

  # Open verbatim 2026 Civil Code article popover
  page.locator("#battle-verdict [data-open-art]").first.click()
  pop_title = page.locator("#article-popover-title").inner_text()
  assert "제" in pop_title and "조" in pop_title, f"{label}: statute popover title invalid: {pop_title}"
  page.click("#btn-close-article-popover")

  # 3. Tab 3: 4-Clue Bayesian Reversal
  page.click("#tab-reversal")
  for _ in range(5):
    page.wait_for_selector("#btn-rev-commit")
    page.click("#btn-rev-commit")
  page.wait_for_selector("#rev-verdict")
  assert "Brier" in page.locator("#rev-verdict").inner_text(), f"{label}: Brier score missing"

  # 4. Tab 4: Intuition vs Precedent Trap Blitz
  page.click("#tab-blitz")
  page.wait_for_selector("#btn-ox-true")
  page.click("#btn-ox-true")
  page.wait_for_selector("#blitz-verdict")

  # 5. Tab 5: Feynman 3-Line Deconstruction & 45 Principles Network
  page.click("#tab-feynman")
  page.fill("#fy-premise", "강행법규를 위반해 계약을 체결한 당사자가 나중에 불리해지자 스스로 무효를 주장하는 상황이다.")
  page.fill("#fy-criterion", "이를 신의칙 위반으로 막으면 강행법규가 배제하려는 효과가 실현되어 입법 취지가 몰각된다.")
  page.fill("#fy-conclusion", "따라서 특별한 사정이 없는 한 강행법규 위반자 스스로의 무효 주장은 허용된다.")
  page.click("#btn-fy-grade")
  page.wait_for_selector("#fy-result")
  page.click("#btn-sub-principles")
  assert "P01" in page.locator("#panel-feynman").inner_text(), f"{label}: principles network failed"

  # 6. Tab 6: 2026 Civil Code Instant Search + Triad Expansion Pack Install + Theme Toggle
  page.click("#tab-codex")
  page.fill("#inp-codex-search", "1115")
  res_txt = page.locator("#codex-results-mount").inner_text()
  assert "가액의 지급" in res_txt, f"{label}: 2026 Article 1115 search failed"

  page.click("#btn-install-triad")
  assert "해결" in page.locator("#header-stat-badge").inner_text()

  # Toggle dark/light theme & mobile viewport check
  page.click("#btn-theme-toggle")
  page.set_viewport_size({"width": 390, "height": 844})
  page.locator('[data-dock-tab="deck"]').click()
  assert page.locator('[data-filter-subj="EXEC"]').is_visible(), f"{label}: EXEC expansion filter not visible"

  assert len(console_errors) == 0, f"{label} console errors: {console_errors}"
  assert len(page_errors) == 0, f"{label} page errors: {page_errors}"
  print(f"[PASS] {label} — 0 console errors, 0 page errors")

def main():
  httpd, port = start_server()
  try:
    with sync_playwright() as p:
      browser = p.chromium.launch(headless=True)

      ctx1 = browser.new_context(viewport={"width": 1280, "height": 900})
      run_full_flow(ctx1.new_page(), f"http://127.0.0.1:{port}/index.html", "HTTP PWA Mode")
      ctx1.close()

      ctx2 = browser.new_context(viewport={"width": 1280, "height": 900})
      run_full_flow(ctx2.new_page(), f"file://{ROOT}/standalone.html", "Offline file://standalone.html Mode")
      ctx2.close()

      # Print HTML sanity check
      ctx3 = browser.new_context()
      pg3 = ctx3.new_page()
      c_errs, p_errs = [], []
      pg3.on("console", lambda m: c_errs.append(m.text) if m.type == "error" else None)
      pg3.on("pageerror", lambda e: p_errs.append(str(e)))
      pg3.goto(f"file://{ROOT}/CIVIL_CORTEX_PRINT.html", wait_until="load")
      h2_cnt = pg3.locator("h2").count()
      assert h2_cnt == 7, f"Expected 7 book sections in CIVIL_CORTEX_PRINT.html, got {h2_cnt}"
      assert not c_errs and not p_errs, f"Print HTML errors: {c_errs} {p_errs}"
      print(f"[PASS] CIVIL_CORTEX_PRINT.html — {h2_cnt} sections, 0 errors")
      ctx3.close()
      browser.close()
  finally:
    httpd.shutdown()

  print("ALL E2E BROWSER VERIFICATIONS PASSED!")

if __name__ == "__main__":
  main()
