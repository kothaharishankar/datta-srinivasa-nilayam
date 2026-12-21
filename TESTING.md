# Testing record

The latest production-readiness evidence and limitations are documented in
[PRODUCTION-READINESS-REPORT.md](./PRODUCTION-READINESS-REPORT.md).

## Latest local audit

Run against the production build in `dist/`, served locally with `npm run preview`.

- `npm run build`: passed. It emits the expected warning because the real production `SITE_URL` has not been supplied.
- `npm test` (`tests/smoke.cjs`): **110 passed, 0 failed**.
- `node tests/flows.cjs`: **50 passed, 0 failed**, including the contact-number/directions removals, mobile navigation scroll tracking, FAQ alignment, booking boundaries, gallery and mobile touch, YouTube playback setup, Maps zoom, and PWA install UI/offline/update flows.
- Exact viewport checks: **13/13 passed** at the requested mobile, tablet and desktop sizes; no horizontal overflow or page errors.
- Image decode: **58 checked, 0 broken**.
- `npm audit`: **0 vulnerabilities**.
- YouTube was requested only after Play; the embed returned HTTP 200 and its video element played in desktop and mobile emulation. Real-device playback remains unverified.
- Desktop and mobile contact sections no longer display the phone number or the extra Directions shortcut beside WhatsApp; the Location card Directions button remains. The mobile bottom navigation now follows the visible section and labels its map-pin item “Location”.

The smoke and flow suites use Playwright/Chromium. There is no configured unit-test, lint or type-check runner. Lighthouse/PageSpeed was not run; Lighthouse is not installed and the real public domain is not configured. One unthrottled local PerformanceObserver sample reported CLS 0 and LCP about 2.0 s desktop / 0.2 s mobile; do not treat these as Lighthouse or field Core Web Vitals.

## Not tested

- Production Cloudflare Pages settings, public domain, live headers, redirects/HTTPS, Search Console verification or live sitemap (the owner confirmed the site is not deployed yet).
- Physical iPhone/Android tests for Maps app handoff/gestures, phone, WhatsApp and native PWA installation.
- Google Business Profile pin/details against owner-controlled records, live search rankings, Search Console data or competitor results.
- Full WCAG/color-contrast and screen-reader audit.

No push or deployment was performed. See the production-readiness report for remaining prerequisites and severity-ranked findings.
