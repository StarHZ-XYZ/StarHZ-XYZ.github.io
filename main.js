"use strict";
/* Star One starfield: local Canvas only, no network, no tracking.
   Light by design: capped star count, capped DPR, paused when tab hidden,
   static single frame when prefers-reduced-motion is on. */
(function () {
  var canvas = document.getElementById("sky");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return; /* canvas blocked: this module dies alone, not the site */
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var stars = [];
  var w = 0, h = 0, raf = 0, t = 0;
  /* No frame-rate cap: rAF follows the display (60/120/144Hz+).
     Weak devices get FEWER stars instead (density scale below),
     never a lower refresh rate. */
  var density = 1, slowFrames = 0, lastNow = 0;
  /* Alpha is quantised to 17 prebuilt strings: the old code built a
     fresh "rgba(...)" string (with toFixed) for every star on every
     frame -- up to ~180 allocations/frame for a background twinkle. */
  var STAR_FILL = [], CROSS_FILL = [];
  for (var ai = 0; ai <= 16; ai++) {
    STAR_FILL.push("rgba(232, 238, 247," + (ai / 16).toFixed(3) + ")");
    CROSS_FILL.push("rgba(125, 211, 252," + (ai / 16).toFixed(3) + ")");
  }

  function resize(keepStars) {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (keepStars && stars.length) return; /* URL bar: same sky, new height */
    // ~1 star per 9000 css px; watches get a sparse sky, TVs a fuller one
    var cap = w <= 240 ? 36 : (w >= 1600 ? 240 : 180);
    var floor = w <= 240 ? 18 : 60;
    var nav = window.navigator || {};
    if ((nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) ||
        (nav.deviceMemory && nav.deviceMemory <= 4) ||
        (nav.connection && nav.connection.saveData)) density = Math.min(density, 0.65);
    var count = Math.round(Math.min(cap, Math.max(floor, Math.floor((w * h) / 9000))) * density);
    stars = [];
    for (var i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        s: Math.random() < 0.12 ? 2 : 1, // pixel-ish square stars
        p: Math.random() * Math.PI * 2,
        v: 0.4 + Math.random() * 0.9
      });
    }
  }

  function drawOrbit() {
    // one quiet satellite orbit in the upper right
    var cx = w * 0.82, cy = h * 0.16;
    var rx = Math.min(230, w * 0.30), ry = rx * 0.36;
    if (rx < 60) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    ctx.strokeStyle = "rgba(125, 211, 252, 0.28)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // ground station dot
    ctx.fillStyle = "rgba(232, 238, 247, 0.9)";
    ctx.fillRect(-2, -2, 4, 4);
    // satellite: small pixel block + panels
    var a = t * 0.00012;
    var x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = "rgba(232, 238, 247, 0.85)";
    ctx.fillRect(x - 13, y - 2, 7, 4);
    ctx.fillRect(x + 6, y - 2, 7, 4);
    ctx.restore();
  }

  function frame(now) {
    t = now || 0;
    ctx.clearRect(0, 0, w, h);
    var draw = Math.max(12, Math.floor(stars.length * density));
    for (var i = 0; i < draw; i++) {
      var s = stars[i];
      var tw = 0.55 + 0.45 * Math.sin(s.p + t * 0.001 * s.v);
      ctx.fillStyle = STAR_FILL[Math.round((0.35 + tw * 0.6) * 16)];
      ctx.fillRect(s.x, s.y, s.s, s.s);
      if (s.s === 2) { // faint cross on the bright ones
        ctx.fillStyle = CROSS_FILL[Math.round(tw * 0.35 * 16)];
        ctx.fillRect(s.x - 3, s.y, 8, 1);
        ctx.fillRect(s.x, s.y - 3, 1, 8);
      }
    }
    drawOrbit();
  }

  /* Uncapped: draw on every rAF tick, whatever the panel refresh is.
     If frames keep missing even a 30Hz budget, shed star density
     (down to 35%) instead of capping the rate -- motion stays as
     smooth as the display allows, just with a sparser sky. */
  function loop(now) {
    raf = window.requestAnimationFrame(loop);
    if (lastNow && now - lastNow > 34) {
      if (++slowFrames >= 45 && density > 0.35) {
        density = Math.max(0.35, density * 0.75); slowFrames = 0;
      }
    } else if (slowFrames > 0) slowFrames--;
    lastNow = now;
    frame(now);
  }
  function start() {
    stop();
    lastNow = 0; slowFrames = 0;
    if (reduce.matches) { frame(4000); return; } // one static sky
    raf = window.requestAnimationFrame(loop);
  }
  function stop() { if (raf) window.cancelAnimationFrame(raf); raf = 0; }

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      /* only the mobile URL bar moved: do not reshuffle every star */
      resize(window.innerWidth === w && Math.abs(window.innerHeight - h) <= 140);
      start();
    }, 150);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else start();
  });
  if (typeof reduce.addEventListener === "function") reduce.addEventListener("change", start);

  resize();
  start();
})();

/* Scroll reveal: JS adds the hidden state itself, so no-JS (or no
   IntersectionObserver, or reduced motion) always shows all content. */
(function () {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var targets = document.querySelectorAll(
    ".column-eyebrow, .section h2, .section-note, .card, .oss-card, " +
    ".group-title, .project, .prose, .link-list li, .contact");
  if (!targets.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
      // drop the stagger delay afterwards so hover stays snappy
      var el = e.target;
      window.setTimeout(function () { el.style.transitionDelay = ""; }, 900);
    });
  }, { threshold: 0 }); /* 0, not a fraction: a card many times taller
       than a watch viewport may never show 12% of itself at once */
  targets.forEach(function (el, i) {
    el.classList.add("reveal");
    el.style.transitionDelay = ((i % 3) * 60) + "ms";
    io.observe(el);
  });
})();

/* Four seasons, like XyzInfo's ambience: spring petals, summer light
   dust, autumn maple leaves, winter snow. Local Canvas shapes only,
   no images, no network. Default follows the date; a manual pick is
   kept in localStorage on this device only. Particles sit behind the
   text, counts are capped, hidden tabs pause, reduced motion = off. */
(function () {
  var canvas = document.getElementById("seasons");
  var box = document.getElementById("season-switch");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return; /* no canvas, no seasons; everything else still runs */
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var KEY = "star-page-season";
  var VALID = ["auto", "spring", "summer", "autumn", "winter"];
  var CONF = {
    spring: { cap: 44, min: 20, per: 28000 },
    summer: { cap: 52, min: 24, per: 24000 },
    autumn: { cap: 40, min: 18, per: 30000 },
    winter: { cap: 76, min: 30, per: 17000 }
  };
  var COLORS = {
    spring: ["249,168,212", "244,194,215", "251,207,232"],
    summer: ["253,224,171", "251,191,36", "254,240,200"],
    autumn: ["234,140,60", "205,92,50", "220,165,70", "180,70,45"],
    winter: ["232,238,247"]
  };
  // stylised maple outline, unit size, drawn small and rotating
  var MAPLE = [[0,-1],[.16,-.5],[.5,-.78],[.42,-.28],[.88,-.38],[.6,.02],
    [.92,.18],[.42,.28],[.5,.72],[.12,.42],[.06,1],[-.06,1],[-.12,.42],
    [-.5,.72],[-.42,.28],[-.92,.18],[-.6,.02],[-.88,-.38],[-.42,-.28],
    [-.5,-.78],[-.16,-.5]];
  var w = 0, h = 0, raf = 0, last = 0, summerGlow = null;
  var density = 1, slowFrames = 0; /* shed particles, never cap fps */
  var particles = [], current = "winter", choice = "auto";

  function seasonForMonth(m) {
    if (m >= 3 && m <= 5) return "spring";
    if (m >= 6 && m <= 8) return "summer";
    if (m >= 9 && m <= 11) return "autumn";
    return "winter"; // 12, 1, 2
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  try {
    var saved = window.localStorage.getItem(KEY);
    if (VALID.indexOf(saved) >= 0) choice = saved;
  } catch (e) { /* private mode / file:// : just stay on auto */ }

  function resolve() {
    return choice === "auto"
      ? seasonForMonth(new Date().getMonth() + 1) : choice;
  }

  function make(anywhere) {
    var p = {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : (current === "summer" ? h + 12 : -14),
      phase: Math.random() * Math.PI * 2,
      sway: rand(10, 26),
      swaySpeed: rand(0.5, 1.3),
      rot: Math.random() * Math.PI * 2,
      color: pick(COLORS[current])
    };
    if (current === "spring") {
      p.s = rand(5, 9); p.vy = rand(22, 46); p.vx = rand(6, 24);
      p.rotV = rand(-1.2, 1.2); p.a = rand(0.45, 0.85);
    } else if (current === "summer") {
      p.s = rand(1, 2.6); p.vy = rand(-20, -7); p.vx = rand(-6, 6);
      p.rotV = 0; p.a = rand(0.35, 0.8);
    } else if (current === "autumn") {
      p.s = rand(6, 10); p.vy = rand(34, 68); p.vx = rand(10, 32);
      p.rotV = rand(-2, 2); p.a = rand(0.5, 0.9);
    } else {
      p.s = rand(1, 3.2); p.vy = 24 + p.s * rand(12, 18); p.vx = rand(-8, 12);
      p.rotV = 0; p.a = rand(0.4, 0.95);
    }
    /* Fill strings are built once per particle, not once per frame.
       Summer alpha pulses, so it gets 17 quantised variants. */
    p.fill = "rgba(" + p.color + "," + p.a + ")";
    if (current === "summer") {
      p.fills = []; p.glowFills = [];
      for (var i = 0; i <= 16; i++) {
        var a = p.a * i / 16;
        p.fills.push("rgba(" + p.color + "," + a.toFixed(3) + ")");
        p.glowFills.push("rgba(" + p.color + "," + (a * 0.18).toFixed(3) + ")");
      }
    }
    return p;
  }

  function seed() {
    particles = [];
    if (w <= 240) return; // watch: words only, no weather
    var c = CONF[current];
    var scale = w < 360 ? 0.6 : (w >= 1600 ? 1.3 : 1);
    // modest hardware gets fewer particles, not a janky page
    var nav = window.navigator || {};
    if ((nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) ||
        (nav.deviceMemory && nav.deviceMemory <= 4)) scale *= 0.7;
    var n = Math.round(Math.min(c.cap * scale,
      Math.max(c.min * scale, Math.floor((w * h) / c.per) * scale)));
    for (var i = 0; i < n; i++) particles.push(make(true));
  }

  function drawPetal(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.fill;
    ctx.beginPath();
    ctx.moveTo(0, -p.s);
    ctx.bezierCurveTo(p.s * 0.9, -p.s * 0.4, p.s * 0.6, p.s * 0.8, 0, p.s);
    ctx.bezierCurveTo(-p.s * 0.6, p.s * 0.8, -p.s * 0.9, -p.s * 0.4, 0, -p.s);
    ctx.fill(); ctx.restore();
  }
  function drawLeaf(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.fill;
    ctx.beginPath();
    for (var i = 0; i < MAPLE.length; i++) {
      var x = MAPLE[i][0] * p.s, y = MAPLE[i][1] * p.s;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawDot(p, now, glow) {
    if (glow) {
      var k = Math.round((0.55 + 0.45 * Math.sin(p.phase + now * 0.0012)) * 16);
      ctx.fillStyle = p.glowFills[k];
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.fills[k];
    } else ctx.fillStyle = p.fill;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
  }

  function frame(dt, now) {
    ctx.clearRect(0, 0, w, h);
    if (current === "summer") { // quiet warm glow, upper right
      /* Gradient object is cached per viewport size; recreating it
         every frame was pure allocation (the fill itself stays). */
      if (!summerGlow) {
        summerGlow = ctx.createRadialGradient(w * 0.86, -40, 0, w * 0.86, -40, Math.max(w, h) * 0.55);
        summerGlow.addColorStop(0, "rgba(251,191,36,0.13)");
        summerGlow.addColorStop(1, "rgba(251,191,36,0)");
      }
      ctx.fillStyle = summerGlow; ctx.fillRect(0, 0, w, h);
    }
    var draw = Math.max(6, Math.floor(particles.length * density));
    for (var i = 0; i < draw; i++) {
      var p = particles[i];
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(now * 0.001 * p.swaySpeed + p.phase) * p.sway) * dt;
      p.rot += p.rotV * dt;
      if (p.x < -20) p.x = w + 16; else if (p.x > w + 20) p.x = -16;
      if ((p.vy > 0 && p.y > h + 18) || (p.vy < 0 && p.y < -18)) {
        particles[i] = p = make(false);
      }
      if (current === "spring") drawPetal(p);
      else if (current === "autumn") drawLeaf(p);
      else drawDot(p, now, current === "summer");
    }
  }

  function loop(now) { /* uncapped: every rAF tick, dt from real time */
    raf = window.requestAnimationFrame(loop);
    if (!last) { last = now; return; }
    if (now - last > 34) {
      if (++slowFrames >= 45 && density > 0.35) {
        density = Math.max(0.35, density * 0.75); slowFrames = 0;
      }
    } else if (slowFrames > 0) slowFrames--;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    frame(dt, now);
  }
  function stop() { if (raf) window.cancelAnimationFrame(raf); raf = 0; last = 0; slowFrames = 0; }
  function start() {
    stop();
    if (reduce.matches || w <= 240 || !particles.length) {
      ctx.clearRect(0, 0, w, h); return;
    }
    raf = window.requestAnimationFrame(loop);
  }

  function apply() {
    current = resolve();
    document.documentElement.setAttribute("data-season", current);
    if (box) {
      box.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed",
          b.getAttribute("data-season") === choice ? "true" : "false");
      });
    }
    seed();
    start();
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    summerGlow = null;
  }

  if (box) {
    box.hidden = false;
    box.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("button[data-season]") : null;
      if (!b) return;
      var picked = b.getAttribute("data-season");
      if (VALID.indexOf(picked) < 0) return;
      choice = picked;
      try { window.localStorage.setItem(KEY, choice); } catch (err) {}
      apply();
    });
  }
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      var keep = window.innerWidth === w && Math.abs(window.innerHeight - h) <= 140;
      resize(); if (!keep) seed(); start();
    }, 150);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else start();
  });
  if (typeof reduce.addEventListener === "function") reduce.addEventListener("change", start);

  resize();
  apply();
})();

/* Fold / unfold / rotate animation. A foldable opening (or closing,
   or a rotation) changes the viewport width by a lot, all at once.
   Wait for the resize burst to settle, and only if the width really
   jumped, ease the content into the new layout once. Width-only on
   purpose: the mobile URL bar showing/hiding changes height alone
   and must never flash the page. Reduced motion = no animation. */
(function () {
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var baseW = window.innerWidth;
  var timer = 0, lastRun = 0;
  function settle() {
    var w = window.innerWidth;
    var jumped = Math.abs(w - baseW) >= 100 ||
      (baseW > 0 && Math.abs(w - baseW) / baseW >= 0.28);
    baseW = w;
    if (!jumped || reduce.matches) return;
    var now = Date.now();
    if (now - lastRun < 900) return; // one animation per fold, not per event
    lastRun = now;
    var root = document.documentElement;
    root.classList.remove("viewport-shift");
    // restart the CSS animation cleanly on back-to-back folds
    if (typeof root.getBoundingClientRect === "function") root.getBoundingClientRect();
    root.classList.add("viewport-shift");
    window.setTimeout(function () { root.classList.remove("viewport-shift"); }, 750);
  }
  window.addEventListener("resize", function () {
    window.clearTimeout(timer);
    timer = window.setTimeout(settle, 130);
  });
  window.addEventListener("orientationchange", function () {
    window.clearTimeout(timer);
    timer = window.setTimeout(settle, 180);
  });
})();

/* Privacy check. The main check runs entirely in the visitor's
   browser -- no network at all, nothing uploaded. The network tools
   below it only run on a click, say who they connect to, and walk a
   list of free, keyless, CORS-open sources (domestic-reachable
   first) with a short timeout each, because any single one of them
   may be unreachable from a given network. No API keys: a key in a
   static site would be public anyway. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fail(box, msg) {
    box.innerHTML = '<p class="fun-error">' + esc(msg) + "</p>";
  }
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { if (!btn.dataset.old) btn.dataset.old = btn.textContent; btn.textContent = label || "查询中…"; }
    else if (btn.dataset.old) { btn.textContent = btn.dataset.old; btn.dataset.old = ""; }
    btn.disabled = !!on;
  }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  /* API numbers arrive as numbers, numeric strings, null or ""; only a
     real finite number counts, everything else is null */
  function finNum(v) {
    if (v == null || v === "" || typeof v === "boolean") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function coords(lat, lon) {
    var a = finNum(lat), b = finNum(lon);
    return (a != null && b != null && a >= -90 && a <= 90 && b >= -180 && b <= 180)
      ? { lat: a, lon: b } : null;
  }
  /* fetch with a hard timeout; resolves parsed JSON (or text).
     The timer runs until the BODY is parsed, not just the headers --
     a source that answers fast then dribbles forever used to hang the
     whole chain. Promise.race enforces it even without AbortController
     (the request itself may linger, but the page moves on). */
  function get(url, ms, text) {
    ms = ms || 5000;
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var opt = { referrerPolicy: "no-referrer", credentials: "omit", cache: "no-store" };
    if (ctl) opt.signal = ctl.signal;
    var timer = 0;
    var timeout = new Promise(function (resolve, reject) {
      timer = window.setTimeout(function () {
        if (ctl) { try { ctl.abort(); } catch (e) {} }
        var err = new Error("超时"); err.name = "AbortError"; reject(err);
      }, ms);
    });
    var work;
    try {
      work = window.fetch(url, opt).then(function (r) {
        if (!r.ok) { var e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
        return text ? r.text() : r.json();
      });
    } catch (e) { work = Promise.reject(e); } /* no fetch at all, old browser */
    return Promise.race([work, timeout]).then(
      function (v) { window.clearTimeout(timer); return v; },
      function (e) { window.clearTimeout(timer); throw e; });
  }
  /* try sources in order; report progress; keep a list of failures */
  function trySources(sources, onTry) {
    var tried = [], failures = [];
    function step(n) {
      if (n >= sources.length) {
        var e = new Error("all sources failed");
        e.tried = tried; e.failures = failures; throw e;
      }
      if (onTry) onTry(sources[n].name, n, sources.length);
      /* a source may throw synchronously (missing fetch, bad URL):
         that is a failed source, not a dead page */
      var run;
      try { run = sources[n].run(); } catch (err) { run = Promise.reject(err); }
      return Promise.resolve(run).then(function (res) {
        if (!res || typeof res !== "object") throw new Error("返回不对");
        res.tried = tried; return res;
      }).catch(function (err) {
        tried.push(sources[n].name + "（" + shortErr(err) + "）");
        failures.push({ name: sources[n].name, status: err && err.status });
        return step(n + 1);
      });
    }
    return step(0);
  }
  function shortErr(e) {
    var m = String(e && e.message || e || "失败");
    if (e && e.name === "AbortError") return "超时";
    if (/HTTP \d+/.test(m)) return m.match(/HTTP \d+/)[0];
    if (/fetch|network|load/i.test(m)) return "连不上";
    return m.slice(0, 24);
  }
  var ALL_DOWN = "你的网络到这些接口都不通，或被浏览器、代理、防火墙挡了。" +
    "换 Wi-Fi / 流量，或者过会儿再试。";
  /* "all 4xx" and "nothing reachable" are different problems; saying
     the network is down when every API answered 400 sends people off
     debugging the wrong thing */
  function downMsg(e) {
    var f = (e && e.failures) || [];
    if (f.length && f.every(function (x) { return x.status >= 400 && x.status < 500 && x.status !== 429; }))
      return "接口都连上了，但都回了 4xx：多半是这个查询它们不接受或查不到，不是你的网络不通。检查一下输入，或者换个查法。";
    if (f.some(function (x) { return x.status === 429; }))
      return "有接口回了 429（免费额度限流），其他也没成。过一会儿再试，或者换个网络。";
    if (f.some(function (x) { return x.status; }))
      return "有些接口回了错误码，有些没连上。过会儿再试，或者换 Wi-Fi / 流量。";
    return ALL_DOWN;
  }

  /* ================= local privacy check: zero network ================= */
  function fnv(str) {
    var h1 = 0x811c9dc5, h2 = 0x01000193 ^ str.length, i, c;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      /* Math.imul, not *: plain multiplication overflows 2^53 and the
         low bits -- the ones a hash lives on -- get rounded away */
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
    }
    function hex(h) { return ("0000000" + h.toString(16)).slice(-8); }
    return hex(h1) + hex(h2);
  }
  function canvasPrint() {
    try {
      var cv = document.createElement("canvas"); cv.width = 280; cv.height = 60;
      var x = cv.getContext("2d"); if (!x) return null;
      x.textBaseline = "top"; x.font = "16px 'Arial'";
      x.fillStyle = "#f60"; x.fillRect(120, 1, 80, 24);
      x.fillStyle = "#069"; x.fillText("StarPage 隐私检查 \uD83D\uDE00", 2, 14);
      x.fillStyle = "rgba(102,204,0,.7)"; x.fillText("StarPage 隐私检查 \uD83D\uDE00", 4, 17);
      x.beginPath(); x.arc(50, 45, 22, 0, Math.PI * 2, true); x.closePath(); x.fill();
      return fnv(cv.toDataURL());
    } catch (e) { return null; }
  }
  function webglInfo() {
    try {
      var cv = document.createElement("canvas");
      var gl = cv.getContext("webgl") || cv.getContext("experimental-webgl");
      if (!gl) return null;
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      var renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      var vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
      return { vendor: vendor, renderer: renderer,
               hash: fnv([vendor, renderer, gl.getParameter(gl.VERSION),
                          (gl.getSupportedExtensions() || []).join(",")].join("|")) };
    } catch (e) { return null; }
  }
  function fontProbe() {
    /* width comparison against generic families; a short, honest list */
    try {
      var cv = document.createElement("canvas"), x = cv.getContext("2d");
      if (!x) return null;
      var text = "mmmmmmmmmmlliWQ@星", base = {};
      ["monospace", "sans-serif", "serif"].forEach(function (f) {
        x.font = "72px " + f; base[f] = x.measureText(text).width;
      });
      var candidates = ["Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "SimSun",
        "HarmonyOS Sans", "MiSans", "Arial", "Helvetica", "Times New Roman", "Courier New",
        "Segoe UI", "Roboto", "Ubuntu", "DejaVu Sans", "Consolas", "Menlo"];
      return candidates.filter(function (f) {
        return ["monospace", "sans-serif", "serif"].some(function (b) {
          x.font = "72px '" + f + "'," + b;
          return x.measureText(text).width !== base[b];
        });
      });
    } catch (e) { return null; }
  }
  function webrtcCheck() {
    /* No STUN server on purpose: this must stay zero-network, so it
       only sees host candidates. It cannot test public-IP leaks. */
    return new Promise(function (resolve) {
      var PC = window.RTCPeerConnection || window.webkitRTCPeerConnection;
      if (!PC) { resolve({ state: "unsupported" }); return; }
      var found = [], done = false;
      var pc;
      try { pc = new PC({ iceServers: [] }); } catch (e) { resolve({ state: "blocked" }); return; }
      function finish() {
        if (done) return; done = true;
        try { pc.close(); } catch (e) {}
        resolve({ state: "done", candidates: found });
      }
      pc.onicecandidate = function (e) {
        if (!e.candidate) { finish(); return; }
        var s = e.candidate.candidate || "";
        var m = s.match(/([0-9a-fA-F-]+\.local|\d{1,3}(?:\.\d{1,3}){3}|[0-9a-fA-F]{0,4}(?::[0-9a-fA-F]{0,4}){2,})/);
        if (m && found.indexOf(m[1]) < 0) found.push(m[1]);
      };
      try {
        pc.createDataChannel("check");
        pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).catch(finish);
      } catch (e) { finish(); }
      window.setTimeout(finish, 2500);
    });
  }
  function permissionStates() {
    var names = [["geolocation", "定位"], ["notifications", "通知"],
                 ["camera", "摄像头"], ["microphone", "麦克风"]];
    if (!navigator.permissions || !navigator.permissions.query)
      return Promise.resolve(null);
    return Promise.all(names.map(function (n) {
      /* query() can throw synchronously for a name the browser does
         not know ("camera" in some engines) -- catch per name */
      return Promise.resolve().then(function () {
        return navigator.permissions.query({ name: n[0] });
      }).then(function (s) {
        return n[1] + " " + ({ granted: "已允许", denied: "已拒绝", prompt: "未询问" }[s.state] || s.state);
      }).catch(function () { return n[1] + " 查不到"; });
    }));
  }
  function yesNo(v) { return v ? "是" : "否"; }
  function storageOk(kind) {
    /* random probe key: a fixed one could clobber a real entry */
    try { var s = window[kind], k = "__sp_" + Math.random().toString(36).slice(2) + Date.now();
      s.setItem(k, "1"); s.removeItem(k); return true; }
    catch (e) { return false; }
  }

  function tzOffset() { /* +8:00, +5:45, -3:30 -- not +5.75 */
    var m = -new Date().getTimezoneOffset(), a = Math.abs(m);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return (m < 0 ? "-" : "+") + Math.floor(a / 60) + ":" + p(a % 60);
  }
  function collectLocal() {
    var nav = navigator, scr = window.screen || {};
    var tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    var uad = nav.userAgentData;
    var brands = uad && uad.brands ? uad.brands.map(function (b) { return b.brand + " " + b.version; }).join("，") : "";
    var conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    var gl = webglInfo(), fonts = fontProbe(), cv = canvasPrint();
    var dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var groups = [
      ["浏览器与系统", [
        ["User-Agent", nav.userAgent, "每个网站打开就自动收到，写着浏览器和系统的大概版本。"],
        ["浏览器品牌（UA-CH）", brands || "浏览器没给", "新版 Chrome 系额外报的品牌和版本，比 UA 更细。"],
        ["平台", (uad && uad.platform) || nav.platform || "没给",
         (uad ? (uad.mobile ? "还标了是移动设备。" : "还标了不是移动设备。") : "") + "系统平台，缩小设备范围用。"],
        ["语言", (nav.languages || [nav.language]).join("，"), "语言列表的顺序本身就是一种特征。"],
        ["时区", tz + "（UTC" + tzOffset() + "）", "不用定位，也能猜你大概在哪个时区。"],
        ["CPU 线程数", nav.hardwareConcurrency || "没给", "硬件档位，指纹拼图的一块。"],
        ["内存档位", nav.deviceMemory ? "约 " + nav.deviceMemory + " GB（粗档位）" : "浏览器没给",
         "Chrome 系会报个粗略内存档位，不是精确值。"],
        ["触控点数", nav.maxTouchPoints != null ? nav.maxTouchPoints : "没给", "能分出手机、平板还是纯鼠标电脑。"],
        ["自动化标记", nav.webdriver ? "webdriver = true" : "没标自动化", "被脚本控制的浏览器会露这个，普通人是关的。"]
      ]],
      ["屏幕与显示", [
        ["屏幕分辨率", scr.width + " × " + scr.height + "（可用 " + scr.availWidth + " × " + scr.availHeight + "）",
         "分辨率组合挺能区分设备，尤其是冷门尺寸。"],
        ["窗口大小", window.innerWidth + " × " + window.innerHeight, "窗口开多大也能读，缩放一下就会变。"],
        ["像素比 / 色深", (window.devicePixelRatio || 1) + "x / " + (scr.colorDepth || "?") + " bit", "高分屏和普通屏一眼分开。"],
        ["方向", (scr.orientation && scr.orientation.type) || "没给", "横屏竖屏。"],
        ["深色模式 / 减少动效", yesNo(dark) + " / " + yesNo(reduced), "系统偏好也会被读到，算是小特征。"]
      ]],
      ["指纹（不用 Cookie 也能认人）", [
        ["Canvas 指纹", cv || "读不到",
         "同一段字在不同设备上画出来有细微差别，取个哈希就是一串认人用的编号。这个哈希只在你这儿算，没上传。"],
        ["WebGL 显卡", gl ? (gl.vendor + " · " + gl.renderer) : "读不到",
         "很多浏览器会把显卡型号直接报出来。"],
        ["WebGL 指纹", gl ? gl.hash : "读不到", "显卡加扩展列表的哈希，和 Canvas 一样是认人拼图。"],
        ["探测到的字体", fonts ? (fonts.length ? fonts.join("，") : "候选里一个都没测出来") : "读不到",
         "量文字宽度就能猜装了哪些字体，装得越特别越好认。这里只试了 16 个常见的。"],
        ["插件 / PDF 查看器", (nav.plugins ? nav.plugins.length : "?") + " 个 / " +
          (nav.pdfViewerEnabled == null ? "没给" : yesNo(nav.pdfViewerEnabled)), "老牌指纹项，现在浏览器给得少了。"]
      ]],
      ["Cookie 与隐私开关", [
        ["Cookie", nav.cookieEnabled ? "启用" : "禁用", "启用的话，网站能在你这儿存认人用的小纸条。"],
        ["Do Not Track", (nav.doNotTrack === "1" || nav.doNotTrack === "yes" || nav.doNotTrack === true) ? "开了" : "没开（" + (nav.doNotTrack || "未设置") + "）",
         "只是个礼貌请求，大多数网站不理它。"],
        ["Global Privacy Control", nav.globalPrivacyControl ? "开了" : "没开 / 浏览器不支持",
         "比 DNT 新一点的「别卖我的数据」信号，有法律效力的地方有限。"],
        ["本地存储", "localStorage " + (storageOk("localStorage") ? "可用" : "不可用") +
          "，sessionStorage " + (storageOk("sessionStorage") ? "可用" : "不可用") +
          "，IndexedDB " + (window.indexedDB ? "有" : "无"),
         "清了 Cookie 不等于清干净，这些地方也能存标识。"],
        ["Service Worker", "serviceWorker" in nav ? "支持" : "不支持", "网站能装常驻脚本做离线缓存，也能被拿来存标识。"],
        ["来源页", document.referrer || "无（直接打开，或对方没给）", "从哪个页面点过来的，有时候会带上。"]
      ]],
      ["网络与设备状态", [
        ["网络类型", conn ? [conn.effectiveType, conn.downlink ? "约 " + conn.downlink + " Mbps" : "",
                            conn.rtt != null ? "延迟约 " + conn.rtt + " ms" : "",
                            conn.saveData ? "省流模式" : ""].filter(Boolean).join("，") : "浏览器没给",
         "Chrome 系会报大概网速档位，是估的。"],
        ["在线状态", nav.onLine ? "在线" : "离线", "断没断网网站也知道。"]
      ]]
    ];
    return { groups: groups, canvas: cv, gl: gl };
  }

  function renderGroups(groups) {
    return groups.map(function (g) {
      return '<h4 class="priv-group">' + esc(g[0]) + '</h4><dl class="priv-list">' +
        g[1].map(function (r) {
          return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) +
            (r[2] ? '<span class="priv-why">' + esc(r[2]) + "</span>" : "") + "</dd></div>";
        }).join("") + "</dl>";
    }).join("");
  }

  var privBtn = $("privacy-run"), privOut = $("privacy-out"), privStatus = $("privacy-status");
  function runLocal() {
    busy(privBtn, true, "检查中…");
    var base, jobs;
    /* every async probe fails soft on its own, and the button is
       unlocked on every path -- one throwing API must not leave the
       check dead with a stuck "检查中…" button */
    function attempt(fn, fallback) {
      try { return Promise.resolve(fn()).catch(function () { return fallback; }); }
      catch (e) { return Promise.resolve(fallback); }
    }
    try {
      base = collectLocal();
      jobs = [attempt(webrtcCheck, { state: "blocked" }),
        attempt(permissionStates, null),
        attempt(function () { return navigator.getBattery ? navigator.getBattery() : null; }, null),
        attempt(function () {
          return navigator.storage && navigator.storage.estimate
            ? navigator.storage.estimate() : null;
        }, null)];
    } catch (e) {
      fail(privOut, "检查没跑起来：这个浏览器拦了本地读取，或者某个接口抛了错。其他工具不受影响。");
      busy(privBtn, false);
      return Promise.resolve();
    }
    return Promise.all(jobs).then(function (r) {
      var rtc = r[0], perms = r[1], bat = r[2], est = r[3];
      var rtcText, rtcWhy;
      if (rtc.state === "unsupported") { rtcText = "浏览器不支持 WebRTC"; rtcWhy = "这一项天然不漏。"; }
      else if (rtc.state === "blocked") { rtcText = "被浏览器拦了"; rtcWhy = "这一项天然不漏。"; }
      else if (!rtc.candidates.length) {
        rtcText = "没拿到本地候选地址";
        rtcWhy = "可能是浏览器藏了，也可能是环境限制；至少这次没露出来。";
      } else if (rtc.candidates.every(function (c) { return /\.local$/.test(c); })) {
        rtcText = "只有 mDNS 隐藏地址（" + rtc.candidates.join("，") + "）";
        rtcWhy = "现代浏览器默认把内网 IP 换成随机 .local 名字，这是好事，真内网地址没露。";
      } else {
        rtcText = rtc.candidates.join("，");
        rtcWhy = "主机地址直接露出来了（内网地址，或本机的公网 IPv6），任何网站不用你同意就能读到。";
      }
      base.groups[4][1].push(
        ["WebRTC 本地地址", rtcText, rtcWhy + "（这次没连 STUN 服务器，所以没测公网 IP 泄露。）"],
        ["电池", bat ? Math.round(bat.level * 100) + "%" + (bat.charging ? "，充电中" : "，没充电")
                     : "浏览器没给",
         "电量曾经被拿来做短时追踪，所以多数浏览器已经不给了。"],
        ["存储配额", est && est.quota ? "约 " + (est.quota / 1073741824).toFixed(1) + " GB 可用配额" : "没给",
         "配额大小和硬盘有关，也能当特征。"]);
      base.groups.push(["权限状态（只看，不申请）", [[
        "定位 / 通知 / 摄像头 / 麦克风",
        perms ? perms.join("；") : "这个浏览器不让查",
        "网站不用弹窗就知道你之前允没允许过。这次检查没有向你要任何权限。"]]]);
      var count = base.groups.reduce(function (n, g) { return n + g[1].length; }, 0);
      privOut.innerHTML =
        '<p class="priv-summary">一共读到了 <strong>' + count + " 类</strong>信息，全是在你浏览器本地算的，没有发给任何人。" +
        "单看每一项都不算什么，拼在一起就可能把你和别人区分开——这就是浏览器指纹。" +
        "到底有多独特，要拿去和一大堆人比才知道，这里不编一个隐私分数糊弄你。</p>" +
        renderGroups(base.groups);
      /* screen readers get the summary, not all thirty-odd rows at once */
      if (privStatus) privStatus.textContent = "检查完成，一共读到了 " + count +
        " 类信息，全在本地算的。结果在「开始检查」按钮下方。";
    }).catch(function () {
      privOut.innerHTML = renderGroups(base.groups);
      if (privStatus) privStatus.textContent = "检查完成，有几项没读到。结果在「开始检查」按钮下方。";
    }).then(function () { busy(privBtn, false); });
  }
  if (privBtn && privOut) privBtn.addEventListener("click", runLocal);

  /* ================= IP: domestic-first, many sources ================= */
  function validV4(v) {
    return /^(\d{1,3}\.){3}\d{1,3}$/.test(v) && v.split(".").every(function (n) {
      return Number(n) <= 255 && (n === "0" || n.charAt(0) !== "0"); /* no 010 octal games */
    });
  }
  function validIP(v) {
    v = String(v || "").trim();
    if (v.indexOf(":") < 0) return validV4(v);
    /* real IPv6: at most one "::", 1-4 hex digits a group, 8 groups
       total; an embedded IPv4 tail counts as two groups. Zone ids
       (fe80::1%eth0) are local-only, no public API can use them. */
    if (v.indexOf("%") >= 0 || v.indexOf(":::") >= 0) return false;
    if (v.indexOf(".") >= 0) {
      var cut = v.lastIndexOf(":");
      if (!validV4(v.slice(cut + 1))) return false;
      v = v.slice(0, cut + 1) + "0:0";
    }
    function groups(part) { return part === "" ? [] : part.split(":"); }
    function hex(g) { return /^[0-9a-fA-F]{1,4}$/.test(g); }
    var halves = v.split("::");
    if (halves.length > 2) return false;
    if (halves.length === 2) {
      var all = groups(halves[0]).concat(groups(halves[1]));
      return all.length <= 7 && all.every(hex);
    }
    var parts = v.split(":");
    return parts.length === 8 && parts.every(hex);
  }
  /* LAN / loopback / link-local / CGNAT / multicast: public databases
     have nothing on these, so say so instead of burning five requests
     and blaming the network */
  function privateIP(v) {
    v = String(v || "").trim().toLowerCase();
    if (validV4(v)) {
      var o = v.split(".").map(Number);
      return o[0] === 10 || o[0] === 127 || o[0] === 0 || o[0] >= 224 ||
        (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168) ||
        (o[0] === 169 && o[1] === 254) || (o[0] === 100 && o[1] >= 64 && o[1] <= 127);
    }
    if (v === "::" || v === "::1") return true;
    var first = v.split(":")[0], n = parseInt(first || "0", 16);
    return first !== "" && ((n >= 0xfc00 && n <= 0xfdff) ||      /* fc00::/7 */
                            (n >= 0xfe80 && n <= 0xfebf) ||      /* fe80::/10 */
                            (n >= 0xff00));                      /* multicast */
  }
  /* a source only counts as success with a real IP in it: VORE with an
     empty ipinfo and ipwho {} used to render a page of blanks */
  function checkIP(r) {
    if (!r || typeof r.ip !== "string" || !validIP(r.ip.trim())) throw new Error("返回不对");
    r.ip = r.ip.trim();
    return r;
  }
  function ipSources(ip) {
    var q = ip ? encodeURIComponent(ip) : "";
    var list = [
      { name: "VORE-API（api.vore.top）", hasCoords: true, run: function () {
          return get("https://api.vore.top/api/IPdata" + (q ? "?ip=" + q : "")).then(function (j) {
            if (!j || j.code !== 200 || !j.ipinfo) throw new Error("返回不对");
            var d = j.detail || {}, a = j.ipdata || {};
            return checkIP({ src: "VORE-API", ip: j.ipinfo.text,
              place: [d.country || a.info1, d.state || a.info2, d.city || a.info3].filter(Boolean).join(" · "),
              isp: d.isp || a.isp, asn: d.asn, tz: d.time_zone,
              lat: d.latitude, lon: d.longitude,
              cn: j.ipinfo.cnip, risk: null });
          });
        } },
      { name: "ipwho.is", hasCoords: true, run: function () {
          return get("https://ipwho.is/" + q + "?lang=zh-CN").then(function (j) {
            if (!j || j.success === false) throw new Error("返回不对");
            var c = j.connection || {};
            return checkIP({ src: "ipwho.is", ip: j.ip,
              place: [j.country, j.region, j.city].filter(Boolean).join(" · "),
              isp: c.isp || c.org, asn: c.asn ? "AS" + c.asn : "",
              tz: j.timezone && j.timezone.id, lat: j.latitude, lon: j.longitude, risk: null });
          });
        } },
      { name: "IPQuery（api.ipquery.io）", hasCoords: true, run: function () {
          return get("https://api.ipquery.io/" + q + "?format=json").then(function (j) {
            if (!j || !j.ip) throw new Error("返回不对");
            var l = j.location || {}, i = j.isp || {};
            return checkIP({ src: "IPQuery", ip: j.ip,
              place: [l.country, l.state, l.city].filter(Boolean).join(" · "),
              isp: i.isp || i.org, asn: i.asn, tz: l.timezone,
              lat: l.latitude, lon: l.longitude, risk: j.risk || null });
          });
        } }
    ];
    if (!ip) list.push(
      { name: "Cloudflare trace", run: function () {
          return get("https://www.cloudflare.com/cdn-cgi/trace", 5000, true).then(function (t) {
            var m = {};
            String(t).split("\n").forEach(function (line) {
              var n = line.indexOf("="); if (n > 0) m[line.slice(0, n)] = line.slice(n + 1);
            });
            if (!m.ip) throw new Error("返回不对");
            return checkIP({ src: "Cloudflare trace", ip: m.ip,
              place: m.loc ? "国家代码 " + m.loc : "", isp: "", asn: "", tz: "",
              extra: "接入点 " + (m.colo || "?") + "，TLS " + (m.tls || "?") +
                     (m.warp && m.warp !== "off" ? "，WARP " + m.warp : ""),
              risk: null });
          });
        } },
      { name: "ipify", run: function () {
          return get("https://api.ipify.org?format=json").then(function (j) {
            if (!j || !j.ip) throw new Error("返回不对");
            return checkIP({ src: "ipify", ip: j.ip, place: "", isp: "", asn: "", tz: "", risk: null });
          });
        } });
    return list;
  }
  function renderIP(box, r) {
    var rows = [["IP", r.ip], ["大致地区", r.place || "这个源没给"],
      ["运营商", r.isp || "这个源没给"], ["ASN", r.asn || "这个源没给"],
      ["时区", r.tz || "这个源没给"], ["数据来源", r.src]];
    if (r.cn != null) rows.splice(2, 0, ["国内 IP", r.cn ? "是" : "否"]);
    if (r.extra) rows.splice(2, 0, ["连接", r.extra]);
    if (r.risk) rows.push(["风险分（接口给的）",
      r.risk.risk_score != null ? r.risk.risk_score + " / 100" : "没给"]);
    var html = '<dl class="kv">' + rows.map(function (x) {
      return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>";
    }).join("") + "</dl>";
    if (r.risk) {
      var flags = [["机房", r.risk.is_datacenter], ["VPN", r.risk.is_vpn],
        ["代理", r.risk.is_proxy], ["Tor", r.risk.is_tor], ["移动网络", r.risk.is_mobile]];
      html += '<div class="flags">' + flags.map(function (f) {
        return '<span class="flag' + (f[1] ? " on" : "") + '">' + esc(f[0]) +
               (f[1] ? " · 是" : " · 否") + "</span>";
      }).join("") + "</div>";
    } else {
      html += '<p class="fun-fine">这个源不给 VPN / 机房 / 风险分标记，所以这里就没有——不自己编。</p>';
    }
    if (r.tried && r.tried.length)
      html += '<p class="fun-fine">前面试过没通的：' + esc(r.tried.join("；")) + "。</p>";
    html += '<p class="fun-fine">地区是 IP 数据库的估计，城市可能差很远；标记和风险分都是启发式的，仅供参考。</p>';
    box.innerHTML = html;
  }
  var ipBtn = $("ip-lookup"), ipOut = $("ip-out"), ipInput = $("ip-input");
  var ipSeq = 0, weatherSeq = 0;
  function doIP() {
    var ip = ipInput ? ipInput.value.trim() : "";
    if (ip && !validIP(ip)) { fail(ipOut, "这不像一个 IP 地址。留空是查自己，或者填比如 8.8.8.8。"); return; }
    if (ip && privateIP(ip)) {
      fail(ipOut, ip + " 是内网 / 本机 / 保留地址，公网 IP 数据库里没有它，所以这次没发任何请求。" +
        "想看自己的公网 IP，留空再查。");
      return;
    }
    /* request token + button AND input disabled: Enter during a lookup
       used to start a second race whose loser could paint last */
    var seq = ++ipSeq;
    busy(ipBtn, true);
    if (ipInput) ipInput.disabled = true;
    return trySources(ipSources(ip), function (name, n, total) {
      if (seq === ipSeq)
        ipOut.innerHTML = '<p class="fun-status">正在试 ' + esc(name) + "（" + (n + 1) + "/" + total + "）…</p>";
    }).then(function (r) { if (seq === ipSeq) renderIP(ipOut, r); })
      .catch(function (e) {
        if (seq === ipSeq)
          fail(ipOut, "没查成。试过：" + (e.tried || []).join("；") + "。" + downMsg(e));
      }).then(function () {
        if (seq !== ipSeq) return; /* a newer lookup owns the controls */
        busy(ipBtn, false);
        if (ipInput) ipInput.disabled = false;
      });
  }
  if (ipBtn && ipOut) {
    ipBtn.addEventListener("click", doIP);
    if (ipInput) ipInput.addEventListener("keydown", function (e) { if (e.key === "Enter") doIP(); });
  }

  /* ================= weather: presets work without IP ================= */
  var WMO = {0:"晴",1:"基本晴",2:"多云",3:"阴",45:"雾",48:"雾凇",51:"小毛毛雨",53:"毛毛雨",
    55:"大毛毛雨",56:"冻毛毛雨",57:"冻毛毛雨",61:"小雨",63:"中雨",65:"大雨",66:"冻雨",
    67:"冻雨",71:"小雪",73:"中雪",75:"大雪",77:"雪粒",80:"阵雨",81:"阵雨",82:"暴雨",
    85:"阵雪",86:"大阵雪",95:"雷雨",96:"雷雨伴冰雹",99:"雷雨伴大冰雹"};
  function wmo(c) { return own(WMO, c) ? WMO[c] : ("天气代码 " + c); }
  var CITIES = { "重庆": [29.56, 106.55], "成都": [30.57, 104.07], "北京": [39.90, 116.40],
    "上海": [31.23, 121.47], "广州": [23.13, 113.26], "深圳": [22.54, 114.06],
    "西安": [34.34, 108.94], "武汉": [30.59, 114.31], "杭州": [30.27, 120.15],
    "南京": [32.06, 118.80] };
  var wOut = $("weather-out");
  function renderWeather(w, label) {
    var html = '<div class="weather-now"><span class="weather-temp">' + esc(w.temp) +
      "°C</span><span>" + esc(w.desc) + '</span><span class="fun-status">' + esc(label) + "</span></div>";
    html += '<dl class="kv">' + w.rows.map(function (x) {
      return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>";
    }).join("") + "</dl>";
    if (w.days && w.days.length) html += '<ul class="weather-days">' + w.days.map(function (d) {
      return '<li><span class="d">' + esc(d[0]) + "</span><span>" + esc(d[1]) +
             "</span><span>" + esc(d[2]) + "</span></li>";
    }).join("") + "</ul>";
    html += '<p class="fun-fine">数据 ' + esc(w.src) + "。预报是模型算的，不是气象台预警。" +
      (w.tried && w.tried.length ? "前面没通的：" + esc(w.tried.join("；")) + "。" : "") + "</p>";
    wOut.innerHTML = html;
  }
  function weatherSources(lat, lon, name) {
    var list = [], c0 = coords(lat, lon);
    if (c0) list.push({ name: "Open-Meteo", run: function () {
      return get("https://api.open-meteo.com/v1/forecast?latitude=" + c0.lat + "&longitude=" + c0.lon +
        "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
        "&timezone=auto&forecast_days=5", 6000).then(function (j) {
        var c = j && j.current, d = (j && j.daily) || {};
        /* temperature null used to render as a confident 0°C */
        var temp = c && finNum(c.temperature_2m);
        if (temp == null) throw new Error("返回不对");
        function val(v, suffix) { var n = finNum(v); return n == null ? "没给" : n + suffix; }
        function deg(v) { var n = finNum(v); return n == null ? "—" : Math.round(n) + "°"; }
        return { src: "Open-Meteo", temp: Math.round(temp),
          desc: finNum(c.weather_code) == null ? "天气情况没给" : wmo(c.weather_code),
          rows: [["体感", val(c.apparent_temperature, "°C")], ["湿度", val(c.relative_humidity_2m, "%")],
                 ["风速", val(c.wind_speed_10m, " km/h")], ["时区", j.timezone || "没给"]],
          days: (d.time || []).map(function (t, n) {
            return [String(t).slice(5),
              finNum((d.weather_code || [])[n]) == null ? "—" : wmo(d.weather_code[n]),
              deg((d.temperature_2m_min || [])[n]) + " ~ " + deg((d.temperature_2m_max || [])[n]) +
              " · 雨 " + (finNum((d.precipitation_probability_max || [])[n]) == null
                ? "—" : d.precipitation_probability_max[n] + "%")];
          }) };
      });
    } });
    list.push({ name: "wttr.in", run: function () {
      var place = c0 ? c0.lat + "," + c0.lon : encodeURIComponent(name);
      return get("https://wttr.in/" + place + "?format=j1", 8000).then(function (j) {
        var c = j && j.current_condition && j.current_condition[0];
        var temp = c && finNum(c.temp_C);
        if (temp == null) throw new Error("返回不对");
        return { src: "wttr.in", temp: temp,
          desc: (c.weatherDesc && c.weatherDesc[0] && c.weatherDesc[0].value) || "",
          rows: [["体感", finNum(c.FeelsLikeC) == null ? "没给" : c.FeelsLikeC + "°C"],
                 ["湿度", finNum(c.humidity) == null ? "没给" : c.humidity + "%"],
                 ["风速", finNum(c.windspeedKmph) == null ? "没给"
                    : c.windspeedKmph + " km/h " + (c.winddir16Point || "")],
                 ["观测时间", c.observation_time || "没给"]],
          days: (j.weather || []).map(function (d) {
            var h = d.hourly && d.hourly[4];
            return [String(d.date).slice(5),
              (h && h.weatherDesc && h.weatherDesc[0] && h.weatherDesc[0].value) || "",
              d.mintempC + "° ~ " + d.maxtempC + "°"];
          }) };
      });
    } });
    return list;
  }
  /* all three weather buttons write the same output, so they lock as a
     group (inputs too) and only the newest request may paint */
  function weatherBusy(btn, on, label) {
    [wPreset, wIp, wGeo].forEach(function (b) { if (b && b !== btn) b.disabled = !!on; });
    [wCity, wName].forEach(function (b) { if (b) b.disabled = !!on; });
    busy(btn, on, label);
  }
  function doWeather(lat, lon, label, btn, name, seq) {
    if (seq == null) { seq = ++weatherSeq; weatherBusy(btn, true); }
    return trySources(weatherSources(lat, lon, name), function (n2, n, total) {
      if (seq === weatherSeq)
        wOut.innerHTML = '<p class="fun-status">正在试 ' + esc(n2) + "（" + (n + 1) + "/" + total + "）…</p>";
    }).then(function (w) { if (seq === weatherSeq) renderWeather(w, label); })
      .catch(function (e) {
        if (seq === weatherSeq)
          fail(wOut, "天气没查成。试过：" + (e.tried || []).join("；") + "。" + downMsg(e));
      }).then(function () { if (seq === weatherSeq) weatherBusy(btn, false); });
  }
  var wCity = $("weather-city"), wPreset = $("weather-preset"),
      wName = $("weather-name"), wIp = $("weather-ip"), wGeo = $("weather-geo");
  if (wPreset && wOut) wPreset.addEventListener("click", function () {
    var typed = wName ? wName.value.trim() : "";
    var seq = ++weatherSeq;
    weatherBusy(wPreset, true);
    if (typed && !own(CITIES, typed)) { /* "constructor" is a city name here, not a preset */
      /* geocode first (Open-Meteo), wttr.in by name is the fallback inside */
      get("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(typed) +
          "&count=1&language=zh&format=json", 5000)
        .then(function (j) {
          var r = j && j.results && j.results[0], c = r && coords(r.latitude, r.longitude);
          if (!c) throw new Error("没这个城市");
          if (seq !== weatherSeq) return;
          return doWeather(c.lat.toFixed(2), c.lon.toFixed(2),
                           [r.country, r.admin1, r.name].filter(Boolean).join(" · ") || typed,
                           wPreset, typed, seq);
        })
        .catch(function () {
          if (seq === weatherSeq) return doWeather(null, null, typed, wPreset, typed, seq);
        });
      return;
    }
    var city = typed || (wCity && wCity.value) || "重庆";
    var c = own(CITIES, city) ? CITIES[city] : CITIES["重庆"];
    doWeather(c[0], c[1], city + "（预设坐标，不用定位）", wPreset, city, seq);
  });
  if (wIp && wOut) wIp.addEventListener("click", function () {
    var seq = ++weatherSeq;
    weatherBusy(wIp, true);
    /* only sources that carry coordinates, and a source only counts as
       success once its coordinates are finite and in range -- before,
       the first source answering without coords killed the whole path,
       and lon:"" quietly became longitude 0.00 */
    var sources = ipSources("").filter(function (x) { return x.hasCoords; })
      .map(function (x) {
        return { name: x.name, run: function () {
          return x.run().then(function (r) {
            var c = coords(r.lat, r.lon);
            if (!c) throw new Error("没给可用坐标");
            r.lat = c.lat; r.lon = c.lon; return r;
          });
        } };
      });
    trySources(sources, function (name) {
      if (seq === weatherSeq)
        wOut.innerHTML = '<p class="fun-status">先看 IP 大概在哪（试 ' + esc(name) + "）…</p>";
    }).then(function (r) {
      if (seq !== weatherSeq) return;
      return doWeather(r.lat.toFixed(2), r.lon.toFixed(2),
                       (r.place || r.ip) + "（按 IP 估计）", wIp, r.place, seq);
    }).catch(function (e) {
      if (seq !== weatherSeq) return;
      fail(wOut, "IP 定位这条路没走通：" + ((e.tried || []).join("；") || shortErr(e)) +
        "。直接选上面的预设城市吧，那个不靠 IP 接口。");
      weatherBusy(wIp, false);
    });
  });
  if (wGeo && wOut) wGeo.addEventListener("click", function () {
    if (!navigator.geolocation) { fail(wOut, "这个浏览器不支持定位。选预设城市吧。"); return; }
    var seq = ++weatherSeq;
    weatherBusy(wGeo, true, "等你授权…");
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (seq !== weatherSeq) return;
      var c = pos && pos.coords && coords(pos.coords.latitude, pos.coords.longitude);
      if (!c) {
        fail(wOut, "定位回来的坐标不像真的。选预设城市一样能查。");
        weatherBusy(wGeo, false); return;
      }
      doWeather(c.lat.toFixed(2), c.lon.toFixed(2),
                "你的位置（坐标约 1 公里量级）", wGeo, null, seq);
    }, function () {
      if (seq !== weatherSeq) return;
      fail(wOut, "没拿到位置：可能是你拒绝了，或者定位超时。选预设城市一样能查。");
      weatherBusy(wGeo, false);
    }, { timeout: 10000, maximumAge: 300000 });
  });

  /* --- Kaspersky: auto-loads when scrolled near (no click needed).
     This is the site's one automatic third-party connection, and the
     copy says so. Watch-size screens keep just the link. --- */
  var mapBox = $("cybermap-box"), mapStatus = $("cybermap-status");
  var mapStarted = false, mapWanted = false;
  function loadCybermap() {
    mapWanted = true;
    if (mapStarted || !mapBox) return;
    if (window.innerWidth <= 240) {
      if (mapStatus) mapStatus.textContent =
        "这块屏太小，威胁图挤不下，所以没自动加载——点上面的「新窗口打开」看。屏变大它会自己加载。";
      return;
    }
    mapStarted = true;
    mapBox.hidden = false; mapBox.innerHTML = "";
    var f = document.createElement("iframe");
    f.className = "fun-frame"; f.title = "卡巴斯基全球威胁图";
    f.loading = "lazy"; f.referrerPolicy = "no-referrer";
    f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups");
    var loaded = false;
    f.addEventListener("load", function () {
      loaded = true;
      if (mapStatus) mapStatus.textContent =
        "威胁图加载完了。要是里面还是黑的，多半是 WebGL 或它自己的资源被挡了，用上面的新窗口链接看。";
    });
    f.src = "https://cybermap.kaspersky.com/en/widget/dynamic/dark";
    mapBox.appendChild(f);
    if (mapStatus) mapStatus.textContent = "正在连 cybermap.kaspersky.com 加载威胁图，等几秒…";
    window.setTimeout(function () {
      if (!loaded && mapStatus) mapStatus.textContent =
        "10 秒了还没加载出来：你的网络到卡巴斯基多半不通，或当前窗口挡了它。这不怪你——点上面的「新窗口打开」试试。";
    }, 10000);
  }
  if (mapBox) {
    var mapCard = mapBox.parentNode || mapBox;
    if (typeof IntersectionObserver !== "undefined") {
      var mapIO = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) { mapIO.disconnect(); loadCybermap(); break; }
        }
      }, { rootMargin: "600px 0px" });
      mapIO.observe(mapCard);
    } else {
      /* no IntersectionObserver means we cannot know when it is near;
         loading a third-party map on page open is exactly what the
         copy promises not to do, so the link is all there is */
      if (mapStatus) mapStatus.textContent =
        "这个浏览器太旧，判断不了你滚到哪了，所以威胁图没自动加载——点上面的「新窗口打开」看。";
    }
    /* folded/watch start: load once the screen grows past watch size */
    window.addEventListener("resize", function () {
      if (mapWanted && !mapStarted && window.innerWidth > 240) loadCybermap();
    });
  }

  window.__privacyTools = { validIP: validIP, wmo: wmo, fnv: fnv, collectLocal: collectLocal,
    ipSources: ipSources, weatherSources: weatherSources, trySources: trySources,
    CITIES: CITIES, runLocal: runLocal, doIP: doIP, doWeather: doWeather,
    get: get, coords: coords, privateIP: privateIP, downMsg: downMsg,
    loadCybermap: loadCybermap };
})();

/* ===== 点赞：自己的 Cloudflare Worker + KV，见 like-worker/README.md =====
   按钮在右上角顶栏，可见时才读一次总数（顶栏常驻，实际即页面打开时）。
   没填地址就什么都不连、不显示假数字。 */
(function () {
  // 部署后把 Worker 地址填这里（末尾不要斜杠），例如
  // "https://star-page-like.你的子域.workers.dev"
  var LIKE_API = "https://star-page-like.lsacbglove0818.workers.dev";

  function initLike(api, els, fetchFn, storage, observe) {
    var btn = els.btn, label = els.label, countEl = els.count, status = els.status, box = els.box;
    if (!btn) return null;
    var state = { count: null, liked: false, loaded: false, busy: false };
    var countSeq = 0; /* bumped by a successful like, so a slow earlier
                         /count can never overwrite the newer number */
    try { state.liked = storage && storage.getItem("star-page-liked") === "1"; } catch (e) {}

    function render() {
      label.textContent = state.liked ? "已点赞，谢了" : "点个赞";
      /* aria-label on a plain span is ignored; the words go inside */
      countEl.innerHTML = state.count == null ? ""
        : '<span class="sr-only">累计点赞数 </span>' + state.count;
      btn.classList.toggle("liked", state.liked);
      btn.setAttribute("aria-pressed", state.liked ? "true" : "false");
      btn.disabled = state.liked || state.busy;
    }
    function timed(url, opts) {
      opts = opts || {};
      opts.credentials = "omit"; opts.referrerPolicy = "no-referrer"; opts.cache = "no-store";
      var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
      if (ctl) opts.signal = ctl.signal;
      var timer = 0;
      var timeout = new Promise(function (resolve, reject) {
        timer = setTimeout(function () {
          if (ctl) { try { ctl.abort(); } catch (e) {} }
          reject(new Error("超时"));
        }, 6000);
      });
      var work;
      try {
        work = fetchFn(url, opts).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        });
      } catch (e) { work = Promise.reject(e); }
      return Promise.race([work, timeout]).then(
        function (v) { clearTimeout(timer); return v; },
        function (e) { clearTimeout(timer); throw e; });
    }
    function validCount(d) {
      return !!d && typeof d.count === "number" && isFinite(d.count) &&
        d.count >= 0 && Math.floor(d.count) === d.count;
    }
    function load() {
      if (state.loaded) return Promise.resolve(state);
      state.loaded = true;
      var seq = countSeq;
      status.textContent = "正在读累计点赞数…";
      return timed(api + "/count").then(function (d) {
        if (!validCount(d)) throw new Error("bad data");
        if (seq !== countSeq) return state; /* a like landed meanwhile: keep its number */
        state.count = d.count;
        status.textContent = state.liked ? "你已经点过了。" : "累计 " + d.count + " 个赞。";
        render();
        return state;
      }).catch(function () {
        if (seq !== countSeq) return state;
        state.loaded = false;
        status.textContent = "计数接口连不上（workers.dev 在国内有时不稳）。数字先不显示，不编假的；过会儿刷新再试。";
        render();
        return state;
      });
    }
    function like() {
      if (state.liked || state.busy) return Promise.resolve(state); /* one POST in flight */
      state.busy = true;
      btn.disabled = true;
      return timed(api + "/like", { method: "POST" }).then(function (d) {
        if (!validCount(d)) throw new Error("bad data");
        state.busy = false;
        countSeq++;
        state.count = d.count;
        state.loaded = true;
        state.liked = true;
        try { storage && storage.setItem("star-page-liked", "1"); } catch (e) {}
        status.textContent = d.alreadyLiked
          ? "这个网络已经点过了，累计 " + d.count + " 个赞。"
          : "记上了，累计 " + d.count + " 个赞。";
        btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop");
        render();
        return state;
      }).catch(function () {
        state.busy = false;
        btn.disabled = state.liked;
        status.textContent = "没点上：计数接口连不上。不是你的问题，过会儿再试。";
        return state;
      });
    }

    if (!api) return { state: state, load: load, like: like, configured: false };
    render();
    status.textContent = "";
    btn.addEventListener("click", function () { like(); });
    if (observe && box) observe(box, load); else load();
    return { state: state, load: load, like: like, configured: true };
  }

  if (typeof window !== "undefined") window.__likeTools = { initLike: initLike, LIKE_API: LIKE_API };
  if (typeof document === "undefined") return;
  var els = {
    box: document.getElementById("like-btn"),
    btn: document.getElementById("like-btn"),
    label: document.getElementById("like-label"),
    count: document.getElementById("like-count"),
    status: document.getElementById("like-status"),
  };
  if (!els.btn) return;
  var observe = null;
  if (typeof IntersectionObserver !== "undefined") {
    observe = function (box, cb) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); cb(); }
      }, { rootMargin: "120px" });
      io.observe(box);
    };
  }
  var storage = null;
  try { storage = window.localStorage; } catch (e) {}
  initLike(LIKE_API, els, function (u, o) { return fetch(u, o); }, storage, observe);
})();

/* 日历：公历+农历+节气+节日倒数。纯本地计算，零网络请求。
   农历表 1900-2100：每年 [正月初一公历月, 日, 闰月(0=无), 月大小位掩码(按月序,1=30天)]，
   数据经 ICU 中国历逐日核对生成；节气按太阳视黄经近似计算（北京时间）。 */
(function () {
  "use strict";
  var LUNAR = [[1,31,8,5842],[2,19,0,1874],[2,8,0,3749],[1,29,5,5706],[2,16,0,1611],[2,4,0,2715],[1,25,4,5462],[2,13,0,1386],[2,2,0,2905],[1,22,2,5970],[2,10,0,1874],[1,30,6,6949],[2,18,0,2853],[2,6,0,2635],[1,26,5,5291],[2,14,0,685],[2,3,0,1387],[1,23,3,2921],[2,11,0,3497],[2,1,7,7570],[2,20,0,3730],[2,8,0,3365],[1,28,6,6733],[2,16,0,2646],[2,5,0,694],[1,24,4,5557],[2,13,0,1748],[2,2,0,3753],[1,23,2,7826],[2,10,0,3730],[1,30,6,3366],[2,17,0,1323],[2,6,0,2647],[1,26,5,4790],[2,14,0,2906],[2,4,0,1748],[1,24,3,3785],[2,11,0,1865],[1,31,7,5779],[2,19,0,2707],[2,8,0,1323],[1,27,6,2651],[2,15,0,2733],[2,5,0,1386],[1,25,4,6997],[2,13,0,2980],[2,2,0,2889],[1,22,2,6803],[2,10,0,2709],[1,29,7,5421],[2,17,0,1334],[2,6,0,2733],[1,27,5,5546],[2,14,0,3506],[2,4,0,3492],[1,24,3,7497],[2,12,0,3402],[1,31,8,2709],[2,18,0,2711],[2,8,0,1366],[1,28,6,2741],[2,15,0,2773],[2,5,0,1746],[1,25,4,3749],[2,13,0,3749],[2,2,0,1610],[1,21,3,3223],[2,9,0,2715],[1,30,7,5466],[2,17,0,1386],[2,6,0,2921],[1,27,5,5970],[2,15,0,2898],[2,3,0,2853],[1,23,4,5707],[2,11,0,2635],[1,31,8,5291],[2,18,0,685],[2,7,0,1389],[1,28,6,2921],[2,16,0,3497],[2,5,0,3474],[1,25,4,7461],[2,13,0,3365],[2,2,10,6733],[2,20,0,2646],[2,9,0,694],[1,29,7,1461],[2,17,0,1749],[2,6,0,3753],[1,27,5,7826],[2,15,0,3730],[2,4,0,3366],[1,23,3,2646],[2,10,0,2647],[1,31,8,5334],[2,19,0,858],[2,7,0,1749],[1,28,5,3785],[2,16,0,1865],[2,5,0,1683],[1,24,4,5419],[2,12,0,1323],[2,1,0,2651],[1,22,2,5466],[2,9,0,1386],[1,29,7,6997],[2,18,0,2980],[2,7,0,2889],[1,26,5,6803],[2,14,0,2709],[2,3,0,1325],[1,23,4,2669],[2,10,0,2741],[1,31,9,5546],[2,19,0,1490],[2,8,0,3493],[1,28,6,7498],[2,16,0,3658],[2,5,0,3221],[1,25,4,5422],[2,12,0,1366],[2,1,0,2741],[1,22,2,5554],[2,10,0,1746],[1,29,6,3749],[2,17,0,3877],[2,7,0,1610],[1,26,5,3223],[2,13,0,1195],[2,2,0,1371],[1,23,3,2774],[2,11,0,2921],[1,31,11,5970],[2,19,0,2898],[2,8,0,2853],[1,28,6,6731],[2,15,0,2635],[2,4,0,1195],[1,24,5,1371],[2,12,0,1453],[2,1,0,2922],[1,22,2,6994],[2,10,0,3474],[1,30,7,7461],[2,17,0,3365],[2,6,0,2645],[1,26,5,5293],[2,14,0,1206],[2,2,0,1461],[1,23,3,3498],[2,11,0,3785],[2,1,8,7826],[2,19,0,3730],[2,8,0,3366],[1,28,6,2646],[2,15,0,2647],[2,4,0,1238],[1,24,4,1749],[2,12,0,1877],[2,2,0,1865],[1,21,3,3731],[2,9,0,1683],[1,29,7,5419],[2,17,0,1323],[2,5,0,2651],[1,26,5,5466],[2,14,0,1386],[2,3,0,2917],[1,23,4,5962],[2,11,0,2889],[1,31,8,6805],[2,19,0,2709],[2,7,0,1325],[1,27,6,2733],[2,15,0,2741],[2,5,0,1450],[1,24,4,2981],[2,12,0,3493],[2,2,0,3402],[1,22,3,7317],[2,9,0,3222],[1,29,7,6478],[2,17,0,1366],[2,6,0,2741],[1,26,5,5554],[2,14,0,1746],[2,3,0,3749],[1,24,4,3658],[2,10,0,1675],[1,30,8,3223],[2,18,0,1195],[2,7,0,1371],[1,27,6,2774],[2,15,0,2922],[2,5,0,1874],[1,25,4,5925],[2,12,0,2885],[2,1,0,2699],[1,21,2,5275],[2,9,0,1195]];
  var MNAME = ["正月","二月","三月","四月","五月","六月","七月","八月","九月","十月","冬月","腊月"];
  var DNAME = ["初一","初二","初三","初四","初五","初六","初七","初八","初九","初十","十一","十二","十三","十四","十五","十六","十七","十八","十九","二十","廿一","廿二","廿三","廿四","廿五","廿六","廿七","廿八","廿九","三十"];
  var STEM = "甲乙丙丁戊己庚辛壬癸", BRANCH = "子丑寅卯辰巳午未申酉戌亥", ZODIAC = "鼠牛虎兔龙蛇马羊猴鸡狗猪";
  var DAY = 86400000;
  function utc(y, m, d) { return Date.UTC(y, m - 1, d); }
  function seqOf(y) { // 该农历年的月序列 [{m,leap,len}]
    var t = LUNAR[y - 1900]; if (!t) return null;
    var out = [], i = 0;
    for (var m = 1; m <= 12; m++) {
      out.push({ m: m, leap: false, len: (t[3] >> i++) & 1 ? 30 : 29 });
      if (t[2] === m) out.push({ m: m, leap: true, len: (t[3] >> i++) & 1 ? 30 : 29 });
    }
    return out;
  }
  function solarToLunar(y, m, d) {
    var t = utc(y, m, d), ly = y;
    if (ly > 2100) ly = 2100;
    while (ly >= 1900 && LUNAR[ly - 1900] && t < utc(ly, LUNAR[ly - 1900][0], LUNAR[ly - 1900][1])) ly--;
    if (ly < 1900 || ly > 2100 || !LUNAR[ly - 1900]) return null;
    var off = Math.round((t - utc(ly, LUNAR[ly - 1900][0], LUNAR[ly - 1900][1])) / DAY);
    var seq = seqOf(ly);
    for (var i = 0; i < seq.length; i++) {
      if (off < seq[i].len) return { y: ly, m: seq[i].m, leap: seq[i].leap, d: off + 1, monthLen: seq[i].len };
      off -= seq[i].len;
    }
    return null;
  }
  function lunarToSolar(ly, m, d) { // 非闰月
    var t = LUNAR[ly - 1900]; if (!t) return null;
    var seq = seqOf(ly), off = 0;
    for (var i = 0; i < seq.length; i++) {
      if (seq[i].m === m && !seq[i].leap) { off += Math.min(d, seq[i].len) - 1; break; }
      off += seq[i].len;
    }
    var s = new Date(utc(ly, t[0], t[1]) + off * DAY);
    return { y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, d: s.getUTCDate() };
  }
  function ganzhi(y) { var i = ((y - 4) % 60 + 60) % 60; return STEM[i % 10] + BRANCH[i % 12] + "年 · 属" + ZODIAC[i % 12]; }
  function lunarLabel(L) { return (L.leap ? "闰" : "") + MNAME[L.m - 1] + DNAME[L.d - 1]; }

  /* 节气：太阳视黄经每 15 度一个，Meeus 低精度公式，时刻误差约十分钟量级 */
  function sunLon(ms) {
    var T = ((ms / DAY + 2440587.5) - 2451545) / 36525, r = Math.PI / 180;
    var L0 = 280.46646 + T * (36000.76983 + 0.0003032 * T);
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var C = (1.914602 - T * (0.004817 + 0.000014 * T)) * Math.sin(M * r) +
            (0.019993 - 0.000101 * T) * Math.sin(2 * M * r) + 0.000289 * Math.sin(3 * M * r);
    var lon = L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * r);
    return ((lon % 360) + 360) % 360;
  }
  var TERMS = ["春分","清明","谷雨","立夏","小满","芒种","夏至","小暑","大暑","立秋","处暑","白露","秋分","寒露","霜降","立冬","小雪","大雪","冬至","小寒","大寒","立春","雨水","惊蛰"];
  var termCache = {};
  function solarTerms(y) { // {"m-d": 名称} 北京时间
    if (termCache[y]) return termCache[y];
    var res = {};
    function diff(a, b) { return ((a - b + 540) % 360) - 180; }
    for (var k = 0; k < 24; k++) {
      var target = k * 15, prev = null, pt = null;
      for (var t = utc(y, 1, 1) - 2 * DAY; t < utc(y + 1, 1, 3); t += DAY) {
        var lon = sunLon(t);
        if (prev !== null) {
          var a = diff(target, prev), b = diff(lon, prev);
          if (a > 0 && a <= b) {
            var lo = pt, hi = t;
            for (var i = 0; i < 40; i++) { var mid = (lo + hi) / 2; if (diff(target, sunLon(mid)) > 0) lo = mid; else hi = mid; }
            var cst = new Date((lo + hi) / 2 + 8 * 3600000);
            if (cst.getUTCFullYear() === y) res[(cst.getUTCMonth() + 1) + "-" + cst.getUTCDate()] = TERMS[k];
            break;
          }
        }
        prev = lon; pt = t;
      }
    }
    termCache[y] = res; return res;
  }

  var LUNAR_FEST = { "1-1":"春节","1-15":"元宵节","2-2":"龙抬头","3-3":"上巳节","5-5":"端午节","7-7":"七夕","7-15":"中元节","8-15":"中秋节","9-9":"重阳节","10-15":"下元节","12-8":"腊八节","12-23":"小年" };
  var FIXED_FEST = { "1-1":"元旦","2-14":"情人节","3-8":"妇女节","3-12":"植树节","3-15":"消费者日","4-1":"愚人节","4-22":"地球日","5-1":"劳动节","5-4":"青年节","5-20":"520","6-1":"儿童节","6-5":"环境日","7-1":"建党节","8-1":"建军节","9-3":"抗战胜利日","9-10":"教师节","10-1":"国庆节","10-31":"万圣夜","11-11":"双十一","12-13":"国家公祭日","12-24":"平安夜","12-25":"圣诞节","12-31":"跨年夜" };
  /* calendar-cell short names only; full names stay in title, aria and countdowns */
  var FEST_SHORT = { "国家公祭日":"公祭日", "抗战胜利日":"胜利日" };
  function nthWeekday(y, m, wd, n) { // wd 0=周日
    var first = new Date(utc(y, m, 1)).getUTCDay();
    return 1 + ((wd - first + 7) % 7) + (n - 1) * 7;
  }
  function floatingFest(y) {
    var r = {};
    r["5-" + nthWeekday(y, 5, 0, 2)] = "母亲节";
    r["6-" + nthWeekday(y, 6, 0, 3)] = "父亲节";
    r["11-" + nthWeekday(y, 11, 4, 4)] = "感恩节";
    return r;
  }
  function festivalsOf(y, m, d, L) {
    var out = [];
    if (L && !L.leap) {
      if (LUNAR_FEST[L.m + "-" + L.d]) out.push(LUNAR_FEST[L.m + "-" + L.d]);
      if (L.m === 12 && L.d === L.monthLen) out.push("除夕");
    }
    var term = solarTerms(y)[m + "-" + d];
    if (term === "清明") out.push("清明节");
    if (FIXED_FEST[m + "-" + d]) out.push(FIXED_FEST[m + "-" + d]);
    var fl = floatingFest(y)[m + "-" + d];
    if (fl) out.push(fl);
    return out;
  }
  function upcoming(today, count) { // today {y,m,d}；扫未来 400 天找节日
    var res = [], base = utc(today.y, today.m, today.d);
    for (var i = 0; i <= 400 && res.length < 60; i++) {
      var s = new Date(base + i * DAY), y = s.getUTCFullYear(), m = s.getUTCMonth() + 1, d = s.getUTCDate();
      var f = festivalsOf(y, m, d, solarToLunar(y, m, d));
      f.forEach(function (name) { res.push({ name: name, y: y, m: m, d: d, days: i, wd: s.getUTCDay() }); });
    }
    return res.slice(0, count || 10);
  }

  var api = { solarToLunar: solarToLunar, lunarToSolar: lunarToSolar, lunarLabel: lunarLabel, ganzhi: ganzhi,
              solarTerms: solarTerms, festivalsOf: festivalsOf, upcoming: upcoming, MNAME: MNAME, DNAME: DNAME };
  if (typeof window !== "undefined") window.__calTools = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;
  var grid = document.getElementById("cal-grid");
  if (!grid) return;
  var title = document.getElementById("cal-title"), todayEl = document.getElementById("cal-today"),
      countEl = document.getElementById("cal-countdown"), customEl = document.getElementById("cal-custom");
  var now = new Date();
  var TODAY = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  var view = { y: TODAY.y, m: TODAY.m };
  var WD = ["日","一","二","三","四","五","六"];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]; }); }
  function renderToday() {
    var L = solarToLunar(TODAY.y, TODAY.m, TODAY.d);
    var wd = new Date(utc(TODAY.y, TODAY.m, TODAY.d)).getUTCDay();
    var f = festivalsOf(TODAY.y, TODAY.m, TODAY.d, L);
    var term = solarTerms(TODAY.y)[TODAY.m + "-" + TODAY.d];
    todayEl.innerHTML = "<strong>今天 " + TODAY.y + " 年 " + TODAY.m + " 月 " + TODAY.d + " 日 · 星期" + WD[wd] + "</strong>" +
      (L ? "<span>农历 " + esc(lunarLabel(L)) + " · " + esc(ganzhi(L.y)) + "</span>" : "") +
      (term ? "<span class=\"cal-tag\">" + esc(term) + "</span>" : "") +
      f.map(function (x) { return "<span class=\"cal-tag fest\">" + esc(x) + "</span>"; }).join("");
  }
  function render() {
    var y = view.y, m = view.m;
    var L1 = solarToLunar(y, m, 1);
    title.textContent = y + " 年 " + m + " 月" + (L1 ? " · " + ganzhi(solarToLunar(y, m, 15) ? solarToLunar(y, m, 15).y : L1.y) : "");
    var first = new Date(utc(y, m, 1)).getUTCDay();
    var lead = (first + 6) % 7; // 周一开头
    var days = new Date(utc(y, m + 1, 0)).getUTCDate();
    var terms = solarTerms(y), cells = [];
    for (var i = 0; i < lead; i++) cells.push("<td class=\"cal-cell empty\"></td>");
    for (var d = 1; d <= days; d++) {
      var L = solarToLunar(y, m, d), f = festivalsOf(y, m, d, L), term = terms[m + "-" + d];
      var wd = new Date(utc(y, m, d)).getUTCDay();
      var sub = (f[0] ? (FEST_SHORT[f[0]] || f[0]) : "") || term || (L ? (L.d === 1 ? (L.leap ? "闰" : "") + MNAME[L.m - 1] : DNAME[L.d - 1]) : "");
      var isToday = y === TODAY.y && m === TODAY.m && d === TODAY.d;
      var cls = "cal-cell" + (wd === 0 || wd === 6 ? " weekend" : "") +
        (isToday ? " today" : "") + (L && L.d === 1 ? " lunar-first" : "");
      var label = y + "年" + m + "月" + d + "日 星期" + WD[wd] + (L ? " 农历" + lunarLabel(L) : "") +
        (term ? " " + term : "") + (f.length ? " " + f.join(" ") : "") + (isToday ? "，今天" : "");
      /* full date for screen readers, the two short lines for eyes */
      cells.push("<td class=\"" + cls + "\"" + (isToday ? " aria-current=\"date\"" : "") +
        " title=\"" + esc(label) + "\"><span class=\"sr-only\">" + esc(label) + "</span>" +
        "<span aria-hidden=\"true\"><span class=\"cal-d\">" + d + "</span>" +
        "<span class=\"cal-sub" + (f[0] ? " fest" : term ? " term" : "") + "\">" + esc(sub) + "</span></span></td>");
    }
    while (cells.length % 7) cells.push("<td class=\"cal-cell empty\"></td>");
    /* a real table, not divs pretending to be a grid: it is not
       interactive, so grid/gridcell would promise arrow-key navigation
       that does not exist */
    var html = "<table class=\"cal-table\"><caption class=\"sr-only\">" + y + " 年 " + m +
      " 月月历，周一开头</caption><thead><tr>" +
      ["一","二","三","四","五","六","日"].map(function (w) {
        return "<th class=\"cal-wd\" scope=\"col\"><span class=\"sr-only\">星期</span>" + w + "</th>";
      }).join("") + "</tr></thead><tbody>";
    for (var r = 0; r < cells.length; r += 7) html += "<tr>" + cells.slice(r, r + 7).join("") + "</tr>";
    grid.innerHTML = html + "</tbody></table>";
  }
  function shift(n) {
    var t = view.y * 12 + (view.m - 1) + n;
    view = { y: Math.floor(t / 12), m: t % 12 + 1 };
    if (view.y < 1900) view = { y: 1900, m: 1 };
    if (view.y > 2100) view = { y: 2100, m: 12 };
    render();
  }
  document.getElementById("cal-prev").addEventListener("click", function () { shift(-1); });
  document.getElementById("cal-next").addEventListener("click", function () { shift(1); });
  document.getElementById("cal-now").addEventListener("click", function () { view = { y: TODAY.y, m: TODAY.m }; render(); });
  function renderCountdown() {
    countEl.innerHTML = upcoming(TODAY, 10).map(function (x) {
      return "<li><span class=\"cd-days\">" + (x.days === 0 ? "今天" : x.days + " 天") + "</span>" +
        "<span class=\"cd-name\">" + esc(x.name) + "</span>" +
        "<span class=\"cd-date\">" + x.y + "-" + String(x.m).padStart(2, "0") + "-" + String(x.d).padStart(2, "0") + " 周" + WD[x.wd] + "</span></li>";
    }).join("");
  }
  /* 自定义倒数日：只存访客自己浏览器 */
  var store = null; try { store = window.localStorage; } catch (e) {}
  /* localStorage is untrusted input: another script, a sync glitch or
     a curious visitor can leave anything in there. Only a list of
     {name, real date in range} survives, capped at 20 -- "null" used
     to throw and kill the calendar, 5000 items used to render 5000. */
  function realDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v == null ? "" : v));
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2200) return false; /* also dodges Date.UTC 0099 -> 1999 */
    var t = new Date(utc(y, mo, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() + 1 === mo && t.getUTCDate() === d;
  }
  function cleanCustom(v) {
    if (!Array.isArray(v)) return [];
    var out = [];
    for (var i = 0; i < v.length && out.length < 20; i++) {
      var it = v[i];
      if (!it || typeof it !== "object" || typeof it.name !== "string") continue;
      var name = it.name.trim().slice(0, 30);
      if (name && realDate(it.date)) out.push({ name: name, date: it.date });
    }
    return out;
  }
  function loadCustom() {
    if (!store) return [];
    try { return cleanCustom(JSON.parse(store.getItem("star-page-countdowns") || "[]")); }
    catch (e) { return []; }
  }
  function saveCustom(a) {
    if (!store) return false;
    try { store.setItem("star-page-countdowns", JSON.stringify(a)); return true; }
    catch (e) { return false; } /* quota / private mode: caller must say so */
  }
  api.cleanCustom = cleanCustom; api.realDate = realDate;
  api.loadCustom = loadCustom; api.saveCustom = saveCustom;
  function renderCustom() {
    var items = loadCustom(), base = utc(TODAY.y, TODAY.m, TODAY.d);
    customEl.innerHTML = items.length ? items.map(function (it, i) {
      var p = String(it.date).split("-").map(Number);
      var days = Math.round((utc(p[0], p[1], p[2]) - base) / DAY);
      return "<li><span class=\"cd-days\">" + (days === 0 ? "今天" : days > 0 ? days + " 天" : "过了 " + (-days) + " 天") + "</span>" +
        "<span class=\"cd-name\">" + esc(it.name) + "</span><span class=\"cd-date\">" + esc(it.date) + "</span>" +
        "<button class=\"cal-del\" type=\"button\" data-i=\"" + i + "\" aria-label=\"删除 " + esc(it.name) + "\">×</button></li>";
    }).join("") : "<li class=\"cd-empty\">还没有。加一个你自己的日子，只存在你这台设备上。</li>";
    Array.prototype.forEach.call(customEl.querySelectorAll(".cal-del"), function (b) {
      b.addEventListener("click", function () {
        var a = loadCustom(), gone = a.splice(+b.getAttribute("data-i"), 1)[0];
        var ok = saveCustom(a); renderCustom();
        calSay(ok ? "删掉了" + (gone ? "「" + gone.name + "」" : "") + "。"
                  : "没删掉：浏览器不让写本地存储，或者存满了。");
        /* the button just removed itself: put focus somewhere sane */
        var next = customEl.querySelector(".cal-del") || document.getElementById("cal-cname");
        if (next) next.focus();
      });
    });
  }
  var calStatus = document.getElementById("cal-status");
  function calSay(t) { if (calStatus) calStatus.textContent = t; }
  var addBtn = document.getElementById("cal-add");
  if (addBtn) addBtn.addEventListener("click", function () {
    var name = document.getElementById("cal-cname").value.trim().slice(0, 30);
    var date = document.getElementById("cal-cdate").value;
    if (!name || !date) { calSay("名字和日期都填上才能加。"); return; }
    if (!realDate(date)) { calSay("这个日期不像真的，或者年份出了 1900–2200。换一个。"); return; }
    var a = loadCustom(); if (a.length >= 20) { calSay("最多 20 个，先删一个再加。"); return; }
    a.push({ name: name, date: date });
    if (!saveCustom(a)) { /* keep the typed name: it was NOT saved */
      calSay("没存上：浏览器不让写本地存储（无痕模式常见），或者存满了。输入还留着，没丢。");
      return;
    }
    renderCustom();
    calSay("加上了「" + name + "」，只存在你这台设备上。");
    document.getElementById("cal-cname").value = "";
  });
  renderToday(); render(); renderCountdown(); renderCustom();
})();

/* Iteration 1: scrollspy + back-to-top. Local only. */
(function () {
  if (typeof document === "undefined") return;
  var links = Array.prototype.slice.call(document.querySelectorAll('.topbar nav a[href^="#"]'));
  if ("IntersectionObserver" in window && links.length) {
    var map = {}, order = [], visible = {};
    links.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      map[id] = a; order.push(id);
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) visible[e.target.id] = true;
        else delete visible[e.target.id];
      });
      /* empty set (hero, footer, a gap) = no current section; the old
         code only ever set the highlight, so it stuck on the last one */
      var act = null;
      order.forEach(function (id) { if (visible[id]) act = map[id]; });
      links.forEach(function (a) { a.removeAttribute("aria-current"); });
      if (!act) return;
      act.setAttribute("aria-current", "true");
      /* phone nav scrolls sideways: bring the current item into view
         inside the nav only, never scroll the page itself. Rect diff,
         not raw offsetLeft: offsetLeft is relative to offsetParent,
         which need not be the nav. */
      var nav = act.parentNode;
      if (nav && nav.scrollWidth > nav.clientWidth) {
        var l = (act.getBoundingClientRect && nav.getBoundingClientRect)
          ? act.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft
          : act.offsetLeft - (nav.offsetLeft || 0);
        var r = l + act.offsetWidth;
        if (l < nav.scrollLeft || r > nav.scrollLeft + nav.clientWidth) {
          nav.scrollLeft = Math.max(0, l - 12);
        }
      }
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }
  var btn = document.getElementById("to-top");
  if (!btn) return;
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  /* Scroll fires far more often than frames; coalesce to one check
     per frame and only touch the DOM when visibility actually flips. */
  var shown = null, ticking = false;
  function toggle() {
    ticking = false;
    var show = window.scrollY >= 900;
    if (show === shown) return;
    shown = show; btn.hidden = !show;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(toggle); }
  }, { passive: true }); toggle();
  btn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
    /* the button hides itself at the top; do not drop keyboard focus */
    var main = document.getElementById("main");
    if (main) main.focus({ preventScroll: true });
  });
})();

/* Iteration 1: comms toolbox. Pure local math, no network. */
(function () {
  function subnet(input) {
    var m = String(input || "").trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
    if (!m) return null;
    var o = m.slice(1, 5).map(Number), bits = Number(m[5]);
    if (o.some(function (n) { return n > 255; }) || bits > 32) return null;
    var ip = ((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3];
    var mask = bits === 0 ? 0 : (0xFFFFFFFF << (32 - bits)) >>> 0;
    var net = (ip & mask) >>> 0, bcast = (net | (~mask >>> 0)) >>> 0;
    function fmt(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."); }
    var total = Math.pow(2, 32 - bits);
    /* private means the WHOLE segment sits in RFC 1918: 10.0.0.1/7
       also covers 11.x, 192.168.1.1/15 also covers 192.169.x */
    function n4(a, b, c, d) { return ((a << 24) >>> 0) + (b << 16) + (c << 8) + d; }
    var priv = [[n4(10,0,0,0), n4(10,255,255,255)],
                [n4(172,16,0,0), n4(172,31,255,255)],
                [n4(192,168,0,0), n4(192,168,255,255)]]
      .some(function (r) { return net >= r[0] && bcast <= r[1]; });
    return { bits: bits, mask: fmt(mask), network: fmt(net), broadcast: fmt(bcast),
      first: bits >= 31 ? fmt(net) : fmt(net + 1), last: bits >= 31 ? fmt(bcast) : fmt(bcast - 1),
      total: total, hosts: bits >= 31 ? total : total - 2, private: priv };
  }
  function dbm(v) { var mw = Math.pow(10, v / 10); return { mw: mw, w: mw / 1000 }; }
  function rf(mhz, km) {
    if (!isFinite(mhz) || !(mhz > 0)) return null;
    var lambda = 299792458 / (mhz * 1e6);
    if (!isFinite(lambda) || lambda === 0) return null; /* 1e-320 MHz and friends */
    var fspl = (isFinite(km) && km > 0)
      ? 32.44 + 20 * Math.log10(mhz) + 20 * Math.log10(km) : null;
    return { lambda: lambda, quarter: lambda / 4,
      fspl: isFinite(fspl) ? fspl : null, nearField: fspl != null && fspl < 0 };
  }
  var NEAR_FIELD = "距离近到损耗算出负数了——这是近场，自由空间公式在这里不成立，别拿这个数当真。";
  /* dB link budget, free space only.
       EIRP = tx + gt            (cable loss NOT subtracted: the loss
                                  field is both ends combined, so it
                                  comes off once, below)
       FSPL = 32.44 + 20log10(MHz) + 20log10(km)
       Pr   = EIRP + gr - FSPL - losses
       margin = Pr - sensitivity
     32.44 is 20log10(4*pi*1e9/c) = 32.448, so MHz and km go in raw.
     Gains may be negative (a bad little antenna is a real thing);
     frequency and distance must be positive, losses cannot be. */
  function linkBudget(o) {
    o = o || {};
    var v = [o.tx, o.gt, o.gr, o.mhz, o.km, o.loss, o.sens];
    if (v.some(function (n) { return typeof n !== "number" || !isFinite(n); })) return null;
    if (!(o.mhz > 0) || !(o.km > 0) || o.loss < 0) return null;
    var r0 = rf(o.mhz, o.km);
    if (!r0 || r0.fspl == null) return null;
    var fspl = r0.fspl, eirp = o.tx + o.gt;
    var pr = eirp + o.gr - fspl - o.loss, margin = pr - o.sens;
    if (![eirp, fspl, pr, margin].every(isFinite)) return null; /* 1e308 dBm is not a radio */
    /* level from the margin as DISPLAYED (2dp), so 9.999 does not read
       "+10 dB, 余量很薄" and -0.001 does not read "0 dB, 通不了" */
    var shown = Math.round(margin * 100) / 100;
    return { eirp: eirp, fspl: fspl, pr: pr, margin: margin,
      level: shown < 0 ? "no" : shown < 10 ? "thin" : shown < 20 ? "ok" : "roomy",
      nearField: fspl < 0 };
  }
  /* 数据量与速率：运营商卖的是 Mbps（兆比特），下载显示的是 MB/s
     （兆字节），差 8 倍。sizeMB 用十进制 MB（1 MB = 10^6 字节，
     与硬盘/流量标称一致）；MiB 另给一份，系统里看到的常是它。 */
  function dataRate(mbps, sizeMB) {
    if (!isFinite(mbps) || !(mbps > 0)) return null;
    var out = { mbps: mbps, mbPerSec: mbps / 8, mibPerSec: mbps * 1e6 / 8 / 1048576,
      seconds: null };
    if (isFinite(sizeMB) && sizeMB > 0) out.seconds = sizeMB * 8 / mbps;
    return out;
  }
  function fmtDuration(sec) {
    if (!isFinite(sec) || sec < 0) return null;
    if (sec < 60) return Math.round(sec * 10) / 10 + " 秒";
    if (sec < 3600) return Math.floor(sec / 60) + " 分 " + Math.round(sec % 60) + " 秒";
    return Math.floor(sec / 3600) + " 小时 " + Math.round(sec % 3600 / 60) + " 分";
  }
  /* 驻波比 VSWR：天线/馈线匹配。反射系数 Γ=(VSWR-1)/(VSWR+1)，
     回波损耗 RL=-20log10|Γ|，反射功率占比 Γ²，失配损耗 -10log10(1-Γ²)。
     VSWR=1 是理想匹配（RL 无穷大）；小于 1 不存在。 */
  function vswr(v) {
    if (!isFinite(v) || v < 1) return null;
    var g = (v - 1) / (v + 1);
    if (!(g >= 0 && g < 1)) return null;
    return { vswr: v, gamma: g,
      returnLoss: g === 0 ? Infinity : -20 * Math.log10(g),
      reflectedPct: g * g * 100,
      mismatchLoss: -10 * Math.log10(1 - g * g),
      level: v <= 1.5 ? "good" : v <= 2 ? "ok" : v <= 3 ? "poor" : "bad" };
  }
  /* 电池续航：Wh = mAh/1000 × V；可用能量再乘可用比例，续航 = Wh / W。 */
  function battery(mah, volts, watts, effPct) {
    if (![mah, volts, watts, effPct].every(isFinite) ||
        mah <= 0 || volts <= 0 || watts <= 0 || effPct <= 0 || effPct > 100) return null;
    var wh = mah / 1000 * volts, usable = wh * effPct / 100;
    if (!isFinite(wh) || !isFinite(usable)) return null;
    return { wh: wh, usableWh: usable, hours: usable / watts };
  }
  var api = { subnet: subnet, dbm: dbm, rf: rf, linkBudget: linkBudget,
    dataRate: dataRate, fmtDuration: fmtDuration, vswr: vswr, battery: battery };
  if (typeof window !== "undefined") window.__toolTools = api;
  if (typeof document === "undefined") return;
  function $(id) { return document.getElementById(id); }
  /* tool results are NOT aria-live: that would read the whole output
     on every keystroke. Instead, when typing pauses, one short
     summary goes to a single status region. */
  var liveTimer = 0, liveReady = false;
  function announce(text) {
    if (!liveReady) return;
    var el = $("tool-live"); if (!el) return;
    window.clearTimeout(liveTimer);
    liveTimer = window.setTimeout(function () { el.textContent = text; }, 800);
  }
  api.announce = announce;
  function num(v, digits) {
    if (!isFinite(v)) return "—";
    if (v !== 0 && (Math.abs(v) < 0.001 || Math.abs(v) >= 1e7)) return v.toExponential(3);
    var n = Number(v.toFixed(digits == null ? 3 : digits));
    return (n === 0 ? 0 : n).toLocaleString("zh-CN"); /* never "-0" */
  }
  /* address counts are exact integers: 4,294,967,296, not 4.295e+9
     (which also made total and hosts look identical) */
  function intNum(v) { return isFinite(v) ? Math.round(v).toLocaleString("zh-CN") : "—"; }
  api.num = num; api.intNum = intNum;
  function renderSubnet() {
    var el = $("tool-cidr"), out = $("tool-subnet-out"); if (!el || !out) return;
    var r = subnet(el.value);
    out.innerHTML = r ?
      "网络地址 <b>" + r.network + "/" + r.bits + "</b><br>子网掩码 <b>" + r.mask + "</b><br>" +
      "广播地址 <b>" + r.broadcast + "</b><br>可用范围 <b>" + r.first + " – " + r.last + "</b><br>" +
      "地址总数 <b>" + intNum(r.total) + "</b> · 可用主机 <b>" + intNum(r.hosts) + "</b>" +
      (r.private ? "<br>私有地址段（RFC 1918）" : "") :
      '<span class="tool-err">格式不对，写成 192.168.1.10/24 这样。</span>';
    announce(r ? "子网：网络地址 " + r.network + "/" + r.bits + "，掩码 " + r.mask +
      "，可用主机 " + r.hosts + "。" : "子网格式不对，写成 192.168.1.10/24 这样。");
  }
  function renderDbm() {
    var el = $("tool-dbm"), out = $("tool-dbm-out"); if (!el || !out) return;
    var v = parseFloat(el.value);
    if (!isFinite(v)) { out.innerHTML = '<span class="tool-err">填一个数字，比如 20 或 -70。</span>';
      announce("功率换算：填一个数字，比如 20 或 -70。"); return; }
    var r = dbm(v);
    if (!isFinite(r.mw) || r.mw === 0) {
      out.innerHTML = '<span class="tool-err">这个数大得（或小得）不像真实功率了：换算出来超出数字能表示的范围。手机信号 -30 到 -90 dBm，发射机一般也在几十 dBm 里。</span>';
      announce("功率换算：这个数不像真实功率，超出能表示的范围。"); return;
    }
    out.innerHTML = "<b>" + num(v, 2) + " dBm</b> = <b>" + num(r.mw) + " mW</b> = <b>" + num(r.w, 6) + " W</b><br>" +
      "记住：+3 dB 约翻倍，+10 dB 是 10 倍。";
    announce(num(v, 2) + " dBm 等于 " + num(r.mw) + " 毫瓦。");
  }
  function renderRf() {
    var f = $("tool-freq"), d = $("tool-dist"), out = $("tool-rf-out"); if (!f || !out) return;
    var r = rf(parseFloat(f.value), d ? parseFloat(d.value) : 0);
    if (!r) { out.innerHTML = '<span class="tool-err">频率要填一个大于 0 的正常数字（MHz），比如 2400。极端到波长算不出来的数这里不硬算。</span>';
      announce("频率要填一个大于 0 的正常数字。"); return; }
    var lam = r.lambda >= 1 ? num(r.lambda) + " m" : num(r.lambda * 100, 2) + " cm";
    var q = r.quarter >= 1 ? num(r.quarter) + " m" : num(r.quarter * 100, 2) + " cm";
    out.innerHTML = "波长 <b>" + lam + "</b> · 四分之一波长天线约 <b>" + q + "</b>" +
      (r.fspl != null ? "<br>自由空间损耗 <b>" + num(r.fspl, 2) + " dB</b>" : "<br>距离填大于 0 的正常数字才会算损耗。") +
      (r.nearField ? '<br><span class="tool-err">' + NEAR_FIELD + "</span>" : "");
    announce("波长 " + lam + (r.fspl != null ? "，自由空间损耗 " + num(r.fspl, 2) + " dB。" : "。"));
  }
  function renderLink() {
    var out = $("tool-lb-out"); if (!out) return;
    function val(id) { var e = $(id); return e && e.value.trim() !== "" ? parseFloat(e.value) : NaN; }
    var o = { tx: val("tool-lb-tx"), gt: val("tool-lb-gt"), gr: val("tool-lb-gr"),
      mhz: val("tool-lb-freq"), km: val("tool-lb-dist"), loss: val("tool-lb-loss"),
      sens: val("tool-lb-sens") };
    var r = linkBudget(o);
    if (!r) {
      out.innerHTML = '<span class="tool-err">七格都要填正常数字；频率和距离大于 0，损耗不能是负的，数也别大到不像真实设备。</span>';
      announce("链路预算：七格都要填正常数字，频率和距离大于 0，损耗不能是负的。"); return;
    }
    var verdict = {
      no: "通不了：还差 " + num(-r.margin, 2) + " dB。挪近、加天线增益、降速率（灵敏度会变好），或者认命拉线。",
      thin: "纸面上能通，但余量很薄。自由空间是最好情况，隔面墙、淋场雨、旁边多几个路由器就可能掉。",
      ok: "能通，有一定余量。开阔地大概率稳，遮挡和干扰多的时候还是要实测。",
      roomy: "余量比较宽裕。剩下的问题一般不是功率，是遮挡、干扰和天线没对准。"
    }[r.level];
    out.innerHTML =
      "EIRP（未扣线损）<b>" + num(r.eirp, 2) + " dBm</b> · 自由空间损耗 <b>" + num(r.fspl, 2) + " dB</b><br>" +
      "接收功率 <b>" + num(r.pr, 2) + " dBm</b> · 灵敏度 <b>" + num(o.sens, 2) + " dBm</b> · " +
      "链路余量 <b>" + (r.margin >= 0 ? "+" : "") + num(r.margin, 2) + " dB</b><br>" +
      '<span class="tool-verdict">' + verdict + "</span>" +
      (r.nearField ? '<br><span class="tool-err">' + NEAR_FIELD + "</span>" : "");
    announce("链路预算：接收功率 " + num(r.pr, 2) + " dBm，余量 " + num(r.margin, 2) + " dB。" + verdict);
  }
  function renderRate() {
    var rEl = $("tool-rate"), sEl = $("tool-size"), out = $("tool-rate-out");
    if (!rEl || !out) return;
    var r = dataRate(parseFloat(rEl.value), sEl ? parseFloat(sEl.value) : NaN);
    if (!r) { out.innerHTML = '<span class="tool-err">速率填大于 0 的数字（Mbps），比如家里宽带 100、300、1000。</span>';
      announce("速率换算：速率填大于 0 的数字，单位 Mbps。"); return; }
    out.innerHTML = "<b>" + num(r.mbps, 2) + " Mbps</b> = <b>" + num(r.mbPerSec, 2) +
      " MB/s</b>（约 " + num(r.mibPerSec, 2) + " MiB/s）" +
      (r.seconds != null
        ? "<br>下 " + num(parseFloat(sEl.value), 2) + " MB 理想约 <b>" +
          fmtDuration(r.seconds) + "</b>（跑满标称速率才有这个数，实际看源站和 Wi-Fi）"
        : "<br>再填个文件大小（MB），就算要下多久。");
    announce(num(r.mbps, 2) + " Mbps 等于 " + num(r.mbPerSec, 2) + " MB 每秒" +
      (r.seconds != null ? "，理想约 " + fmtDuration(r.seconds) + "。" : "。"));
  }
  function renderVswr() {
    var el = $("tool-vswr"), out = $("tool-vswr-out"); if (!el || !out) return;
    var r = vswr(parseFloat(el.value));
    if (!r) { out.innerHTML = '<span class="tool-err">驻波比最小是 1（理想匹配），填 1 到几之间的数，比如 1.5。</span>';
      announce("驻波比最小是 1，填比如 1.5。"); return; }
    var verdict = { good: "匹配很好，工程上够用了。", ok: "能用，多数设备说明书的上限就在这附近。",
      poor: "偏高了：查接头、馈线和天线谐振点，发射功率有一部分被反射回来。",
      bad: "很差：先别大功率发射，反射功率可能伤功放。逐段排查天线和馈线。" }[r.level];
    out.innerHTML = "VSWR <b>" + num(r.vswr, 2) + "</b> · 反射系数 <b>" + num(r.gamma, 3) +
      "</b><br>回波损耗 <b>" + (isFinite(r.returnLoss) ? num(r.returnLoss, 2) + " dB" : "∞（理想匹配）") +
      "</b> · 反射功率 <b>" + num(r.reflectedPct, 2) + "%</b> · 失配损耗 <b>" +
      num(r.mismatchLoss, 3) + " dB</b><br>" + '<span class="tool-verdict">' + verdict + "</span>";
    announce("驻波比 " + num(r.vswr, 2) + "，反射功率 " + num(r.reflectedPct, 2) + "%。" + verdict);
  }
  function renderBattery() {
    var ids = ["tool-bat-mah", "tool-bat-v", "tool-bat-w", "tool-bat-eff"];
    var els = ids.map($), out = $("tool-bat-out");
    if (!out || els.some(function (e) { return !e; })) return;
    var r = battery.apply(null, els.map(function (e) { return parseFloat(e.value); }));
    if (!r) { out.innerHTML = '<span class="tool-err">四格都要填正常数字：容量、电压、负载大于 0，可用比例在 1–100 之间。</span>';
      announce("电池续航：四格都要填正常数字，可用比例 1 到 100。"); return; }
    out.innerHTML = "总能量 <b>" + num(r.wh, 2) + " Wh</b> · 可用约 <b>" + num(r.usableWh, 2) +
      " Wh</b><br>按这个平均负载，续航约 <b>" + fmtDuration(r.hours * 3600) + "</b>（" +
      num(r.hours, 2) + " 小时）";
    announce("电池总能量 " + num(r.wh, 2) + " 瓦时，续航约 " + fmtDuration(r.hours * 3600) + "。");
  }
  [["tool-bat-mah", renderBattery], ["tool-bat-v", renderBattery],
   ["tool-bat-w", renderBattery], ["tool-bat-eff", renderBattery],
   ["tool-vswr", renderVswr], ["tool-cidr", renderSubnet], ["tool-dbm", renderDbm], ["tool-freq", renderRf], ["tool-dist", renderRf],
   ["tool-rate", renderRate], ["tool-size", renderRate]]
    .concat(["tx", "gt", "gr", "freq", "dist", "loss", "sens"].map(function (k) {
      return ["tool-lb-" + k, renderLink];
    }))
    .forEach(function (pair) { var el = $(pair[0]); if (el) el.addEventListener("input", pair[1]); });
  renderSubnet(); renderDbm(); renderRf(); renderLink(); renderRate(); renderVswr(); renderBattery();
  liveReady = true; /* the first paint must not announce itself */
})();

/* Iteration 2: world clock + timestamp + copy buttons. Pure local;
   the clock only ticks while its card is on screen and the tab is
   visible, so it costs nothing the rest of the time. */
(function () {
  var ZONES = [["北京", "Asia/Shanghai"], ["UTC", "UTC"], ["东京", "Asia/Tokyo"],
    ["伦敦", "Europe/London"], ["纽约", "America/New_York"], ["洛杉矶", "America/Los_Angeles"]];
  var WD = "日一二三四五六", fmts = {};
  function parts(ms, tz) {
    if (!fmts[tz]) fmts[tz] = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    var o = {};
    fmts[tz].formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  function zoned(ms, tz) {
    var p = parts(ms, tz);
    var wd = new Date(Date.UTC(+p.year, p.month - 1, +p.day)).getUTCDay();
    return p.year + "-" + p.month + "-" + p.day + " 周" + WD[wd] + " " +
      p.hour + ":" + p.minute + ":" + p.second;
  }
  /* the zone's UTC offset at that instant, DST included: read the
     wall clock in the zone, see how far it is from the real instant */
  function offsetMs(ms, tz) {
    var p = parts(ms, tz);
    return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) -
      Math.floor(ms / 1000) * 1000;
  }
  function diffLabel(ms, tz, localOff) {
    if (localOff == null) localOff = -new Date(ms).getTimezoneOffset() * 60000;
    var d = Math.round((offsetMs(ms, tz) - localOff) / 60000);
    if (!d) return "与本地相同";
    var a = Math.abs(d), h = Math.floor(a / 60), m = a % 60;
    return (d > 0 ? "快 " : "慢 ") + (h ? h + " 小时" : "") + (m ? (h ? " " : "") + m + " 分" : "");
  }
  function fmtDate(ms, utc) {
    var d = new Date(ms), g = utc ? "getUTC" : "get";
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d[g + "FullYear"]() + "-" + p(d[g + "Month"]() + 1) + "-" + p(d[g + "Date"]()) +
      " 周" + WD[d[g + "Day"]()] + " " + p(d[g + "Hours"]()) + ":" + p(d[g + "Minutes"]()) +
      ":" + p(d[g + "Seconds"]());
  }
  /* under 1e10 reads as seconds (that covers to 2286), over it as
     milliseconds; a decimal point always means seconds */
  function parseTimestamp(v) {
    v = String(v == null ? "" : v).trim();
    if (!/^-?\d+(\.\d+)?$/.test(v)) return null;
    var n = Number(v), sec = v.indexOf(".") >= 0 || Math.abs(n) < 1e10;
    var ms = Math.round(sec ? n * 1000 : n);
    if (!isFinite(ms) || isNaN(new Date(ms))) return null;
    /* the 1e10 rule is a guess: a year outside 1900-2200 usually means
       the unit guess was wrong (or the log is from very far away) */
    var y = new Date(ms).getUTCFullYear();
    return { ms: ms, unit: sec ? "秒" : "毫秒", suspect: y < 1900 || y > 2200 };
  }
  function fromDatetime(v) { /* datetime-local value, read as local time */
    if (!v) return null;
    var ms = new Date(v).getTime();
    return isNaN(ms) ? null : ms;
  }
  function subnetText(r) {
    return "网络地址 " + r.network + "/" + r.bits + "\n子网掩码 " + r.mask +
      "\n广播地址 " + r.broadcast + "\n可用范围 " + r.first + " - " + r.last +
      "\n地址总数 " + r.total + " · 可用主机 " + r.hosts +
      (r.private ? "\n私有地址段（RFC 1918）" : "");
  }
  function copyText(text) { /* resolves true/false, never rejects */
    function fallback() {
      try {
        var t = document.createElement("textarea");
        t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
        document.body.appendChild(t); t.select();
        var ok = document.execCommand("copy"); t.remove(); return !!ok;
      } catch (e) { return false; }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText)
      return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
    return Promise.resolve(fallback());
  }
  var api = { ZONES: ZONES, zoned: zoned, offsetMs: offsetMs, diffLabel: diffLabel,
    fmtDate: fmtDate, parseTimestamp: parseTimestamp, fromDatetime: fromDatetime,
    subnetText: subnetText, copyText: copyText };
  if (typeof window !== "undefined") window.__timeTools = api;
  if (typeof document === "undefined") return;
  function $(id) { return document.getElementById(id); }
  var clockCard = $("tool-clock-card"), tsCard = $("tool-ts-card"),
      list = $("tool-clock"), nowEl = $("tool-ts-now"), rows = null;
  function renderClock(now) {
    if (!list) return;
    if (!rows) { /* build the six rows once, then only swap text */
      rows = ZONES.map(function (z) {
        var li = document.createElement("li");
        li.innerHTML = '<span class="clock-city"></span><span class="clock-time"></span><span class="clock-diff"></span>';
        li.children[0].textContent = z[0];
        list.appendChild(li);
        return li;
      });
    }
    ZONES.forEach(function (z, i) {
      rows[i].children[1].textContent = zoned(now, z[1]);
      rows[i].children[2].textContent = diffLabel(now, z[1]);
    });
  }
  var vis = { clock: false, ts: false }, timer = 0;
  function tick() {
    try {
      var now = Date.now();
      if (vis.clock) renderClock(now);
      if (vis.ts && nowEl) nowEl.textContent = String(Math.floor(now / 1000));
    } catch (e) { vis.clock = vis.ts = false; } /* Intl/timezone trouble: stop, do not spin */
  }
  function running() { return (vis.clock || vis.ts) && !document.hidden; }
  function loop() {
    tick();
    timer = running() ? window.setTimeout(loop, 1020 - Date.now() % 1000) : 0;
  }
  function sync() {
    if (running() && !timer) loop();
    else if (!running() && timer) { window.clearTimeout(timer); timer = 0; }
  }
  if (typeof IntersectionObserver !== "undefined" && (clockCard || tsCard)) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        vis[e.target === clockCard ? "clock" : "ts"] = e.isIntersecting;
      });
      sync();
    });
    if (clockCard) io.observe(clockCard);
    if (tsCard) io.observe(tsCard);
  } else if (clockCard || tsCard) { /* no IO: assume visible, but only
       for cards that exist -- no cards, no timer at all */
    vis.clock = !!clockCard; vis.ts = !!tsCard; sync();
  }
  document.addEventListener("visibilitychange", sync);

  function bothTimes(ms) {
    return "本地 <b>" + fmtDate(ms) + "</b><br>UTC <b>" + fmtDate(ms, true) + "</b>";
  }
  var ts = $("tool-ts"), tsOut = $("tool-ts-out"), dt = $("tool-dt"), dtOut = $("tool-dt-out");
  if (ts && tsOut) ts.addEventListener("input", function () {
    if (!ts.value.trim()) { tsOut.innerHTML = ""; return; }
    var r = parseTimestamp(ts.value);
    tsOut.innerHTML = r ? "按<b>" + r.unit + "</b>认<br>" + bothTimes(r.ms) +
      "<br>秒 <b>" + r.ms / 1000 + "</b> · 毫秒 <b>" + r.ms + "</b>" +
      (r.suspect ? '<br><span class="tool-err">年份出了 1900–2200：多半是秒 / 毫秒认错了（比如把毫秒当秒），核对一下原日志的位数。</span>' : "") :
      '<span class="tool-err">认不出这个时间戳。日志里那种纯数字才行，比如 1700000000。</span>';
    if (window.__toolTools && window.__toolTools.announce)
      window.__toolTools.announce(r ? "时间戳按" + r.unit + "认，本地 " + fmtDate(r.ms) + "。"
        : "认不出这个时间戳。");
  });
  if (dt && dtOut) {
    var renderDt = function () {
      var ms = fromDatetime(dt.value);
      dtOut.innerHTML = ms == null ? "" : "秒 <b>" + Math.floor(ms / 1000) + "</b> · 毫秒 <b>" +
        ms + "</b><br>UTC <b>" + fmtDate(ms, true) + "</b>";
      if (ms != null && window.__toolTools && window.__toolTools.announce)
        window.__toolTools.announce("时间戳秒 " + Math.floor(ms / 1000) + "。");
    };
    dt.addEventListener("input", renderDt);
    dt.addEventListener("change", renderDt);
  }
  function wireCopy(btnId, statusId, getText, badMsg) {
    var btn = $(btnId), status = $(statusId);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var text = getText();
      if (text == null) { if (status) status.textContent = badMsg; return; }
      copyText(text).then(function (ok) {
        if (status) status.textContent = ok ? "复制好了。" :
          "这个浏览器不让自动复制——手动选中上面的内容复制吧。";
      });
    });
  }
  wireCopy("tool-subnet-copy", "tool-subnet-copy-status", function () {
    var el = $("tool-cidr"), r = el && window.__toolTools && window.__toolTools.subnet(el.value);
    return r ? subnetText(r) : null;
  }, "先把 IP / 前缀填对，才有东西可复制。");
  wireCopy("tool-ts-copy", "tool-ts-copy-status", function () {
    var sec = String(Math.floor(Date.now() / 1000));
    if (nowEl) nowEl.textContent = sec;
    return sec;
  }, "");
})();

/* Iteration 2: terminal easter egg. Local only, built on first open;
   backquote or the footer button, never steals keys from a form. */
(function () {
  var GO = { top: "top", home: "top", "star-one": "star-one", starone: "star-one",
    directions: "directions", projects: "projects", about: "about", privacy: "privacy",
    calendar: "calendar", tools: "tools", links: "links" };
  var HELP = "能用的命令：\n" +
    "  star-one / directions / projects / privacy / calendar / tools / links / top\n" +
    "      跳到那一节（go tools 这样写也行，关于我是 go about）\n" +
    "  about   这站是什么\n" +
    "  date    现在几点，本地和 UTC\n" +
    "  clear   清屏\n" +
    "  exit    关掉，Esc 也行";
  var ABOUT = "Star Page（RJY）的主站，纯静态，GitHub Pages 托管。\n" +
    "Star One 是开源专栏，目前是 XyzInfo；还有隐私检查、日历和通信工具箱。\n" +
    "本站不放统计，联网的地方页面里都写明了。看原文输入 go about。";
  function parseCommand(raw) {
    var parts = String(raw || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!parts.length) return { type: "empty" };
    var c = parts[0];
    if (c === "help" || c === "?") return { type: "print", text: HELP };
    if (c === "about") return { type: "print", text: ABOUT };
    if (c === "date" || c === "clear") return { type: c };
    if (c === "exit" || c === "quit") return { type: "exit" };
    function known(k) { return Object.prototype.hasOwnProperty.call(GO, k); }
    if (c === "go") return known(parts[1]) ? { type: "go", id: GO[parts[1]] } :
      { type: "error", text: "go 后面跟一个板块名，比如 go tools。输入 help 看名单。" };
    if (known(c)) return { type: "go", id: GO[c] }; /* "constructor" is not a section */
    return { type: "error", text: "没这个命令：" + c + "。输入 help 看能用的。" };
  }
  function typing(el) {
    return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" ||
      el.tagName === "SELECT" || el.isContentEditable === true);
  }
  if (typeof window !== "undefined") window.__termTools = { parseCommand: parseCommand, GO: GO, typing: typing };
  if (typeof document === "undefined") return;
  var wrap = null, out = null, input = null, closeBtn = null, lastFocus = null, isOpen = false;
  function print(text, cls) {
    var d = document.createElement("div");
    if (cls) d.className = cls;
    d.textContent = text; /* textContent, so typed input can never become markup */
    out.appendChild(d);
    out.scrollTop = out.scrollHeight;
  }
  function behind() {
    return [document.querySelector(".skip"), document.querySelector(".topbar"), document.getElementById("main"),
      document.querySelector("footer"), document.getElementById("season-switch"),
      document.getElementById("to-top")].filter(Boolean);
  }
  function setInert(on) { /* aria-modal alone does not stop a screen
       reader browsing the page behind; inert does, where supported */
    behind().forEach(function (el) { if ("inert" in el) el.inert = on; });
  }
  function close(restore) {
    if (!isOpen) return;
    isOpen = false; wrap.hidden = true; setInert(false);
    if (restore !== false && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function run(raw) {
    var r = parseCommand(raw);
    if (r.type === "empty") return;
    if (r.type === "clear") { out.textContent = ""; return; }
    if (r.type === "exit") { close(); return; }
    print("rjy@star-page:~$ " + raw.trim(), "term-echo");
    if (r.type === "print") print(r.text);
    else if (r.type === "error") print(r.text, "term-err");
    else if (r.type === "date") {
      var t = window.__timeTools, now = Date.now();
      print(t ? "本地 " + t.fmtDate(now) + "\nUTC  " + t.fmtDate(now, true) : new Date(now).toString());
    } else if (r.type === "go") {
      var el = document.getElementById(r.id);
      if (!el) { print("那一节好像不在了。", "term-err"); return; }
      close(false);
      el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true });
      el.scrollIntoView({ behavior:
        (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
          ? "auto" : "smooth" });
      if (window.history && window.history.replaceState) window.history.replaceState(null, "", "#" + r.id);
    }
  }
  function init() { /* first open only: the rest of the visit pays nothing */
    wrap = document.getElementById("term-wrap");
    out = document.getElementById("term-out");
    input = document.getElementById("term-input");
    closeBtn = document.getElementById("term-close");
    if (!wrap || !out || !input || !closeBtn) return false;
    print("Star Page 本地终端。输入 help 看能用的命令。");
    closeBtn.addEventListener("click", function () { close(); });
    wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
    input.addEventListener("keydown", function (e) {
      if (e.isComposing || e.keyCode === 229) return; /* IME: Enter confirms the candidate, not the command */
      if (e.key !== "Enter") return;
      var v = input.value; input.value = ""; run(v);
    });
    wrap.addEventListener("keydown", function (e) { /* keep Tab inside the dialog */
      if (e.key !== "Tab") return;
      if (e.shiftKey && document.activeElement === closeBtn) { e.preventDefault(); input.focus(); }
      else if (!e.shiftKey && document.activeElement === input) { e.preventDefault(); closeBtn.focus(); }
    });
    return true;
  }
  function open() {
    if (!wrap && !init()) return;
    if (isOpen) return;
    lastFocus = document.activeElement;
    isOpen = true; wrap.hidden = false; setInert(true); input.focus();
  }
  var openBtn = document.getElementById("term-open");
  if (openBtn) openBtn.addEventListener("click", open);
  document.addEventListener("keydown", function (e) {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape" && isOpen) close();
    else if (e.key === "`" && !e.ctrlKey && !e.metaKey && !e.altKey &&
             !typing(document.activeElement)) {
      e.preventDefault();
      if (isOpen) close(); else open();
    }
  });
})();

  /* 上线运行时间：从上线日期 00:00（Asia/Shanghai）本地计算，每分钟只改文本 */
  (function () {
    var el = document.getElementById("site-uptime");
    if (!el) return;
    var since = Date.parse(el.getAttribute("data-since") + "T00:00:00+08:00");
    if (!isFinite(since)) return;
    var label = el.getAttribute("data-label") || "";
    function tick() {
      var diff = Math.max(0, Date.now() - since);
      var mins = Math.floor(diff / 60000);
      var d = Math.floor(mins / 1440), h = Math.floor(mins % 1440 / 60), m = mins % 60;
      el.textContent = label + " " + el.getAttribute("data-since") + " 上线 · 已运行 " + d + " 天 " + h + " 小时 " + m + " 分";
    }
    tick();
    setInterval(tick, 60000);
  })();

/* 导航锚点平滑过渡：原生 smooth 远距离会猛地一窜、目标板块 reveal 还没触发，
   看着像换了个页面。改为距离封顶的缓动滚动 + 先点亮目标板块再滚。 */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var raf = 0;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1);
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.querySelectorAll(".reveal").forEach(function (n) {
      n.style.transitionDelay = ""; n.classList.add("in");
    });
    if (el.classList.contains("reveal")) el.classList.add("in");
    var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var target = Math.max(0, el.getBoundingClientRect().top + window.scrollY - pad);
    history.pushState(null, "", "#" + id);
    if (reduce && reduce.matches) { window.scrollTo(0, target); return; }
    var start = window.scrollY, dist = target - start;
    if (Math.abs(dist) < 4) return;
    var dur = Math.min(750, Math.max(280, Math.abs(dist) * 0.45)), t0 = null;
    cancelAnimationFrame(raf);
    function frame(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / dur);
      var ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      window.scrollTo(0, start + dist * ease);
      if (k < 1) raf = requestAnimationFrame(frame);
      else { el.classList.remove("section-arrive"); void el.offsetWidth; el.classList.add("section-arrive"); }
    }
    raf = requestAnimationFrame(frame);
  });
})();

/* 回到顶部：滚过一屏才出现，缓动回顶（reduced-motion 直接跳） */
(function () {
  var b = document.getElementById("back-top");
  if (!b) return;
  var ticking = false;
  function sync() {
    ticking = false;
    b.hidden = (window.scrollY || 0) < window.innerHeight * 0.9;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(sync); }
  }, { passive: true });
  sync();
  b.addEventListener("click", function () {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });
})();

/* 快捷键帮助：按 ? 打开，Esc/按钮关闭。纯本地，无外连。 */
(function () {
  var dlg = null;
  document.addEventListener("keydown", function (e) {
    var t = e.target;
    var typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" ||
      t.tagName === "SELECT" || t.isContentEditable);
    if (typing || e.ctrlKey || e.metaKey || e.altKey || e.key !== "?") return;
    e.preventDefault();
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.className = "keys-help";
      dlg.setAttribute("aria-label", "快捷键帮助");
      dlg.innerHTML = "<h2>快捷键</h2><ul><li><kbd>?</kbd> 打开这份帮助</li><li><kbd>`</kbd> 终端彩蛋</li><li>小游戏页：方向键/WASD 移动，<kbd>空格</kbd> 暂停，<kbd>R</kbd> 重开，<kbd>Z</kbd> 撤销 2048</li></ul>" +
        '<button type="button">关闭（Esc）</button>';
      dlg.querySelector("button").addEventListener("click", function () { dlg.close(); });
      dlg.addEventListener("click", function (ev) { if (ev.target === dlg) dlg.close(); });
      document.body.appendChild(dlg);
    }
    if (!dlg.open) dlg.showModal();
  });
})();
