(() => {
  // 1 January 2027, 00:00 in Vasai (IST, UTC+05:30).
  const changeover = Date.UTC(2026, 11, 31, 18, 30);
  const maxTimeout = 2147483647;
  let timer;

  function updateYear() {
    clearTimeout(timer);
    const remaining = changeover - Date.now();
    const year = remaining > 0 ? 2026 : 2027;
    const title = `Vasai Cribs Map ${year} | Christmas Crib Locations & Directions`;
    document.title = title;
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    const label = document.querySelector("#season-year");
    if (label) label.textContent = `· ${year}`;
    if (remaining > 0) timer = setTimeout(updateYear, Math.min(remaining, maxTimeout));
  }

  updateYear();
  window.addEventListener("pageshow", updateYear);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateYear();
  });
})();
