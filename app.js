(() => {
  const paths = {
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="11" r="3.25"/><path d="M12 7.75c2 2 2 4.5 0 6.5m0-6.5c-2 2-2 4.5 0 6.5M8.8 11h6.4m-6 6h6"/>',
    locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    church: '<path d="M12 2v4m-2-2h4M7 11l5-5 5 5v10H7zM7 13l-4 3v5h4m10-8 4 3v5h-4m-7 0v-4a2 2 0 0 1 4 0v4"/><path d="M12 11h.01"/>',
    expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    left: '<path d="m14 6-6 6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    share: '<path d="M12 15V2m-4 4 4-4 4 4M7 9H5v12h14V9h-2"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    external: '<path d="M13 4h7v7m0-7-9 9m7 1v5H5V6h5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>'
  };
  const icon = Object.fromEntries(Object.entries(paths).map(([key, path]) => [key,
    `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`]));
  icon.star = '<img class="icon crib-star" src="/assets/crib-star.png" width="21" height="21" alt="">';
  const $ = (selector) => document.querySelector(selector);
  const iconLabel = (element, name, label = "") => {
    element.innerHTML = icon[name];
    if (label) element.append(document.createTextNode(label));
  };
  const element = (name, content, className) => {
    const node = document.createElement(name);
    if (content) node.textContent = content;
    if (className) node.className = className;
    return node;
  };
  const cribs = window.cribs;
  const lightSpots = window.christmasLights;
  const lightStampId = spot => `lights-${spot.id}`;
  const passportStops = new Map([
    ...cribs.map(crib => [crib.id, {name: crib.name, open: () => selectCrib(crib.id, "passport")}]),
    ...lightSpots.map(spot => [lightStampId(spot), {name: spot.name, open: () => selectLightSpot(spot, "passport")}])
  ]);
  const explorer = $("#explorer");
  const directory = $("#directory");
  const sheetToggle = $("#map-sheet-toggle");
  const search = $("#search");
  const list = $("#crib-list");
  const desktop = matchMedia("(min-width: 800px)");
  const storageKey = "vasai-crib-trail.passport.2026";
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  let storageAvailable = true;
  let visited = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (Array.isArray(saved)) {
      // Pimpalbhat Sangadbhat and R.V. Rose Gardens share one stop.
      const currentIds = saved.map(id => id === 31 ? 15 : id);
      visited = new Set(currentIds.filter(id => passportStops.has(id)));
    }
  } catch { storageAvailable = false; }
  let view = "explore";
  let previous = view;
  let selected = null;
  let selectedLight = null;
  let sortByDistance = false;
  let locationState = "off";
  let position = null;
  let locationWatch = null;
  let pendingNearby = false;
  let locationMessage = "";
  let sheetDrag = null;
  let ignoreSheetClick = false;

  const map = window.trailMaps.createMap(selectCrib, selectLightSpot, icon, collapseMapSheet);
  const distance = window.trailMaps.distance;
  const distanceText = (meters) => meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
  const listText = (count, singular, plural) => `${count} ${count === 1 ? singular : plural}`;
  const canLocate = () => locationState === "inside" && position;
  const hasPin = (crib) => Boolean(crib?.coords);
  const announcement = (message) => { $("#announce").textContent = message; };
  const matchesSearch = (crib, query) =>
    [crib.name, ...(crib.aliases ?? [])].some(name => name.toLowerCase().includes(query));

  function cribPhoto(photo, alt = "") {
    const image = element("img", "", "crib-photo");
    image.alt = alt;
    image.loading = "lazy";
    image.decoding = "async";
    image.src = photo.src;
    return image;
  }

  function setSheetExpanded(expanded, animate = false) {
    explorer.classList.toggle("sheet-snap", animate);
    explorer.classList.toggle("sheet-expanded", expanded);
    sheetToggle.setAttribute("aria-expanded", String(expanded));
    sheetToggle.setAttribute("aria-controls", {detail: "detail-panel", lights: "lights-detail"}[view] || "browse-panel");
    sheetToggle.setAttribute("aria-label", expanded ? "Collapse map panel" : "Expand map panel");
    if (!expanded) directory.scrollTop = 0;
  }

  function collapseMapSheet() {
    if (!desktop.matches && explorer.classList.contains("sheet-expanded")) setSheetExpanded(false, true);
  }

  function finishSheetDrag(event) {
    if (event.pointerId !== sheetDrag?.pointerId) return;
    const {moved, startY} = sheetDrag;
    sheetDrag = null;
    if (!moved) return;
    ignoreSheetClick = true;
    const delta = event.clientY - startY;
    const expanded = event.type === "pointerup" && Math.abs(delta) >= 28
      ? delta < 0 : explorer.classList.contains("sheet-expanded");
    setSheetExpanded(expanded, true);
    directory.style.removeProperty("--sheet-drag-height");
  }

  function syncMapSheet(reset = false) {
    const focused = ["explore", "detail", "lights"].includes(view);
    const changed = explorer.classList.contains("map-focused") !== focused;
    explorer.classList.toggle("map-focused", focused);
    if (changed || reset) setSheetExpanded(focused && (view === "detail" || view === "lights"));
    return changed;
  }

  function renderBrowse(focus) {
    if (syncMapSheet()) map.resize();
    const query = search.value.trim().toLowerCase();
    const matches = cribs.filter(crib => matchesSearch(crib, query));
    const withDistance = Boolean(sortByDistance && canLocate());
    const distances = new Map(withDistance ? matches.filter(hasPin).map(crib => [crib.id, distance(position, crib.coords)]) : []);
    if (withDistance) matches.sort((a, b) => (distances.get(a.id) ?? Infinity) - (distances.get(b.id) ?? Infinity) || a.id - b.id);
    else matches.sort((a, b) => Number(Boolean(b.photo)) - Number(Boolean(a.photo)));
    const pins = matches.filter(crib => crib.coords);
    const mapEntries = view === "detail" ? cribs : matches;
    $("#result-count").textContent = matches.length
      ? `${listText(matches.length, "crib", "cribs")}${withDistance ? " · nearest first (straight-line distance)" : ""}`
      : "No cribs found. Try another name.";
    $("#sort-nearby").setAttribute("aria-pressed", String(withDistance));
    list.replaceChildren(...matches.map(crib => {
      const item = element("li");
      const button = element("button", "", "crib-row");
      button.type = "button";
      const stamped = visited.has(crib.id);
      const copy = element("span", "", "row-copy");
      const metadata = [];
      if (distances.has(crib.id)) metadata.push(distanceText(distances.get(crib.id)));
      if (!crib.coords) metadata.push("Pin pending");
      if (stamped) metadata.push("Visited");
      copy.append(element("strong", crib.name));
      if (metadata.length) copy.append(element("small", metadata.join(" · ")));
      if (crib.photo) {
        item.className = "crib-photo-item";
        button.append(cribPhoto(crib.photo), copy);
      } else if (withDistance) {
        item.className = "crib-photo-item";
        const placeholder = element("span", "", `crib-photo-placeholder${stamped ? " visited" : ""}`);
        placeholder.setAttribute("aria-hidden", "true");
        placeholder.innerHTML = icon[stamped ? "check" : crib.coords ? "star" : "pin"];
        button.append(placeholder, copy);
      } else {
        const sign = element("span", "", `row-sign${stamped ? " visited" : ""}`);
        sign.innerHTML = icon[stamped ? "check" : crib.coords ? "star" : "pin"];
        const arrow = element("span");
        arrow.innerHTML = icon.right;
        button.append(sign, copy, arrow);
      }
      button.addEventListener("click", () => selectCrib(crib.id, view));
      item.append(button);
      return item;
    }));
    // Keep every crib on the map while viewing a stop, even after a search.
    map.sync(mapEntries, selected?.id, visited);
    if (focus === "nearby" && withDistance) {
      map.fit([position, ...pins.slice(0, 4).map(crib => crib.coords)], 15.5);
    } else if (focus === "matches" && pins.length) {
      map.fit(pins.map(crib => crib.coords), 15);
    }
  }

  function renderPassport() {
    $("#passport-progress").textContent = `${visited.size} of ${passportStops.size} stamps collected`;
    $("#passport-bar").max = passportStops.size;
    $("#passport-bar").value = visited.size;
    $("#passport-note").textContent = storageAvailable
      ? "React or mark a stop as visited to collect its stamp. Stamps are saved in this browser."
      : "React or mark a stop as visited to collect its stamp. This browser can only keep your stamps until the page closes.";
    $("#stamps").replaceChildren(...[...visited].reverse().map(id => {
      const stop = passportStops.get(id);
      const item = element("li");
      const button = element("button");
      button.type = "button";
      iconLabel(button, "check", stop.name);
      button.addEventListener("click", stop.open);
      item.append(button);
      return item;
    }));
  }

  function setView(next, focus = false) {
    view = next;
    explorer.dataset.view = next;
    $("#browse-panel").hidden = !["explore", "list"].includes(next);
    $("#passport-panel").hidden = next !== "passport";
    $("#detail-panel").hidden = next !== "detail";
    $("#lights-detail").hidden = next !== "lights";
    $("#back").hidden = next !== "detail";
    $("#lights-back").hidden = next !== "lights";
    for (const tab of document.querySelectorAll(".bottom-nav [data-view]")) {
      const activeTab = next === "detail" || next === "lights" ? previous : next;
      if (tab.dataset.view === activeTab) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
    syncMapSheet(true);
    directory.scrollTop = 0;
    window.scrollTo(0, 0);
    map.resize();
    if (focus && next === "passport") $("#passport-title").focus({preventScroll: true});
    if (focus && next === "detail") $("#detail-name").focus({preventScroll: true});
    if (focus && next === "lights") $("#light-name").focus({preventScroll: true});
  }

  function openView(next, focus) {
    selected = null;
    selectedLight = null;
    if (next === "passport") renderPassport();
    setView(next, true);
    renderBrowse(focus);
  }

  function renderVisit(id, control) {
    const stamped = visited.has(id);
    $(`#${control}`).checked = stamped;
    iconLabel($(`#${control}-label`), stamped ? "check" : "passport", stamped ? "Visited · remove stamp" : "Mark as visited");
  }

  function setVisit(id, stamped) {
    if (stamped === visited.has(id)) return;
    if (stamped) visited.add(id);
    else visited.delete(id);
    try { localStorage.setItem(storageKey, JSON.stringify([...visited])); storageAvailable = true; }
    catch { storageAvailable = false; }
    if (selected?.id === id) renderVisit(id, "visit");
    if (selectedLight && lightStampId(selectedLight) === id) renderVisit(id, "light-visit");
    renderPassport();
    renderBrowse();
    const {name} = passportStops.get(id);
    announcement(stamped ? `Stamp collected for ${name}.` : `Stamp removed for ${name}.`);
  }

  function selectLightSpot(spot, from = view) {
    if (["explore", "list", "passport"].includes(from)) previous = from;
    selected = null;
    selectedLight = spot;
    const stampId = lightStampId(spot);
    iconLabel($("#lights-back"), "left", previous === "passport" ? "Passport" : previous === "list" ? "Crib list" : "Explore");
    $("#light-name").textContent = spot.name;
    const location = $("#light-location");
    const [lng, lat] = spot.coords;
    location.href = `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`;
    iconLabel(location, "external", "Open location");
    renderVisit(stampId, "light-visit");
    setView("lights", true);
    window.trailReactions.show($("#lights-reactions"), stampId, () => setVisit(stampId, true));
    renderBrowse();
    map.fit([...spot.outline, ...(spot.nearbyWater ?? [])], 18.6);
  }

  function selectCrib(id, from) {
    const fromDetail = view === "detail";
    if (!fromDetail) previous = from;
    selected = cribs.find(crib => crib.id === id);
    if (!selected) return;
    iconLabel($("#back"), "left", previous === "passport" ? "Passport" : previous === "list" ? "Crib list" : "Explore");
    $("#detail-name").textContent = selected.name;
    const note = selected.issue || selected.placeNote;
    $("#detail-note").hidden = !note;
    $("#detail-note").textContent = note || "";
    const photos = $("#crib-photos");
    const gallery = selected.photo ? [selected.photo, ...(selected.gallery ?? [])] : [];
    photos.hidden = gallery.length === 0;
    photos.replaceChildren(...gallery.map(photo => cribPhoto(photo, photo.alt || selected.name)));
    $("#google").href = selected.maps;
    const mapsLabel = selected.coords ? "Open location" : "Search the area";
    iconLabel($("#google"), "external", mapsLabel);
    const shared = $("#shared-pins");
    const key = window.trailMaps.pointKey(selected.coords);
    const colocated = key ? cribs.filter(crib => crib !== selected && window.trailMaps.pointKey(crib.coords) === key) : [];
    shared.hidden = !colocated.length;
    shared.replaceChildren(element("p", "Also listed at this pin"), ...colocated.map(crib => {
      const button = element("button", crib.name);
      button.type = "button";
      button.addEventListener("click", () => selectCrib(crib.id, previous));
      return button;
    }));
    renderVisit(id, "visit");
    renderLocation();
    // The selected crib may come from the passport while an earlier search filter is active.
    if (!matchesSearch(selected, search.value.trim().toLowerCase())) search.value = "";
    setView("detail", true);
    window.trailReactions.show($("#crib-reactions"), `crib-${id}`, () => setVisit(id, true));
    renderBrowse();
    if (selected.coords) map.focusCrib(selected.coords, !desktop.matches);
  }

  function openSharedStop() {
    const params = new URLSearchParams(window.location.search);
    const spot = lightSpots.find(entry => entry.id === params.get("lights"));
    const crib = cribs.find(entry => String(entry.id) === params.get("crib"));
    if (spot) selectLightSpot(spot);
    else if (crib) selectCrib(crib.id, "explore");
    return Boolean(spot || crib);
  }

  function renderShareCode(createCode, text) {
    const code = createCode(0, "M");
    code.addData(text);
    code.make();
    const count = code.getModuleCount();
    const canvas = $("#share-code");
    const margin = 4;
    const scale = 6;
    canvas.width = canvas.height = (count + margin * 2) * scale;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#132c24";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (code.isDark(row, col)) ctx.fillRect((col + margin) * scale, (row + margin) * scale, scale, scale);
      }
    }
  }

  async function showShare() {
    const stop = view === "lights" ? selectedLight : view === "detail" ? selected : null;
    const url = new URL($('link[rel="canonical"]').href);
    if (stop) url.searchParams.set(view === "lights" ? "lights" : "crib", stop.id);
    $("#share-title").textContent = `Share ${stop?.name ?? "Vasai Cribs"}`;
    $("#share-url").value = url.href;
    $("#share-status").textContent = "";
    const canvas = $("#share-code");
    canvas.width = canvas.height = 240;
    canvas.hidden = false;
    $("#share-dialog").showModal();
    try {
      const {default: createCode} = await import("./assets/qrcode-generator.js");
      if ($("#share-url").value === url.href) renderShareCode(createCode, url.href);
    } catch {
      if ($("#share-url").value !== url.href) return;
      canvas.hidden = true;
      $("#share-status").textContent = "QR code unavailable. You can still copy the link.";
    }
  }

  async function copyShareLink() {
    const input = $("#share-url");
    const text = input.value;
    try {
      await navigator.clipboard.writeText(text);
      if (input.value === text) $("#share-status").textContent = "Link copied.";
    } catch {
      if (input.value !== text) return;
      input.focus();
      input.select();
      $("#share-status").textContent = "Link selected. Copy it to share.";
    }
  }

  function renderLocation() {
    const busy = locationState === "working";
    $("#sort-nearby").disabled = busy;
    iconLabel($("#sort-nearby"), "locate", busy ? "Locating…" : sortByDistance && canLocate() ? "Near me: On" : "Near me");
    const showDetail = hasPin(selected) && Boolean(locationMessage);
    $("#detail-location").hidden = !showDetail;
    $("#detail-location").textContent = locationMessage;
    $("#location-status").hidden = !locationMessage;
    $("#location-status").textContent = locationMessage;
    $("#map-location-status").hidden = !locationMessage;
    $("#map-location-status").textContent = locationMessage;
  }

  function clearLocationFix() {
    position = null;
    sortByDistance = false;
    map.showLocation(null);
  }

  function handlePosition({coords}) {
    const wasInside = locationState === "inside";
    const requestedNearby = pendingNearby;
    const fix = [coords.longitude, coords.latitude];
    if (coords.accuracy > 350) {
      clearLocationFix();
      locationState = "low";
      locationMessage = "Your location is too imprecise for nearby cribs. Turn on precise location or try outdoors.";
    } else if (!window.trailMaps.inTrailArea(fix)) {
      clearLocationFix();
      locationState = "outside";
      pendingNearby = false;
      locationMessage = "You’re outside the Vasai trail area. You can still browse the map and open stop locations.";
    } else {
      position = fix;
      locationState = "inside";
      locationMessage = "";
      pendingNearby = false;
      sortByDistance = requestedNearby || sortByDistance;
      map.showLocation(position);
      if (requestedNearby) openView("explore", "nearby");
    }
    renderLocation();
    if (!wasInside || requestedNearby || !canLocate() || sortByDistance && ["explore", "list"].includes(view)) renderBrowse();
    if (locationState === "outside") announcement(locationMessage);
  }

  function handleLocationError(error) {
    pendingNearby = false;
    clearLocationFix();
    if (locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
    locationWatch = null;
    locationState = "error";
    locationMessage = error.code === 1
      ? "Location is turned off. Allow location access in your browser to find nearby cribs."
      : "Couldn’t get your location. Try again when your device has a clearer signal.";
    renderLocation();
    renderBrowse();
    announcement(locationMessage);
  }

  function useNearby() {
    if (!navigator.geolocation || !isSecureContext) {
      handleLocationError({code: 0});
      locationMessage = "Location needs a secure website (HTTPS) or the local preview.";
      return renderLocation();
    }
    if (canLocate()) {
      sortByDistance = !sortByDistance;
      if (!sortByDistance) {
        if (locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
        locationWatch = null;
        pendingNearby = false;
        locationState = "off";
        locationMessage = "";
        clearLocationFix();
      }
      openView("explore", sortByDistance ? "nearby" : undefined);
      if (!sortByDistance) map.reset();
      renderLocation();
      return;
    }
    if (locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
    pendingNearby = true;
    locationState = "working";
    locationMessage = "Finding your location…";
    renderLocation();
    locationWatch = navigator.geolocation.watchPosition(handlePosition, handleLocationError,
      {enableHighAccuracy: true, maximumAge: 10000, timeout: 12000});
  }

  for (const button of document.querySelectorAll(".bottom-nav button, .top-passport")) {
    const [name, label] = {explore: ["map", "Map"], list: ["list", "Crib list"], passport: ["passport", "Passport"]}[button.dataset.view];
    iconLabel(button, name, label);
  }
  iconLabel($("#reset-map"), "expand");
  iconLabel($("#share-map"), "share");
  iconLabel($("#share-close"), "close");
  iconLabel($("#share-copy"), "copy", "Copy link");
  iconLabel($("#search-icon"), "search");
  const lightsToggle = $("#lights-toggle");
  const lightsList = $("#lights-list");
  const lightsChevron = element("span");
  iconLabel(lightsChevron, "down");
  lightsToggle.append(lightsChevron);
  lightsToggle.addEventListener("click", () => {
    const expanded = lightsList.hidden;
    lightsList.hidden = !expanded;
    lightsToggle.setAttribute("aria-expanded", String(expanded));
  });
  lightsList.replaceChildren(...lightSpots.map(spot => {
    const item = element("li");
    const button = element("button");
    button.type = "button";
    button.append(spot.name);
    const arrow = element("span");
    iconLabel(arrow, "right");
    button.append(arrow);
    button.addEventListener("click", () => selectLightSpot(spot));
    item.append(button);
    return item;
  }));
  $("#lights-guide").hidden = lightSpots.length === 0;
  document.querySelectorAll("button[data-view]").forEach(button => button.addEventListener("click", () => openView(button.dataset.view)));
  $("#sort-nearby").addEventListener("click", useNearby);
  sheetToggle.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreSheetClick = false;
    sheetDrag = {pointerId: event.pointerId, startY: event.clientY, height: directory.offsetHeight, moved: false};
    sheetToggle.setPointerCapture(event.pointerId);
  });
  sheetToggle.addEventListener("pointermove", event => {
    if (event.pointerId !== sheetDrag?.pointerId) return;
    const delta = event.clientY - sheetDrag.startY;
    if (!sheetDrag.moved && Math.abs(delta) < 7) return;
    sheetDrag.moved = true;
    explorer.classList.remove("sheet-snap");
    directory.style.setProperty("--sheet-drag-height", `${sheetDrag.height - delta}px`);
  });
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    sheetToggle.addEventListener(eventName, finishSheetDrag);
  }
  sheetToggle.addEventListener("click", event => {
    if (ignoreSheetClick && event.detail !== 0) {
      ignoreSheetClick = false;
      return;
    }
    setSheetExpanded(!explorer.classList.contains("sheet-expanded"), true);
  });
  $("#back").addEventListener("click", () => openView(previous));
  $("#lights-back").addEventListener("click", () => openView(previous));
  $("#reset-map").addEventListener("click", () => { search.value = ""; sortByDistance = false; openView("explore"); map.reset(); });
  $("#share-map").addEventListener("click", showShare);
  $("#share-copy").addEventListener("click", copyShareLink);
  $("#visit").addEventListener("change", event => {
    setVisit(selected.id, event.currentTarget.checked);
  });
  $("#light-visit").addEventListener("change", event => {
    setVisit(lightStampId(selectedLight), event.currentTarget.checked);
  });

  if (typeof navigator.vibrate === "function") {
    const coarsePointer = matchMedia("(pointer: coarse)");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const touchControls = [
      "button[data-view]", ".marker", ".crib-row", ".stamps button", "#shared-pins button",
      "#lights-toggle", "#lights-list button", "#lights-back", "#light-location",
      ".stamp-button input", "#back", "#google",
      "#sort-nearby", "#reset-map", ".maplibregl-ctrl-group button",
      "#share-map", "#share-close", "#share-copy", "#map-sheet-toggle"
    ].join(", ");
    document.addEventListener("click", event => {
      if (!event.isTrusted || !event.detail || event.defaultPrevented || reducedMotion.matches) return;
      const touch = event.pointerType === "touch" || (!event.pointerType && coarsePointer.matches);
      if (!touch || !(event.target instanceof Element)) return;
      const control = event.target.closest(touchControls);
      if (control && !control.matches(':disabled, [aria-disabled="true"]')) {
        navigator.vibrate(control.matches(".stamp-button input") ? 22 : 10);
      }
    }, {capture: true, passive: true});
  }
  search.addEventListener("input", () => renderBrowse("matches"));
  desktop.addEventListener("change", () => map.resize());
  renderBrowse();
  renderLocation();
  openSharedStop();
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    if (locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
    locationWatch = null;
    pendingNearby = false;
    locationState = "off";
    locationMessage = "";
    clearLocationFix();
    search.value = "";
    selected = null;
    setView("explore");
    renderBrowse();
    renderLocation();
    if (!openSharedStop()) map.reset(false);
    window.scrollTo(0, 0);
  });
})();
