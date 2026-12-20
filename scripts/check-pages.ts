// Self-check for the landing page data: run with `npm run check:pages`.
import assert from "node:assert/strict";
import { PAGES } from "../src/lib/pages.ts";
import { TRUST_PAGES } from "../src/lib/trust.ts";

const CORE_PAGES = 2; // home + pricing
assert.ok(PAGES.length <= 20, `site has ${PAGES.length} keyword pages, cap is 20`);
const slugs = new Set(PAGES.map((p) => p.slug));
assert.equal(slugs.size, PAGES.length, "duplicate slug");
assert.equal(new Set(PAGES.map((p) => p.keyword)).size, PAGES.length, "two pages target the same keyword");
const titles = new Set<string>(), descriptions = new Set<string>();
for (const p of PAGES) {
  for (const r of p.related) assert.ok(slugs.has(r) && r !== p.slug, `${p.slug}: bad related link ${r}`);
  assert.ok(p.title.length <= 60, `${p.slug}: title ${p.title.length} chars`);
  assert.ok(p.description.length <= 160, `${p.slug}: description ${p.description.length} chars`);
  assert.match(p.keyword, /electric/i, `${p.slug}: the site is electrical only, got keyword "${p.keyword}"`);
  assert.ok(!titles.has(p.title), `${p.slug}: duplicate title`);
  assert.ok(!descriptions.has(p.description), `${p.slug}: duplicate description`);
  titles.add(p.title); descriptions.add(p.description);
  // Every landing page should stand on its own, not be a thin variant of another.
  assert.ok(p.example && p.example.lines.length >= 3, `${p.slug}: missing worked example`);
  assert.ok(p.guide && p.guide.body.length >= 3, `${p.slug}: missing pricing guide`);
  assert.ok(p.faqs.length >= 5, `${p.slug}: needs at least 5 FAQs`);
}
// Trust and legal pages are outside the SEO cap but must not collide with a landing page slug.
for (const t of TRUST_PAGES) assert.ok(!slugs.has(t.slug) && t.slug !== "pricing", `${t.slug}: clashes with a landing page`);
assert.equal(new Set(TRUST_PAGES.map((t) => t.slug)).size, TRUST_PAGES.length, "duplicate trust page slug");
console.log(`ok: ${PAGES.length} keyword pages + ${CORE_PAGES} core = ${PAGES.length + CORE_PAGES} (+ ${TRUST_PAGES.length} trust pages outside the cap)`);
