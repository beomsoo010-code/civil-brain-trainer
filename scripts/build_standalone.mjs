#!/usr/bin/env node
/**
 * Builds standalone.html — a 100% self-contained zero-server offline file:// app
 * embedding CSS, all 6 JSON datasets (1,200 Civil Code articles + 200 items), and all ES modules.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "/home/antigravity/civil-brain-trainer";

const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "css/styles.css"), "utf8");

const dataPayload = {
  articles: JSON.parse(fs.readFileSync(path.join(ROOT, "data/articles.json"), "utf8")),
  principles: JSON.parse(fs.readFileSync(path.join(ROOT, "data/principles.json"), "utf8")),
  battles: JSON.parse(fs.readFileSync(path.join(ROOT, "data/battles.json"), "utf8")),
  reversals: JSON.parse(fs.readFileSync(path.join(ROOT, "data/reversals.json"), "utf8")),
  traps: JSON.parse(fs.readFileSync(path.join(ROOT, "data/traps.json"), "utf8")),
  feynman: JSON.parse(fs.readFileSync(path.join(ROOT, "data/feynman.json"), "utf8")),
};

const moduleOrder = [
  "js/core/math.js",
  "js/core/patchValidator.js",
  "js/core/store.js",
  "js/engines/omniDeck.js",
  "js/engines/battleArena.js",
  "js/engines/clueReversal.js",
  "js/engines/trapBlitz.js",
  "js/engines/feynmanLab.js",
  "js/engines/codexPatcher.js",
  "js/main.js",
];

let bundledJs = "(function(){\n'use strict';\n";
for (const rel of moduleOrder) {
  let code = fs.readFileSync(path.join(ROOT, rel), "utf8");
  // Strip ES module import lines & export keywords so everything shares the IIFE scope cleanly
  code = code.replace(/^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "");
  code = code.replace(/^\s*export\s+(async\s+function|function|class|const|let)\s+/gm, "$1 ");
  bundledJs += `\n/* === ${rel} === */\n` + code + "\n";
}
bundledJs += "\n})();\n";

// Escape </script> inside JSON or JS safely
const safeJson = JSON.stringify(dataPayload).replace(/<\/script/gi, "<\\/script");
const safeJs = bundledJs.replace(/<\/script/gi, "<\\/script");

let out = indexHtml;
// Remove manifest/icon links that may trigger file:// warnings
out = out.replace(/<!-- PWA_ASSETS_START -->[\s\S]*?<!-- PWA_ASSETS_END -->/, "");
out = out.replace(
  /<link rel="stylesheet" href="\.\/css\/styles\.css">/,
  () => `<style>\n${css}\n</style>`
);
out = out.replace(
  /<!-- STANDALONE_DATA_HOOK -->[\s\S]*?<script type="module" src="\.\/js\/main\.js"><\/script>/,
  () => `<script>window.__CIVIL_CORTEX_DATA__ = ${safeJson};</script>\n<script>\n${safeJs}\n</script>`
);

const outPath = path.join(ROOT, "standalone.html");
fs.writeFileSync(outPath, out, "utf8");
const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
console.log(`Built standalone.html (${sizeKb} KB)`);
