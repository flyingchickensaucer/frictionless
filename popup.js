// AO3 Wrapped - popup dashboard
(function () {
  "use strict";

  const api = globalThis.browser ?? globalThis.chrome;
  const STORAGE_KEY = "works";

  const worksCountEl = document.getElementById("worksCount");
  const wordsCountEl = document.getElementById("wordsCount");
  const toastEl = document.getElementById("toast");
  const fmt = (n) => (n || 0).toLocaleString("en-US");

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.textContent = ""; }, 2600);
  }

  async function getWorks() {
    const stored = await api.storage.local.get(STORAGE_KEY);
    return stored[STORAGE_KEY] || {};
  }

  async function refresh() {
    const works = await getWorks();
    const list = Object.values(works);
    worksCountEl.textContent = fmt(list.length);
    wordsCountEl.textContent = fmt(list.reduce((sum, w) => sum + (w.words || 0), 0));
  }

  // open the Wrapped in a full tab
  document.getElementById("openBtn").addEventListener("click", () => {
    const url = api.runtime.getURL("wrapped.html");
    if (api.tabs && api.tabs.create) api.tabs.create({ url });
    else window.open(url, "_blank");
    window.close();
  });

  // export
  document.getElementById("exportBtn").addEventListener("click", async () => {
    const works = await getWorks();
    if (!Object.keys(works).length) { toast("Nothing to export yet."); return; }
    const payload = { app: "ao3-wrapped", version: 1, exportedAt: new Date().toISOString(), works };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ao3-wrapped-data.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("Exported.");
  });

  // import (merges by work id)
  document.getElementById("importInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result);
        const incoming = data.works || data;
        if (typeof incoming !== "object") throw new Error("bad shape");
        const current = await getWorks();
        const merged = { ...current, ...incoming };
        await api.storage.local.set({ [STORAGE_KEY]: merged });
        await refresh();
        toast("Imported " + Object.keys(incoming).length + " fics.");
      } catch (err) {
        toast("Could not read that file.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  // clear
  document.getElementById("clearBtn").addEventListener("click", async () => {
    if (!confirm("Delete all recorded reading data? This cannot be undone.")) return;
    await api.storage.local.set({ [STORAGE_KEY]: {} });
    await refresh();
    toast("Cleared.");
  });

  refresh();
})();
