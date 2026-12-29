CREATE TABLE "groups" (
  id      TEXT PRIMARY KEY,
  name_pl TEXT NOT NULL,
  name_en TEXT NOT NULL,
  sort    INTEGER NOT NULL
);

-- IUCN statuses
CREATE TABLE statuses (
  code    TEXT PRIMARY KEY,
  name_pl TEXT NOT NULL,
  name_en TEXT NOT NULL,
  sort    INTEGER NOT NULL
);

CREATE TABLE species (
  id        TEXT PRIMARY KEY,
  group_id  TEXT NOT NULL REFERENCES "groups"(id),
  iucn_code TEXT NOT NULL REFERENCES statuses(code),
  sci_name  TEXT NOT NULL,
  name_pl   TEXT NOT NULL,
  name_en   TEXT NOT NULL,
  desc_pl   TEXT NOT NULL,
  desc_en   TEXT NOT NULL,
  centroid  TEXT NOT NULL CHECK (json_valid(centroid)), -- [lon, lat]
  photo_url TEXT -- NULL = /photos/<id>.jpg
);

-- Separate from species so the species list stays light.
CREATE TABLE ranges (
  id      TEXT PRIMARY KEY REFERENCES species(id) ON DELETE CASCADE,
  feature TEXT NOT NULL CHECK (json_valid(feature)) -- GeoJSON Feature
);
