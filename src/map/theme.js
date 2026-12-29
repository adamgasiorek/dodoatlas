// Dodo Atlas theme (port of DEFAULT_THEME from the Claude Design project).
// Group/status colors are used both in the UI and on the map layers.
export const THEME = {
  id: 'cieply', density: 'comfy',
  bg: 'radial-gradient(120% 120% at 70% 12%, #1d4d89 0%, #123a6b 46%, #0c2748 100%)',
  starOpacity: 0.9,
  panelBg: 'rgba(247,242,233,0.99)', panelBorder: 'rgba(70,60,45,0.14)', headBg: 'rgba(242,235,224,0.98)', panelShadow: '2px 0 34px rgba(0,12,30,0.28)',
  text: '#2c2b25', muted: '#7c7566', faint: '#a89f8d', brandColor: '#241f16',
  rowActiveBg: 'rgba(46,158,106,0.15)', rowHoverBg: 'rgba(70,60,45,0.06)',
  accent: '#2e9e6a', accentText: '#ffffff', accentSoftBg: 'rgba(46,158,106,0.14)', accentBorder: 'rgba(46,158,106,0.42)',
  chipBg: 'rgba(70,60,45,0.055)', chipBorder: 'rgba(70,60,45,0.15)', chipHoverBg: 'rgba(70,60,45,0.1)',
  inputBg: '#fffdf7', inputBorder: 'rgba(70,60,45,0.18)', inputText: '#2c2b25',
  cardBg: 'rgba(249,244,235,0.98)', cardBorder: 'rgba(70,60,45,0.16)', cardShadow: '0 22px 56px rgba(0,18,40,0.4)',
  logoBg: 'linear-gradient(135deg,#39b37f,#2e9e6a)', logoColor: '#ffffff',
  fontHead: "'Baloo 2', system-ui, cursive", fontBody: "'Nunito Sans', system-ui, sans-serif", fontMono: "'Nunito Sans', system-ui, sans-serif",
  radius: 15, radiusSm: 11,
  ocean: '#1f6fb2', oceanTop: '#3a8fd0', land: '#5cb06a', coast: 'rgba(20,60,30,0.4)', ice: '#f2ece0', desert: '#e2c072',
  graticule: 'rgba(255,255,255,0.14)', atmosphere: '#7fd4ff', border: 'rgba(255,255,255,0.5)', borderOpacity: 0.5, label: '#123322', labelHalo: 'rgba(255,255,255,0.85)',
  group: { mammals: '#ef8f2c', birds: '#2eaecf', reptiles: '#43ad5b', amphibians: '#9169cf', fish: '#e85f7c' },
  status: { EX: '#8a8f9c', CR: '#e0463a', EN: '#ef7e2c', VU: '#e6b52f', NT: '#93bd3f', LC: '#3aab68' },
};

// Dense, brighter star field — a 300×300 px tile (backgroundSize in st.stars),
// dots at varied positions/sizes/brightness so it does not look like a grid.
export const STARS = [
  ["24px", "40px", "1.6px", "#fff"],
  ["90px", "22px", "1.3px", "rgba(255,255,255,0.9)"],
  ["150px", "70px", "1.1px", "rgba(210,225,255,0.85)"],
  ["210px", "35px", "1.8px", "#fff"],
  ["265px", "60px", "1.2px", "rgba(255,255,255,0.85)"],
  ["40px", "110px", "1.1px", "rgba(255,255,255,0.75)"],
  ["120px", "132px", "1.6px", "#fff"],
  ["190px", "115px", "1.1px", "rgba(200,220,255,0.8)"],
  ["255px", "140px", "1.3px", "rgba(255,255,255,0.9)"],
  ["18px", "175px", "1.4px", "#fff"],
  ["75px", "205px", "1.1px", "rgba(255,255,255,0.75)"],
  ["140px", "188px", "1.2px", "rgba(220,230,255,0.85)"],
  ["205px", "208px", "1.7px", "#fff"],
  ["276px", "192px", "1.1px", "rgba(255,255,255,0.75)"],
  ["50px", "258px", "1.3px", "rgba(255,255,255,0.9)"],
  ["110px", "278px", "1.5px", "#fff"],
  ["170px", "250px", "1.1px", "rgba(210,225,255,0.8)"],
  ["235px", "272px", "1.2px", "rgba(255,255,255,0.85)"],
  ["292px", "246px", "1.1px", "rgba(255,255,255,0.75)"],
  ["160px", "18px", "1.0px", "rgba(255,255,255,0.7)"],
  ["8px", "78px", "1.0px", "rgba(255,255,255,0.7)"],
  ["232px", "95px", "1.0px", "rgba(255,255,255,0.7)"],
]
  .map(([x, y, r, c]) => `radial-gradient(${r} ${r} at ${x} ${y}, ${c}, transparent 62%)`)
  .join(", ");

// Subtle "nebula" glows — non-repeating, placed under the stars (in st.app).
export const NEBULA =
  "radial-gradient(1200px 820px at 78% 12%, rgba(90,150,235,0.20), transparent 60%), " +
  "radial-gradient(1000px 760px at 12% 82%, rgba(120,95,205,0.16), transparent 62%)";

// Text color (dark/light) with good contrast on the given hex background.
export function textOn(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.62 ? '#241f16' : '#ffffff';
}

// hex + alpha → rgba().
export function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
