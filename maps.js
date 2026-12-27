(() => {
  const mapArea = document.querySelector("#map");
  const point = (coordinates, properties) => ({type: "Feature", geometry: {type: "Point", coordinates}, properties});
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = () => reduceMotion.matches ? 0 : 430;
  // Frame the central Vasai trail on opening; the northern stops remain on the map.
  const startingBounds = [[72.779, 19.342], [72.827, 19.378]];

  const churches = [
    // Church-specific place pins. Giriz matches the supplied Google Maps reference.
    {area: "Sandor", name: "St. Thomas Church", coords: [72.8040982, 19.366743]},
    {area: "Giriz", name: "St. Francis Xavier’s Church", coords: [72.7912656, 19.3724625]},
    {area: "Mulgaon", name: "St. Mary Magdalene Church", coords: [72.8153242, 19.3446863]},
    {area: "Papdy", name: "Our Lady of Grace Cathedral", coords: [72.8119389, 19.3509742]},
    {area: "Merces", name: "Our Lady of Mercy Church", coords: [72.7916252, 19.3535001]},
    // https://maps.app.goo.gl/Td6pM5EYNrVfX2s47 — coordinates from the MMR heritage survey.
    {area: "Remedy", name: "Remedy Church", coords: [72.80048834937297, 19.34896439813528]},
    {area: "Kiravali", name: "Kiravali Church", coords: [72.8238382, 19.3529256]},
    {area: "Nandakhal", name: "Holy Spirit Church", coords: [72.7833149, 19.4391117]},
    {area: "Nanbhat", name: "St. Paul Church", coords: [72.7891625, 19.4270625]},
    {area: "Nirmal", name: "Holy Cross Church", coords: [72.7796418, 19.4022263]},
    {area: "Bhuigaon", name: "Holy Family Church", coords: [72.7771058, 19.3851753]}
  ];

  // Extent used to query crib pins, independent of the map camera.
  const cribExtent = [[72.739, 19.321], [72.8345, 19.461]];
  // Approximate GPS service area, in [longitude, latitude].
  const boundary = [
    [72.752, 19.330], [72.805, 19.322], [72.833, 19.329],
    [72.833, 19.382], [72.819, 19.418], [72.814, 19.460],
    [72.766, 19.460], [72.740, 19.429], [72.748, 19.364]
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

  function mixPoint(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  function roundLightOutline(outline) {
    const corners = outline.slice(0, -1);
    const ring = corners.flatMap((corner, index) => {
      const previous = corners.at(index - 1);
      const next = corners[(index + 1) % corners.length];
      const entry = mixPoint(corner, previous, Math.min(.28, 9 / distance(corner, previous)));
      const exit = mixPoint(corner, next, Math.min(.28, 9 / distance(corner, next)));
      return [0, .25, .5, .75, 1].map(t => mixPoint(mixPoint(entry, corner, t), mixPoint(corner, exit, t), t));
    });
    return [...ring, ring[0]];
  }

  const bulbColors = {gold: "#ffd270", red: "#f48370", mint: "#a9efb1"};

  function makeBulbImage(color) {
    const canvas = document.createElement("canvas");
    canvas.width = 36;
    canvas.height = 44;
    const ctx = canvas.getContext("2d");
    const glow = ctx.createRadialGradient(18, 25, 4, 18, 25, 17);
    glow.addColorStop(0, color + "c0");
    glow.addColorStop(1, color + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 36, 44);
    ctx.fillStyle = "#254f39";
    ctx.fillRect(14, 1, 8, 9);
    ctx.beginPath();
    ctx.moveTo(14, 9);
    ctx.bezierCurveTo(14, 15, 7, 21, 9, 29);
    ctx.bezierCurveTo(11, 39, 25, 39, 27, 29);
    ctx.bezierCurveTo(29, 21, 22, 15, 22, 9);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#60512f";
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(15, 25, 2.8, 6, .18, 0, Math.PI * 2);
    ctx.fillStyle = "#fff9dc";
    ctx.fill();
    return ctx.getImageData(0, 0, 36, 44);
  }

  function makeLightString(ring) {
    const lengths = ring.slice(1).map((end, index) => distance(ring[index], end));
    const perimeter = lengths.reduce((total, length) => total + length, 0);
    const bulbs = Math.min(66, Math.max(13, Math.round(perimeter / 7)));
    const gap = perimeter / bulbs;
    const twist = Math.max(.24, gap * .052);
    const cord = [[], []];
    const lights = [];
    const metersPerLng = 111195 * Math.cos(ring[0][1] * Math.PI / 180);
    const pattern = ["gold", "mint", "gold", "red", "gold"];
    let segment = 0;
    let passed = 0;
    const samples = bulbs * 16;
    for (let step = 0; step < samples; step++) {
      const along = perimeter * step / samples;
      while (along >= passed + lengths[segment] && segment < lengths.length - 1) passed += lengths[segment++];
      const start = ring[segment];
      const end = ring[segment + 1];
      const center = mixPoint(start, end, (along - passed) / lengths[segment]);
      const east = (end[0] - start[0]) * metersPerLng;
      const north = (end[1] - start[1]) * 111195;
      const normal = [-north / lengths[segment], east / lengths[segment]];
      const offset = Math.sin(step * Math.PI / 4) * twist;
      for (const [strand, points] of cord.entries()) {
        const side = strand === 0 ? 1 : -1;
        points.push([center[0] + side * offset * normal[0] / metersPerLng,
          center[1] + side * offset * normal[1] / 111195]);
      }
      if (step % 16 === 0) {
        const index = step / 16;
        const angle = Math.atan2(-normal[0], -normal[1]) * 180 / Math.PI;
        lights.push(point(center, {color: pattern[index % pattern.length], angle: angle + (index % 2) * 180}));
      }
    }
    for (const [strand, points] of cord.entries()) {
      lights.push({
        type: "Feature",
        properties: {strand},
        geometry: {type: "LineString", coordinates: [...points, points[0]]}
      });
    }
    return lights;
  }

  function addChurchLandmarks(map, churchIcon) {
    const container = map.getContainer();
    const resize = () => {
      const zoom = map.getZoom();
      // Keep the actual map coordinate fixed. Shrink the icons in the widest view.
      container.style.setProperty("--church-size", `${Math.min(28, 9 * 2 ** ((zoom - 10) * .65))}px`);
      container.classList.toggle("show-church-labels", zoom >= 13);
    };
    churches.forEach(church => {
      const marker = document.createElement("span");
      marker.className = "church-marker";
      marker.setAttribute("role", "img");
      marker.setAttribute("aria-label", `${church.name}, ${church.area}`);
      const glyph = document.createElement("span");
      glyph.className = "church-glyph";
      glyph.innerHTML = churchIcon;
      // A church symbol must not activate a crib cluster directly behind it.
      glyph.addEventListener("click", event => event.stopPropagation());
      const label = document.createElement("span");
      label.textContent = church.area;
      label.className = "church-label";
      marker.append(glyph, label);
      new maplibregl.Marker({element: marker, anchor: "center"})
        .setLngLat(church.coords)
        .addTo(map);
    });
    map.on("zoom", resize);
    resize();
  }

  function createMap(onSelect, onSelectLight, icons, onGesture) {
    const mapPanel = mapArea.parentElement;
    let map;
    let ready = false;
    let entries = [];
    let selected = null;
    let visited = new Set();
    let user = null;
    let markers = new Map();
    let markerZoom;
    let cribIndex;
    let userMarker;
    const markerVisibility = new IntersectionObserver(changes => {
      for (const {target, intersectionRatio} of changes) target.tabIndex = intersectionRatio >= 0.5 ? 0 : -1;
    }, {root: mapPanel, threshold: 0.5});
    let mapError = document.querySelector("#map-error");
    const showMapError = () => { mapError.hidden = false; };

    function bounds(coordinates) {
      return coordinates.reduce((box, coords) => box.extend(coords), new maplibregl.LngLatBounds());
    }

    function fit(coordinates, maxZoom = 16) {
      if (!map || !coordinates.length || !mapArea.clientWidth) return;
      if (coordinates.length === 1) return focus(coordinates[0], maxZoom);
      const clipped = Math.max(0, mapArea.clientHeight - mapPanel.clientHeight);
      const visible = mapArea.clientHeight - clipped;
      map.fitBounds(bounds(coordinates), {
        padding: {left: 44, right: 52, top: Math.min(62, visible * .24), bottom: clipped + Math.min(45, visible * .24)},
        maxZoom,
        duration: duration()
      });
    }

    function focus(coordinates, zoom = 16) {
      if (!map || !mapArea.clientWidth) return;
      const clipped = Math.max(0, mapArea.clientHeight - mapPanel.clientHeight);
      map.easeTo({center: coordinates, zoom, offset: [0, -clipped / 2], duration: duration()});
    }

    function splitCluster(feature, selectedKey) {
      const {cluster, cluster_id: id, point_count: count} = feature.properties;
      if (!cluster) return [feature];
      if (count > 4) return cribIndex.getChildren(id).flatMap(child => splitCluster(child, selectedKey));
      if (selectedKey) {
        const leaves = cribIndex.getLeaves(id, count);
        if (leaves.some(leaf => pointKey(leaf.geometry.coordinates) === selectedKey)) return leaves;
      }
      return [feature];
    }

    function renderMarkers() {
      if (!map || !mapArea.clientWidth || !mapArea.clientHeight) return;
      const next = new Map();
      markerZoom = Math.floor(map.getZoom());
      mapArea.classList.toggle("map-overview", markerZoom < 14);
      // Keep every pin in the trail mounted. MapLibre moves and clips them as the camera pans.
      const clusters = cribIndex.getClusters(cribExtent.flat(), markerZoom);
      const selectedKey = pointKey(entries.find(entry => entry.id === selected)?.coords);
      const visible = clusters.flatMap(feature => splitCluster(feature, selectedKey));
      for (const feature of visible) {
        const {cluster, cluster_id: clusterId, point_count: count, id, pinCount} = feature.properties;
        const key = cluster ? `cluster:${clusterId}` : `crib:${id}`;
        if (next.has(key)) continue;
        const coords = feature.geometry.coordinates;
        let marker = markers.get(key);
        if (!marker) {
          const button = document.createElement("button");
          button.className = cluster ? "marker cluster" : "marker";
          button.type = "button";
          button.tabIndex = -1;
          const face = document.createElement("span");
          face.className = "marker-face";
          face.setAttribute("aria-hidden", "true");
          button.append(face);
          button.addEventListener("click", event => {
            event.stopPropagation();
            if (!cluster) return onSelect(Number(id), "explore");
            focus(marker.getLngLat().toArray(), cribIndex.getClusterExpansionZoom(clusterId));
          });
          const atChurch = !cluster && churches.some(church => distance(church.coords, coords) < 5);
          marker = new maplibregl.Marker({element: button, offset: atChurch ? [33, 0] : [0, 0]})
            .setLngLat(coords)
            .addTo(map);
          markerVisibility.observe(button);
        }
        marker.setLngLat(coords);
        const button = marker.getElement();
        const face = button.firstElementChild;
        if (cluster) {
          face.textContent = count;
          button.setAttribute("aria-label", `Zoom to ${count} pins`);
        } else {
          const current = Boolean(selectedKey && pointKey(coords) === selectedKey);
          const stamped = visited.has(Number(id));
          button.classList.toggle("is-selected", current);
          button.classList.toggle("is-visited", stamped);
          button.setAttribute("aria-pressed", String(current));
          button.setAttribute("aria-label", `${feature.properties.name}${pinCount > 1 ? `, ${pinCount} listings here` : ""}${stamped ? ", visited" : ""}`);
          const symbol = "star";
          const faceKey = pinCount > 1 ? String(pinCount) : symbol;
          if (face.dataset.symbol !== faceKey) {
            if (pinCount > 1) face.textContent = pinCount;
            else face.innerHTML = icons[symbol];
            face.dataset.symbol = faceKey;
          }
        }
        next.set(key, marker);
      }
      for (const [key, marker] of markers) {
        if (next.has(key)) continue;
        markerVisibility.unobserve(marker.getElement());
        marker.remove();
      }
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

    function updateCribIndex() {
      const groups = new Map();
      for (const entry of entries) {
        if (!entry.coords) continue;
        const key = pointKey(entry.coords);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
      }
      cribIndex.load([...groups.values()].map(([entry, ...others]) => {
        return point(entry.coords, {id: entry.id, name: entry.name, pinCount: others.length + 1});
      }));
    }

    function installLayers() {
      const outlines = window.christmasLights.map(spot => ({id: spot.id, ring: roundLightOutline(spot.outline)}));
      const lightAreas = {
        type: "FeatureCollection",
        features: outlines.map(({id, ring}) => ({
          type: "Feature",
          properties: {id},
          geometry: {type: "Polygon", coordinates: [ring]}
        }))
      };
      map.addSource("christmas-lights", {type: "geojson", data: lightAreas});
      map.addSource("christmas-light-string", {
        type: "geojson",
        data: {type: "FeatureCollection", features: outlines.flatMap(({ring}) => makeLightString(ring))}
      });
      const beforeLabels = map.getStyle().layers.find(layer => layer.type === "symbol")?.id;
      // Keep the original area legible when its projected width is only a few pixels.
      map.addLayer({
        id: "christmas-lights-overview",
        type: "line",
        source: "christmas-lights",
        maxzoom: 16,
        layout: {"line-join": "round"},
        paint: {
          "line-color": "#65bf8a",
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 24, 12, 20, 14, 7, 16, 0],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 10, .59, 12, .54, 14, .42, 16, 0],
          "line-blur": ["interpolate", ["linear"], ["zoom"], 10, 1.1, 16, 0]
        }
      }, beforeLabels);
      map.addLayer({
        id: "christmas-lights-fill",
        type: "fill",
        source: "christmas-lights",
        paint: {
          "fill-color": "#65bf8a",
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 10, .52, 13, .42, 16, .24]
        }
      }, beforeLabels);
      map.addLayer({
        id: "christmas-lights-border",
        type: "line",
        source: "christmas-light-string",
        minzoom: 14.5,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: {"line-cap": "round", "line-join": "round"},
        paint: {"line-color": ["match", ["get", "strand"], 0, "#315e43", "#699669"], "line-width": 1.35}
      }, beforeLabels);
      for (const [name, color] of Object.entries(bulbColors)) {
        map.addImage(`christmas-bulb-${name}`, makeBulbImage(color), {pixelRatio: 3});
      }
      map.addLayer({
        id: "christmas-lights-bulbs",
        type: "symbol",
        source: "christmas-light-string",
        minzoom: 14.4,
        filter: ["==", ["geometry-type"], "Point"],
        layout: {
          "icon-image": ["concat", "christmas-bulb-", ["get", "color"]],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 14.4, .58, 17.2, .85, 18.6, 1],
          "icon-rotate": ["get", "angle"],
          "icon-anchor": "top",
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true
        }
      }, beforeLabels);
      map.on("click", event => {
        const [feature] = map.queryRenderedFeatures(event.point, {
          layers: ["christmas-lights-fill", "christmas-lights-overview"]
        });
        const spot = window.christmasLights.find(entry => entry.id === feature?.properties.id);
        if (spot) onSelectLight(spot);
        else onGesture();
      });
      ready = true;
    }

    try {
      cribIndex = new window.Supercluster({radius: 30, maxZoom: 12}).load([]);
      map = new maplibregl.Map({
        container: mapArea, style: window.cribMapStyle, bounds: startingBounds,
        fitBoundsOptions: {padding: 0},
        minZoom: 10, maxZoom: 19, dragRotate: false, pitchWithRotate: false,
        touchPitch: false, maxPitch: 0, renderWorldCopies: false,
        attributionControl: false
      });
      map.touchZoomRotate.disableRotation();
      const starlight = document.querySelector(".map-starlight");
      if (starlight) map.getCanvasContainer().append(starlight);
      // These DOM markers can appear while roads and optional detail tiles load.
      addChurchLandmarks(map, icons.church);
      map.once("style.load", installLayers);
      map.on("idle", () => {
        if (map.isSourceLoaded("openmaptiles") && map.queryRenderedFeatures({layers: ["water", "road_minor"]}).length) mapError.hidden = true;
      });
      map.on("zoom", () => {
        if (Math.floor(map.getZoom()) !== markerZoom) renderMarkers();
      });
      map.on("dragstart", onGesture);
      map.on("wheel", onGesture);
      map.on("zoomstart", event => {
        if (event.originalEvent) onGesture();
      });
      map.on("resize", renderMarkers);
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
        if (changed && cribIndex) updateCribIndex();
        renderMarkers();
      },
      resize() { map?.resize(); },
      reset(animate = true) { if (map && mapArea.clientWidth) map.fitBounds(startingBounds, {padding: 0, duration: animate ? duration() : 0}); },
      fit,
      focusCrib(coordinates, zoomIn = false) {
        if (!map || !mapArea.clientWidth) return;
        const zoom = map.getZoom();
        focus(coordinates, zoomIn ? Math.max(zoom, 15.5) : Math.min(zoom, 14.5));
      },
      showLocation(coords) { user = coords; showUser(); }
    };
  }

  function pointKey(coords) { return coords?.map(number => number.toFixed(6)).join(","); }
  window.trailMaps = {inTrailArea, distance, createMap, pointKey};
})();
