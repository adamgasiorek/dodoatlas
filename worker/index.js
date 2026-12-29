// Atlas API over D1. Reading is public; /admin and /api/admin/* need the admin password.
// Everything else is served as static files.
const TEXT_FIELDS = ["sci_name", "name_pl", "name_en", "desc_pl", "desc_en", "group_id", "iucn_code"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (/^\/(api\/)?admin/.test(pathname)) {
      // Basic auth sends the password with every request, so never accept it over plain HTTP.
      if (url.protocol === "http:" && url.hostname !== "localhost") {
        url.protocol = "https:";
        return Response.redirect(url, 308);
      }
      const denied = await checkPassword(request, env);
      if (denied) return denied;
      const id = pathname.match(/^\/api\/admin\/species\/([\w-]+)$/)?.[1];
      if (id && request.method === "PUT") return updateSpecies(id, request, env);
      if (pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });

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

// Returns an error response, or undefined when the login is correct.
// shortcut: no limit on login attempts, hence the 16-character minimum; add one if more people get access.
async function checkPassword(request, env) {
  if ((env.ADMIN_PASSWORD ?? "").length < 16) {
    return new Response("Admin is off: set the ADMIN_PASSWORD secret (at least 16 characters).", { status: 503 });
  }
  const login = new TextEncoder().encode(`admin:${env.ADMIN_PASSWORD}`);
  const expected = await sha256(`Basic ${btoa(String.fromCharCode(...login))}`);
  // Comparing hashes keeps response timing from revealing how much of the password matched.
  if ((await sha256(request.headers.get("Authorization") ?? "")) === expected) return;
  return new Response("Wrong login or password", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Dodo Atlas", charset="UTF-8"' },
  });
}

async function sha256(text) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return String(new Uint8Array(hash));
}

async function updateSpecies(id, request, env) {
  const body = await request.json().catch(() => null);
  const bad = (message) => new Response(message, { status: 400 });

  const values = TEXT_FIELDS.map((f) => (typeof body?.[f] === "string" ? body[f].trim() : ""));
  const wrong = TEXT_FIELDS.filter((_, i) => !values[i] || values[i].length > 2000);
  if (wrong.length) return bad(`Empty or too long: ${wrong.join(", ")}`);

  const photo = body.photo_url || null; // empty = the default /photos/<id>.jpg
  if (photo && !(URL.canParse(photo) && new URL(photo).protocol === "https:")) {
    return bad("photo_url must be an https:// address");
  }

  try {
    const saved = await env.DB.prepare(
      `UPDATE species SET ${TEXT_FIELDS.map((f) => `${f} = ?`).join(", ")}, photo_url = ? WHERE id = ? RETURNING *`,
    )
      .bind(...values, photo, id)
      .first();
    return saved ? Response.json(saved) : new Response("Not found", { status: 404 });
  } catch (e) {
    if (String(e).includes("FOREIGN KEY")) return bad("Unknown group_id or iucn_code");
    throw e;
  }
}
