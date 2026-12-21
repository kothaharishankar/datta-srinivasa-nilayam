/* Functional flows: fonts, booking enquiry and WhatsApp message, gallery, lightbox,
   PWA install card, offline fallback and service-worker update notice.
   Needs a running preview (npm run preview) and the build in dist/. */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE_URL || "http://localhost:4173";
const DIST = path.join(__dirname, "..", "dist");
const OUT = path.join(__dirname, "..", "test-results");
fs.mkdirSync(OUT, { recursive: true });
const report = [];
let failures = 0;
function check(name, ok, detail = "") {
  report.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
  if (!ok) failures++;
}
const tomorrow = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "allow" });
  const page = await ctx.newPage();
  const errors = [];
  let pageLoads = 0;
  page.on("load", () => { pageLoads++; });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  check("PWA: first service-worker activation does not reload the page", pageLoads === 1, `loads=${pageLoads}`);
  const schema = await page.locator('script[type="application/ld+json"]').textContent();
  let lodgingSchema;
  try { lodgingSchema = JSON.parse(schema); } catch (e) { lodgingSchema = null; }
  check("SEO: valid LodgingBusiness data uses the verified address and map link",
    !!lodgingSchema && lodgingSchema["@type"] === "LodgingBusiness" &&
    lodgingSchema.address.streetAddress === "Kota Vari St, China Bazar Area" &&
    lodgingSchema.address.postalCode === "533450" &&
    lodgingSchema.geo.latitude === 17.1129879 && lodgingSchema.geo.longitude === 82.2516541 &&
    lodgingSchema.hasMap === "https://maps.app.goo.gl/DeE7oZXvBNXeki2J7?g_st=aw" &&
    !("priceRange" in lodgingSchema));
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href").catch(() => null);
  check("SEO: canonical is omitted until a public site URL is configured or is absolute",
    !canonical || /^https?:\/\//.test(canonical), canonical || "not configured");
  const desktopFaq = page.locator(".desk .faq-block");
  check("SEO: desktop shows the factual FAQ",
    await desktopFaq.isVisible() && await desktopFaq.locator("details").count() === 4);
  await page.locator("#amenities").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll(".desk #amenities .amen-img img")];
    return images.length === 9 && images.every((image) => image.complete && image.naturalWidth > 0);
  });
  const desktopAmenityFit = await page.locator(".desk #amenities .amen-img img").evaluateAll((images) =>
    images.map((image) => {
      const frame = image.parentElement;
      return Math.abs(frame.clientWidth / frame.clientHeight - image.naturalWidth / image.naturalHeight) < 0.02 &&
        Math.abs(frame.clientWidth - image.clientWidth) <= 1 &&
        Math.abs(frame.clientHeight - image.clientHeight) <= 1;
    }));
  check("amenities: desktop images fill their frames without cropping or blank bands",
    desktopAmenityFit.length === 9 && desktopAmenityFit.every(Boolean));
  const faqAlignment = await desktopFaq.evaluate((faq) => {
    const layout = faq.closest("#location").querySelector(".location-layout");
    const layoutRect = layout.getBoundingClientRect();
    const layoutStyle = getComputedStyle(layout);
    const contentLeft = layoutRect.left + parseFloat(layoutStyle.paddingLeft);
    const contentRight = layoutRect.right - parseFloat(layoutStyle.paddingRight);
    const faqLeft = faq.querySelector(".faq-kicker").getBoundingClientRect().left;
    const faqRight = faq.querySelector(".faq-items").getBoundingClientRect().right;
    return { contentLeft, contentRight, faqLeft, faqRight };
  });
  check("layout: desktop FAQ aligns with Contact & Location content",
    Math.abs(faqAlignment.contentLeft - faqAlignment.faqLeft) < 1 &&
    Math.abs(faqAlignment.contentRight - faqAlignment.faqRight) < 1,
    JSON.stringify(faqAlignment));
  const directionsLinks = await page.locator('a[href^="https://maps.app.goo.gl/"]').evaluateAll((links) => links.map((link) => link.href));
  check("local SEO: all map links use the supplied business listing",
    directionsLinks.length > 0 && directionsLinks.every((href) => href === "https://maps.app.goo.gl/DeE7oZXvBNXeki2J7?g_st=aw"),
    `links=${directionsLinks.length}`);
  const desktopContact = page.locator("#contact");
  check("contact: phone number is not displayed on desktop",
    !/98489[\s-]*06663/.test(await desktopContact.innerText()));
  check("contact: extra directions shortcut beside WhatsApp is removed",
    await desktopContact.locator('a[aria-label="Get directions"]').count() === 0);
  check("location: directions remain available in the location card",
    await page.locator(".desk .location-directions").count() === 1);
  const unsafeBlankLinks = await page.locator('a[target="_blank"]:not([rel~="noopener"])').count();
  check("security: external new-tab links use noopener", unsafeBlankLinks === 0, `unsafe=${unsafeBlankLinks}`);
  const cloudflareHeaders = fs.readFileSync(path.join(DIST, "_headers"), "utf8");
  check("security: Cloudflare CSP permits the configured YouTube embed host",
    /frame-src[^\r\n]*https:\/\/www\.youtube\.com/.test(cloudflareHeaders));
  check("cache: stable asset URLs can revalidate after deployments",
    !/immutable/.test(cloudflareHeaders) &&
    /\/assets\/\*[\s\S]*?max-age=0, must-revalidate/.test(cloudflareHeaders) &&
    /\/images\/\*[\s\S]*?max-age=0, must-revalidate/.test(cloudflareHeaders));
  const robotsTxt = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
  const sitemapDirective = robotsTxt.match(/^Sitemap:\s*(.+)$/m);
  check("SEO: robots.txt only advertises an absolute sitemap URL",
    !sitemapDirective || /^https?:\/\//.test(sitemapDirective[1]));
  check("SEO: crawler preferences allow search bots and disallow training bots by default",
    /User-agent: OAI-SearchBot[\s\S]*?Allow: \//.test(robotsTxt) &&
    /User-agent: Claude-SearchBot[\s\S]*?Allow: \//.test(robotsTxt) &&
    /User-agent: PerplexityBot[\s\S]*?Allow: \//.test(robotsTxt) &&
    /User-agent: GPTBot[\s\S]*?Disallow: \//.test(robotsTxt) &&
    /User-agent: ClaudeBot[\s\S]*?Disallow: \//.test(robotsTxt));
  // Instant scrolling in tests so clicks never land on a moving element
  await page.evaluate(() => document.querySelectorAll("[style*='scroll-behavior']").forEach((e) => { e.style.scrollBehavior = "auto"; }));

  // Fonts: self-hosted faces must load
  const fonts = await page.evaluate(async () => {
    // Faces load on first use; request every declared face so each one is checked.
    const declared = [...document.fonts];
    await Promise.all(declared.map((f) => f.load(`${f.weight} 16px "${f.family}"`).catch(() => null)));
    await document.fonts.ready;
    const faces = [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.style}: ${f.status}`);
    return { loaded: [...document.fonts].filter((f) => f.status === "loaded").length, total: document.fonts.size, faces };
  });
  check("fonts: self-hosted faces load", fonts.loaded === fonts.total && fonts.total >= 10, `${fonts.loaded}/${fonts.total} loaded`);
  const remote = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => /googleapis|gstatic/.test(n)));
  check("fonts: no third-party font requests", remote.length === 0, remote.slice(0, 2).join(", "));

  // Booking enquiry with valid details -> WhatsApp message
  const panel = page.locator("#enquiry");
  await panel.locator("select[data-bind='guests']").selectOption("2");
  await panel.locator("input[data-bind='ci']").fill(tomorrow(10));
  await panel.locator("input[data-bind='ci']").dispatchEvent("change");
  await panel.locator("input[data-bind='co']").fill(tomorrow(12));
  await panel.locator("input[data-bind='co']").dispatchEvent("change");
  await panel.locator("select[data-bind='time']").selectOption("10:00");
  await panel.locator("input[data-bind='name']").fill("Test Guest");
  await panel.locator("input[data-bind='name']").dispatchEvent("change");
  await panel.locator("input[data-bind='phone']").fill("9876543210");
  await panel.locator("input[data-bind='phone']").dispatchEvent("change");
  await panel.locator("input[data-bind='co']").fill(tomorrow(10));
  await panel.locator("input[data-bind='co']").dispatchEvent("change");
  await panel.locator("button[type=submit]").click({ force: true });
  check("booking: same-day checkout is rejected with an accessible field error",
    await panel.locator("[data-err='co']").textContent() === "Check-out must be after check-in." &&
    await panel.locator("input[data-bind='co']").getAttribute("aria-invalid") === "true");
  await panel.locator("input[data-bind='co']").fill(tomorrow(12));
  await panel.locator("input[data-bind='co']").dispatchEvent("change");
  const roomSelect = panel.locator("select[data-bind='rooms']");
  const guestSelect = panel.locator("select[data-bind='guests']");
  await roomSelect.selectOption("5");
  check("booking: guest choices scale to three per selected room",
    await guestSelect.locator("option").count() === 15);
  await guestSelect.selectOption("15");
  const groupHref = await panel.locator("[data-enq-link]").first().getAttribute("href");
  const groupMessage = decodeURIComponent(groupHref.split("text=")[1] || "");
  check("booking: five rooms can request fifteen guests",
    groupMessage.includes("Number of rooms: 5") && groupMessage.includes("Number of guests: 15 (max 3 per room)"));
  await roomSelect.selectOption("1");
  check("booking: reducing rooms clamps guest count and choices",
    await guestSelect.inputValue() === "3" && await guestSelect.locator("option").count() === 3);
  await guestSelect.selectOption("2");
  await panel.locator("button[type=submit]").click({ force: true });
  await page.waitForTimeout(300);
  const href = await panel.locator("[data-enq-link]").first().getAttribute("href");
  const msg = href ? decodeURIComponent(href.split("text=")[1] || "") : "";
  check("booking: WhatsApp link opens wa.me with the configured number", href && href.startsWith("https://wa.me/919848906663?text="), href ? href.slice(0, 60) : "no link");
  check("booking: message contains room, guests, dates, time, name and phone",
    msg.includes("Room type: AC room") && msg.includes("Number of guests: 2") && msg.includes("Arrival time: 10:00") &&
    msg.includes("Guest name: Test Guest") && msg.includes("Phone: +91 9876543210") && msg.includes("Check-in: ") && msg.includes("not a confirmed reservation"),
    msg.split("\n").slice(3, 8).join(" | "));
  await page.keyboard.press("Escape");

  // Rooms: the Non-AC button is a direct WhatsApp link with the non-AC message
  const nonHref = await page.locator("#rooms a[href*='non-AC']").first().getAttribute("href");
  check("rooms: Non-AC button opens WhatsApp with the non-AC message", !!nonHref && nonHref.includes("non-AC%20room"), (nonHref || "").slice(0, 80));

  // Gallery: next, previous, keyboard, lightbox open and close
  const counter = () => page.locator("#gallery [data-counter]").first().textContent();
  await page.locator("#gallery [data-act='next']").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);

  const c0 = await counter();
  await page.locator("#gallery [data-act='next']").first().click({ force: true });
  await page.waitForTimeout(200);
  const c1 = await counter();
  await page.locator("#gallery [data-act='prev']").first().click({ force: true });
  await page.waitForTimeout(200);
  const c2 = await counter();
  check("gallery: next and previous move through photos", c1 !== c0 && c2 === c0, `${c0} -> ${c1} -> ${c2}`);
  check("accessibility: desktop fullscreen action uses its visible name",
    await page.getByRole("button", { name: "View fullscreen", exact: true }).count() === 1);
  await page.locator("#gallery .gcar").first().focus();
  await page.keyboard.press("ArrowRight");
  check("gallery: arrow keys move the carousel", (await counter()) !== c0);
  await page.locator("#gallery [data-act='openLight']").first().click({ force: true });
  await page.waitForTimeout(300);
  const lbVisible = await page.locator("#gallery .lightbox").first().isVisible();
  check("lightbox: opens fullscreen", lbVisible);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("lightbox: Escape closes it", !(await page.locator("#gallery .lightbox").first().isVisible().catch(() => false)));

  // Mobile gallery navigation and touch swipe
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  mp.on("pageerror", (e) => errors.push(e.message));
  await mp.goto(BASE + "/"); await mp.waitForTimeout(600);
  await mp.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
  const mc = () => mp.locator("#m-gallery [data-counter]").first().textContent();
  const mobileFaq = mp.locator(".mob .faq-block");
  check("SEO: mobile shows the same factual FAQ",
    await mobileFaq.isVisible() && await mobileFaq.locator("details").count() === 4);
  const mobileContact = mp.locator("#m-location");
  check("contact: phone number is not displayed on mobile",
    !/98489[\s-]*06663/.test(await mobileContact.innerText()));
  check("contact: extra directions shortcut beside WhatsApp is removed on mobile",
    await mobileContact.locator('> div > a[aria-label="Get directions"]').count() === 0);
  check("navigation: location tab label matches its map-pin icon",
    await mp.locator('.mnav a[href="#m-location"]').getAttribute("aria-label") === "Location" &&
    await mp.locator('.mnav a[href="#m-location"] span').textContent() === "Location");
  const mobileMap = mp.locator(".mob .location-map-embed");
  await mobileMap.scrollIntoViewIfNeeded();
  const initialMapZoom = await mobileMap.getAttribute("src");
  const mapIsInteractive = await mobileMap.evaluate((frame) => {
    const box = frame.getBoundingClientRect();
    return getComputedStyle(frame).pointerEvents !== "none" &&
      document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === frame;
  });
  await mp.locator('.mob [data-act="mapZoomIn"]').click({ force: true });
  const zoomedInMap = await mobileMap.getAttribute("src");
  await mp.locator('.mob [data-act="mapZoomOut"]').click({ force: true });
  const zoomedOutMap = await mobileMap.getAttribute("src");
  check("mobile map remains interactive and its zoom controls update the embed",
    mapIsInteractive && initialMapZoom.includes("!6i17") &&
    zoomedInMap.includes("!6i18") && zoomedOutMap.includes("!6i17"));
  await mp.locator('.mob .mnav a[href="#m-rooms"]').click({ force: true });
  await mp.waitForTimeout(500);
  check("mobile navigation scrolls to the Rooms section",
    await mp.locator("#m-rooms").evaluate((section) => {
      const box = section.getBoundingClientRect();
      return box.top < window.innerHeight && box.bottom > 0;
    }));
  check("mobile navigation highlights Rooms after navigating there",
    await mp.locator('.mnav a[aria-current="page"] span').textContent() === "Rooms");
  await mp.locator("#m-amenities").evaluate((section) => section.scrollIntoView({ block: "start" }));
  await mp.waitForTimeout(100);
  check("mobile navigation highlights Amenities when scrolling to that section",
    await mp.locator('.mnav a[aria-current="page"] span').textContent() === "Amenities" &&
    await mp.locator(".mnav .mpill").getAttribute("style") === "transform: translateX(100%);");
  await mp.waitForFunction(() => {
    const images = [...document.querySelectorAll("#m-amenities .amen-img img")];
    return images.length === 9 && images.every((image) => image.complete && image.naturalWidth > 0);
  });
  const mobileAmenityFit = await mp.locator("#m-amenities .amen-img img").evaluateAll((images) =>
    images.map((image) => {
      const frame = image.parentElement;
      return Math.abs(frame.clientWidth / frame.clientHeight - image.naturalWidth / image.naturalHeight) < 0.02 &&
        Math.abs(frame.clientWidth - image.clientWidth) <= 1 &&
        Math.abs(frame.clientHeight - image.clientHeight) <= 1;
    }));
  check("amenities: mobile images fill their frames without cropping or blank bands",
    mobileAmenityFit.length === 9 && mobileAmenityFit.every(Boolean));
  await mp.locator("#m-gallery").scrollIntoViewIfNeeded();
  const m0 = await mc();
  check("mobile gallery: shows all 11 desktop photos", m0 === "1 / 11" &&
    await mp.locator("#m-gallery .gcar [data-pick]").count() === 11, m0);
  check("accessibility: mobile fullscreen action uses its visible name",
    await mp.getByRole("button", { name: "Fullscreen", exact: true }).count() === 1);
  await mp.locator("#m-gallery [data-act='next']").first().click();
  await mp.waitForFunction(() => document.querySelector("#m-gallery [data-counter]").textContent === "2 / 11");
  check("mobile gallery: next moves the carousel", (await mc()) !== m0, `${m0} -> ${await mc()}`);
  const galleryBounds = await mp.locator("#m-gallery .gcar").boundingBox();
  const touch = await mp.context().newCDPSession(mp);
  const touchY = galleryBounds.y + galleryBounds.height / 2;
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: galleryBounds.x + galleryBounds.width * 0.7, y: touchY }]
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: galleryBounds.x + galleryBounds.width * 0.3, y: touchY }]
  });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await mp.waitForFunction(() => document.querySelector("#m-gallery [data-counter]").textContent === "3 / 11");
  check("mobile gallery: touch swipe advances the carousel", (await mc()) === "3 / 11");
  await touch.detach();
  await mctx.close();

  // PWA: install card appears on beforeinstallprompt and can be dismissed
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = () => Promise.resolve(); e.userChoice = Promise.resolve({ outcome: "dismissed" });
    window.dispatchEvent(e);
  });
  await page.waitForTimeout(200);
  // The card waits for the intro and about 20s of browsing; the header install button appears at once.
  check("PWA: install button in the header when the browser offers installation", await page.locator("[data-install-open]").first().isVisible());
  check("PWA: install card is held back during the intro", !(await page.locator("[data-install]").isVisible()));
  await page.locator("[data-install-no]").click();
  check("PWA: install card can be dismissed", !(await page.locator("[data-install]").isVisible()));

  // Service worker is active
  const swState = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready; return r.active ? r.active.state : "none";
  });
  check("PWA: service worker active", swState === "activated", swState);

  // Offline: reload from cache, and an unknown page shows the offline page
  await ctx.setOffline(true);
  await page.reload({ waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(500);
  const offlineHome = await page.evaluate(() => document.body.innerText.includes("Datta Srinivasa Nilayam") || document.body.innerText.length > 100);
  check("offline: home page still shows from cache", offlineHome);
  await page.goto(BASE + "/some-missing-page", { waitUntil: "load" }).catch(() => {});
  const offlineText = await page.evaluate(() => document.body.innerText);
  check("offline: unknown page shows the offline fallback", /You are offline/i.test(offlineText), offlineText.slice(0, 60));
  check("offline: Retry uses a working home link",
    await page.locator("a.retry[href='/']").count() === 1);
  await ctx.setOffline(false);

  // Update notification: change sw.js on disk, ask the browser to check, expect the banner
  const swPath = path.join(DIST, "sw.js");
  const original = fs.readFileSync(swPath, "utf8");
  fs.writeFileSync(swPath, original + "\n/* test update */\n");
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  let shown = false;
  for (let i = 0; i < 40 && !shown; i++) {
    await page.waitForTimeout(250);
    shown = await page.locator("[data-sw-update]").isVisible();
  }
  check("update: 'new version is ready' notice appears after a deploy", shown);
  fs.writeFileSync(swPath, original);
  const loadsBeforeUpdate = pageLoads;
  const reloadAfterUpdate = page.waitForEvent("load", { timeout: 5000 }).then(() => true).catch(() => false);
  await page.locator("[data-sw-refresh]").click();
  const didReload = await reloadAfterUpdate;
  check("update: Refresh activates the waiting worker and reloads once", didReload && pageLoads === loadsBeforeUpdate + 1,
    `loads=${loadsBeforeUpdate} -> ${pageLoads}`);

  check("no page errors in functional flows", errors.length === 0, errors.slice(0, 3).join(" | "));
  await page.screenshot({ path: path.join(OUT, "flow-gallery-desktop.png"), fullPage: false });
  await browser.close();
  fs.writeFileSync(path.join(OUT, "flows-report.txt"), report.join("\n") + "\n");
  console.log(report.join("\n"));
  console.log(failures ? `\n${failures} flow check(s) failed` : "\nAll flow checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
