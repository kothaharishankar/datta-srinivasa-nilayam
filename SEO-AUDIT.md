# Datta Srinivasa Nilayam SEO audit

## Summary

The site is a single-page static website for Datta Srinivasa Nilayam in Pithapuram. It already had basic metadata, a `LodgingBusiness` JSON-LD block, a robots file and a one-URL sitemap. The main technical risk was that the configured site address was still `https://your-domain.example`, which could otherwise produce placeholder or invalid canonical and sitemap URLs.

This update improves factual local-business signals and visitor answers without creating thin location pages or claiming live rankings:

- Updated the page title and description to describe the actual rooms and location.
- Confirmed the business street address and postal code from the supplied Google Maps listing, and used its exact directions link consistently.
- Extended `LodgingBusiness` data with the verified street address, postal code, coordinates and map link. No ratings, prices, hours or distances were invented.
- Added four visible FAQs in both responsive layouts. They are regular HTML, not `FAQPage` markup.
- Made search, user-fetch and model-training AI crawler rules configurable. Search/user-fetch bots are allowed by default; GPTBot and ClaudeBot are disallowed by default.
- Prevented builds from publishing placeholder or relative canonical/sitemap URLs when the real domain is not configured.
- Added optional Google Search Console verification-token configuration and bumped the service-worker cache for the changed page and styles.

## Audit findings

| Area | Finding |
| --- | --- |
| Indexable content | The site is a single homepage; the current sitemap contains only that page. It is not appropriate to generate separate near-duplicate pages just to target keyword variants. |
| Metadata | Title, description, canonical, Open Graph and Twitter metadata existed. The site URL was still a placeholder, so the build previously risked publishing incorrect absolute URLs. |
| Structured data | `LodgingBusiness` was already the right general entity type. Address details were incomplete; no verified ratings, price range, hours or booking system were available to add. |
| Local information | The displayed address and coordinates are now aligned with the supplied Google Maps business listing. The same link is used for directions and `hasMap`. |
| Content / AEO | The page described rooms and facilities but had no concise question-and-answer block. Four factual FAQs now answer common location, room, availability and facility questions. |
| Accessibility / media | The earlier audit found image alternatives on all 36 `<img>` elements; four empty alternatives were decorative. The responsive desktop/mobile layouts each contain a matching FAQ. |
| Crawlability | Google/Bing remain allowed through the wildcard rule. AI crawler preferences are explicit and configurable in `.env` / Cloudflare Pages build variables. |
| Measurement | No public domain, Search Console data, GA4 property, or current ranking dataset was available. No impressions, traffic, positions, search volumes or competitor rankings are asserted. |

## Local SEO and content strategy

Keep the homepage as the authoritative page for the business, its AC and Non-AC rooms, facilities, contact details and location. The tracked terms in [seo-keyword-tracker.csv](./seo-keyword-tracker.csv) are research candidates, not claims about search volume or current positions.

After deployment:

1. Set `SITE_URL` to the final public HTTPS domain in Cloudflare Pages and rebuild. Without it, the build intentionally omits canonical/social URLs and the sitemap URL entry.
2. Verify the domain in Google Search Console, optionally set `GOOGLE_SITE_VERIFICATION`, and submit `https://<your-domain>/sitemap.xml`.
3. Check Google Business Profile business name, phone, address, website URL and map pin against the verified listing. Keep the same NAP details on other legitimate profiles.
4. Record Search Console queries, impressions, clicks and average position monthly in the CSV; do not treat local-pack and ordinary organic rankings as interchangeable.
5. Review the real top results for Pithapuram-specific accommodation searches from the target location before naming competitors or writing competitor comparisons. A live, reliable competitor SERP was not available during this audit.
6. Add GA4 only after creating the property and choosing the site's privacy/consent behavior. No analytics ID or tracking script has been added.

### Competitor and ranking limitations

Google's search response was not extractable in this environment, Bing returned unrelated/unreliable results for the accommodation query, and DuckDuckGo presented a human-verification challenge. Therefore, this report does not name competitors, infer competitor weaknesses, or estimate keyword difficulty. Search Console and Google Business Profile performance data also require owner access and a live domain.

## AI crawler policy

The generated `robots.txt` keeps general crawlers allowed and independently configures:

- Search crawlers: `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot` (allowed by default).
- User-initiated fetchers: `ChatGPT-User`, `Claude-User`, `Perplexity-User` (allowed by default).
- Training crawlers: `GPTBot`, `ClaudeBot` (disallowed by default).

Set `AI_SEARCH_BOTS`, `AI_USER_FETCHERS` or `AI_TRAINING_BOTS` to `false` or `true` as needed, then rebuild and deploy. These directives express crawler preferences; they are not access controls, and user-triggered fetchers may not follow `robots.txt`.

## Validation

- `npm run build` — passed; it reports the expected warning until the real `SITE_URL` is configured.
- `npm test` — passed across desktop/mobile widths from 360px to 1920px, including page layout and existing interactions.
- `node tests/flows.cjs` — passed, including JSON-LD address/map data, desktop/mobile FAQ, crawler rules, directions links, PWA and existing booking/gallery flows.
- A separate build with test-only environment settings verified the absolute canonical/social URLs, sitemap entry, optional Search Console tag and crawler-policy overrides.
- Real-device behavior, live search positions, competitor results and Search Console/GA4 measurements remain unverified.

## Sources

- [Google Search Central: Local business structured data](https://developers.google.com/search/docs/appearance/structured-data/local-business)
- [Google Crawling Infrastructure: Google crawlers and fetchers](https://developers.google.com/crawling/docs/crawlers-fetchers/overview-google-crawlers)
- [OpenAI: Overview of OpenAI crawlers](https://developers.openai.com/api/docs/bots)
- [Anthropic: How site owners can block or limit crawlers](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)
- [Perplexity: Perplexity crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)
