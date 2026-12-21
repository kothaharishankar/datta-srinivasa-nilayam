/* Browser checks for the built site: layout at every target width, console errors,
   broken images, key interactions and PWA files. Requires a running preview server
   (npm run preview) and Playwright with a Chromium build (npx playwright install chromium).
   Set BASE_URL to test another address. Screenshots go to test-results/. */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE_URL || "http://localhost:4173";
const OUT = path.join(__dirname, "..", "test-results");
fs.mkdirSync(OUT, { recursive: true });
const WIDTHS = [1920, 1600, 1440, 1366, 1280, 1100, 1024, 900, 820, 768, 700, 699, 430, 414, 390, 375, 360];
const SHOTS = new Set([1440, 1024, 900, 768, 390]);

let failures = 0;
const report = [];
function check(name, ok, detail = "") {
  report.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
  if (!ok) failures++;
}

(async () => {
  const projectRoot = path.join(__dirname, "..");
  check("source mirrors match the deployed HTML and CSS",
    fs.readFileSync(path.join(projectRoot, "public", "index.html"), "utf8") ===
      fs.readFileSync(path.join(projectRoot, "src-index.html"), "utf8") &&
    fs.readFileSync(path.join(projectRoot, "public", "assets", "site.css"), "utf8") ===
      fs.readFileSync(path.join(projectRoot, "src-site.css"), "utf8"));
  const browser = await chromium.launch();
  for (const width of WIDTHS) {
    const mobile = width < 700;
    const ctx = await browser.newContext({
      viewport: { width, height: mobile ? 844 : 900 },
      isMobile: mobile, hasTouch: mobile,
      deviceScaleFactor: SHOTS.has(width) ? 2 : 1,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => {
      // Font requests can fail when a test runs offline; they are not page errors.
      const src = (m.location() && m.location().url) || "";
      if (m.type() === "error" && !/fonts\.(googleapis|gstatic)\.com/.test(src)) errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.waitForTimeout(400);

    if (width === 1920) {
      const seo = await page.evaluate(() => ({
        title: document.title,
        unresolved: document.documentElement.outerHTML.includes("__SITE_URL__") ||
          document.documentElement.outerHTML.includes("__DIRECTIONS_URL__") ||
          document.documentElement.outerHTML.includes("__GOOGLE_SITE_VERIFICATION__"),
        faqCount: document.querySelectorAll(".faq-block details").length,
      }));
      check("SEO: descriptive page title and no unfilled deployment placeholders",
        seo.title.includes("Datta Srinivasa Nilayam") && seo.title.includes("Pithapuram") && !seo.unresolved,
        JSON.stringify(seo));
      check("SEO: one four-question FAQ per responsive layout", seo.faqCount === 8, `details=${seo.faqCount}`);
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`no horizontal scroll @${width}px`, overflow <= 1, `overflow=${overflow}px`);

    const broken = await page.evaluate(() =>
      [...document.images].filter((i) => i.loading !== "lazy" && i.complete && i.naturalWidth === 0).map((i) => i.getAttribute("src")));
    check(`no broken images @${width}px`, broken.length === 0, broken.slice(0, 3).join(", "));

    const visibleLayout = await page.evaluate(() => ({
      desk: getComputedStyle(document.querySelector(".desk")).display,
      mob: getComputedStyle(document.querySelector(".mob")).display,
    }));
    const expected = mobile ? "mobile" : "desktop";
    check(`layout switch @${width}px shows ${expected}`,
      expected === "mobile" ? visibleLayout.mob !== "none" && visibleLayout.desk === "none" : visibleLayout.desk !== "none" && visibleLayout.mob === "none");

    if (width === 1440 || width === 390) {
      const introSelector = mobile ? ".mob .intro" : ".desk .intro";
      const timing = await page.locator(introSelector).evaluate((intro) => ({
        logoDuration: getComputedStyle(intro.querySelector(".logo")).animationDuration,
        introDelay: getComputedStyle(intro).animationDelay,
      }));
      check(`logo animation lasts 3.2s @${width}px`, timing.logoDuration === "3.2s", timing.logoDuration);
      check(`intro remains until its curtains finish @${width}px`, timing.introDelay === "4.1s", timing.introDelay);
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(OUT, `logo-animation-${expected}.png`) });
      await page.waitForTimeout(2900);
      const introHidden = await page.locator(introSelector).evaluate((intro) => getComputedStyle(intro).visibility === "hidden");
      check(`intro completes without interruption @${width}px`, introHidden);
    }

    if (width === 1440 || width === 390) {
      const jai = await page.evaluate(() => document.body.innerText.includes("Jai Gurudatta"));
      check(`"Jai Gurudatta" removed @${width}px`, !jai);
      const fab = await page.evaluate(() => document.querySelectorAll(".fab").length);
      check(`no floating WhatsApp or call buttons @${width}px`, fab === 0, `fab=${fab}`);
    }

    if (width === 390) {
      const whatsappColor = await page.locator('.mob #m-top a[aria-label="Chat on WhatsApp"]')
        .evaluate((link) => getComputedStyle(link).backgroundColor);
      check("mobile WhatsApp icon uses dark green", whatsappColor === "rgb(23, 63, 50)", whatsappColor);
      const mobileDateLimits = await page.locator(".mob #m-enquiry input[type=date]").evaluateAll((inputs) => {
        const d = new Date();
        const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        return { today, mins: inputs.map((input) => input.min) };
      });
      check("mobile booking dates cannot precede today",
        mobileDateLimits.mins.length === 2 && mobileDateLimits.mins.every((min) => min === mobileDateLimits.today),
        mobileDateLimits.mins.join(", "));
    }

    check(`no console errors @${width}px`, errors.length === 0,
      errors.slice(0, 2).join(" | "));

    if (SHOTS.has(width)) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(7500);
      await page.screenshot({ path: path.join(OUT, `hero-${width}.png`) });
    }
    await ctx.close();
  }

  // Interactions at desktop and mobile widths
  for (const [label, viewport, mobile] of [["desktop", { width: 1440, height: 900 }, false], ["mobile", { width: 390, height: 844 }, true]]) {
    const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage();
    const errors = [];
    const youtubeRequests = [];
    page.on("request", (request) => {
      if (request.url().startsWith("https://www.youtube-nocookie.com/")) youtubeRequests.push(request.url());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE + "/");
    await page.waitForTimeout(600);
    check(`${label}: YouTube is not requested before Play`, youtubeRequests.length === 0);
    const sec = mobile ? "#m-rooms" : "#rooms";
    const gal = mobile ? "#m-gallery" : "#gallery";

    await page.locator(`${sec}`).first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    await page.locator(`${sec} [data-act="pickNon"]`).first().click({ force: true });
    await page.waitForTimeout(1100);
    const nonOpacity = await page.locator(`${sec} [data-room="non"]`).first().evaluate((el) => getComputedStyle(el).opacity);
    check(`${label}: Non-AC rooms toggle shows non-AC photo`, Number(nonOpacity) > 0.5, `opacity=${nonOpacity}`);

    const counterBefore = await page.locator(`${gal} [data-counter]`).first().textContent();
    await page.locator(`${gal} [data-act="next"]`).first().click({ force: true });
    await page.waitForTimeout(100);
    const counterAfter = await page.locator(`${gal} [data-counter]`).first().textContent();
    check(`${label}: gallery next moves the counter`, counterBefore !== counterAfter, `${counterBefore} -> ${counterAfter}`);

    await page.locator(`${gal} [data-act="openLight"]`).first().click({ force: true });
    await page.waitForTimeout(400);
    const lbOpen = await page.locator(`${gal} [data-show="lightOpen"] .lightbox`).first().isVisible();
    check(`${label}: fullscreen lightbox opens`, lbOpen);
    await page.keyboard.press("Escape");

    const enq = sec.includes("m-") ? "#m-enquiry" : "#enquiry";
    check(`${label}: rooms buttons link straight to WhatsApp`, (await page.locator(`${sec} a[href^="https://wa.me/"]`).count()) >= 2);
    await page.locator(`${enq} form`).first().evaluate((f) => f.requestSubmit());
    const err = await page.locator(`${enq} [data-err='ci']`).first().textContent();
    check(`${label}: enquiry validation shows errors`, err.length > 0, err);
    check(`${label}: enquiry errors expose invalid state and live announcements`,
      await page.locator(`${enq} input[data-bind='ci']`).getAttribute("aria-invalid") === "true" &&
      await page.locator(`${enq} [data-err='ci']`).getAttribute("role") === "status");

    const tourCard = page.locator(`${mobile ? ".mob" : ".desk"} .room-tour-card`).first();
    await tourCard.scrollIntoViewIfNeeded();
    const poster = tourCard.locator(".room-tour-poster");
    await poster.evaluate((image) => image.decode());
    const posterState = await tourCard.evaluate((card) => {
      const image = card.querySelector(".room-tour-poster");
      const cardRect = card.getBoundingClientRect();
      const imageRect = image.getBoundingClientRect();
      const style = getComputedStyle(card);
      const contentWidth = cardRect.width - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
      const contentHeight = cardRect.height - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth);
      return {
        cardRatio: cardRect.width / cardRect.height,
        naturalRatio: image.naturalWidth / image.naturalHeight,
        fit: getComputedStyle(image).objectFit,
        width: image.naturalWidth,
        height: image.naturalHeight,
        fillsFrame: Math.abs(contentWidth - imageRect.width) < 1 && Math.abs(contentHeight - imageRect.height) < 1,
      };
    });
    check(`${label}: supplied original 3:4 thumbnail fills the tour frame`,
      posterState.width === 768 && posterState.height === 1024 &&
      Math.abs(posterState.cardRatio - 0.75) < 0.01 &&
      posterState.naturalRatio === 0.75 && posterState.fit === "contain" && posterState.fillsFrame,
      JSON.stringify(posterState));
    await tourCard.locator("[data-room-tour-play]").click();
    await page.waitForFunction(() => {
      const player = document.querySelector(".room-tour-player");
      return player && player.src.includes("youtube-nocookie.com/embed/XpYnfxBzNCw");
    });
    const playerState = await page.locator(".room-tour-player").evaluate((player) => ({
      src: player.src,
      count: document.querySelectorAll(".room-tour-player").length,
      fullscreen: player.allowFullscreen,
      loading: player.getAttribute("loading"),
      fillsFrame: (() => {
        const card = player.closest(".room-tour-card");
        const cardRect = card.getBoundingClientRect();
        const playerRect = player.getBoundingClientRect();
        const style = getComputedStyle(card);
        const contentWidth = cardRect.width - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
        const contentHeight = cardRect.height - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth);
        return Math.abs(contentWidth - playerRect.width) < 1 && Math.abs(contentHeight - playerRect.height) < 1;
      })(),
    }));
    check(`${label}: Play creates one YouTube player with autoplay, inline, controls and fullscreen`,
      playerState.count === 1 &&
      playerState.src === "https://www.youtube-nocookie.com/embed/XpYnfxBzNCw?autoplay=1&mute=1&playsinline=1&controls=1&fs=1" &&
      playerState.fullscreen && playerState.loading === null && playerState.fillsFrame,
      JSON.stringify(playerState));
    await page.waitForTimeout(500);
    check(`${label}: YouTube is requested only after Play`,
      youtubeRequests.some((url) => url.startsWith("https://www.youtube-nocookie.com/embed/XpYnfxBzNCw")));

    check(`${label}: no page errors during interactions`, errors.length === 0, errors.join(" | "));
    await ctx.close();
  }

  // PWA and SEO files
  const pwa = await (await browser.newPage()).goto(BASE + "/manifest.webmanifest");
  check("manifest.webmanifest served", pwa && pwa.ok());
  const sw = await (await browser.newPage()).goto(BASE + "/sw.js");
  check("sw.js served", sw && sw.ok());
  const robots = await (await browser.newPage()).goto(BASE + "/robots.txt");
  check("robots.txt served", robots && robots.ok());
  const sitemap = await (await browser.newPage()).goto(BASE + "/sitemap.xml");
  check("sitemap.xml served", sitemap && sitemap.ok());
  if (sitemap && sitemap.ok()) {
    const sitemapText = await sitemap.text();
    check("SEO: sitemap contains no invalid relative or placeholder URL",
      !/<loc>\s*\/?<\/loc>|your-domain\.example/.test(sitemapText));
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT, "report.txt"), report.join("\n") + "\n");
  console.log(report.join("\n"));
  console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
