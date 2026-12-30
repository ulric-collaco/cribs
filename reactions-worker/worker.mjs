// Public stop IDs from data.js. Keep this allowlist aligned with the map.
const stops = new Set([
  ...[2, 3, 7, 9, 12, 15, 16, 17, 19, 20, 21, 22, 24, 25, 27, 28, 29, 30,
    32, 33, 35, 37, 39, 40, 41, 43, 46, 47, 48, 49, 50, 51, 52].map(id => `crib-${id}`),
  "lights-holi-rangao", "lights-chauriwadi-atodiwadi", "lights-digha-cross", "lights-sagarshet-wadi"
]);
const countsQuery = "SELECT likes, loves FROM totals WHERE stop = ?";
const emptyCounts = {likes: 0, loves: 0};
const cacheAge = 300;

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin");
    const allowed = origin === env.SITE_ORIGIN || Boolean(env.TEST_ORIGIN && origin === env.TEST_ORIGIN);
    const read = request.method === "GET";
    const url = new URL(request.url);
    const stop = url.pathname.slice("/reactions/".length);
    const headers = {
      "Cache-Control": "no-store",
      "Vary": "Origin",
      "Access-Control-Expose-Headers": "X-D1-Rows-Read, X-D1-Rows-Written, X-Reaction-Cache"
    };
    if (allowed) headers["Access-Control-Allow-Origin"] = origin;
    const reply = (data, status = 200, results = [], cache = "none") => {
      const reads = results.reduce((sum, result) => sum + (result.meta.rows_read ?? 0), 0);
      const writes = results.reduce((sum, result) => sum + (result.meta.rows_written ?? 0), 0);
      return Response.json(data, {status, headers: {
        ...headers,
        "X-D1-Rows-Read": String(reads),
        "X-D1-Rows-Written": String(writes),
        "X-Reaction-Cache": cache
      }});
    };
    if (!url.pathname.startsWith("/reactions/") || !stops.has(stop)) return reply({error: "Unknown stop"}, 404);
    if (!read && request.method !== "POST") return reply({error: "Method not allowed"}, 405);
    if ((origin || !read) && !allowed) return reply({error: "Origin not allowed"}, 403);

    // Ignore query parameters and headers so they cannot create extra cache keys.
    const cacheKey = new Request(new URL(url.pathname, url.origin));
    const cache = caches.default;
    const cacheCounts = counts => cache.put(cacheKey, Response.json(counts, {
      headers: {"Cache-Control": `public, max-age=${cacheAge}`}
    })).catch(error => console.warn("Reaction cache write failed", error));
    const totals = env.DB.prepare(countsQuery).bind(stop);
    try {
      if (read) {
        const hit = await cache.match(cacheKey);
        if (hit) return reply(await hit.json(), 200, [], "hit");
        const result = await totals.all();
        const counts = result.results[0] ?? emptyCounts;
        ctx.waitUntil(cacheCounts(counts));
        return reply(counts, 200, [result], "miss");
      }

      const length = Number(request.headers.get("Content-Length"));
      if (!Number.isInteger(length) || length < 1 || length > 96) return reply({error: "Invalid vote body"}, 400);
      const {voter, choice} = await request.json().catch(() => ({})) ?? {};
      if (typeof voter !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(voter) ||
          ![0, 1, 2].includes(choice)) return reply({error: "Invalid vote"}, 400);
      const key = request.headers.get("CF-Connecting-IP") ?? voter;
      if (!(await env.VOTE_LIMIT.limit({key})).success) return reply({error: "Try again shortly"}, 429);
      const results = await env.DB.batch([
        env.DB.prepare(`
          INSERT INTO votes (stop, voter, choice)
          SELECT ?1, ?2, ?3 WHERE ?3 <> 0 OR EXISTS (
            SELECT 1 FROM votes WHERE stop = ?1 AND voter = ?2
          )
          ON CONFLICT(stop, voter) DO UPDATE SET choice = excluded.choice
          WHERE votes.choice <> excluded.choice
        `).bind(stop, voter, choice),
        totals
      ]);
      const counts = results[1].results[0] ?? emptyCounts;
      // Let cached public totals expire naturally. The voter gets fresh totals
      // immediately, and a popular stop still needs only one read per cache window.
      return reply({...counts, choice}, 200, results);
    } catch (error) {
      if (String(error).includes("changes_today <= 500")) return reply({error: "Voting limit reached for today"}, 429);
      console.error("Reaction storage error", error);
      return reply({error: "Reactions are unavailable right now"}, 503);
    }
  }
};
