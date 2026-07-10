// AO3 Wrapped - content script
// Runs on AO3 work pages and records the fic you're reading into local storage.
// No network requests, no scraping of anyone else's data, nothing leaves your device.

(function () {
  "use strict";

  const api = globalThis.browser ?? globalThis.chrome;
  const STORAGE_KEY = "works";

  // Binge-reading a fic chapter by chapter should count as one read, not fifty.
  // A fresh visit only counts if the last read was more than this long ago.
  const VISIT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes

  // Only record a work if you actually stay on it. This filters out fics you
  // clicked into and bounced from within a few seconds.
  const READ_DWELL_MS = 60 * 1000; // 1 minute

  // Only act on real work pages. The interstitial / login / adult-content
  // gates do not render the work title, so this guard skips them.
  const titleEl = document.querySelector("h2.title.heading");
  const meta = document.querySelector("dl.work.meta.group");
  if (!titleEl || !meta) return;

  const workId = getWorkId();
  if (!workId) return;

  // ---- small DOM helpers ----
  function text(root, selector) {
    const el = root.querySelector(selector);
    return el ? el.textContent.trim() : "";
  }

  function list(root, selector) {
    return Array.from(root.querySelectorAll(selector))
      .map((el) => el.textContent.trim())
      .filter(Boolean);
  }

  // Turn "12,345" into 12345. Returns 0 when absent/unknown.
  function num(root, selector) {
    const raw = text(root, selector).replace(/[^0-9]/g, "");
    return raw ? parseInt(raw, 10) : 0;
  }

  function getWorkId() {
    const m = location.pathname.match(/\/works\/(\d+)/);
    return m ? m[1] : null;
  }

  // ---- read the work meta block ----
  function readWork() {
    const authors = list(document, "h3.byline.heading a[rel='author']");
    // Anonymous works have no author link; fall back to the byline text.
    if (authors.length === 0) {
      const byline = text(document, "h3.byline.heading");
      if (byline) authors.push(byline);
    }

    const chaptersRaw = text(meta, "dd.chapters"); // e.g. "5/5" or "3/?"
    const [writtenStr, totalStr] = chaptersRaw.split("/");
    const chaptersWritten = writtenStr ? parseInt(writtenStr.replace(/[^0-9]/g, ""), 10) : null;
    const chaptersTotal = totalStr && /\d/.test(totalStr) ? parseInt(totalStr.replace(/[^0-9]/g, ""), 10) : null;

    return {
      id: workId,
      url: location.origin + "/works/" + workId,
      title: titleEl.textContent.trim(),
      authors,
      rating: text(meta, "dd.rating.tags") || "Not Rated",
      warnings: list(meta, "dd.warning.tags a"),
      categories: list(meta, "dd.category.tags a"),
      fandoms: list(meta, "dd.fandom.tags a"),
      relationships: list(meta, "dd.relationship.tags a"),
      characters: list(meta, "dd.character.tags a"),
      freeforms: list(meta, "dd.freeform.tags a"),
      language: text(meta, "dd.language"),
      words: num(meta, "dd.words"),
      chaptersWritten,
      chaptersTotal,
      complete: chaptersTotal != null && chaptersWritten === chaptersTotal,
      kudos: num(meta, "dd.kudos"),
      comments: num(meta, "dd.comments"),
      bookmarks: num(meta, "dd.bookmarks"),
      hits: num(meta, "dd.hits"),
    };
  }

  // Best-effort: did *you* leave kudos? The "thank you" flash shows right after
  // posting. We also watch the kudos button so a kudos left now is recorded.
  function detectKudosLeft() {
    const body = document.body ? document.body.textContent : "";
    return /Thank you for leaving kudos!|You have already left kudos here/i.test(body);
  }

  // ---- storage ----
  async function getWorks() {
    const stored = await api.storage.local.get(STORAGE_KEY);
    return stored[STORAGE_KEY] || {};
  }

  async function saveWork(kudosLeftNow) {
    const works = await getWorks();
    const now = Date.now();
    const fresh = readWork();
    const existing = works[workId];

    if (existing) {
      const countsAsNewVisit = now - (existing.lastRead || 0) > VISIT_COOLDOWN_MS;
      works[workId] = {
        ...existing,
        ...fresh, // refresh metadata (words/kudos counts can change over time)
        firstRead: existing.firstRead || now,
        lastRead: now,
        visitCount: (existing.visitCount || 1) + (countsAsNewVisit ? 1 : 0),
        userLeftKudos: existing.userLeftKudos || kudosLeftNow || detectKudosLeft(),
      };
    } else {
      works[workId] = {
        ...fresh,
        firstRead: now,
        lastRead: now,
        visitCount: 1,
        userLeftKudos: kudosLeftNow || detectKudosLeft(),
      };
    }

    await api.storage.local.set({ [STORAGE_KEY]: works });
  }

  // Record the read only after you have stayed a full minute. Time spent with
  // the tab hidden does not count, so a fic parked in a background tab and never
  // read is not recorded. Navigating away before the minute is up tears down
  // this script, so the timer never fires and nothing is saved.
  let dwellMs = 0;
  let lastTick = Date.now();
  let recorded = false;

  function record(kudosLeftNow) {
    if (recorded) return;
    recorded = true;
    clearInterval(timer);
    saveWork(kudosLeftNow);
  }

  const timer = setInterval(() => {
    const now = Date.now();
    if (document.visibilityState === "visible") {
      dwellMs += now - lastTick;
    }
    lastTick = now;
    if (dwellMs >= READ_DWELL_MS) record(false);
  }, 5000);

  // Reset the tick clock when the tab regains focus so hidden time is excluded.
  document.addEventListener("visibilitychange", () => {
    lastTick = Date.now();
  });

  // Leaving kudos is a clear signal you meant to read this, so record it right
  // away even if you have not hit the one-minute mark yet.
  const kudosBtn = document.querySelector("#kudo_submit");
  if (kudosBtn) {
    kudosBtn.addEventListener("click", () => {
      setTimeout(() => record(true), 1500);
    });
  }
})();
