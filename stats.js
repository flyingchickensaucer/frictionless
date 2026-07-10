// AO3 Wrapped - stats engine
// Pure functions: a works log in, a Wrapped summary out. Shared by the popup
// and the Wrapped page. Loaded as a plain script; attaches to window.AO3Wrapped.

(function () {
  "use strict";

  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  // Count occurrences across all works, return sorted [{name, count}].
  function tally(works, field) {
    const counts = new Map();
    for (const w of works) {
      const values = w[field] || [];
      for (const v of values) {
        counts.set(v, (counts.get(v) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }

  function tallyAuthors(works) {
    const counts = new Map();
    for (const w of works) {
      for (const a of w.authors || []) {
        counts.set(a, (counts.get(a) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }

  function pickArchetype(s) {
    const freeMap = new Map(s.topFreeforms.map((t) => [t.name.toLowerCase(), t.count]));
    const has = (tag) => freeMap.get(tag) || 0;
    const explicitShare = (s.ratings["Explicit"] || 0) / Math.max(1, s.totalWorks);
    const fandomSpread = s.topFandoms.length;
    const rereadShare = s.rereadCount / Math.max(1, s.totalWorks);
    const wipShare = s.wipCount / Math.max(1, s.totalWorks);

    // Ordered by how distinctive the signal is.
    if (rereadShare > 0.35)
      return { name: "The Comfort Re-reader", emoji: "🔁", blurb: "Why find something new when the perfect fic already exists? You go back to your favorites again and again." };
    if (explicitShare > 0.5)
      return { name: "Down Bad, Certified", emoji: "🔥", blurb: "Let's not pretend. You know exactly what you came to AO3 for." };
    if (has("angst") > has("fluff") && has("angst") >= 3)
      return { name: "The Angst Connoisseur", emoji: "🩸", blurb: "Comfort is optional. You are here to be emotionally devastated, and you love it." };
    if (has("fluff") >= 3)
      return { name: "The Comfort Seeker", emoji: "🧸", blurb: "Soft, warm, and lovely. You read to feel good, and there is nothing wrong with that." };
    if (has("hurt/comfort") >= 3)
      return { name: "The Hurt/Comfort Devotee", emoji: "🩹", blurb: "Break them, then heal them. You want the whole emotional rollercoaster." };
    if (fandomSpread >= 8)
      return { name: "The Multifandom Menace", emoji: "🎡", blurb: "One fandom could never contain you. You are everywhere, reading everything." };
    if (s.topFandoms[0] && s.topFandoms[0].count / Math.max(1, s.totalWorks) > 0.6)
      return { name: "The Loyalist", emoji: "💍", blurb: "One fandom. One love. You know what you like and you commit." };
    if (wipShare > 0.4)
      return { name: "Living Dangerously", emoji: "⏳", blurb: "You read the WIPs. You wait for the updates. You know the pain and you choose it anyway." };
    return { name: "The Well-Rounded Reader", emoji: "📚", blurb: "A little of everything. Your taste is broad and your reading list is unpredictable." };
  }

  function computeStats(worksInput) {
    // Accept either the {id: work} map from storage or an array.
    const works = Array.isArray(worksInput) ? worksInput : Object.values(worksInput || {});

    const base = {
      totalWorks: works.length,
      totalWords: 0,
      totalVisits: 0,
      rereadCount: 0,
      wipCount: 0,
      completeCount: 0,
      kudosLeftCount: 0,
      ratings: {},
      topFandoms: [],
      topRelationships: [],
      topFreeforms: [],
      topCharacters: [],
      topAuthors: [],
      longest: null,
      shortest: null,
      avgWords: 0,
      mostRevisited: null,
      busiestMonth: null,
      monthly: new Array(12).fill(0),
      isEmpty: works.length === 0,
    };

    if (base.isEmpty) return base;

    for (const w of works) {
      base.totalWords += w.words || 0;
      base.totalVisits += w.visitCount || 1;
      if ((w.visitCount || 1) > 1) base.rereadCount++;
      if (w.complete) base.completeCount++;
      else base.wipCount++;
      if (w.userLeftKudos) base.kudosLeftCount++;

      const r = w.rating || "Not Rated";
      base.ratings[r] = (base.ratings[r] || 0) + 1;

      if (w.lastRead) {
        const month = new Date(w.lastRead).getMonth();
        base.monthly[month]++;
      }

      if (w.words > 0) {
        if (!base.longest || w.words > base.longest.words) base.longest = w;
        if (!base.shortest || w.words < base.shortest.words) base.shortest = w;
      }
      if (!base.mostRevisited || (w.visitCount || 1) > (base.mostRevisited.visitCount || 1)) {
        base.mostRevisited = w;
      }
    }

    base.avgWords = Math.round(base.totalWords / base.totalWorks);
    base.topFandoms = tally(works, "fandoms");
    base.topRelationships = tally(works, "relationships");
    base.topFreeforms = tally(works, "freeforms");
    base.topCharacters = tally(works, "characters");
    base.topAuthors = tallyAuthors(works);
    base.kudosLeftRate = Math.round((base.kudosLeftCount / base.totalWorks) * 100);

    const maxMonth = Math.max(...base.monthly);
    if (maxMonth > 0) {
      base.busiestMonth = { name: MONTHS[base.monthly.indexOf(maxMonth)], count: maxMonth };
    }

    base.archetype = pickArchetype(base);
    return base;
  }

  window.AO3Wrapped = { computeStats, MONTHS };
})();
