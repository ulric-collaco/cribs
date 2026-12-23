(() => {
  const mapArea = document.querySelector("#map");
  const empty = () => ({type: "FeatureCollection", features: []});
  const point = (coordinates, properties) => ({type: "Feature", geometry: {type: "Point", coordinates}, properties});
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = () => reduceMotion.matches ? 0 : 430;

  const churches = [
    // St. Thomas: current church pin, corroborated by AroundUs and the local listing.
    {area: "Sandor", name: "St. Thomas Church", coords: [72.8042293, 19.366706]},
    // St. Francis Xavier: Wikidata Q7588005 and the local listing.
    {area: "Giriz", name: "St. Francis Xavier’s Church", coords: [72.790946, 19.372271]},
    // St. Mary Magdalene: Diocese of Vasai parish name and listed church pin.
    {area: "Mulgaon", name: "St. Mary Magdalene Church", coords: [72.8153229, 19.3447302]},
    // Our Lady of Grace: MMR Heritage Conservation Society survey, Papdy precinct.
    {area: "Papdy", name: "Our Lady of Grace Cathedral", coords: [72.811922, 19.3509596]}
  ];

  // Trail service area, in [longitude, latitude]. Covers all four published zones.
  // This is the trail's service boundary, not a municipal boundary.
  const boundary = [
    [72.755, 19.333], [72.805, 19.321], [72.834, 19.329],
    [72.857, 19.36], [72.867, 19.417], [72.832, 19.454],
    [72.767, 19.466], [72.745, 19.428], [72.751, 19.367]
  ];

  function inTrailArea([lng, lat]) {
    let inside = false;
    for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
      const [x, y] = boundary[i];
      const [previousX, previousY] = boundary[j];
      if ((y > lat) !== (previousY > lat) && lng < (previousX - x) * (lat - y) / (previousY - y) + x) inside = !inside;
    }
    return inside;
  }

  function distance(a, b) {
    const rad = Math.PI / 180;
    const dy = (b[1] - a[1]) * rad;
    const dx = (b[0] - a[0]) * rad;
    const h = Math.sin(dy / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dx / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(Math.min(h, 1)));
  }

  function addChurchLandmarks(map, churchIcon) {
    const overlay = document.createElement("div");
    overlay.className = "church-landmarks";
    overlay.setAttribute("role", "group");
    overlay.setAttribute("aria-label", "Church landmarks");
    map.getContainer().append(overlay);
    const landmarks = churches.map(church => {
      const stem = document.createElement("span");
      stem.className = "church-stem";
      stem.setAttribute("aria-hidden", "true");
      const marker = document.createElement("span");
      marker.className = "church-marker";
      marker.setAttribute("role", "img");
      marker.setAttribute("aria-label", `${church.name}, ${church.area}`);
      const glyph = document.createElement("span");
      glyph.className = "church-glyph";
      glyph.innerHTML = churchIcon;
      const label = document.createElement("span");
      label.textContent = church.area;
      label.className = "church-label";
      marker.append(glyph, label);
      overlay.append(stem, marker);
      return {church, stem, marker};
    });

    // Move only the artwork when labels meet. The stem starts at the exact map location.
    const offsets = [[0, -38], [40, -19], [-40, -19], [0, 42], [65, 32], [-65, 32], [67, -63], [-67, -63], [0, -88], [0, 94]];
    function place() {
      const {clientWidth: width, clientHeight: height} = overlay;
      if (!width || !height) return;
      const occupied = [];
      for (const {church, stem, marker} of landmarks) {
        const anchor = map.project(church.coords);
        const visible = anchor.x >= 0 && anchor.x <= width && anchor.y >= 0 && anchor.y <= height;
        stem.hidden = marker.hidden = !visible;
        if (!visible) continue;
        const candidates = offsets.map(([x, y]) => ({
          x: Math.max(37, Math.min(width - 37, anchor.x + x)),
          y: Math.max(66, Math.min(height - 30, anchor.y + y))
        }));
        const position = candidates.find(({x, y}) => (
          (x < width - 75 || y > 134) &&
          (x > 78 || y < height - 118) &&
          occupied.every(other => Math.abs(other.x - x) >= 61 || Math.abs(other.y - y) >= 49)
        )) || candidates[0];
        occupied.push(position);
        marker.style.left = `${position.x}px`;
        marker.style.top = `${position.y}px`;
        const dx = position.x - anchor.x;
        const dy = position.y - 5 - anchor.y;
        stem.style.left = `${anchor.x}px`;
        stem.style.top = `${anchor.y}px`;
        stem.style.width = `${Math.hypot(dx, dy)}px`;
        stem.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      }
    }
    map.on("move", place);
    map.on("resize", place);
    place();
  }

  function createMap(onSelect, icons) {
    let map;
    let ready = false;
    let entries = [];
    let selected = null;
    let visited = new Set();
    let user = null;
    let route = empty();
    let markers = new Map();
    let userMarker;
    let mapError = document.querySelector("#map-error");
    const showMapError = () => { mapError.hidden = false; };

    function bounds(coordinates) {
      return coordinates.reduce((box, coords) => box.extend(coords), new maplibregl.LngLatBounds());
    }

    function fit(coordinates, maxZoom = 16) {
      if (!map || !coordinates.length || !mapArea.clientWidth) return;
      if (coordinates.length === 1) return focus(coordinates[0], maxZoom);
      map.fitBounds(bounds(coordinates), {padding: {left: 44, right: 52, top: 62, bottom: 45}, maxZoom, duration: duration()});
    }

    function focus(coordinates, zoom = 16) {
      if (map && mapArea.clientWidth) map.easeTo({center: coordinates, zoom, duration: duration()});
    }

    function renderMarkers() {
      if (!ready || !mapArea.clientWidth) return;
      const next = new Map();
      const visible = map.queryRenderedFeatures({layers: ["crib-hit-area"]});
      for (const feature of visible) {
        const {cluster, cluster_id: clusterId, point_count: count, id, archived, shared} = feature.properties;
        const key = cluster ? `cluster:${clusterId}` : `crib:${id}`;
        if (next.has(key)) continue;
        const coords = feature.geometry.coordinates;
        let marker = markers.get(key);
        if (!marker) {
          const button = document.createElement("button");
          button.className = cluster ? "marker cluster" : "marker";
          button.type = "button";
          const face = document.createElement("span");
          face.className = "marker-face";
          face.setAttribute("aria-hidden", "true");
          button.append(face);
          button.addEventListener("click", async (event) => {
            event.stopPropagation();
            if (!cluster) return onSelect(Number(id), "explore");
            try {
              const zoom = await map.getSource("cribs").getClusterExpansionZoom(clusterId);
              focus(marker.getLngLat().toArray(), zoom);
            } catch { focus(marker.getLngLat().toArray(), map.getZoom() + 1); }
          });
          marker = new maplibregl.Marker({element: button}).setLngLat(coords).addTo(map);
        }
        marker.setLngLat(coords);
        const button = marker.getElement();
        const face = button.firstElementChild;
        if (cluster) {
          face.textContent = count;
          button.setAttribute("aria-label", `Zoom to ${count} pins`);
        } else {
          const current = selected === Number(id);
          const stamped = visited.has(Number(id));
          button.classList.toggle("is-selected", current);
          button.classList.toggle("is-visited", stamped);
          button.classList.toggle("is-archived", Boolean(archived));
          button.setAttribute("aria-pressed", String(current));
          button.setAttribute("aria-label", `${feature.properties.name}${archived ? ", archived pin" : ""}${shared > 1 ? `, ${shared} listings here` : ""}${stamped ? ", visited" : ""}`);
          const symbol = stamped ? "check" : "star";
          const faceKey = shared > 1 ? String(shared) : symbol;
          if (face.dataset.symbol !== faceKey) {
            if (shared > 1) face.textContent = shared;
            else face.innerHTML = icons[symbol];
            face.dataset.symbol = faceKey;
          }
        }
        next.set(key, marker);
      }
      for (const [key, marker] of markers) if (!next.has(key)) marker.remove();
      markers = next;
    }

    function showUser() {
      if (!map) return;
      if (!user) {
        userMarker?.remove();
        userMarker = null;
        return;
      }
      if (!userMarker) {
        const element = document.createElement("div");
        element.className = "you-pin";
        element.setAttribute("role", "img");
        element.setAttribute("aria-label", "Your location");
        userMarker = new maplibregl.Marker({element}).setLngLat(user).addTo(map);
      } else userMarker.setLngLat(user);
    }

    function updateSource() {
      if (!ready) return;
      const groups = new Map();
      for (const entry of entries) {
        if (!entry.coords) continue;
        const key = pointKey(entry.coords);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
      }
      map.getSource("cribs").setData({
        type: "FeatureCollection",
        features: [...groups.values()].map(group => {
          const entry = group.find(crib => !crib.archived) || group[0];
          return point(entry.coords, {id: entry.id, name: entry.name, archived: Boolean(entry.archived), shared: group.length});
        })
      });
    }

    function installLayers() {
      map.addSource("trail-route", {type: "geojson", data: route});
      for (const [id, color, width] of [["route-casing", "#fff8e5", 10], ["route-line", "#ab354f", 6]]) {
        map.addLayer({id, type: "line", source: "trail-route", layout: {"line-cap": "round", "line-join": "round"},
          paint: {"line-color": color, "line-width": width}});
      }
      map.addSource("cribs", {type: "geojson", data: empty(), cluster: true, clusterRadius: 44, clusterMaxZoom: 15});
      map.addLayer({id: "crib-hit-area", type: "circle", source: "cribs", paint: {"circle-radius": 22, "circle-opacity": 0}});
      addChurchLandmarks(map, icons.church);
      ready = true;
      updateSource();
      showUser();
      if (selected) {
        const entry = entries.find(crib => crib.id === selected);
        if (entry?.coords) focus(entry.coords);
      }
    }

    try {
      const all = window.cribs.filter(entry => entry.coords).map(entry => entry.coords);
      map = new maplibregl.Map({
        container: mapArea, style: window.cribMapStyle, bounds: bounds(all),
        fitBoundsOptions: {padding: {left: 43, right: 53, top: 55, bottom: 38}},
        minZoom: 10, maxZoom: 19, dragRotate: false, pitchWithRotate: false,
        touchPitch: false, maxPitch: 0, renderWorldCopies: false,
        attributionControl: false
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new maplibregl.NavigationControl({showCompass: false}), "bottom-left");
      map.on("load", installLayers);
      map.on("idle", () => {
        renderMarkers();
        if (map.isSourceLoaded("openmaptiles") && map.queryRenderedFeatures({layers: ["water", "road_minor"]}).length) mapError.hidden = true;
      });
      map.on("moveend", renderMarkers);
      map.on("error", (event) => {
        if (event.sourceId === "openmaptiles" || !map.isStyleLoaded() && !ready) showMapError();
      });
    } catch {
      showMapError();
    }

    return {
      sync(nextEntries, nextSelected, nextVisited) {
        const changed = nextEntries.length !== entries.length || nextEntries.some((entry, i) => entry !== entries[i]);
        entries = nextEntries;
        selected = nextSelected;
        visited = nextVisited;
        if (changed) updateSource();
        renderMarkers();
      },
      resize() { map?.resize(); },
      fit,
      focus,
      showLocation(coords) { user = coords; showUser(); },
      drawRoute(geometry) {
        route = geometry ? {type: "Feature", geometry, properties: {}} : empty();
        if (ready) map.getSource("trail-route").setData(route);
        if (geometry) fit(geometry.coordinates, 16.7);
      }
    };
  }

  function pointKey(coords) { return coords?.map(number => number.toFixed(6)).join(","); }
  window.trailMaps = {inTrailArea, distance, createMap, pointKey};
})();
