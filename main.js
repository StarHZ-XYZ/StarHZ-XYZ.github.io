"use strict";
/* Star One starfield: local Canvas only, no network, no tracking.
   Light by design: capped star count, capped DPR, paused when tab hidden,
   static single frame when prefers-reduced-motion is on. */
(function () {
  var canvas = document.getElementById("sky");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var stars = [];
  var w = 0, h = 0, raf = 0, t = 0;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // ~1 star per 9000 css px; watches get a sparse sky, TVs a fuller one
    var cap = w <= 240 ? 36 : (w >= 1600 ? 240 : 180);
    var floor = w <= 240 ? 18 : 60;
    var count = Math.min(cap, Math.max(floor, Math.floor((w * h) / 9000)));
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
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = 0.55 + 0.45 * Math.sin(s.p + t * 0.001 * s.v);
      ctx.fillStyle = "rgba(232, 238, 247," + (0.35 + tw * 0.6).toFixed(3) + ")";
      ctx.fillRect(s.x, s.y, s.s, s.s);
      if (s.s === 2) { // faint cross on the bright ones
        ctx.fillStyle = "rgba(125, 211, 252," + (tw * 0.35).toFixed(3) + ")";
        ctx.fillRect(s.x - 3, s.y, 8, 1);
        ctx.fillRect(s.x, s.y - 3, 1, 8);
      }
    }
    drawOrbit();
  }

  function loop(now) {
    frame(now);
    raf = window.requestAnimationFrame(loop);
  }
  function start() {
    stop();
    if (reduce.matches) { frame(4000); return; } // one static sky
    raf = window.requestAnimationFrame(loop);
  }
  function stop() { if (raf) window.cancelAnimationFrame(raf); raf = 0; }

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { resize(); start(); }, 150);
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
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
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
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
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
  var w = 0, h = 0, raf = 0, last = 0;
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
    var n = Math.round(Math.min(c.cap * (w >= 1600 ? 1.3 : 1),
      Math.max(c.min * scale, Math.floor((w * h) / c.per) * scale)));
    for (var i = 0; i < n; i++) particles.push(make(true));
  }

  function drawPetal(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = "rgba(" + p.color + "," + p.a + ")";
    ctx.beginPath();
    ctx.moveTo(0, -p.s);
    ctx.bezierCurveTo(p.s * 0.9, -p.s * 0.4, p.s * 0.6, p.s * 0.8, 0, p.s);
    ctx.bezierCurveTo(-p.s * 0.6, p.s * 0.8, -p.s * 0.9, -p.s * 0.4, 0, -p.s);
    ctx.fill(); ctx.restore();
  }
  function drawLeaf(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = "rgba(" + p.color + "," + p.a + ")";
    ctx.beginPath();
    for (var i = 0; i < MAPLE.length; i++) {
      var x = MAPLE[i][0] * p.s, y = MAPLE[i][1] * p.s;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawDot(p, now, glow) {
    var a = p.a;
    if (glow) a *= 0.55 + 0.45 * Math.sin(p.phase + now * 0.0012);
    if (glow) {
      ctx.fillStyle = "rgba(" + p.color + "," + (a * 0.18).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "rgba(" + p.color + "," + a.toFixed(3) + ")";
    ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
  }

  function frame(dt, now) {
    ctx.clearRect(0, 0, w, h);
    if (current === "summer") { // quiet warm glow, upper right
      var g = ctx.createRadialGradient(w * 0.86, -40, 0, w * 0.86, -40, Math.max(w, h) * 0.55);
      g.addColorStop(0, "rgba(251,191,36,0.13)");
      g.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    for (var i = 0; i < particles.length; i++) {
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

  function loop(now) {
    raf = window.requestAnimationFrame(loop);
    if (!last) { last = now; return; }
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    frame(dt, now);
  }
  function stop() { if (raf) window.cancelAnimationFrame(raf); raf = 0; last = 0; }
  function start() {
    stop();
    if (reduce.matches) { ctx.clearRect(0, 0, w, h); return; }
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
  }

  if (box) {
    box.hidden = false;
    box.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("button[data-season]") : null;
      if (!b) return;
      choice = b.getAttribute("data-season");
      try { window.localStorage.setItem(KEY, choice); } catch (err) {}
      apply();
    });
  }
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { resize(); seed(); start(); }, 150);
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
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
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
  /* fetch with a hard timeout; resolves parsed JSON (or text) */
  function get(url, ms, text) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl ? window.setTimeout(function () { ctl.abort(); }, ms || 5000) : 0;
    var opt = { referrerPolicy: "no-referrer" };
    if (ctl) opt.signal = ctl.signal;
    return window.fetch(url, opt).then(function (r) {
      if (timer) window.clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return text ? r.text() : r.json();
    }, function (e) { if (timer) window.clearTimeout(timer); throw e; });
  }
  /* try sources in order; report progress; keep a list of failures */
  function trySources(sources, onTry) {
    var tried = [];
    function step(n) {
      if (n >= sources.length) {
        var e = new Error("all sources failed"); e.tried = tried; throw e;
      }
      if (onTry) onTry(sources[n].name, n, sources.length);
      return sources[n].run().then(function (res) {
        res.tried = tried; return res;
      }).catch(function (err) {
        tried.push(sources[n].name + "（" + shortErr(err) + "）");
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
  var ALL_DOWN = "你的网络到这些接口都不通——也可能是当前这个预览窗口挡了外部请求。" +
    "等网站发布到 GitHub Pages 后，用浏览器正常打开再试；也可以换 Wi-Fi / 流量试试。";

  /* ================= local privacy check: zero network ================= */
  function fnv(str) {
    var h1 = 0x811c9dc5, h2 = 0x01000193 ^ str.length, i, c;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      h1 = ((h1 ^ c) * 0x01000193) >>> 0;
      h2 = ((h2 + c) * 0x85ebca6b) >>> 0;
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
      return navigator.permissions.query({ name: n[0] }).then(function (s) {
        return n[1] + " " + ({ granted: "已允许", denied: "已拒绝", prompt: "未询问" }[s.state] || s.state);
      }).catch(function () { return n[1] + " 查不到"; });
    }));
  }
  function yesNo(v) { return v ? "是" : "否"; }
  function storageOk(kind) {
    try { var s = window[kind]; s.setItem("__sp", "1"); s.removeItem("__sp"); return true; }
    catch (e) { return false; }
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
        ["时区", tz + "（UTC" + (-new Date().getTimezoneOffset() / 60 >= 0 ? "+" : "") +
          (-new Date().getTimezoneOffset() / 60) + "）", "不用定位，也能猜你大概在哪个时区。"],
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
        ["Do Not Track", nav.doNotTrack === "1" ? "开了" : "没开（" + (nav.doNotTrack || "未设置") + "）",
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
    var base = collectLocal();
    var jobs = [webrtcCheck(), permissionStates(),
      (navigator.getBattery ? navigator.getBattery().catch(function () { return null; })
                            : Promise.resolve(null)),
      (navigator.storage && navigator.storage.estimate
        ? navigator.storage.estimate().catch(function () { return null; })
        : Promise.resolve(null))];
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
        rtcWhy = "内网地址直接露出来了，任何网站不用你同意就能读到。";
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
      busy(privBtn, false);
    }).catch(function () {
      privOut.innerHTML = renderGroups(base.groups);
      if (privStatus) privStatus.textContent = "检查完成，有几项没读到。结果在「开始检查」按钮下方。";
      busy(privBtn, false);
    });
  }
  if (privBtn && privOut) privBtn.addEventListener("click", runLocal);

  /* ================= IP: domestic-first, many sources ================= */
  function validIP(v) {
    v = String(v || "").trim();
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(v))
      return v.split(".").every(function (n) { return Number(n) <= 255; });
    return /^[0-9a-fA-F:]+$/.test(v) && v.indexOf(":") >= 0 && v.length >= 2;
  }
  function ipSources(ip) {
    var q = ip ? encodeURIComponent(ip) : "";
    var list = [
      { name: "VORE-API（api.vore.top）", run: function () {
          return get("https://api.vore.top/api/IPdata" + (q ? "?ip=" + q : "")).then(function (j) {
            if (!j || j.code !== 200 || !j.ipinfo) throw new Error("返回不对");
            var d = j.detail || {}, a = j.ipdata || {};
            return { src: "VORE-API", ip: j.ipinfo.text,
              place: [d.country || a.info1, d.state || a.info2, d.city || a.info3].filter(Boolean).join(" · "),
              isp: d.isp || a.isp, asn: d.asn, tz: d.time_zone,
              lat: d.latitude, lon: d.longitude,
              cn: j.ipinfo.cnip, risk: null };
          });
        } },
      { name: "ipwho.is", run: function () {
          return get("https://ipwho.is/" + q + "?lang=zh-CN").then(function (j) {
            if (!j || j.success === false) throw new Error("返回不对");
            var c = j.connection || {};
            return { src: "ipwho.is", ip: j.ip,
              place: [j.country, j.region, j.city].filter(Boolean).join(" · "),
              isp: c.isp || c.org, asn: c.asn ? "AS" + c.asn : "",
              tz: j.timezone && j.timezone.id, lat: j.latitude, lon: j.longitude, risk: null };
          });
        } },
      { name: "IPQuery（api.ipquery.io）", run: function () {
          return get("https://api.ipquery.io/" + q + "?format=json").then(function (j) {
            if (!j || !j.ip) throw new Error("返回不对");
            var l = j.location || {}, i = j.isp || {};
            return { src: "IPQuery", ip: j.ip,
              place: [l.country, l.state, l.city].filter(Boolean).join(" · "),
              isp: i.isp || i.org, asn: i.asn, tz: l.timezone,
              lat: l.latitude, lon: l.longitude, risk: j.risk || null };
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
            return { src: "Cloudflare trace", ip: m.ip,
              place: m.loc ? "国家代码 " + m.loc : "", isp: "", asn: "", tz: "",
              extra: "接入点 " + (m.colo || "?") + "，TLS " + (m.tls || "?") +
                     (m.warp && m.warp !== "off" ? "，WARP " + m.warp : ""),
              risk: null };
          });
        } },
      { name: "ipify", run: function () {
          return get("https://api.ipify.org?format=json").then(function (j) {
            if (!j || !j.ip) throw new Error("返回不对");
            return { src: "ipify", ip: j.ip, place: "", isp: "", asn: "", tz: "", risk: null };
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
  function doIP() {
    var ip = ipInput ? ipInput.value.trim() : "";
    if (ip && !validIP(ip)) { fail(ipOut, "这不像一个 IP 地址。留空是查自己，或者填比如 8.8.8.8。"); return; }
    busy(ipBtn, true);
    return trySources(ipSources(ip), function (name, n, total) {
      ipOut.innerHTML = '<p class="fun-status">正在试 ' + esc(name) + "（" + (n + 1) + "/" + total + "）…</p>";
    }).then(function (r) { renderIP(ipOut, r); })
      .catch(function (e) {
        fail(ipOut, "没查成。试过：" + (e.tried || []).join("；") + "。" + ALL_DOWN);
      }).then(function () { busy(ipBtn, false); });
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
  function wmo(c) { return WMO[c] || ("天气代码 " + c); }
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
    var list = [];
    if (lat != null) list.push({ name: "Open-Meteo", run: function () {
      return get("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
        "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
        "&timezone=auto&forecast_days=5", 6000).then(function (j) {
        var c = j.current, d = j.daily || {};
        if (!c) throw new Error("返回不对");
        return { src: "Open-Meteo", temp: Math.round(c.temperature_2m), desc: wmo(c.weather_code),
          rows: [["体感", c.apparent_temperature + "°C"], ["湿度", c.relative_humidity_2m + "%"],
                 ["风速", c.wind_speed_10m + " km/h"], ["时区", j.timezone || ""]],
          days: (d.time || []).map(function (t, n) {
            return [String(t).slice(5), wmo(d.weather_code[n]),
              Math.round(d.temperature_2m_min[n]) + "° ~ " + Math.round(d.temperature_2m_max[n]) +
              "° · 雨 " + (d.precipitation_probability_max[n] == null ? "—" : d.precipitation_probability_max[n] + "%")];
          }) };
      });
    } });
    list.push({ name: "wttr.in", run: function () {
      var place = lat != null ? lat + "," + lon : encodeURIComponent(name);
      return get("https://wttr.in/" + place + "?format=j1", 8000).then(function (j) {
        var c = j.current_condition && j.current_condition[0];
        if (!c) throw new Error("返回不对");
        return { src: "wttr.in", temp: c.temp_C,
          desc: (c.weatherDesc && c.weatherDesc[0] && c.weatherDesc[0].value) || "",
          rows: [["体感", c.FeelsLikeC + "°C"], ["湿度", c.humidity + "%"],
                 ["风速", c.windspeedKmph + " km/h " + (c.winddir16Point || "")],
                 ["观测时间", c.observation_time || ""]],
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
  function doWeather(lat, lon, label, btn, name) {
    return trySources(weatherSources(lat, lon, name), function (n2, n, total) {
      wOut.innerHTML = '<p class="fun-status">正在试 ' + esc(n2) + "（" + (n + 1) + "/" + total + "）…</p>";
    }).then(function (w) { renderWeather(w, label); })
      .catch(function (e) {
        fail(wOut, "天气没查成。试过：" + (e.tried || []).join("；") + "。" + ALL_DOWN);
      }).then(function () { busy(btn, false); });
  }
  var wCity = $("weather-city"), wPreset = $("weather-preset"),
      wName = $("weather-name"), wIp = $("weather-ip"), wGeo = $("weather-geo");
  if (wPreset && wOut) wPreset.addEventListener("click", function () {
    var typed = wName ? wName.value.trim() : "";
    busy(wPreset, true);
    if (typed && !CITIES[typed]) {
      /* geocode first (Open-Meteo), wttr.in by name is the fallback inside */
      get("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(typed) +
          "&count=1&language=zh&format=json", 5000)
        .then(function (j) {
          var r = j.results && j.results[0];
          if (!r) throw new Error("没这个城市");
          return doWeather(r.latitude.toFixed(2), r.longitude.toFixed(2),
                           [r.country, r.admin1, r.name].filter(Boolean).join(" · "), wPreset, typed);
        })
        .catch(function () { return doWeather(null, null, typed, wPreset, typed); });
      return;
    }
    var city = typed || (wCity && wCity.value) || "重庆";
    var c = CITIES[city] || CITIES["重庆"];
    doWeather(c[0], c[1], city + "（预设坐标，不用定位）", wPreset, city);
  });
  if (wIp && wOut) wIp.addEventListener("click", function () {
    busy(wIp, true);
    trySources(ipSources(""), function (name) {
      wOut.innerHTML = '<p class="fun-status">先看 IP 大概在哪（试 ' + esc(name) + "）…</p>";
    }).then(function (r) {
      if (r.lat == null || r.lon == null || r.lat === "")
        throw new Error(r.src + " 只给了 IP，没给坐标");
      return doWeather(Number(r.lat).toFixed(2), Number(r.lon).toFixed(2),
                       (r.place || r.ip) + "（按 IP 估计）", wIp, r.place);
    }).catch(function (e) {
      fail(wOut, "IP 定位这条路没走通：" + ((e.tried || []).join("；") || shortErr(e)) +
        "。直接选上面的预设城市吧，那个不靠 IP 接口。");
      busy(wIp, false);
    });
  });
  if (wGeo && wOut) wGeo.addEventListener("click", function () {
    if (!navigator.geolocation) { fail(wOut, "这个浏览器不支持定位。选预设城市吧。"); return; }
    busy(wGeo, true, "等你授权…");
    navigator.geolocation.getCurrentPosition(function (pos) {
      doWeather(pos.coords.latitude.toFixed(2), pos.coords.longitude.toFixed(2),
                "你的位置（坐标约 1 公里量级）", wGeo);
    }, function () {
      fail(wOut, "没拿到位置：可能是你拒绝了，或者定位超时。选预设城市一样能查。");
      busy(wGeo, false);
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
      loadCybermap();
    }
    /* folded/watch start: load once the screen grows past watch size */
    window.addEventListener("resize", function () {
      if (mapWanted && !mapStarted && window.innerWidth > 240) loadCybermap();
    });
  }

  window.__privacyTools = { validIP: validIP, wmo: wmo, fnv: fnv, collectLocal: collectLocal,
    ipSources: ipSources, weatherSources: weatherSources, trySources: trySources,
    CITIES: CITIES, runLocal: runLocal, doIP: doIP, doWeather: doWeather,
    loadCybermap: loadCybermap };
})();

/* ===== 点赞：自己的 Cloudflare Worker + KV，见 like-worker/README.md =====
   点赞本身页面打开不请求；点赞区滚进视口才读一次总数。没填地址就什么都不连、
   不显示假数字。 */
(function () {
  // 部署后把 Worker 地址填这里（末尾不要斜杠），例如
  // "https://star-page-like.你的子域.workers.dev"
  var LIKE_API = "";

  function initLike(api, els, fetchFn, storage, observe) {
    var btn = els.btn, label = els.label, countEl = els.count, status = els.status, box = els.box;
    if (!btn) return null;
    var state = { count: null, liked: false, loaded: false };
    try { state.liked = storage && storage.getItem("star-page-liked") === "1"; } catch (e) {}

    function render() {
      label.textContent = state.liked ? "已点赞，谢了" : "点个赞";
      countEl.textContent = state.count == null ? "" : String(state.count);
      btn.classList.toggle("liked", state.liked);
      btn.setAttribute("aria-pressed", state.liked ? "true" : "false");
      btn.disabled = state.liked;
    }
    function timed(url, opts) {
      opts = opts || {};
      if (typeof AbortController !== "undefined") {
        var ctl = new AbortController();
        opts.signal = ctl.signal;
        setTimeout(function () { ctl.abort(); }, 6000);
      }
      return fetchFn(url, opts).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });
    }
    function load() {
      if (state.loaded) return Promise.resolve(state);
      state.loaded = true;
      status.textContent = "正在读累计点赞数…";
      return timed(api + "/count").then(function (d) {
        if (typeof d.count !== "number") throw new Error("bad data");
        state.count = d.count;
        status.textContent = state.liked ? "你已经点过了。" : "累计 " + d.count + " 个赞。";
        render();
        return state;
      }).catch(function () {
        state.loaded = false;
        status.textContent = "计数接口连不上（workers.dev 在国内有时不稳）。数字先不显示，不编假的；过会儿刷新再试。";
        render();
        return state;
      });
    }
    function like() {
      if (state.liked) return Promise.resolve(state);
      btn.disabled = true;
      return timed(api + "/like", { method: "POST" }).then(function (d) {
        if (typeof d.count !== "number") throw new Error("bad data");
        state.count = d.count;
        state.liked = true;
        try { storage && storage.setItem("star-page-liked", "1"); } catch (e) {}
        status.textContent = d.alreadyLiked
          ? "这个网络已经点过了，累计 " + d.count + " 个赞。"
          : "记上了，累计 " + d.count + " 个赞。";
        btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop");
        render();
        return state;
      }).catch(function () {
        btn.disabled = false;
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
    box: document.getElementById("like-box"),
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
      var sub = f[0] || term || (L ? (L.d === 1 ? (L.leap ? "闰" : "") + MNAME[L.m - 1] : DNAME[L.d - 1]) : "");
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
  function loadCustom() { try { return JSON.parse(store.getItem("star-page-countdowns") || "[]"); } catch (e) { return []; } }
  function saveCustom(a) { try { store.setItem("star-page-countdowns", JSON.stringify(a)); } catch (e) {} }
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
        saveCustom(a); renderCustom();
        calSay("删掉了" + (gone ? "「" + gone.name + "」" : "") + "。");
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
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { calSay("名字和日期都填上才能加。"); return; }
    var a = loadCustom(); if (a.length >= 20) { calSay("最多 20 个，先删一个再加。"); return; }
    a.push({ name: name, date: date }); saveCustom(a); renderCustom();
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
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute("aria-current"); });
        if (map[e.target.id]) map[e.target.id].setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }
  var btn = document.getElementById("to-top");
  if (!btn) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  function toggle() { btn.hidden = window.scrollY < 900; }
  window.addEventListener("scroll", toggle, { passive: true }); toggle();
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
    return { bits: bits, mask: fmt(mask), network: fmt(net), broadcast: fmt(bcast),
      first: bits >= 31 ? fmt(net) : fmt(net + 1), last: bits >= 31 ? fmt(bcast) : fmt(bcast - 1),
      total: total, hosts: bits >= 31 ? total : total - 2,
      private: o[0] === 10 || (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168) };
  }
  function dbm(v) { var mw = Math.pow(10, v / 10); return { mw: mw, w: mw / 1000 }; }
  function rf(mhz, km) {
    if (!(mhz > 0)) return null;
    var lambda = 299792458 / (mhz * 1e6);
    return { lambda: lambda, quarter: lambda / 4,
      fspl: km > 0 ? 32.44 + 20 * Math.log10(mhz) + 20 * Math.log10(km) : null };
  }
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
    var fspl = rf(o.mhz, o.km).fspl, eirp = o.tx + o.gt;
    var pr = eirp + o.gr - fspl - o.loss, margin = pr - o.sens;
    return { eirp: eirp, fspl: fspl, pr: pr, margin: margin,
      level: margin < 0 ? "no" : margin < 10 ? "thin" : margin < 20 ? "ok" : "roomy",
      nearField: fspl < 0 };
  }
  var api = { subnet: subnet, dbm: dbm, rf: rf, linkBudget: linkBudget };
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
    return Number(v.toFixed(digits == null ? 3 : digits)).toLocaleString("zh-CN");
  }
  function renderSubnet() {
    var el = $("tool-cidr"), out = $("tool-subnet-out"); if (!el || !out) return;
    var r = subnet(el.value);
    out.innerHTML = r ?
      "网络地址 <b>" + r.network + "/" + r.bits + "</b><br>子网掩码 <b>" + r.mask + "</b><br>" +
      "广播地址 <b>" + r.broadcast + "</b><br>可用范围 <b>" + r.first + " – " + r.last + "</b><br>" +
      "地址总数 <b>" + num(r.total, 0) + "</b> · 可用主机 <b>" + num(r.hosts, 0) + "</b>" +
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
    out.innerHTML = "<b>" + num(v, 2) + " dBm</b> = <b>" + num(r.mw) + " mW</b> = <b>" + num(r.w, 6) + " W</b><br>" +
      "记住：+3 dB 约翻倍，+10 dB 是 10 倍。";
    announce(num(v, 2) + " dBm 等于 " + num(r.mw) + " 毫瓦。");
  }
  function renderRf() {
    var f = $("tool-freq"), d = $("tool-dist"), out = $("tool-rf-out"); if (!f || !out) return;
    var r = rf(parseFloat(f.value), d ? parseFloat(d.value) : 0);
    if (!r) { out.innerHTML = '<span class="tool-err">频率要大于 0。</span>';
      announce("频率要大于 0。"); return; }
    var lam = r.lambda >= 1 ? num(r.lambda) + " m" : num(r.lambda * 100, 2) + " cm";
    var q = r.quarter >= 1 ? num(r.quarter) + " m" : num(r.quarter * 100, 2) + " cm";
    out.innerHTML = "波长 <b>" + lam + "</b> · 四分之一波长天线约 <b>" + q + "</b>" +
      (r.fspl != null ? "<br>自由空间损耗 <b>" + num(r.fspl, 2) + " dB</b>" : "<br>距离大于 0 才会算损耗。");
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
      out.innerHTML = '<span class="tool-err">七格都要填数字；频率和距离大于 0，损耗不能是负的。</span>';
      announce("链路预算：七格都要填数字，频率和距离大于 0，损耗不能是负的。"); return;
    }
    var verdict = {
      no: "通不了：还差 " + num(-r.margin, 1) + " dB。挪近、加天线增益、降速率（灵敏度会变好），或者认命拉线。",
      thin: "纸面上能通，但余量很薄。自由空间是最好情况，隔面墙、淋场雨、旁边多几个路由器就可能掉。",
      ok: "能通，有一定余量。开阔地大概率稳，遮挡和干扰多的时候还是要实测。",
      roomy: "余量比较宽裕。剩下的问题一般不是功率，是遮挡、干扰和天线没对准。"
    }[r.level];
    out.innerHTML =
      "EIRP（未扣线损）<b>" + num(r.eirp, 2) + " dBm</b> · 自由空间损耗 <b>" + num(r.fspl, 2) + " dB</b><br>" +
      "接收功率 <b>" + num(r.pr, 2) + " dBm</b> · 灵敏度 <b>" + num(o.sens, 2) + " dBm</b> · " +
      "链路余量 <b>" + (r.margin >= 0 ? "+" : "") + num(r.margin, 2) + " dB</b><br>" +
      '<span class="tool-verdict">' + verdict + "</span>" +
      (r.nearField ? '<br><span class="tool-err">距离近到损耗算出负数了——这是近场，自由空间公式在这里不成立，别拿这个数当真。</span>' : "");
    announce("链路预算：接收功率 " + num(r.pr, 1) + " dBm，余量 " + num(r.margin, 1) + " dB。" + verdict);
  }
  [["tool-cidr", renderSubnet], ["tool-dbm", renderDbm], ["tool-freq", renderRf], ["tool-dist", renderRf]]
    .concat(["tx", "gt", "gr", "freq", "dist", "loss", "sens"].map(function (k) {
      return ["tool-lb-" + k, renderLink];
    }))
    .forEach(function (pair) { var el = $(pair[0]); if (el) el.addEventListener("input", pair[1]); });
  renderSubnet(); renderDbm(); renderRf(); renderLink();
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
    return isFinite(ms) && !isNaN(new Date(ms)) ? { ms: ms, unit: sec ? "秒" : "毫秒" } : null;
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
    var now = Date.now();
    if (vis.clock) renderClock(now);
    if (vis.ts && nowEl) nowEl.textContent = String(Math.floor(now / 1000));
  }
  function loop() { tick(); timer = window.setTimeout(loop, 1020 - Date.now() % 1000); }
  function sync() {
    var run = (vis.clock || vis.ts) && !document.hidden;
    if (run && !timer) loop();
    else if (!run && timer) { window.clearTimeout(timer); timer = 0; }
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
  } else { vis.clock = vis.ts = true; sync(); }
  document.addEventListener("visibilitychange", sync);

  function bothTimes(ms) {
    return "本地 <b>" + fmtDate(ms) + "</b><br>UTC <b>" + fmtDate(ms, true) + "</b>";
  }
  var ts = $("tool-ts"), tsOut = $("tool-ts-out"), dt = $("tool-dt"), dtOut = $("tool-dt-out");
  if (ts && tsOut) ts.addEventListener("input", function () {
    if (!ts.value.trim()) { tsOut.innerHTML = ""; return; }
    var r = parseTimestamp(ts.value);
    tsOut.innerHTML = r ? "按<b>" + r.unit + "</b>认<br>" + bothTimes(r.ms) +
      "<br>秒 <b>" + r.ms / 1000 + "</b> · 毫秒 <b>" + r.ms + "</b>" :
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
    if (c === "go") return GO[parts[1]] ? { type: "go", id: GO[parts[1]] } :
      { type: "error", text: "go 后面跟一个板块名，比如 go tools。输入 help 看名单。" };
    if (GO[c]) return { type: "go", id: GO[c] };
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
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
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
    if (e.key === "Escape" && isOpen) close();
    else if (e.key === "`" && !e.ctrlKey && !e.metaKey && !e.altKey &&
             !typing(document.activeElement)) {
      e.preventDefault();
      if (isOpen) close(); else open();
    }
  });
})();
