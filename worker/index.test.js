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

test("unknown paths and writes are refused", async () => {
  assert.equal((await call("/api/ranges/nope")).status, 404);
  assert.equal((await call("/api/nope")).status, 404);
  assert.equal((await call("/api/atlas", { method: "POST" })).status, 405);
});
