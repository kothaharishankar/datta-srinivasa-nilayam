# Datta Srinivasa Nilayam: website

Static website for Datta Srinivasa Nilayam, Pithapuram. Plain HTML, CSS and JavaScript with a small build step.
It includes desktop and mobile layouts from the approved design, an installable PWA, SEO files and Cloudflare Pages settings.

## Requirements

- Node.js 18.17 or newer (check with `node -v`)
- VS Code (optional, recommended)

## Run it in VS Code

1. Unzip the project and open the folder in VS Code (File > Open Folder).
2. Open a terminal (Terminal > New Terminal).
3. Install the dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open http://localhost:5175 in your browser. Desktop widths show the desktop design. Widths under 700px show the mobile design.

The development server fills in the phone and WhatsApp details from `.env`, falling back to `.env.example`. Restart it after changing those values. If port 5175 is already in use, stop the other dev server or set `PORT` to a free port before running `npm run dev`.

## Build for production

```bash
npm run build
```

The build writes the finished site to `dist/`. Preview it locally with:

```bash
npm run preview
```

then open http://localhost:4173.

## Where to set the site address (SITE_URL)

`SITE_URL` is the public address of the website, for example `https://www.your-hotel-domain.in`.
It goes into the canonical link, Open Graph tags, `sitemap.xml` and `robots.txt`.

- **Local builds:** open `.env` (created by copying `.env.example`) and set `SITE_URL=`.
- **Cloudflare Pages:** Workers & Pages > your project > Settings > Environment variables > Production > Add variable, name `SITE_URL`, value your domain.
- The build prints a warning while `SITE_URL` still says `your-domain.example`. Do not deploy until the warning is gone.
- Until a real public URL is configured, the production build omits canonical/social URLs and the sitemap entry rather than publishing placeholder or relative URLs.

## Configuration

Copy `.env.example` to `.env` and fill in the verified details. Empty values are left out of the site.

| Key | Purpose |
| --- | --- |
| `SITE_URL` | Public address, no trailing slash. **Set before going live.** |
| `WA_NUMBER` | WhatsApp number without `+` (wa.me links). |
| `TEL_NUMBER` | Phone number with `+` (tel: links and structured data). |
| `PHONE_DISPLAY` | Phone number as shown on the page. |
| `STREET_ADDRESS`, `POSTAL_CODE` | Verified street address and postal code used in structured data. |
| `LATITUDE`, `LONGITUDE` | GPS coordinates. When both are set, the location map embeds the exact point and the structured data includes the coordinates. |
| `DIRECTIONS_URL` | Google Maps link used by the Directions buttons and structured data. Defaults to the supplied business listing. |
| `GOOGLE_SITE_VERIFICATION` | Optional verification token from Google Search Console. Leave blank until you have a verified Search Console property. |
| `AI_SEARCH_BOTS` | Allow or disallow AI answer/search crawlers such as OAI-SearchBot, Claude-SearchBot and PerplexityBot. Defaults to `true`. |
| `AI_USER_FETCHERS` | Allow or disallow user-initiated AI page fetchers. Defaults to `true`. |
| `AI_TRAINING_BOTS` | Allow or disallow the GPTBot and ClaudeBot training crawlers. Defaults to `false`. |
| `VIDEO_URL` | Optional location video: a file in `public/media/` (for example `/media/location.mp4`) or a YouTube/Vimeo embed address. Empty omits the video and placeholder. See `public/media/README.txt`. |

The values in `.env.example` include the supplied Google Maps coordinates, verified street address and business listing link. Optional verification and video settings remain empty until configured.

## Search and AI discoverability

- The homepage includes title/description metadata, an absolute canonical and social-card URLs when a real `SITE_URL` is configured, and `LodgingBusiness` structured data populated from verified contact and location settings.
- The visible FAQ is ordinary HTML content; it is not marked up as `FAQPage`, since Google limits FAQ rich results and does not generally show them for lodging businesses.
- `robots.txt` keeps Google and Bing crawlable and generates explicit, configurable rules for AI search, user-fetch and model-training crawlers. These are crawler preferences, not access controls; some user-triggered fetchers may not follow `robots.txt`.
- Google Search Console verification is optional and can be added with `GOOGLE_SITE_VERIFICATION`. Submit the deployed `/sitemap.xml` after configuring the real domain.
- No analytics code or tracking identifier is included. Add GA4 only after creating the property and deciding the appropriate privacy/consent behavior.

## Map and video

- **Map:** with `LATITUDE` and `LONGITUDE` set (or `STREET_ADDRESS`), the location section shows a Google Map embed. Without them it shows the approved placeholder with an "Open in Google Maps" button.
- **Video:** with `VIDEO_URL` set, the location section shows the video. Without it, no video or placeholder is shown.
- **Room tour:** the single virtual-tour player uses a privacy-enhanced YouTube embed and is loaded only after Play is selected. No video file or environment variable is required.

## Project layout

```
public/              source files (copied and processed by the build)
  index.html         home page: desktop and mobile layouts, both in one file
  404.html           custom not-found page
  offline.html       shown by the service worker when offline
  manifest.webmanifest, sw.js   PWA
  robots.txt, sitemap.xml       SEO
  _headers           Cloudflare Pages security and caching headers
  assets/site.css    styles (desktop, and mobile scoped under .mob)
  assets/data.js     gallery content and WhatsApp/telephone settings
  assets/app.js      rooms toggle, gallery, lightbox, enquiry, PWA install and update
  images/            optimised WebP photographs and app icons
  assets/fonts/      self-hosted fonts (SIL Open Font License; see the font files)
  media/             location video (optional, see media/README.txt)
scripts/build.mjs    production build (placeholders, minification)
scripts/dev.mjs      development server
scripts/serve-dist.mjs  preview of dist/
tests/smoke.cjs      browser checks (see Testing)
testing/             review screenshots and the latest recorded automated check results
```

## Deploy to Cloudflare Pages

1. **Put the project in Git.** Create a GitHub or GitLab repository and push this folder. The `.gitignore` already excludes `node_modules`, `dist` and `.env`, so secrets stay out of the repository.
2. **Create the Pages project.** In the Cloudflare dashboard go to Workers & Pages > Create > Pages > Connect to Git, choose the repository and click Begin setup.
3. **Set the build settings:**
   - Framework preset: None
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Node version: add an environment variable `NODE_VERSION` = `20` (any version 18.17 or newer works).
4. **Add the environment variables** (Settings > Environment variables > Production). Add every key from `.env.example` that you have verified. At minimum:
   - `SITE_URL` = your final address, for example `https://www.your-hotel-domain.in` (no trailing slash)
   - `WA_NUMBER`, `TEL_NUMBER`, `PHONE_DISPLAY` (already set to the design values; change if they differ)
   - Optional: `STREET_ADDRESS`, `LATITUDE`, `LONGITUDE`, `VIDEO_URL`, `DIRECTIONS_URL`
5. **Deploy.** Save and deploy. Cloudflare runs `npm install` and `npm run build`, then serves `dist/` over HTTPS at a `*.pages.dev` address.
6. **Check the result.** Open the `*.pages.dev` address on a phone and a desktop. Confirm the phone numbers, the map (if configured), the video (if configured) and that the site installs as an app.
7. **Custom domain.** In the Pages project, go to Custom domains > Set up a custom domain, enter your domain (for example `www.your-hotel-domain.in`), and follow the DNS steps. If the domain is already on Cloudflare DNS, Cloudflare adds the record for you. The HTTPS certificate is issued automatically. Add the apex domain as a second custom domain if you want it to work too.
8. **Update SITE_URL.** Set `SITE_URL` to the final domain (step 4) and redeploy, so the canonical link, sitemap and structured data use the real address.
9. **Search engines.** After the domain is live, add it to Google Search Console and submit `https://your-domain/sitemap.xml`.

Security headers and caching rules are in `public/_headers` and apply automatically on Pages. Keep this file in the repository. The CSS, JavaScript and image URLs are not content-hashed, so they use revalidation rather than a year-long `immutable` cache; this lets browsers receive updated assets after a deployment.

## Progressive Web App

- Installable on Android Chrome and desktop Chrome or Edge. Mobile browsers show an Install action; browsers without a native install prompt show Add to Home Screen instructions. iPhone/iPad users must confirm installation from Safari's Share menu.
- The service worker caches the page shell, styles, scripts and photographs. Pages are fetched from the network first; when offline, the cached home page or `offline.html` is shown.
- Booking enquiries, maps and WhatsApp need an internet connection. Offline booking is not offered.
- When a new version is deployed, the site shows "A new version is ready. Refresh". Bump `CACHE_VERSION` in `sw.js` when you change precached files.

## Testing

1. `npm run build`
2. `npm run preview` (in a second terminal)
3. `npm run test` (needs Playwright with Chromium: `npx playwright install chromium`)

The test checks widths from 360px to 1920px for horizontal scrolling, broken images, console errors and which layout is shown. It also checks the enquiry form, rooms toggle, gallery, lightbox and PWA/SEO files. Screenshots and results are written to `test-results/`.

## Fonts

Cormorant Garamond, DM Sans and Manrope are self-hosted in `public/assets/fonts/` (Latin subsets, SIL Open Font License) and declared in `public/assets/fonts.css`. No request goes to Google Fonts, so the page does not depend on a third-party font server.

## Known limitations

- Desktop widths from 700px to 1024px use the desktop design, which has not been redesigned for tablet. Check tablet spacing in your own review.
- Physical Android devices were not tested. The results come from desktop Chromium with device emulation.
- Lighthouse scores were not measured in this build. Run Lighthouse in Chrome DevTools against the deployed URL to get the scores.
- The location video is optional and is omitted when `VIDEO_URL` is empty. Mobile map zoom buttons reload the existing Google Maps embed at the selected zoom level.
- Tablet widths (700px to 1100px) use the desktop design with tighter spacing and two-column amenities. Review them on real tablets before launch.
