
/* Datta Srinivasa Nilayam: interactions for desktop and mobile.
   Includes rooms, gallery, booking, amenities, PWA and navigation. */

(function () {
  "use strict";

  var D = window.DSN_DATA;
  var WA = D.waNumber, TEL = D.telNumber;
  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(s, r) {
    return (r || document).querySelector(s);
  }

  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }

  function sectionOf(el) {
    return el.closest("section") || document.body;
  }

  function setHidden(el, hidden) {
    if (el) el.hidden = !!hidden;
  }

  /* ---------- Amenities: expandable cards ---------- */

  function getAmenityCards(section) {
    if (!section) return [];

    if (section.id === "amenities") {
      return $$(".amen", section).filter(function (card) {
        return !card.querySelector('img[alt="Family-Friendly Rooms"]');
      });
    }

    if (section.id === "m-amenities") {
      return $$("article", section).filter(function (card) {
        return !card.querySelector('img[alt="Family-Friendly Rooms"]');
      });
    }

    return [];
  }

  function closeAmenityCards(section) {
    getAmenityCards(section).forEach(function (card) {
      card.classList.remove("is-active");
      card.setAttribute("aria-expanded", "false");
    });
  }

  function toggleAmenityCard(card) {
    if (!card) return;

    var section = card.closest("#amenities, #m-amenities");
    if (!section) return;

    var wasOpen = card.classList.contains("is-active");

    closeAmenityCards(section);

    if (!wasOpen) {
      card.classList.add("is-active");
      card.setAttribute("aria-expanded", "true");
    }
  }

  function initAmenities() {
    var sections = [
      $("#amenities"),
      $("#m-amenities")
    ].filter(Boolean);

    sections.forEach(function (section) {
      getAmenityCards(section).forEach(function (card) {
        card.setAttribute("tabindex", "0");
        card.setAttribute("role", "button");
        card.setAttribute("aria-expanded", "false");
      });
    });

    document.addEventListener("click", function (ev) {
      var card = ev.target.closest("#amenities .amen, #m-amenities article");

      if (!card) return;

      if (card.querySelector('img[alt="Family-Friendly Rooms"]')) return;

      toggleAmenityCard(card);
    });

    document.addEventListener("keydown", function (ev) {
      var card = ev.target.closest("#amenities .amen, #m-amenities article");

      if (!card) return;

      if (card.querySelector('img[alt="Family-Friendly Rooms"]')) return;

      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        toggleAmenityCard(card);
      }
    });
  }

  /* ---------- Rooms: AC / Non-AC toggle ---------- */

  var ROOM_FORMULA = {
    desk: { txt: { ac: "0px", non: "14px" } },
    mob: { txt: { ac: "0px", non: "12px" } }
  };

  function applyRoom(sec, type) {
    var variant = sec.classList.contains("mob") ||
      sec.closest(".mob") ? "mob" : "desk";

    var ac = type === "ac";
    var txtY = ROOM_FORMULA[variant].txt;

    $$("[data-room]", sec).forEach(function (el) {
      var isAc = el.getAttribute("data-room") === "ac";
      var show = isAc === ac;

      el.style.opacity = show ? "1" : "0";
      el.style.visibility = show ? "visible" : "hidden";

      if (el.tagName === "IMG") {
        el.style.transform = "scale(" +
          (isAc ? (ac ? 1 : 1.04) : (ac ? 1.04 : 1)) + ")";
      } else {
        el.style.transform = "translateY(" +
          (show ? "0px" : txtY.non) + ")";
      }
    });

    $$("[data-seg]", sec).forEach(function (btn) {
      var isAc = btn.getAttribute("data-seg") === "ac";
      var on = isAc === ac;

      btn.style.background = on ? "#173F32" : "transparent";
      btn.style.color = on ? "#F8F5ED" : "#173F32";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });

    sec.dataset.roomType = type;
  }

  function setRoom(sec, type) {
    applyRoom(sec, type);
  }

  /* ---------- Google Maps zoom ---------- */

  function setMapZoom(sec, change) {
    var map = $(".location-map-embed", sec);
    var src = map && map.getAttribute("src");
    var match = src && src.match(/!6i(\d+)/);

    if (!match) {
      console.error(
        "Unable to change map zoom: the Google Maps embed URL has no zoom value."
      );
      return;
    }

    var next = Math.max(
      14,
      Math.min(20, Number(match[1]) + change)
    );

    if (next !== Number(match[1])) {
      map.setAttribute(
        "src",
        src.replace(/!6i\d+/, "!6i" + next)
      );
    }
  }

  /* ---------- Room virtual tour ---------- */

  function initRoomTour() {
    var buttons = $$("[data-room-tour-play]");
    var desktopCard = $(".desk .room-tour-card");
    var mobileCard = $(".mob .room-tour-card");

    var mobileQuery = window.matchMedia &&
      window.matchMedia("(max-width:699px)");

    var player = null;

    function placePlayer() {
      if (!player) return;

      var target = mobileQuery && mobileQuery.matches
        ? mobileCard
        : desktopCard;

      if (!target || player.parentNode === target) return;

      target.appendChild(player);
      showPlayer(target);
    }

    function showPlayer(card) {
      var poster = $(".room-tour-poster", card);
      var overlay = $(".room-tour-overlay", card);

      if (poster) poster.hidden = true;
      if (overlay) overlay.hidden = true;
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        var card = button.closest(".room-tour-card");

        if (!card) return;

        if (!player) {
          player = document.createElement("iframe");
          player.className = "room-tour-player";
          player.title = "Datta Srinivasa Nilayam virtual tour";
          player.referrerPolicy = "strict-origin-when-cross-origin";
          player.allow =
            "autoplay; encrypted-media; fullscreen; picture-in-picture";
          player.allowFullscreen = true;
        }

        card.appendChild(player);
        showPlayer(card);

        if (!player.getAttribute("src")) {
          player.src =
            "https://www.youtube-nocookie.com/embed/XpYnfxBzNCw?autoplay=1&mute=1&playsinline=1&controls=1&fs=1";
        }
      });
    });

    if (mobileQuery) {
      if (mobileQuery.addEventListener) {
        mobileQuery.addEventListener("change", placePlayer);
      } else {
        mobileQuery.addListener(placePlayer);
      }
    }
  }

  /* ---------- Gallery carousel + lightbox ---------- */

  function slideStyle(variant, rel, a) {
    if (variant === "desk") {
      var w = a === 0 ? 560 : a === 1 ? 360 : 280;
      var h = a === 0 ? 600 : a === 1 ? 430 : 340;
      var tx = a === 0 ? 0 : rel * (a === 1 ? 430 : 760);
      var op = a === 0 ? 1 : a === 1 ? 0.95 : a === 2 ? 0.5 : 0;

      return {
        w: w,
        h: h,
        tx: tx,
        op: op,
        vis: a > 2 ? "hidden" : "visible",
        scale: a === 0 ? 1 : 0.96,
        shadow: a === 0 ? 0.18 : 0.08
      };
    }

    return {
      w: a === 0 ? 240 : 186,
      h: a === 0 ? 330 : 260,
      tx: a === 0 ? 0 : rel * 227,
      op: a === 0 ? 1 : a === 1 ? 0.55 : 0,
      vis: a > 1 ? "hidden" : "visible",
      scale: 1,
      shadow: 0
    };
  }

  function gRender(sec) {
    var g = sec._g;
    var n = g.items.length;
    var idx = g.idx;
    var car = $(".gcar", sec);

    g.items.forEach(function (item, i) {
      var rel = ((i - idx) % n + n) % n;

      if (rel > n / 2) rel -= n;

      var a = Math.abs(rel);
      var s = slideStyle(g.variant, rel, a);
      var fig = g.figs[i];

      fig.style.cssText =
        "position:absolute;left:50%;top:50%;width:" + s.w +
        "px;height:" + s.h + "px;" +
        "transform:translate(-50%,-50%) translateX(" + s.tx +
        "px) scale(" + s.scale + ");" +
        "opacity:" + s.op + ";visibility:" + s.vis +
        ";z-index:" + (3 - a) + ";" +
        "border-radius:6px;overflow:hidden;cursor:pointer;margin:0;" +
        (g.variant === "desk"
          ? "box-shadow:0 22px 48px rgba(25,27,24," + s.shadow + ");"
          : "") +
        "transition:transform .9s cubic-bezier(.2,.7,.1,1)," +
        "opacity .7s ease,width .9s cubic-bezier(.2,.7,.1,1)," +
        "height .9s cubic-bezier(.2,.7,.1,1);";
    });

    g.dots.forEach(function (b, i) {
      b.style.width = (i === idx
        ? (g.variant === "desk" ? 28 : 22)
        : (g.variant === "desk" ? 10 : 8)) + "px";

      b.style.background = i === idx
        ? "#173F32"
        : "rgba(23,63,50,.25)";

      b.setAttribute("aria-current", i === idx ? "true" : "false");
    });

    var cur = g.items[idx];

    $$("[data-counter]", sec).forEach(function (c) {
      c.textContent = (idx + 1) + " / " + n;
    });

    $$("[data-lb-caption]", sec).forEach(function (c) {
      c.textContent = cur.caption;
    });

    var lbImg = $("[data-lb-img]", sec);

    if (lbImg) {
      lbImg.src = cur.src;
      lbImg.srcset = cur.sm + " 800w, " + cur.src + " " + cur.w + "w";
      lbImg.alt = cur.alt;
    }

    var lb = $('[data-show="lightOpen"]', sec);

    setHidden(lb, !g.light);

    if (g.light) {
      var closeBtn = $('[data-act="closeLight"]', sec);

      if (closeBtn && !lb.contains(document.activeElement)) {
        closeBtn.focus({ preventScroll: true });
      }
    }
  }

  function gStep(sec, d) {
    var g = sec._g;

    g.idx = (
      (g.idx + d) % g.items.length + g.items.length
    ) % g.items.length;

    gRender(sec);
  }

  function gSelect(sec, i) {
    var g = sec._g;

    if (i === g.idx) {
      g.light = true;
    } else {
      g.idx = i;
    }

    gRender(sec);
  }

  function gLight(sec, open) {
    sec._g.light = open;
    gRender(sec);
  }

  function initGallery(sec) {
    var car = $(".gcar", sec);

    if (!car) return;

    var variant = car.getAttribute("data-gcar") === "mob"
      ? "mob"
      : "desk";

    var items = D.desk;

    var g = sec._g = {
      idx: 0,
      items: items,
      variant: variant,
      figs: [],
      dots: [],
      light: false
    };

    items.forEach(function (item, i) {
      var fig = document.createElement("figure");

      fig.setAttribute("role", "button");
      fig.setAttribute("tabindex", "-1");
      fig.setAttribute("aria-label", "Show " + item.caption);
      fig.dataset.pick = i;

      var img = document.createElement("img");

      img.src = item.src;
      img.srcset = item.sm + " 800w, " + item.src + " " + item.w + "w";
      img.sizes = variant === "desk" ? "560px" : "240px";
      img.alt = item.alt;
      img.loading = "lazy";
      img.decoding = "async";

      fig.appendChild(img);
      car.appendChild(fig);
      g.figs.push(fig);
    });

    var dots = $("[data-dots]", sec);

    if (dots) {
      items.forEach(function (item, i) {
        var b = document.createElement("button");

        b.type = "button";
        b.dataset.pick = i;
        b.setAttribute("aria-label", "Show photo " + (i + 1));

        b.style.cssText =
          "height:" + (variant === "desk" ? 10 : 8) +
          "px;border-radius:99px;padding:0;border:0;cursor:pointer;" +
          "transition:all .5s ease;";

        dots.appendChild(b);
        g.dots.push(b);
      });
    }

    gRender(sec);
  }

  /* ---------- Booking enquiry ---------- */

  var enq = {
    open: false,
    done: false,
    tried: false,
    f: {
      type: "AC",
      rooms: "1",
      guests: "1",
      ci: "",
      co: "",
      time: "",
      name: "",
      phone: "",
      notes: ""
    }
  };

  function todayStr() {
    var d = new Date();

    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  function validate(f) {
    var e = {};
    var today = todayStr();

    if (!f.ci) {
      e.ci = "Choose a check-in date.";
    } else if (f.ci < today) {
      e.ci = "Check-in cannot be in the past.";
    }

    if (!f.co) {
      e.co = "Choose a check-out date.";
    } else if (f.ci && f.co <= f.ci) {
      e.co = "Check-out must be after check-in.";
    }

    var rooms = parseInt(f.rooms, 10) || 1;
    var guests = parseInt(f.guests, 10) || 0;

    if (!guests) {
      e.guests = "Select the number of guests.";
    } else if (guests > rooms * 3) {
      e.guests =
        "Maximum 3 guests per room. Add a room or reduce guests.";
    }

    if (!f.time) e.time = "Choose an arrival time.";

    if (!f.name || f.name.trim().length < 2) {
      e.name = "Enter the guest name.";
    }

    var digits = (f.phone || "")
      .replace(/\D/g, "")
      .replace(/^91(?=\d{10}$)/, "");

    if (!/^[6-9]\d{9}$/.test(digits)) {
      e.phone = "Enter a valid 10-digit mobile number.";
    }

    return {
      errors: e,
      rooms: rooms,
      guests: guests,
      digits: digits
    };
  }

  function fmtDate(d) {
    return d ? d.split("-").reverse().join("-") : "";
  }

  function enqLink(f, v) {
    var msg = [
      "*Booking enquiry - Datta Srinivasa Nilayam, Pithapuram*",
      "This is an enquiry, not a confirmed reservation. Please confirm availability.",
      "",
      "Room type: " + (f.type === "AC" ? "AC room" : "Non-AC room"),
      "Number of rooms: " + v.rooms,
      "Number of guests: " + v.guests + " (max 3 per room)",
      "Check-in: " + fmtDate(f.ci),
      "Check-out: " + fmtDate(f.co),
      "Arrival time: " + f.time,
      "Guest name: " + f.name.trim(),
      "Phone: +91 " + v.digits,
      "Additional requests: " + (f.notes.trim() || "None")
    ].join("\n");

    return "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);
  }

  function syncGuestOptions() {
    var maxGuests = (parseInt(enq.f.rooms, 10) || 1) * 3;

    $$("select[data-bind='guests']").forEach(function (select) {
      while (select.options.length > maxGuests) {
        select.remove(select.options.length - 1);
      }

      for (
        var count = select.options.length + 1;
        count <= maxGuests;
        count++
      ) {
        var option = document.createElement("option");

        option.value = String(count);
        option.textContent = count + " guests";

        select.appendChild(option);
      }
    });
  }

  function enqRender() {
    var v = validate(enq.f);
    var e = enq.tried ? v.errors : {};

    $$('[data-show="enqOpen"]').forEach(function (el) {
      setHidden(el, !enq.open);
    });

    $$('[data-show="enqDone"]').forEach(function (el) {
      setHidden(el, !enq.done);
    });

    $$('[data-show="enqFormOpen"]').forEach(function (el) {
      setHidden(el, enq.done);
    });

    $$("[data-bind-text='enqTitle']").forEach(function (el) {
      el.textContent = enq.f.type === "AC"
        ? "AC room enquiry"
        : "Non-AC room enquiry";
    });

    $$("[data-min]").forEach(function (el) {
      el.min = todayStr();
    });

    $$("[data-enq-link]").forEach(function (el) {
      el.href = enqLink(enq.f, v);
    });

    syncGuestOptions();

    $$("[data-bind]").forEach(function (el) {
      var k = el.getAttribute("data-bind");

      if (el.value !== String(enq.f[k] || "")) {
        el.value = enq.f[k] || "";
      }
    });

    $$("[data-bind]").forEach(function (el) {
      var k = el.getAttribute("data-bind");

      if (e[k]) {
        el.setAttribute("aria-invalid", "true");
      } else {
        el.removeAttribute("aria-invalid");
      }
    });

    $$("[data-err]").forEach(function (el) {
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");

      el.textContent = e[el.getAttribute("data-err")] || "";
    });

    var panel = $(".enq-panel");

    if (panel && enq.open && !panel.contains(document.activeElement)) {
      var first = $("button.enq-x", panel);

      if (first) first.focus({ preventScroll: true });
    }
  }

  function enqOpen(type) {
    enq.open = true;
    enq.done = false;
    enq.tried = false;
    enq.f.type = type;

    enqRender();
  }

  /* ---------- Event delegation ---------- */

  document.addEventListener("click", function (ev) {
    var pick = ev.target.closest("[data-pick]");

    if (pick) {
      var sec = sectionOf(pick);

      if (sec._g) {
        gSelect(sec, parseInt(pick.dataset.pick, 10));
      }

      return;
    }

    var el = ev.target.closest("[data-act]");

    if (!el) return;

    var act = el.getAttribute("data-act");
    var sec2 = sectionOf(el);

    switch (act) {
      case "pickAc":
        setRoom(sec2, "ac");
        break;

      case "pickNon":
        setRoom(sec2, "non");
        break;

      case "enqOpenAc":
        enqOpen("AC");
        break;

      case "enqOpenNon":
        enqOpen("Non-AC");
        break;

      case "enqClose":
        enq.open = false;
        enqRender();
        break;

      case "enqStop":
        break;

      case "mapZoomIn":
        setMapZoom(sec2, 1);
        break;

      case "mapZoomOut":
        setMapZoom(sec2, -1);
        break;

      case "prev":
        if (sec2._g) gStep(sec2, -1);
        break;

      case "next":
        if (sec2._g) gStep(sec2, 1);
        break;

      case "openLight":
        if (sec2._g) gLight(sec2, true);
        break;

      case "closeLight":
        if (sec2._g) gLight(sec2, false);
        break;
    }
  });

  document.addEventListener("submit", function (ev) {
    var form = ev.target;

    if (
      form.getAttribute &&
      form.getAttribute("data-act") === "enqSubmit"
    ) {
      ev.preventDefault();

      enq.tried = true;
      enq.done = Object.keys(validate(enq.f).errors).length === 0;

      enqRender();
    }
  });

  document.addEventListener("change", function (ev) {
    var k = ev.target.getAttribute &&
      ev.target.getAttribute("data-set");

    if (!k) return;

    enq.f[k] = ev.target.value;

    if (k === "rooms") {
      var maxGuests = (parseInt(enq.f.rooms, 10) || 1) * 3;

      if ((parseInt(enq.f.guests, 10) || 0) > maxGuests) {
        enq.f.guests = String(maxGuests);
      }
    }

    enq.done = false;
    enqRender();
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && enq.open) {
      enq.open = false;
      enqRender();
      return;
    }

    var host = ev.target.closest &&
      ev.target.closest("[data-on-key]");

    if (!host) return;

    var sec = sectionOf(host);

    if (!sec._g) return;

    if (ev.key === "ArrowRight") gStep(sec, 1);
    if (ev.key === "ArrowLeft") gStep(sec, -1);

    if (ev.key === "Escape" && sec._g.light) {
      gLight(sec, false);
    }
  });

  /* Lightbox Escape */

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") return;

    $$('[data-show="lightOpen"]').forEach(function (lb) {
      if (!lb.hidden) {
        var sec = sectionOf(lb);

        if (sec._g) gLight(sec, false);
      }
    });
  });

  /* Touch swipe on carousels */

  $$("[data-on-touch-start]").forEach(function (el) {
    var x0 = 0;

    el.addEventListener("touchstart", function (e) {
      x0 = e.touches[0].clientX;
    }, { passive: true });

    el.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - x0;
      var sec = sectionOf(el);

      if (!sec._g) return;

      if (dx < -40) {
        gStep(sec, 1);
      } else if (dx > 40) {
        gStep(sec, -1);
      }
    }, { passive: true });
  });

  /* Hero parallax */

  $$("[data-on-move]").forEach(function (el) {
    if (reduceMotion) return;

    el.addEventListener("mousemove", function (e) {
      var r = el.getBoundingClientRect();

      el.style.setProperty(
        "--mx",
        ((e.clientX - r.left) / r.width - 0.5).toFixed(3)
      );

      el.style.setProperty(
        "--my",
        ((e.clientY - r.top) / r.height - 0.5).toFixed(3)
      );
    });
  });

  /* ---------- Init ---------- */

  function init() {
    $$(".desk #rooms, .mob #m-rooms").forEach(function (sec) {
      setRoom(sec, "ac");
    });

    $$("section").forEach(function (sec) {
      if ($(".gcar", sec)) initGallery(sec);
    });

    initAmenities();
    initRoomTour();
    enqRender();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  /* ---------- PWA: install prompt ---------- */

  var DAY_MS = 86400000;
  var COOLDOWN_MS = 14 * DAY_MS;
  var BROWSE_MS = 20000;

  var deferredInstall = null;
  var shownCard = false;

  var standalone =
    (window.matchMedia &&
      window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;

  var ua = navigator.userAgent || "";

  var mobileDevice =
    /android|iphone|ipad|ipod/i.test(ua) ||
    (!!(
      window.matchMedia &&
      window.matchMedia("(max-width: 699px)").matches
    ) && navigator.maxTouchPoints > 0);

  var iosSafari =
    /iphone|ipad|ipod/i.test(ua) &&
    /safari/i.test(ua) &&
    !/crios|fxios|edgios|opios/i.test(ua);

  function store(k, v) {
    try {
      if (v === undefined) {
        return window.localStorage.getItem(k);
      }

      window.localStorage.setItem(k, v);
    } catch (e) {
      return null;
    }

    return null;
  }

  function isInstalled() {
    return standalone || store("dsn-installed") === "1";
  }

  function inCooldown() {
    var t = parseInt(
      store("dsn-install-dismissed-at") || "0",
      10
    );

    return !!t && Date.now() - t < COOLDOWN_MS;
  }

  var installCard = $("[data-install]");
  var installBtns = document.querySelectorAll("[data-install-open]");

  var iosMode = iosSafari && !standalone;

  function canInstall() {
    return !isInstalled() &&
      (!!deferredInstall || iosMode || mobileDevice);
  }

  function refreshInstallUi() {
    var manualMode =
      mobileDevice && !deferredInstall && !iosMode;

    for (var i = 0; i < installBtns.length; i++) {
      setHidden(installBtns[i], !canInstall());
    }

    if (installCard) {
      setHidden(
        installCard.querySelector("[data-install-yes]"),
        iosMode || manualMode
      );

      setHidden(
        installCard.querySelector("[data-ios-text]"),
        !iosMode
      );

      setHidden(
        installCard.querySelector("[data-manual-text]"),
        !manualMode
      );
    }
  }

  function showCard() {
    refreshInstallUi();
    setHidden(installCard, false);
    shownCard = true;
  }

  function hideCard(remember) {
    setHidden(installCard, true);

    if (remember) {
      store("dsn-install-dismissed-at", String(Date.now()));
    }
  }

  function startInstall() {
    if (iosMode || !deferredInstall) {
      showCard();
      return;
    }

    var prompt = deferredInstall;
    deferredInstall = null;

    prompt.prompt();

    prompt.userChoice.then(function (choice) {
      if (choice && choice.outcome === "accepted") {
        store("dsn-installed", "1");
        hideCard(false);
      } else {
        hideCard(true);
      }

      refreshInstallUi();
    }).catch(function () {
      hideCard(true);
      refreshInstallUi();
    });
  }

  function scheduleCard() {
    if (shownCard || isInstalled() || inCooldown()) return;

    var introMs = 4100;

    setTimeout(function () {
      if (!shownCard && canInstall() && !inCooldown()) {
        showCard();
      }
    }, Math.max(0, introMs - performance.now()) + BROWSE_MS);
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstall = e;
    refreshInstallUi();
    scheduleCard();
  });

  if (iosMode && !isInstalled()) {
    refreshInstallUi();
    scheduleCard();
  }

  for (var b = 0; b < installBtns.length; b++) {
    installBtns[b].addEventListener("click", function () {
      if (iosMode) {
        showCard();
      } else {
        startInstall();
      }
    });
  }

  var installYes = installCard &&
    installCard.querySelector("[data-install-yes]");

  var installNo = installCard &&
    installCard.querySelector("[data-install-no]");

  if (installYes) {
    installYes.addEventListener("click", startInstall);
  }

  if (installNo) {
    installNo.addEventListener("click", function () {
      hideCard(true);
    });
  }

  window.addEventListener("appinstalled", function () {
    store("dsn-installed", "1");
    hideCard(false);
    refreshInstallUi();
  });

  refreshInstallUi();

  /* ---------- Service worker ---------- */

  if ("serviceWorker" in navigator) {
    var reloading = false;
    var hadController = !!navigator.serviceWorker.controller;

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      function () {
        if (!hadController) {
          hadController = true;
          return;
        }

        if (reloading) return;

        reloading = true;
        window.location.reload();
      }
    );

    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing;

          nw.addEventListener("statechange", function () {
            if (
              nw.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setHidden($("[data-sw-update]"), false);
            }
          });
        });
// Show update notification if a new version is already waiting
if (reg.waiting && navigator.serviceWorker.controller) {
  setHidden($("[data-sw-update]"), false);
}
        var refresh = $("[data-sw-refresh]");

        if (refresh) {
          refresh.addEventListener("click", function () {
            if (reg.waiting) {
              reg.waiting.postMessage({ type: "SKIP_WAITING" });
            }
          });
        }
reg.update().catch(function () {});
        setInterval(function () {
          reg.update().catch(function () {});
        }, 60 * 60 * 1000);

      }).catch(function () {
        /* Offline or unsupported: the site still works. */
      });
    });
  }

})();

/* ---------- Mobile bottom navigation ---------- */

(function () {
  function initMobileBar() {
    var nav = document.querySelector(".mnav");

    if (!nav) return;

    var pill = nav.querySelector(".mpill");

    if (!pill) return;

    var links = [].slice.call(nav.querySelectorAll("a"));

    var sections = links.map(function (a) {
      var id = (a.getAttribute("href") || "").replace(/^#/, "");

      return id && document.getElementById(id);
    });

    var locationLink = nav.querySelector('a[href="#m-location"]');

    if (locationLink) {
      locationLink.setAttribute("aria-label", "Location");

      var locationLabel = locationLink.querySelector("span");

      if (locationLabel) {
        locationLabel.textContent = "Location";
      }
    }

    function setActive(index) {
      pill.style.transform =
        "translateX(" + index * 100 + "%)";

      links.forEach(function (link, i) {
        if (i === index) {
          link.style.color = "#173F32";
          link.setAttribute("aria-current", "page");
        } else {
          link.style.color = "#4A4F48";
          link.removeAttribute("aria-current");
        }
      });
    }

    function updateActive() {
      if (!nav.getClientRects().length) return;

      var marker = Math.min(window.innerHeight * 0.4, 280);
      var activeIndex = 0;

      sections.forEach(function (section, i) {
        if (
          section &&
          section.getBoundingClientRect().top <= marker
        ) {
          activeIndex = i;
        }
      });

      setActive(activeIndex);
    }

    var scrollPending = false;

    window.addEventListener("scroll", function () {
      if (scrollPending) return;

      scrollPending = true;

      window.requestAnimationFrame(function () {
        scrollPending = false;
        updateActive();
      });
    }, { passive: true });

    window.addEventListener("resize", updateActive);

    links.forEach(function (a, i) {
      a.addEventListener("click", function (ev) {
        setActive(i);

        var id = (a.getAttribute("href") || "").replace(/^#/, "");
        var el = id && document.getElementById(id);

        if (el) {
          ev.preventDefault();

          el.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }
      });
    });

    updateActive();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMobileBar);
  } else {
    initMobileBar();
  }
})();
