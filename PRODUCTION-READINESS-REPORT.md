# Datta Srinivasa Nilayam — Production Readiness Audit

## Executive status

**Status: READY AFTER MINOR FIXES.** The static-site build and the tested local browser flows pass. This is **not approval to deploy or hand over**: the owner confirmed the site is not deployed yet, so no production URL or live Cloudflare response is available to verify. Physical-device/external-app checks also remain outstanding. No critical code defect was confirmed.

No GitHub push or deployment was performed.

## Project health

- **Architecture:** Static HTML, CSS and JavaScript with a Node.js build step; no React/Next.js application, backend, database or API integration.
- **Build:** `npm run build` succeeds and writes the Cloudflare Pages output to `dist/` (91 files, about 7.06 MB). It warns that `SITE_URL` is still the example placeholder; the build safely omits invalid absolute SEO URLs instead of publishing them.
- **Runtime used for this audit:** Node 24.15.0, npm 11.12.1, Chromium through the installed Playwright 1.65.2.
- **Dependencies:** `esbuild` and Playwright are the direct dependencies. No unit-test, lint or type-check script is configured.
- **Integrations:** WhatsApp enquiry links, telephone links, Google Maps embed/directions, click-to-load YouTube room tour, and PWA service worker. The enquiry form prepares a WhatsApp message; it is not a reservation system or a separate contact form.

## Test results

| Test | Result |
|---|---|
| `npm run build` | **PASS**; expected `SITE_URL` warning remains |
| `npm test` (`tests/smoke.cjs`) | **110 passed, 0 failed** |
| `node tests/flows.cjs` | **50 passed, 0 failed** |
| Exact requested responsive matrix | **13/13 passed**; no horizontal overflow or page errors |
| Image decode check | **58 images checked, 0 broken** |
| `npm audit` (all dependencies) | **0 vulnerabilities** |
| Local browser link/DOM checks | No duplicate IDs, broken local hash links, missing `alt` attributes, malformed telephone/map URLs, or unsafe `target="_blank"` links found |
| Unit tests | **Not configured / not run**; the project uses browser smoke and functional tests |
| Lighthouse/PageSpeed | **Not run**; Lighthouse is not installed and there is no verified public production URL |

The browser assertion count is **174 passed, 0 failed** across the smoke suite, functional suite, 13-viewport matrix and image batch. The 58 individual image decodes are reported separately above. The suites do not constitute a formal unit-test suite.

### Responsive matrix

All passed with the expected responsive layout, one visible H1, no horizontal overflow and no page errors:

- Mobile: 320×568, 360×800, 375×812, 390×844, 412×915, 430×932.
- Tablet: 768×1024, 820×1180.
- Desktop: 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080.

The existing smoke suite also tests widths from 360px through 1920px.

## Feature QA

| Feature | Result | Evidence / limitation |
|---|---|---|
| Header and navigation | **PASS, local** | Internal anchors resolve; the mobile bottom bar follows the visible section, and its map-pin item is labelled Location. Desktop/mobile layout switching works. Browser checks do not prove every link’s visual behavior on a physical device. |
| Hero and rooms | **PASS, local** | No page errors or broken images; AC/Non-AC toggle and room WhatsApp links work. |
| Amenities | **PASS, content check** | Lift, CCTV, parking, Wi-Fi, attached bathrooms, family rooms, hot water, balcony and group cooking space are present in the page. Their real-world availability was not independently verified. |
| Gallery | **PASS, local** | Next/previous, keyboard navigation, lightbox open/close, mobile navigation and an emulated touch swipe work. |
| Room-tour video | **PASS, desktop and mobile emulation** | Thumbnail is click-to-load; YouTube iframe responded HTTP 200. After Play, its video element reported `readyState=4`, `paused=false`, no media error and about 4.8 seconds of playback in both emulated layouts. A physical phone and YouTube availability outside this environment remain unverified. |
| Booking enquiry | **PASS, local** | Required-field errors, invalid same-day checkout, accessible error state, five-room/15-guest limit, clamping after room reduction, and encoded WhatsApp message verified. The form does not confirm availability or a booking. |
| Phone | **PASS, URL format** | The contact number is no longer displayed; Call now links still use `tel:+919848906663`. Actual dialer handoff was not tested. |
| WhatsApp | **PASS, URL/message** | Generated `wa.me` recipient and enquiry content verified. Message delivery and app/browser handoff were not tested. |
| Google Maps | **PASS, embed/link checks; NEEDS device verification** | All eight directions/map links use the supplied Maps listing. Mobile iframe pointer events and zoom URL changes (`!6i17` → `!6i18` → `!6i17`) passed. The pin was not independently checked against Google Business Profile, and real map dragging/pinch gestures and app handoff were not verified on a device. |
| Contact form | **Not applicable** | No separate contact form exists; room enquiries are prepared for WhatsApp. |
| PWA | **PASS, simulated/local** | Install prompt UI, service-worker activation/update, offline home page and offline fallback passed. The install prompt was simulated; native installation was not tested on iOS/Android. |

## SEO and local/GEO audit

- The page title and description are descriptive and include the property/location. The rendered page has one visible H1 per layout.
- The desktop FAQ now aligns to the same content edges as Contact & Location; a browser assertion checks both sides of the layout. Mobile FAQ spacing is unchanged.
- JSON-LD parses as `LodgingBusiness`; its address, coordinates and `hasMap` match the values supplied in the project configuration. No price range, rating, review or availability claim is fabricated.
- Four factual FAQs appear in both responsive layouts. The sitemap and robots output contain no invalid relative/placeholder URLs.
- Search/user-fetch crawler preferences are separate from training-crawler preferences. These `robots.txt` rules are requests to crawlers, not access controls.
- **Production SEO is incomplete until the real domain is configured.** With the current placeholder, canonical and absolute social-image/URL metadata are omitted and the sitemap has no public URL entry. This avoids publishing fake URLs but does not meet production indexing readiness.
- The address and map URL were aligned to the user-supplied listing; the pin, phone ownership, Google Business Profile and other external business records were not independently verified.
- No live rankings, search-volume data, Search Console data or competitor results were measured. No ranking outcome is promised.

## Accessibility

Verified locally: image elements have `alt` attributes (decorative images may have empty alternatives), form fields are label-associated, validation errors expose `aria-invalid` and polite live status, gallery/video controls have accessible names, visible focus styles and reduced-motion handling exist, and no duplicate IDs were found.

**Remaining accessibility work:** no axe/WCAG scan or screen-reader/keyboard audit across browsers was run. Gallery photo-indicator buttons are only 8–10 CSS pixels and several text links have small hit areas; review target-size/spacing against WCAG 2.2 before handover. Color contrast was not exhaustively measured.

## Performance

- Production minified assets: `app.js` 13,487 bytes, `site.css` 32,559 bytes, `data.js` 1,507 bytes.
- The image directory totals about 6.66 MB; the required original video thumbnail PNG is about 1.33 MB. Responsive WebP variants and lazy loading are present; the supplied original thumbnail was not modified.
- All 13 self-hosted font faces loaded in the functional test; no third-party Google font requests occurred.
- A single unthrottled local PerformanceObserver sample reported LCP about 2.0 s desktop / 0.2 s mobile and CLS 0 in both. These are **local lab observations only**, not Lighthouse or field Core Web Vitals. INP was not measured.
- No current Lighthouse scores, throttled-network results or production Core Web Vitals are claimed.

## Security, dependencies and repository hygiene

- `npm audit` found **0 vulnerabilities** across production and development dependencies.
- No local `.env` file was present. The inspected ZIP archive contains `.env.example` only and no `.env`, private-key or credential filenames. Business contact/location values in the example are public site configuration, not API secrets.
- Cloudflare `_headers` contains CSP and other security headers; tests confirm the YouTube frame host is allowed and external new-tab links use `noopener`. Actual response headers on a deployed Pages site were not checked.
- `.gitignore` excludes `.env`, `node_modules`, `dist` and `test-results`.
- **GitHub readiness cannot be confirmed:** this workspace has no `.git` directory, so status, tracked files and Git history could not be inspected. A 28.7 MB root ZIP and a `testing/` screenshot/results folder are not excluded by `.gitignore`; review whether to include them before initializing/adding a repository. The archive was inspected for secret filenames and none were found.

## Confirmed fixes made during this audit

1. **Guest capacity mismatch — fixed:** guest choices now scale to three per selected room, up to 15 for five rooms, and clamp when room count decreases.
2. **Stale stable-URL caching — fixed:** static asset/image headers revalidate rather than being marked immutable; the service-worker cache is now `dsn-v20` so returning users receive the latest page and navigation changes.
3. **Form error accessibility — fixed:** invalid fields are exposed with `aria-invalid`, and validation messages are polite live status regions.
4. **Functional-test sequencing — fixed:** guest-boundary cases now run before the successful form submission hides the form. Mobile gallery assertions wait for stable navigation and exercise an actual emulated touch swipe.
5. **Desktop FAQ alignment — fixed:** removed the extra 80px inset that shifted the FAQ content away from the Contact & Location container; mobile padding remains unchanged.
6. **Contact display cleanup — fixed:** removed the visible phone number and the extra Directions button beside WhatsApp from desktop and mobile layouts; the Location card’s Directions button remains available.
7. **Mobile section navigation — fixed:** the bottom navigation indicator and current-section state now update while scrolling; the map-pin tab is labelled “Location”.

An intermediate mobile gallery test run failed because the test clicked during smooth scrolling; direct reproduction showed the gallery worked. The test was made deterministic and the final full run passed.

## Severity-ranked remaining issues

| Severity | Issue | Required action |
|---|---|---|
| **High — deployment blocker** | `SITE_URL` remains `https://your-domain.example`; canonical/social absolute URLs and a useful sitemap cannot be generated. | Owner must provide the real public HTTPS domain and set it in Cloudflare Pages, then rebuild and verify outputs. |
| **High — deployment verification blocker** | The site is not deployed; Cloudflare project settings, production environment variables, custom domain, redirects/HTTPS and deployed headers therefore cannot be checked. | After deployment is explicitly approved, verify in the Cloudflare account and test the public URL. No deployment was attempted. |
| **Medium** | Physical-device Google Maps gestures/app handoff, phone dialer, WhatsApp delivery and native PWA install remain untested. | Validate on real Android and iPhone/iPad devices. |
| **Medium** | No Git repository is available; the 28.7 MB ZIP and `testing/` outputs may be unnecessary GitHub payloads. | Review packaging and repository contents before `git add`/push. |
| **Low** | Gallery indicators have very small targets; full WCAG contrast and assistive-technology audits were not run. | Review/fix target sizing and run an accessibility scan before client handover. |
| **Low** | No current Lighthouse/PageSpeed report or production INP/CWV data. | Run Lighthouse on the configured preview/production URL after an authorized deployment. |

## Final handover checklist

- [ ] Supply and configure the real production domain; rebuild and verify canonical, Open Graph, robots and sitemap output.
- [ ] Verify Cloudflare Pages build settings (`npm run build`, `dist`), production variables, domain and HTTPS in the account.
- [ ] Review the ZIP and `testing/` folder before GitHub upload; initialize/inspect the actual repository and confirm no secrets/history issues.
- [ ] Test Maps/dialer/WhatsApp/PWA on physical devices and confirm the business pin/details against the owner's official listing.
- [ ] Run Lighthouse and a complete accessibility review against the configured preview or production URL.

No push, deployment, external account change or business-detail substitution was performed.
