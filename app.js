(() => {
  const paths = {
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="11" r="3.25"/><path d="M12 7.75c2 2 2 4.5 0 6.5m0-6.5c-2 2-2 4.5 0 6.5M8.8 11h6.4m-6 6h6"/>',
    locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    church: '<path d="M12 2v4m-2-2h4M7 11l5-5 5 5v10H7zM7 13l-4 3v5h4m10-8 4 3v5h-4m-7 0v-4a2 2 0 0 1 4 0v4"/><path d="M12 11h.01"/>',
    expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    star: '<path d="M12 2.5c1.3 6 3.1 7.8 9.5 9.5-6.4 1.7-8.2 3.5-9.5 9.5C10.6 15.5 8.8 13.7 2.5 12c6.3-1.7 8.1-3.5 9.5-9.5Z" fill="currentColor" stroke="none"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    left: '<path d="m14 6-6 6 6 6"/>',
    route: '<path d="m3 11 18-8-8 18-2-8z"/>',
    external: '<path d="M13 4h7v7m0-7-9 9m7 1v5H5V6h5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>'
  };
  const icon = Object.fromEntries(Object.entries(paths).map(([key, path]) => [key,
    `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`]));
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
  const explorer = $("#explorer");
  const directory = $("#directory");
  const search = $("#search");
  const list = $("#crib-list");
  const routePanel = $("#route");
  const desktop = matchMedia("(min-width: 800px)");
  const storageKey = "vasai-crib-trail.passport.2026";
  let storageAvailable = true;
  let visited = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem("unexplored-vasai.crib-passport.2026") ?? "[]");
    if (Array.isArray(saved)) visited = new Set(saved.filter(id => cribs.some(crib => crib.id === id)));
  } catch { storageAvailable = false; }
  let zone = 0;
  let view = "explore";
  let previous = view;
  let selected = null;
  let mode = "foot";
  let sortByDistance = false;
  let locationState = "off";
  let position = null;
  let locationWatch = null;
  let locationIntent = null;
  let locationMessage = "";
  let request = null;
  let requestStarted = 0;

  const map = window.trailMaps.createMap(selectCrib, icon);
  const distance = window.trailMaps.distance;
  const distanceText = (meters) => meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
  const listText = (count, singular, plural) => `${count} ${count === 1 ? singular : plural}`;
  const canLocate = () => locationState === "inside" && position;
  const isRoutable = (crib) => Boolean(crib?.coords && !crib.archived);
  const announcement = (message) => { $("#announce").textContent = message; };

  function renderBrowse(fit = false) {
    const query = search.value.trim().toLowerCase();
    const matches = cribs.filter(crib => (!zone || crib.zone === zone) && crib.name.toLowerCase().includes(query));
    const withDistance = Boolean(sortByDistance && canLocate());
    const distances = new Map(withDistance ? matches.filter(isRoutable).map(crib => [crib.id, distance(position, crib.coords)]) : []);
    if (withDistance) matches.sort((a, b) => (distances.get(a.id) ?? Infinity) - (distances.get(b.id) ?? Infinity) || a.id - b.id);
    const pins = matches.filter(crib => crib.coords);
    const archivedCount = pins.filter(crib => crib.archived).length;
    const published = listText(pins.length - archivedCount, "crib on map", "cribs on map");
    $("#map-count").textContent = archivedCount ? `${published} · ${archivedCount} archived` : published;
    $("#result-count").textContent = matches.length
      ? `${listText(matches.length, "crib", "cribs")}${withDistance ? " · nearest first (straight-line distance)" : ""}`
      : "No cribs found. Try another name or zone.";
    $("#sort-nearby").setAttribute("aria-pressed", String(withDistance));
    list.replaceChildren(...matches.map(crib => {
      const item = element("li");
      const button = element("button", "", "crib-row");
      button.type = "button";
      const stamped = visited.has(crib.id);
      const sign = element("span", "", `row-sign${stamped ? " visited" : ""}`);
      const copy = element("span", "", "row-copy");
      sign.innerHTML = icon[stamped ? "check" : crib.coords ? "star" : "pin"];
      const metadata = [`Zone ${crib.zone}`];
      if (distances.has(crib.id)) metadata.push(distanceText(distances.get(crib.id)));
      if (!crib.coords) metadata.push("Pin pending");
      if (crib.archived) metadata.push(`Archived pin · ${crib.archived.year}`);
      if (stamped) metadata.push("Visited");
      copy.append(element("strong", crib.name), element("small", metadata.join(" · ")));
      button.append(sign, copy);
      const arrow = element("span");
      arrow.innerHTML = icon.right;
      button.append(arrow);
      button.addEventListener("click", () => selectCrib(crib.id, view));
      item.append(button);
      return item;
    }));
    map.sync(matches, selected?.id, visited);
    if (fit && pins.length) map.fit(pins.map(crib => crib.coords), 15);
  }

  function renderPassport() {
    $("#passport-progress").textContent = `${visited.size} of ${cribs.length} stamps collected`;
    $("#passport-bar").max = cribs.length;
    $("#passport-bar").value = visited.size;
    $("#passport-note").textContent = storageAvailable
      ? "Mark a crib as visited to collect its stamp. Stamps are saved in this browser."
      : "Mark a crib as visited to collect its stamp. This browser can only keep your stamps until the page closes.";
    $("#stamps").replaceChildren(...[...visited].reverse().map(id => {
      const crib = cribs.find(entry => entry.id === id);
      const item = element("li");
      const button = element("button");
      button.type = "button";
      iconLabel(button, "check", crib.name);
      button.addEventListener("click", () => selectCrib(crib.id, "passport"));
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
    for (const tab of document.querySelectorAll(".bottom-nav [data-view]")) {
      if (tab.dataset.view === (next === "detail" ? previous : next)) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
    directory.scrollTop = 0;
    window.scrollTo(0, 0);
    map.resize();
    if (focus && next === "passport") $("#passport-title").focus({preventScroll: true});
    if (focus && next === "detail") $("#detail-name").focus({preventScroll: true});
  }

  function openView(next) {
    stopRoute();
    selected = null;
    if (next === "passport") renderPassport();
    setView(next, true);
    renderBrowse();
  }

  function renderVisit() {
    const stamped = visited.has(selected.id);
    iconLabel($("#visit"), stamped ? "check" : "passport", stamped ? "Visited · remove stamp" : "Mark as visited");
    $("#visit").setAttribute("aria-pressed", String(stamped));
  }

  function selectCrib(id, from) {
    const fromDetail = view === "detail";
    stopRoute();
    if (!fromDetail) previous = from;
    selected = cribs.find(crib => crib.id === id);
    if (!selected) return;
    iconLabel($("#back"), "left", previous === "passport" ? "Passport" : previous === "list" ? "Crib list" : "Explore");
    $("#detail-zone").textContent = `Zone ${selected.zone}`;
    $("#detail-name").textContent = selected.name;
    const note = selected.issue || selected.placeNote;
    $("#detail-note").hidden = !note;
    $("#detail-note").textContent = note || "";
    $("#pin-source").hidden = !selected.archived;
    $("#pin-source").href = selected.archived?.source || "#";
    $("#google").href = selected.maps;
    const mapsLabel = selected.archived ? "View archived pin in Google Maps"
      : selected.coords ? "Open in Google Maps" : "Search the area in Google Maps";
    iconLabel($("#google"), "external", mapsLabel);
    $("#directions").hidden = !isRoutable(selected);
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
    renderVisit();
    renderLocation();
    // The selected crib may come from the passport while an earlier search filter is active.
    if ((zone && selected.zone !== zone) || !selected.name.toLowerCase().includes(search.value.trim().toLowerCase())) {
      search.value = "";
      setZone(0, false);
    }
    setView("detail", true);
    renderBrowse();
    if (selected.coords) map.focus(selected.coords);
  }

  function setZone(next, fit = true) {
    zone = next;
    for (const button of $("#zones").children) button.setAttribute("aria-pressed", String(Number(button.dataset.zone) === zone));
    renderBrowse(fit);
  }

  function renderLocation() {
    const busy = locationState === "working";
    for (const id of ["#locate", "#sort-nearby"]) $(id).disabled = busy;
    iconLabel($("#sort-nearby"), "locate", busy ? "Locating…" : "Near me");
    iconLabel($("#directions"), "route", busy && locationIntent === "route" ? "Locating…" : "Directions");
    $("#directions").disabled = busy || locationState === "outside";
    const showDetail = isRoutable(selected) && (!canLocate() || locationMessage);
    $("#detail-location").hidden = !showDetail;
    $("#detail-location").textContent = locationMessage || (selected?.coords && !canLocate() ? "Directions use your location within the Vasai trail area." : "");
    $("#location-status").hidden = !locationMessage;
    $("#location-status").textContent = locationMessage;
    $("#map-location-status").hidden = !locationMessage;
    $("#map-location-status").textContent = locationMessage;
  }

  function clearLocationFix() {
    position = null;
    sortByDistance = false;
    map.showLocation(null);
    stopRoute();
  }

  function handlePosition({coords}) {
    const wasInside = locationState === "inside";
    const intent = locationIntent;
    const fix = [coords.longitude, coords.latitude];
    if (coords.accuracy > 350) {
      clearLocationFix();
      locationState = "low";
      locationMessage = "Your location is too imprecise for nearby cribs. Turn on precise location or try outdoors.";
    } else if (!window.trailMaps.inTrailArea(fix)) {
      clearLocationFix();
      locationState = "outside";
      locationIntent = null;
      locationMessage = "You’re outside the Vasai trail area. You can still browse the map and use Google Maps links.";
    } else {
      position = fix;
      locationState = "inside";
      locationMessage = "";
      locationIntent = null;
      sortByDistance = intent === "nearby" || sortByDistance;
      map.showLocation(position);
      if (intent === "nearby") openView("list");
      if (intent === "center") map.focus(position, 15);
      if (intent === "route" && selected && view === "detail") calculateRoute();
    }
    renderLocation();
    if (!wasInside || intent || !canLocate() || sortByDistance && view === "list") renderBrowse();
    if (locationState === "outside") announcement(locationMessage);
  }

  function handleLocationError(error) {
    locationIntent = null;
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

  function useLocation(intent) {
    if (!navigator.geolocation || !isSecureContext) {
      handleLocationError({code: 0});
      locationMessage = "Location needs a secure website (HTTPS) or the local preview.";
      return renderLocation();
    }
    if (canLocate()) {
      if (intent === "nearby") { sortByDistance = true; return openView("list"); }
      if (intent === "center") return map.focus(position, 15);
      return calculateRoute();
    }
    if (locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
    locationIntent = intent;
    locationState = "working";
    locationMessage = "Finding your location…";
    renderLocation();
    locationWatch = navigator.geolocation.watchPosition(handlePosition, handleLocationError,
      {enableHighAccuracy: true, maximumAge: 10000, timeout: 12000});
  }

  function stopRoute() {
    request?.abort();
    request = null;
    routePanel.hidden = true;
    if (selected) $("#directions").hidden = !isRoutable(selected);
    map.drawRoute(null);
    $("#steps").replaceChildren();
  }

  function instruction(step, destination, gap) {
    const {type, modifier, exit} = step.maneuver;
    const direction = modifier?.replace("uturn", "U-turn");
    const road = step.name ? ` onto ${step.name}` : "";
    const along = step.name ? ` on ${step.name}` : "";
    if (type === "depart") return `Start${along}`;
    if (type === "arrive") return gap >= 10 ? `Mapped route ends ${distanceText(gap)} from the crib pin` : `Reach the pin for ${destination}`;
    if (modifier === "uturn") return `Make a U-turn${along}`;
    if (["roundabout", "rotary"].includes(type)) return exit ? `At the roundabout, take exit ${exit}${road}` : "Enter the roundabout";
    if (["roundabout turn", "exit roundabout", "exit rotary"].includes(type)) return `Exit the roundabout${road}`;
    if (type === "fork") return `Keep ${modifier?.includes("left") ? "left" : "right"} at the fork${road}`;
    if (type === "on ramp" || type === "off ramp") return `Take the ${direction || "next"} ramp${road}`;
    if (type === "merge") return `Merge${direction ? ` ${direction}` : ""}${road}`;
    if (type === "end of road") return `At the end of the road, turn ${direction || "ahead"}${road}`;
    if (type === "turn" && modifier !== "straight") return `Turn ${direction || "ahead"}${road}`;
    if (type === "new name") return `Continue${road}`;
    return `Continue${along}`;
  }

  function showSteps(route, place, gap) {
    const items = route.legs.flatMap(leg => leg.steps).map(step => {
      const item = element("li");
      const button = element("button");
      button.type = "button";
      const copy = element("span", instruction(step, place.name, gap));
      if (step.distance > 0) copy.append(element("small", distanceText(step.distance)));
      button.append(copy);
      button.addEventListener("click", () => {
        map.focus(step.maneuver.location, 17);
        if (!desktop.matches) window.scrollTo({top: 0});
      });
      item.append(button);
      return item;
    });
    $("#steps").replaceChildren(...items);
  }

  async function calculateRoute() {
    if (!canLocate() || !isRoutable(selected)) return;
    const start = position;
    const place = selected;
    const travelMode = mode;
    stopRoute();
    const ticket = new AbortController();
    request = ticket;
    const status = $("#route-status");
    routePanel.hidden = false;
    $("#directions").hidden = true;
    status.textContent = "Finding a route…";
    for (const button of $("#travel-modes").children) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    if (view === "detail" && !desktop.matches) routePanel.scrollIntoView({block: "start"});
    try {
      const delay = Math.max(0, 1100 - (performance.now() - requestStarted));
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      if (ticket.signal.aborted || !canLocate()) return;
      requestStarted = performance.now();
      const endpoints = window.cribRoutingEndpoints || {
        foot: "https://routing.openstreetmap.de/routed-foot/route/v1/driving/",
        car: "https://routing.openstreetmap.de/routed-car/route/v1/driving/"
      };
      const api = `${endpoints[travelMode]}${start.join(",")};${place.coords.join(",")}?steps=true&overview=full&geometries=geojson&generate_hints=false`;
      const timer = setTimeout(() => ticket.abort("timeout"), 12000);
      let result;
      try {
        const response = await fetch(api, {signal: ticket.signal});
        if (!response.ok) throw new Error("Route request failed");
        result = await response.json();
      } finally { clearTimeout(timer); }
      if (request !== ticket || !canLocate()) return;
      const route = result.routes?.[0];
      if (result.code !== "Ok" || !route?.geometry || !route.legs?.length) throw new Error("No route found");
      const coordinates = route.geometry.coordinates;
      const first = coordinates?.[0];
      const last = coordinates?.at(-1);
      if (!first || !last) throw new Error("Route has no mapped endpoints");
      const snap = Math.max(distance(place.coords, last), result.waypoints?.at(-1)?.distance ?? 0);
      const startSnap = Math.max(distance(start, first), result.waypoints?.[0]?.distance ?? 0);
      if (snap > 35) {
        status.textContent = `The nearest mapped ${travelMode === "car" ? "road" : "path"} is ${distanceText(snap)} from the crib pin. ${travelMode === "car" ? "Try Walk or open Google Maps." : "Open Google Maps for another route."}`;
        return;
      }
      if (startSnap > 120) {
        status.textContent = "Your location is too far from the mapped route. Move to a road or path and try again.";
        return;
      }
      const snapNote = snap >= 10 ? ` · Ends ${distanceText(snap)} from the crib pin` : "";
      status.textContent = `${distanceText(route.distance)} · about ${Math.max(1, Math.round(route.duration / 60))} min${snapNote}`;
      map.drawRoute(route.geometry);
      showSteps(route, place, snap);
    } catch {
      if (request === ticket) status.textContent = "Directions aren’t available for this stop right now. Try another travel mode or open Google Maps.";
    } finally {
      if (request === ticket) request = null;
    }
  }

  for (const button of document.querySelectorAll(".bottom-nav button, .top-passport")) {
    const [name, label] = {explore: ["map", "Map"], list: ["list", "Crib list"], passport: ["passport", "Passport"]}[button.dataset.view];
    iconLabel(button, name, label);
  }
  for (let number = 0; number <= 4; number++) {
    const button = element("button", number ? `Zone ${number}` : "All zones");
    button.type = "button";
    button.dataset.zone = number;
    button.addEventListener("click", () => setZone(number));
    $("#zones").append(button);
  }
  for (const [key, label] of [["foot", "Walk"], ["car", "Drive"]]) {
    const button = element("button", label);
    button.type = "button";
    button.dataset.mode = key;
    button.addEventListener("click", () => { mode = key; calculateRoute(); });
    $("#travel-modes").append(button);
  }
  iconLabel($("#locate"), "locate");
  iconLabel($("#reset-map"), "expand");
  iconLabel($("#search-icon"), "search");
  iconLabel($("#close-route"), "close");
  document.querySelectorAll("button[data-view]").forEach(button => button.addEventListener("click", () => openView(button.dataset.view)));
  $("#locate").addEventListener("click", () => useLocation("center"));
  $("#sort-nearby").addEventListener("click", () => useLocation("nearby"));
  $("#directions").addEventListener("click", () => useLocation("route"));
  $("#back").addEventListener("click", () => openView(previous));
  $("#close-route").addEventListener("click", () => { stopRoute(); $("#directions").focus(); });
  $("#reset-map").addEventListener("click", () => { search.value = ""; openView("explore"); setZone(0); });
  $("#visit").addEventListener("click", () => {
    const id = selected.id;
    if (!visited.delete(id)) visited.add(id);
    try { localStorage.setItem(storageKey, JSON.stringify([...visited])); storageAvailable = true; }
    catch { storageAvailable = false; }
    renderVisit();
    renderPassport();
    renderBrowse();
    announcement(visited.has(id) ? `Stamp collected for ${selected.name}.` : `Stamp removed for ${selected.name}.`);
  });
  search.addEventListener("input", () => renderBrowse(true));
  desktop.addEventListener("change", () => map.resize());
  setZone(0, false);
  renderLocation();
})();
