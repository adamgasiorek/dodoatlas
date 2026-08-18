// Import CSS files here for hot module reloading to work.

// Arkusz MapLibre MUSI być załadowany globalnie, a nie w islandzie.
// Bez niego mapa się rysuje, ale kontrolki (zoom, atrybucja, skala) tracą
// pozycjonowanie — stają się `position: static` i wypadają POD kanwę,
// nachodząc na treść pod mapą. Objaw jest mylący, bo sama mapa działa.
import "maplibre-gl/dist/maplibre-gl.css";

import "./assets/styles.css";
