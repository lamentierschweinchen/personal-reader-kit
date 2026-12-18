# Usage on the public site

New reading measures the hosted catalogue and all forty-six approved public reader entrances (December 18, 2026) through Vercel Web Analytics. The default reader starter, independently built examples, private readers and `read.lookatseel.com` do not load this integration. Hosting a copy of the kit does not enroll it in New reading's analytics.

## What the counts mean

| Signal | What it establishes | What it does not establish |
| --- | --- | --- |
| Page view | A public entrance loaded with analytics available | A book was read |
| `reader_link`, `game_link` | A known public reader or game link was activated | The destination finished loading |
| `edition_preview` | A library edition preview opened | Its companion was used |
| `prompt_copy` / `copied` | The current maker instruction reached the clipboard | A reader was built |
| `prompt_copy` / `fallback` | Manual copying was offered | The text was copied |
| `kit_link` | The kit repository link was activated | A clone, download or contribution |
| `reading_visible_30s` | A public book route had restored text visible for thirty accumulated seconds in this page visit | Attention, comprehension or a finished chapter |

Custom events carry at most two fixed labels: page type, public edition slug or copy outcome. Each combination is counted once per page visit. Book and section identifiers are not sent. The read signal requires a verified restored reading view from the mounted reader’s exact canonical edition check. Standard readers also require a public-book ID. Exact restored public editions qualify; modified same-ID editions and other imported books do not. Analytics sees only the marker, never the book, fingerprint or saved records. If the optional admission module is unavailable, page views can still be counted but the read signal is suppressed. Companions and game completion are not measured in this version.

## Data boundary

The integration accepts only `https://newreading.app` and its named public entrances. Query strings and fragments are removed before both page views and events. Unknown events, properties and paths are rejected. Search terms, maker drafts, clipboard contents, quotations, notes, imported books and reading records are not inspected by the analytics module. There is no session replay or automatic form capture.

Vercel's script handles aggregate visitor, device, approximate location and referrer reporting. Its current client adds referrers outside `beforeSend`; a visit with an external referrer containing a path, query or fragment is therefore excluded entirely. Bare referring origins can be counted. The site's existing `no-referrer` response policy remains unchanged. No identity, group, cookie-enabling or session-replay API is called. Collection is suppressed if the provider’s reserved attribution key or flag elements exist, so those cannot add unreviewed data outside the event filter. This checks only the presence of an analytics-reserved key, not reading records.

Do Not Track, Global Privacy Control, automated browsers, preview hosts, unknown paths and offline starts are excluded. A failed or slow provider script stops collection. Events wait only in bounded page memory during startup; nothing is persisted or retried after failure, leaving the page or disconnection. Ad blockers and these exclusions make the counts incomplete.

The combined catalogue build adds inert analytics configuration and an optional import to the existing page modules. It schedules that import after document loading has finished and catches failure; reading, font readiness and game controls do not wait for it. Workers do not cache or require analytics. Edition bytes, local database names, cache prefixes and installed addresses are unchanged. Mounted shells and their offline receipts are regenerated together. The public [privacy notice](https://newreading.app/privacy/) is linked from the catalog and public reader apps; the reusable reader's [storage guidance](PRIVACY.md) remains separate.

## Maintenance

Review `showcase/analytics.mjs`, the exact mounted HTML and actual provider request bodies when changing collection. Keep property values finite and public. Never add generic click text, full URLs, search strings or imported identifiers for convenience. A new measure needs a defined question and a test for what it actually establishes.

Run `node --test showcase/analytics.test.mjs`, `node showcase/check-analytics.mjs`, `node showcase/check-native-analytics.mjs`, the relevant catalog/reader checks and the exact publication audit. The browser check requires the privately downloaded official provider script at `.reader/analytics-2026-10-22/vendor-script.js` (or `ANALYTICS_VENDOR_SCRIPT`). CI downloads the official script served on `https://newreading.app/_vercel/insights/script.js`, with the provider’s CDN as a fallback; the harness checks its reviewed SHA-256 before execution and intercepts every request. The production script also carries that integrity pin: different bytes stop collection. Verify the same-origin provider route before release. If the provider changes its script, review its behavior before updating both the runtime and test pins. This test does not send production traffic.

Use the existing project's Analytics dashboard. Compare weekly page visits, public reader signals and maker actions; filter devices and referring sites to find concrete follow-up questions. When using the API, compare the returned query periods: endpoints can round dates differently. Do not label aggregate action ratios as a person-level funnel, retention or conversion rate. The integration intentionally has no cross-device or lasting reader identity. Keep reports private, and avoid conclusions from small samples.

Vercel's plan controls availability, retention and charges. Check the account before enabling it; do not enable a paid add-on or change spend controls as part of a code update. [Setup](https://vercel.com/docs/analytics/quickstart), [privacy](https://vercel.com/docs/analytics/privacy-policy), [custom events](https://vercel.com/docs/analytics/custom-events), [pricing](https://vercel.com/docs/analytics/limits-and-pricing) (checked 22 October 2026).

All 46 public reader entrances are eligible for page views; 42 support the restored-text signal, including the existing standard readers, The Rime of the Ancient Mariner, Darwin and Wallace, Sor Juana, The Story of an African Farm, and the seven route-native readers (Bible, Qur’an, Dhammapada, Torah, Kant, Candide and Aristotle). Greek facsimile-only pages in Aristotle do not qualify. Goblin Market, Dubliners and Flatland receive entrance counts only. The How writers write collection retains its existing page-view and action coverage. A visit with an unavailable or unverified reading view cannot generate the restored-text event.

Shareable `/library/<public-edition>/` preview addresses normalize to `/library/` for the existing inline shelf events. Direct visits to individually loaded, build-marked item pages retain their canonical public path; following the reader link is measured separately. Only the explicitly admitted slugs qualify. Queries, fragments and unknown library items are excluded. The sitemap and item pages contain public catalog metadata only.
