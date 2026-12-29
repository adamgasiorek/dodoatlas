// Pure geo helpers — no data dependencies. Used by the app (culling markers
// behind the horizon, initials) and previously by the database build script
// (centroids, ring → GeoJSON conversion).

// `polys` can be either an array of rings (array-of-rings) or a single ring
// (e.g. EUR_EEL). We tell them apart by whether the first element is a
// [lon,lat] number pair (a ring) or an array of points (a list of rings).
export function asRings(polys) {
  return typeof polys[0][0] === "number" ? [polys] : polys;
}

// Close a ring (GeoJSON requires first === last).
export function closeRing(ring) {
  const r = ring.slice();
  const f = r[0], l = r[r.length - 1];
  if (f[0] !== l[0] || f[1] !== l[1]) r.push([f[0], f[1]]);
  return r;
}

// Rings → MultiPolygon geometry (each ring = a separate polygon).
// MapLibre triangulates in the lon/lat plane, so winding order does not
// matter — we do not reverse rings.
export function ringsToMultiPolygon(polys) {
  return {
    type: "MultiPolygon",
    coordinates: asRings(polys).map((ring) => [closeRing(ring)]),
  };
}

// Spherical centroid (mean of the vertices' unit vectors) — stable for
// ranges spread across many longitudes (the Arctic, oceans).
export function centroidOf(polys) {
  let x = 0, y = 0, z = 0, n = 0;
  for (const ring of asRings(polys)) {
    for (const [lon, lat] of ring) {
      const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
      x += Math.cos(la) * Math.cos(lo);
      y += Math.cos(la) * Math.sin(lo);
      z += Math.sin(la);
      n++;
    }
  }
  if (!n) return [0, 0];
  x /= n; y /= n; z /= n;
  const h = Math.hypot(x, y);
  if (h < 1e-6 && Math.abs(z) < 1e-6) return asRings(polys)[0][0];
  const lat = (Math.atan2(z, h) * 180) / Math.PI;
  const lon = (Math.atan2(y, x) * 180) / Math.PI;
  return [lon, lat];
}

// Angular distance (radians) between two [lon,lat] points — for culling
// markers behind the globe's horizon.
export function geoDistance(a, b) {
  const toR = Math.PI / 180;
  const la1 = a[1] * toR, la2 = b[1] * toR, dLon = (b[0] - a[0]) * toR;
  const d = Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(dLon);
  return Math.acos(Math.max(-1, Math.min(1, d)));
}

export function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase();
}
