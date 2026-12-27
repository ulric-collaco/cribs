(() => {
  "use strict";

  const endpoint = "https://vasai-cribs-reactions.collacou.workers.dev/reactions/";
  const cacheAge = 5 * 60 * 1000;
  // Editorial baselines are bundled with the site. D1 only stores visitor votes.
  // Higher crib scores correspond to matching Must Visit entries in the public guide.
  const startingScores = {
    "crib-2": [6, 3], "crib-3": [5, 4], "crib-7": [18, 14], "crib-9": [16, 12],
    "crib-12": [8, 5], "crib-15": [7, 6], "crib-16": [6, 4], "crib-17": [8, 4],
    "crib-19": [5, 3], "crib-20": [7, 5], "crib-21": [6, 5], "crib-22": [4, 3],
    "crib-24": [8, 6], "crib-25": [19, 15], "crib-27": [7, 4], "crib-28": [6, 4],
    "crib-29": [5, 3], "crib-30": [17, 13], "crib-32": [18, 16], "crib-33": [7, 5],
    "crib-35": [6, 4], "crib-37": [16, 11], "crib-39": [5, 4], "crib-40": [8, 5],
    "crib-41": [4, 3], "crib-43": [17, 14], "crib-45": [20, 17], "crib-46": [19, 18],
    "crib-47": [6, 3], "crib-48": [8, 6], "crib-49": [7, 5],
    "lights-holi-rangao": [12, 10], "lights-chauriwadi-atodiwadi": [13, 11], "lights-digha-cross": [15, 12]
  };
  const panel = document.querySelector("#stop-reactions").content.firstElementChild.cloneNode(true);
  const buttons = [...panel.querySelectorAll("button")];
  const status = panel.querySelector(".reaction-status");
  const counts = new Map();
  const loading = new Set();
  const saving = new Set();
  const choices = new Map();
  const storagePrefix = "vasai.reactions.";
  let activeStop;
  let stampVisit;
  let voter;

  function readStorage(key) {
    try { return localStorage.getItem(storagePrefix + key); }
    catch { return null; }
  }

  function writeStorage(key, value) {
    try { localStorage.setItem(storagePrefix + key, value); }
    catch { /* Voting still works for the current page. */ }
  }

  function selectedChoice(stop) {
    return choices.get(stop) ?? (Number(readStorage(stop)) || 0);
  }

  function restoreCounts(stop) {
    if (counts.has(stop)) return;
    try {
      const recent = JSON.parse(sessionStorage.getItem(storagePrefix + "counts." + stop));
      if (recent?.expires > Date.now()) counts.set(stop, recent);
    } catch { /* The in-memory cache is enough when storage is unavailable. */ }
  }

  function render(stop, message = "") {
    if (activeStop !== stop) return;
    const [likes, loves] = startingScores[stop] ?? [0, 0];
    const live = counts.get(stop);
    const totals = [likes + (live?.likes ?? 0), loves + (live?.loves ?? 0)];
    buttons.forEach((button, index) => {
      button.disabled = saving.has(stop);
      button.setAttribute("aria-pressed", String(selectedChoice(stop) === index + 1));
      button.querySelector(".reaction-count").textContent = totals[index];
    });
    status.textContent = message;
    status.hidden = !message;
  }

  async function fetchCounts(stop, options) {
    const response = await fetch(endpoint + stop, {signal: AbortSignal.timeout(8000), ...options});
    if (!response.ok) throw new Error(String(response.status));
    return {...await response.json(), expires: Date.now() + cacheAge};
  }

  async function show(host, stop, onVisit) {
    activeStop = stop;
    stampVisit = onVisit;
    if (panel.parentNode !== host) host.append(panel);
    restoreCounts(stop);
    render(stop);
    const cached = counts.get(stop);
    if (cached?.expires > Date.now() || loading.has(stop) || saving.has(stop)) return;
    loading.add(stop);
    try {
      const live = await fetchCounts(stop);
      if (counts.get(stop) !== cached || saving.has(stop)) return;
      counts.set(stop, live);
      render(stop);
    } catch {
      if (counts.get(stop) === cached && !saving.has(stop)) render(stop, "Visitor totals are temporarily unavailable.");
    } finally {
      loading.delete(stop);
    }
  }

  async function vote(choice) {
    const stop = activeStop;
    const onVisit = stampVisit;
    if (saving.has(stop)) return;
    const next = choice === selectedChoice(stop) ? 0 : choice;
    saving.add(stop);
    render(stop);
    let message = "";
    let savedChoice = 0;
    try {
      voter ||= readStorage("voter") || crypto.randomUUID();
      writeStorage("voter", voter);
      const live = await fetchCounts(stop, {method: "POST", body: JSON.stringify({voter, choice: next})});
      counts.set(stop, live);
      try { sessionStorage.setItem(storagePrefix + "counts." + stop, JSON.stringify(live)); }
      catch { /* The current page already has the fresh counts. */ }
      choices.set(stop, live.choice);
      writeStorage(stop, live.choice);
      savedChoice = live.choice;
      message = next ? "Reaction saved." : "Reaction removed.";
    } catch (error) {
      message = error.message === "429" ? "Voting is busy. Try again later." : "Couldn’t save your reaction. Try again.";
    } finally {
      saving.delete(stop);
      render(stop, message);
    }
    if (savedChoice) onVisit();
  }

  buttons.forEach(button => button.addEventListener("click", () => vote(Number(button.dataset.reaction))));
  window.trailReactions = {show};
})();
