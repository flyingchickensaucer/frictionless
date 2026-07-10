// AO3 Wrapped - the story view
(function () {
  "use strict";

  const api = globalThis.browser ?? globalThis.chrome;
  const STORAGE_KEY = "works";
  const IMPORT_KEY = "ao3wrapped-import";

  const appEl = document.getElementById("app");
  const slidesEl = document.getElementById("slides");
  const progressEl = document.getElementById("progress");
  const emptyEl = document.getElementById("empty");
  const loadingEl = document.getElementById("loading");
  const shareBtn = document.getElementById("shareBtn");

  const fmt = (n) => (n || 0).toLocaleString("en-US");

  // ---- data loading ----
  async function loadWorks() {
    // 1. running inside the extension
    if (api && api.storage && api.storage.local) {
      try {
        const stored = await api.storage.local.get(STORAGE_KEY);
        const works = stored[STORAGE_KEY];
        if (works && Object.keys(works).length) return works;
      } catch (e) { /* fall through */ }
    }
    // 2. a file imported on this standalone page (kept for this tab only)
    try {
      const cached = sessionStorage.getItem(IMPORT_KEY);
      if (cached) return JSON.parse(cached);
    } catch (e) { /* fall through */ }
    return null;
  }

  async function loadSample() {
    const res = await fetch("sample-data.json");
    return res.json();
  }

  // ---- slide builders ----
  function rankList(items, unit) {
    if (!items || !items.length) return "";
    const rows = items.slice(0, 5).map((it, i) => `
      <div class="rankrow">
        <span class="rank">${i + 1}</span>
        <span class="label">${escapeHtml(it.name)}</span>
        <span class="count">${it.count}${unit ? " " + unit : ""}</span>
      </div>`).join("");
    return `<div class="ranklist">${rows}</div>`;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  function buildSlides(s) {
    const slides = [];
    const novels = Math.max(1, Math.round(s.totalWords / 90000));
    const hours = Math.round(s.totalWords / 250 / 60);

    slides.push({
      theme: 0,
      html: `
        <p class="eyebrow">AO3 Wrapped</p>
        <h1 class="headline">Your year in fic,<br>wrapped up.</h1>
        <p class="sub">A look back at everything you read. Tap to begin.</p>`,
    });

    slides.push({
      theme: 1,
      html: `
        <p class="eyebrow">This year you read</p>
        <div class="big" data-count="${s.totalWorks}">0</div>
        <p class="sub">${s.totalWorks === 1 ? "fic" : "fics"} on Archive of Our Own.</p>`,
    });

    slides.push({
      theme: 2,
      html: `
        <p class="eyebrow">That adds up to</p>
        <div class="big" data-count="${s.totalWords}">0</div>
        <p class="sub">words. That's about ${fmt(novels)} ${novels === 1 ? "novel" : "novels"}, or roughly ${fmt(hours)} hours of reading.</p>`,
    });

    if (s.topFandoms.length) {
      slides.push({
        theme: 3,
        html: `
          <p class="eyebrow">Your top fandoms</p>
          <h2 class="headline">${escapeHtml(s.topFandoms[0].name)}</h2>
          ${rankList(s.topFandoms, "fics")}`,
      });
    }

    if (s.topRelationships.length) {
      const top = s.topRelationships[0];
      slides.push({
        theme: 7,
        html: `
          <p class="eyebrow">Your number one ship</p>
          <h2 class="headline">${escapeHtml(top.name)}</h2>
          <p class="sub">You read them ${top.count} ${top.count === 1 ? "time" : "times"}.</p>
          ${rankList(s.topRelationships.slice(1, 5), "fics")}`,
      });
    }

    if (s.topFreeforms.length) {
      slides.push({
        theme: 5,
        html: `
          <p class="eyebrow">Tropes you couldn't resist</p>
          <h2 class="headline">${escapeHtml(s.topFreeforms[0].name)}</h2>
          ${rankList(s.topFreeforms, "fics")}`,
      });
    }

    if (s.topAuthors.length && s.topAuthors[0].count > 1) {
      slides.push({
        theme: 8,
        html: `
          <p class="eyebrow">Authors you kept coming back to</p>
          <h2 class="headline">${escapeHtml(s.topAuthors[0].name)}</h2>
          ${rankList(s.topAuthors, "fics")}`,
      });
    }

    // ratings breakdown
    const ratingOrder = ["General Audiences", "Teen And Up Audiences", "Mature", "Explicit", "Not Rated"];
    const ratingEntries = ratingOrder
      .filter((r) => s.ratings[r])
      .map((r) => ({ name: r, count: s.ratings[r] }));
    if (ratingEntries.length) {
      const maxR = Math.max(...ratingEntries.map((r) => r.count));
      const bars = ratingEntries.map((r) => `
        <div class="bar">
          <div class="bar-label"><span>${escapeHtml(r.name)}</span><span>${r.count}</span></div>
          <div class="bar-track"><span class="bar-fill" data-width="${Math.round((r.count / maxR) * 100)}"></span></div>
        </div>`).join("");
      const explicitShare = (s.ratings["Explicit"] || 0) / Math.max(1, s.totalWorks);
      const quip = explicitShare > 0.4
        ? "We're not judging. Okay, maybe a little."
        : "A balanced diet of feelings.";
      slides.push({
        theme: 4,
        html: `
          <p class="eyebrow">How spicy was your year?</p>
          <div class="bars">${bars}</div>
          <p class="caption">${quip}</p>`,
      });
    }

    if (s.mostRevisited && (s.mostRevisited.visitCount || 1) > 1) {
      slides.push({
        theme: 6,
        html: `
          <p class="eyebrow">You couldn't stop rereading</p>
          <h2 class="headline">${escapeHtml(s.mostRevisited.title)}</h2>
          <p class="sub">You came back to it ${s.mostRevisited.visitCount} times.</p>`,
      });
    }

    if (s.longest && s.longest.words > 0) {
      slides.push({
        theme: 1,
        html: `
          <p class="eyebrow">Your longest read</p>
          <h2 class="headline">${escapeHtml(s.longest.title)}</h2>
          <p class="sub">${fmt(s.longest.words)} words. That's dedication.</p>`,
      });
    }

    if (s.archetype) {
      slides.push({
        theme: 0,
        cls: "finale",
        html: `
          <p class="eyebrow">Your reader type</p>
          <div class="archetype-emoji">${s.archetype.emoji}</div>
          <h2 class="headline">${escapeHtml(s.archetype.name)}</h2>
          <p class="caption">${escapeHtml(s.archetype.blurb)}</p>`,
      });
    }

    slides.push({
      theme: 2,
      last: true,
      html: `
        <p class="eyebrow">Your AO3 Wrapped</p>
        <div class="ranklist" style="text-align:center">
          <div class="rankrow"><span class="label">Fics read</span><span class="count">${fmt(s.totalWorks)}</span></div>
          <div class="rankrow"><span class="label">Words read</span><span class="count">${fmt(s.totalWords)}</span></div>
          ${s.topFandoms[0] ? `<div class="rankrow"><span class="label">Top fandom</span><span class="count">${escapeHtml(s.topFandoms[0].name)}</span></div>` : ""}
          ${s.topRelationships[0] ? `<div class="rankrow"><span class="label">Top ship</span><span class="count">${escapeHtml(s.topRelationships[0].name)}</span></div>` : ""}
          ${s.archetype ? `<div class="rankrow"><span class="label">Reader type</span><span class="count">${escapeHtml(s.archetype.name)}</span></div>` : ""}
        </div>
        <p class="caption">Tap share to save your card.</p>`,
    });

    return slides;
  }

  // ---- rendering + navigation ----
  let current = 0;
  let slideEls = [];
  let statsRef = null;

  function render(slides, stats) {
    statsRef = stats;
    slidesEl.innerHTML = slides.map((sl, i) => `
      <section class="slide theme-${sl.theme} ${sl.cls || ""}" data-index="${i}">
        ${sl.html}
      </section>`).join("");
    slideEls = Array.from(slidesEl.querySelectorAll(".slide"));

    progressEl.innerHTML = slides.map(() => `<span class="seg"><span class="fill"></span></span>`).join("");

    slides.forEach((sl, i) => { if (sl.last) slideEls[i].dataset.last = "1"; });

    show(0);
  }

  function show(index) {
    if (index < 0 || index >= slideEls.length) return;
    current = index;

    slideEls.forEach((el, i) => el.classList.toggle("active", i === index));

    const segs = progressEl.querySelectorAll(".seg");
    segs.forEach((seg, i) => {
      seg.classList.toggle("done", i < index);
      seg.classList.toggle("current", i === index);
    });

    // share button only on the last slide
    shareBtn.hidden = slideEls[index].dataset.last !== "1";

    animateSlide(slideEls[index]);
  }

  function next() { show(Math.min(current + 1, slideEls.length - 1)); }
  function prev() { show(Math.max(current - 1, 0)); }

  function animateSlide(el) {
    // count-up numbers
    el.querySelectorAll("[data-count]").forEach((node) => {
      const target = parseInt(node.dataset.count, 10) || 0;
      countUp(node, target);
    });
    // bar fills
    el.querySelectorAll(".bar-fill[data-width]").forEach((node) => {
      node.style.width = "0";
      requestAnimationFrame(() => { node.style.width = node.dataset.width + "%"; });
    });
  }

  function countUp(node, target) {
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || target === 0) { node.textContent = fmt(target); return; }
    const dur = 1100;
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      node.textContent = fmt(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // input wiring
  document.getElementById("nextZone").addEventListener("click", next);
  document.getElementById("prevZone").addEventListener("click", prev);
  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === " ") { next(); e.preventDefault(); }
    if (e.key === "ArrowLeft") { prev(); }
  });

  // swipe
  let touchX = null;
  slidesEl.addEventListener("touchstart", (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  slidesEl.addEventListener("touchend", (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 40) { dx < 0 ? next() : prev(); }
    touchX = null;
  }, { passive: true });

  // ---- share card ----
  shareBtn.addEventListener("click", () => shareCard(statsRef));

  function shareCard(s) {
    const canvas = document.getElementById("cardCanvas");
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#ff2e63");
    grad.addColorStop(1, "#6a1b9a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";

    ctx.font = "700 44px 'Segoe UI', sans-serif";
    ctx.fillText("MY AO3 WRAPPED", W / 2, 200);

    const lines = [
      [fmt(s.totalWords), "words read"],
      [fmt(s.totalWorks), "fics"],
    ];
    if (s.topFandoms[0]) lines.push([s.topFandoms[0].name, "top fandom"]);
    if (s.topRelationships[0]) lines.push([s.topRelationships[0].name, "top ship"]);
    if (s.topFreeforms[0]) lines.push([s.topFreeforms[0].name, "top trope"]);
    if (s.archetype) lines.push([s.archetype.name, "reader type"]);

    let y = 460;
    for (const [big, small] of lines) {
      ctx.font = "800 84px 'Segoe UI', sans-serif";
      wrapText(ctx, big, W / 2, y, W - 160, 92);
      y += bigTextHeight(ctx, big, W - 160, 92) + 8;
      ctx.font = "500 34px 'Segoe UI', sans-serif";
      ctx.globalAlpha = 0.85;
      ctx.fillText(small.toUpperCase(), W / 2, y);
      ctx.globalAlpha = 1;
      y += 150;
    }

    ctx.font = "600 30px 'Segoe UI', sans-serif";
    ctx.globalAlpha = 0.8;
    ctx.fillText("made with the AO3 Wrapped extension", W / 2, H - 90);
    ctx.globalAlpha = 1;

    canvas.toBlob((blob) => {
      const file = new File([blob], "ao3-wrapped.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: "My AO3 Wrapped" }).catch(() => {});
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ao3-wrapped.png";
        a.click();
        URL.revokeObjectURL(url);
      }
    }, "image/png");
  }

  // canvas text wrapping helpers
  function wrapLines(ctx, text, maxWidth) {
    const words = String(text).split(" ");
    const lines = [];
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    wrapLines(ctx, text, maxWidth).forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  }
  function bigTextHeight(ctx, text, maxWidth, lineHeight) {
    return wrapLines(ctx, text, maxWidth).length * lineHeight;
  }

  // ---- boot ----
  function showEmpty() {
    loadingEl.hidden = true;
    emptyEl.hidden = false;
  }

  function start(works) {
    const stats = window.AO3Wrapped.computeStats(works);
    if (stats.isEmpty) { showEmpty(); return; }
    loadingEl.hidden = true;
    emptyEl.hidden = true;
    appEl.hidden = false;
    render(buildSlides(stats), stats);
  }

  document.getElementById("importInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const works = data.works || data;
        sessionStorage.setItem(IMPORT_KEY, JSON.stringify(works));
        start(works);
      } catch (err) { alert("That file could not be read as AO3 Wrapped data."); }
    };
    reader.readAsText(file);
  });

  document.getElementById("demoBtn").addEventListener("click", async () => {
    const sample = await loadSample();
    start(sample.works || sample);
  });

  (async function boot() {
    const works = await loadWorks();
    if (works) start(works);
    else showEmpty();
  })();
})();
