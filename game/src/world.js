// world.js — the Ember Isles: volcanic islands, mail rings, drop zones, home runway.
// World axes: x east, z north, y up. One unit is roughly one metre; HUD shows feet/knots.

export const SEA_Y = 0;

export const ISLANDS = [
  { name: "Pulau Rumah",   x: 0,     z: 0,     r: 520, h: 46,  kind: "home",    hue: 96 },
  { name: "Gunung Bara",   x: 1500,  z: 2600,  r: 900, h: 520, kind: "volcano", hue: 18 },
  { name: "Pulau Kelapa",  x: -1900, z: 2100,  r: 640, h: 90,  kind: "village", hue: 110 },
  { name: "Gunung Asap",   x: -3200, z: 4600,  r: 1050, h: 610, kind: "volcano", hue: 8 },
  { name: "Pulau Nelayan", x: 2900,  z: 5200,  r: 700, h: 110, kind: "village", hue: 122 },
  { name: "Batu Kembar",   x: 300,   z: 6400,  r: 560, h: 300, kind: "rocks",   hue: 40 },
  { name: "Pulau Pasar",   x: -1400, z: 7800,  r: 760, h: 130, kind: "village", hue: 104 },
  { name: "Gunung Senja",  x: 2400,  z: 9200,  r: 1150, h: 670, kind: "volcano", hue: 24 },
  { name: "Pulau Kecil",   x: -3600, z: 9800,  r: 460, h: 70,  kind: "village", hue: 116 },
  { name: "Tanjung Jauh",  x: 200,   z: 11800, r: 820, h: 180, kind: "rocks",   hue: 52 },
];

// Home runway on Pulau Rumah, heading north (000). Landing strip centre line x = 0.
export const RUNWAY = { x: 0, zNear: -260, zFar: 300, width: 46, y: 47, heading: 0 };

// Sortie 1: six dusk rings threading the volcanoes.
export const RINGS = [
  { x: 500,   z: 1500,  y: 300, r: 95 },
  { x: 1250,  z: 2850,  y: 470, r: 90 },
  { x: -500,  z: 3900,  y: 380, r: 95 },
  { x: -2350, z: 5100,  y: 560, r: 90 },
  { x: 900,   z: 6100,  y: 430, r: 95 },
  { x: 2300,  z: 7300,  y: 520, r: 100 },
];

// Sortie 2: parcel drop zones on lit village greens.
export const DROP_ZONES = [
  { island: "Pulau Kelapa",  x: -1900, z: 2100, r: 150 },
  { island: "Pulau Nelayan", x: 2900,  z: 5200, r: 150 },
  { island: "Pulau Pasar",   x: -1400, z: 7800, r: 160 },
];

export function islandHeightAt(x, z) {
  let top = SEA_Y;
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < isle.r) {
      const t = 1 - d / isle.r;
      const h = isle.h * Math.pow(t, isle.kind === "volcano" ? 1.35 : 0.8);
      if (h > top) top = h;
    }
  }
  return top;
}

export function nearestIsland(x, z) {
  let best = null, bestD = Infinity;
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < bestD) { bestD = d; best = isle; }
  }
  return { island: best, distance: bestD };
}

// Volcano thermals: rising warm air near each cone lifts the little mail plane.
export function thermalLiftAt(x, z, y) {
  let lift = 0;
  for (const isle of ISLANDS) {
    if (isle.kind !== "volcano") continue;
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < isle.r * 0.85 && y < isle.h + 420) {
      lift += 7.5 * (1 - d / (isle.r * 0.85));
    }
  }
  return lift;
}

// Deterministic pseudo random for scenery so every render of a scene matches.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
