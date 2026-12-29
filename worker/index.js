// Read-only atlas API over D1. Everything outside /api/* is served as static files.
export default {
  async fetch(request, env) {
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
    const { pathname } = new URL(request.url);

    if (pathname === "/api/atlas") {
      const [species, groups, statuses] = await env.DB.batch([
        env.DB.prepare("SELECT * FROM species ORDER BY id"),
        env.DB.prepare('SELECT * FROM "groups" ORDER BY sort'),
        env.DB.prepare("SELECT * FROM statuses ORDER BY sort"),
      ]);
      return Response.json({
        species: species.results.map((s) => ({ ...s, centroid: JSON.parse(s.centroid) })),
        groups: groups.results,
        statuses: statuses.results,
      });
    }

    const id = pathname.match(/^\/api\/ranges\/([\w-]+)$/)?.[1];
    const feature =
      id && (await env.DB.prepare("SELECT feature FROM ranges WHERE id = ?").bind(id).first("feature"));
    if (!feature) return new Response("Not found", { status: 404 });
    return new Response(feature, { headers: { "Content-Type": "application/json" } });
  },
};
