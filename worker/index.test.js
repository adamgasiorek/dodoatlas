// Runs against the local D1 database (npm test applies the migrations first).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { getPlatformProxy } from "wrangler";
import worker from "./index.js";

const { env, dispose } = await getPlatformProxy();
after(dispose);
const call = (path, init) => worker.fetch(new Request(`http://x${path}`, init), env);

test("every species has a group, a status and a range", async () => {
  const { species, groups, statuses } = await (await call("/api/atlas")).json();
  assert.ok(species.length > 0);
  for (const s of species) {
    assert.ok(groups.some((g) => g.id === s.group_id), s.id);
    assert.ok(statuses.some((t) => t.code === s.iucn_code), s.id);
    assert.equal(s.centroid.length, 2, s.id);
    assert.equal((await (await call(`/api/ranges/${s.id}`)).json()).type, "Feature", s.id);
  }
});

test("no two species share the same range", async () => {
  const { results } = await env.DB.prepare("SELECT json_extract(feature, '$.geometry') AS g FROM ranges").all();
  assert.equal(new Set(results.map((r) => r.g)).size, results.length);
});

test("unknown paths and writes are refused", async () => {
  assert.equal((await call("/api/ranges/nope")).status, 404);
  assert.equal((await call("/api/nope")).status, 404);
  assert.equal((await call("/api/atlas", { method: "POST" })).status, 405);
});

const PASSWORD = "test-password-żółw";
const LOGIN = `Basic ${Buffer.from(`admin:${PASSWORD}`).toString("base64")}`;
const admin = (path, { origin = "http://localhost", password = PASSWORD, ...init } = {}) =>
  worker.fetch(new Request(origin + path, init), {
    ...env,
    ADMIN_PASSWORD: password,
    ASSETS: { fetch: () => new Response("panel") },
  });
const put = (id, body, headers = { Authorization: LOGIN }) =>
  admin(`/api/admin/species/${id}`, { method: "PUT", headers, body: JSON.stringify(body) });
const tiger = async () => (await (await call("/api/atlas")).json()).species.find((s) => s.id === "tiger");

test("admin needs the right password, over https", async () => {
  const wrong = { Authorization: `Basic ${btoa("admin:wrong")}` };
  for (const path of ["/admin", "/admin.html", "/admin/", "/api/admin/species/tiger"]) {
    assert.equal((await admin(path)).status, 401, path);
    assert.equal((await admin(path, { headers: wrong })).status, 401, path);
    for (const password of [undefined, "", "short"]) {
      const headers = { Authorization: `Basic ${btoa(`admin:${password ?? ""}`)}` };
      const response = await worker.fetch(new Request(`http://localhost${path}`, { headers }), { ...env, ADMIN_PASSWORD: password });
      assert.equal(response.status, 503, `${path} ${password}`);
    }
  }
  const plain = await admin("/admin", { origin: "http://dodoatlas.com", headers: { Authorization: LOGIN } });
  assert.equal(plain.headers.get("Location"), "https://dodoatlas.com/admin");
  assert.equal(await (await admin("/admin", { headers: { Authorization: LOGIN } })).text(), "panel");
});

test("editing a species saves only valid data", async () => {
  const before = await tiger();
  try {
    assert.equal((await put("tiger", { ...before, name_pl: "X" }, {})).status, 401);
    assert.equal((await put("tiger", { ...before, name_pl: "  " })).status, 400);
    assert.equal((await put("tiger", { ...before, desc_pl: "x".repeat(2001) })).status, 400);
    assert.equal((await put("tiger", { ...before, group_id: "nope" })).status, 400);
    assert.equal((await put("tiger", { ...before, photo_url: "javascript:alert(1)" })).status, 400);
    assert.equal((await put("tiger", null)).status, 400);
    assert.equal((await put("nope", before)).status, 404);
    assert.deepEqual(await tiger(), before);

    const edit = { ...before, name_pl: "Tygrys 'test'", photo_url: "https://example.com/t.jpg" };
    assert.equal((await put("tiger", { ...edit, centroid: [0, 0] })).status, 200);
    assert.deepEqual(await tiger(), edit); // the centroid is not editable
  } finally {
    await put("tiger", before);
  }
  assert.deepEqual(await tiger(), before);
});
