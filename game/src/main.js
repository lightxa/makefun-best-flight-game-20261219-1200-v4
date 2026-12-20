// main.js — Senja Pos Kepulauan Api: three dusk mail sorties over volcanic islands.
// Sortie 1 threads lantern rings, sortie 2 drops parcels on village greens,
// sortie 3 lands home on the lit strip before the fuel and light run out.
import { RINGS, DROP_ZONES, RUNWAY, islandHeightAt } from "./world.js";
import { newPlane, stepFlight, headingDeg, speedKt, clamp } from "./flight.js";
import { drawScene, drawOverlay } from "./render.js";
import { startAudio, engineSound, ringChime, parcelThud, warningBeep, fanfare, toggleMute } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const keys = new Set();
let mouse = null, mouseAt = -99;

const state = {
  phase: "menu", // menu | fly | paused | done
  sortie: 1,
  plane: newPlane(0, 330, -950, 10),
  rings: RINGS.map(r => ({ ...r, done: false })),
  ringIndex: 0,
  zones: DROP_ZONES.map(z => ({ ...z, done: false })),
  zoneIndex: 0,
  parcels: [],
  parcelCooldown: 0,
  score: 0,
  elapsed: 0,
  time: 0,
  banner: null,
  bannerUntil: 0,
  message: "",
  endTitle: "",
  endLines: [],
};

Object.defineProperties(state, {
  missionTitle: { get() {
    return ["Rute Cincin Senja", "Antar Paket Desa", "Pendaratan Terakhir"][state.sortie - 1];
  } },
  missionText: { get() {
    if (state.sortie === 1) return `Fly through ring ${Math.min(state.ringIndex + 1, 6)} of 6 over the volcanoes`;
    if (state.sortie === 2) return "SPACE drops parcels on village greens";
    return "Land northbound, slow and gentle";
  } },
  goalTotal: { get() { return state.sortie === 1 ? 6 : state.sortie === 2 ? 3 : 1; } },
  goalDone: { get() {
    if (state.sortie === 1) return state.rings.filter(r => r.done).length;
    if (state.sortie === 2) return state.zones.filter(z => z.done).length;
    return state.phase === "done" ? 1 : 0;
  } },
  target: { get() {
    if (state.sortie === 1) {
      const ring = state.rings[state.ringIndex];
      return ring ? { x: ring.x, z: ring.z, label: `RING ${state.ringIndex + 1}` } : null;
    }
    if (state.sortie === 2) {
      const zone = state.zones.find(z => !z.done);
      return zone ? { x: zone.x, z: zone.z, label: zone.island.toUpperCase() } : null;
    }
    return { x: RUNWAY.x, z: 20, label: "LANDASAN RUMAH" };
  } },
});

function showBanner(title, text, seconds = 3.2) {
  state.banner = { title, text };
  state.bannerUntil = state.time + seconds;
}

function startSortie(n) {
  state.sortie = n;
  state.parcels = [];
  state.phase = "fly";
  if (n === 1) {
    state.rings = RINGS.map(r => ({ ...r, done: false }));
    state.ringIndex = 0;
    state.plane = newPlane(0, 330, -950, 10);
    showBanner("SORTIE 1 — RUTE CINCIN SENJA", "Thread the six lantern rings. Ride volcano thermals for free lift.");
  } else if (n === 2) {
    state.zones = DROP_ZONES.map(z => ({ ...z, done: false }));
    state.zoneIndex = 0;
    const hull = Math.min(100, state.plane.hull + 30);
    state.plane = newPlane(-500, 380, 500, 318);
    state.plane.hull = hull;
    showBanner("SORTIE 2 — ANTAR PAKET DESA", "Slow down, line up, press SPACE. Parcels drift with the west wind.");
  } else {
    const hull = Math.min(100, state.plane.hull + 30);
    state.plane = newPlane(950, 400, -2700, 338);
    state.plane.hull = hull;
    showBanner("SORTIE 3 — PENDARATAN TERAKHIR", "Come in northbound over the water. Under 95 kt, gentle sink.");
  }
}

function finishGame(won, reason) {
  state.phase = "done";
  const fuelBonus = won ? Math.round(state.plane.fuel) * 4 : 0;
  const hullBonus = won ? Math.round(state.plane.hull) * 3 : 0;
  state.score += fuelBonus + hullBonus;
  const grade = !won ? "—" : state.score >= 3400 ? "S" : state.score >= 2800 ? "A" :
                state.score >= 2200 ? "B" : "C";
  state.endTitle = won ? "SEMUA POS TERKIRIM!" : "SORTIE BERAKHIR";
  state.endLines = [
    reason,
    "",
    `Score ${state.score}   ·   Fuel bonus ${fuelBonus}   ·   Hull bonus ${hullBonus}`,
    `Time ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, "0")}` +
      `   ·   Hull ${Math.round(state.plane.hull)}%   ·   Fuel ${Math.round(state.plane.fuel)}%`,
    won ? `Pilot grade: ${grade} — the islands sleep with their letters home.` :
          "The mail sacks are fished out at dawn. Try the route again.",
  ];
  if (won) fanfare();
}

function readInput() {
  let pitch = 0, roll = 0, throttleDelta = 0;
  if (keys.has("ArrowUp")) pitch += 1;
  if (keys.has("ArrowDown")) pitch -= 1;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) roll -= 1;
  if (keys.has("ArrowRight") || keys.has("KeyD")) roll += 1;
  if (keys.has("KeyW")) throttleDelta += 1;
  if (keys.has("KeyS")) throttleDelta -= 1;
  if (pitch === 0 && roll === 0 && mouse && state.time - mouseAt < 6) {
    roll = clamp((mouse.x - 640) / 320, -1, 1);
    pitch = clamp((400 - mouse.y) / 280, -1, 1);
  }
  return { pitch, roll, throttleDelta };
}

function dropParcel() {
  if (state.sortie !== 2 || state.parcelCooldown > 0) return;
  const p = state.plane;
  state.parcels.push({
    x: p.x, y: p.y - 6, z: p.z,
    vx: Math.sin(p.heading) * p.speed * 0.82,
    vy: p.climb - 2,
    vz: Math.cos(p.heading) * p.speed * 0.82,
    spin: 0,
  });
  state.parcelCooldown = 1.6;
}

function stepParcels(dt) {
  for (const parcel of state.parcels) {
    parcel.vy = Math.max(-11, parcel.vy - 16 * dt); // parachute opens, sink caps
    parcel.vx += (-3.2 - parcel.vx) * dt * 0.55;    // west wind takes it
    parcel.vz += (0 - parcel.vz) * dt * 0.55;
    parcel.x += parcel.vx * dt;
    parcel.y += parcel.vy * dt;
    parcel.z += parcel.vz * dt;
    parcel.spin = Math.sin(state.time * 2.4 + parcel.x * 0.01) * 0.35;
    const ground = Math.max(0, islandHeightAt(parcel.x, parcel.z));
    if (parcel.y <= ground + 3) {
      parcel.landed = true;
      parcelThud();
      const zone = state.zones.find(z => !z.done &&
        Math.hypot(parcel.x - z.x, parcel.z - z.z) < z.r);
      if (zone) {
        zone.done = true;
        const off = Math.hypot(parcel.x - zone.x, parcel.z - zone.z);
        const gained = 400 + Math.round(200 * (1 - off / zone.r));
        state.score += gained;
        showBanner(`PAKET SAMPAI — ${zone.island.toUpperCase()}`, `+${gained} · the village lanterns blink thanks.`);
        ringChime();
        if (state.zones.every(z => z.done)) {
          setTimeout(() => startSortie(3), 2600);
          showBanner("SEMUA PAKET TERKIRIM", "Head home. The strip lights are on for you.", 2.6);
        }
      } else {
        showBanner("PAKET MELESET", "It splashed down short of the green. Lead the wind less, drop later.", 2.4);
      }
    }
  }
  state.parcels = state.parcels.filter(p => !p.landed);
}

function checkRingPass() {
  if (state.sortie !== 1) return;
  const ring = state.rings[state.ringIndex];
  if (!ring) return;
  const p = state.plane;
  const d = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  if (d < ring.r * 0.92) {
    ring.done = true;
    state.ringIndex++;
    state.score += 300;
    ringChime();
    if (state.ringIndex >= state.rings.length) {
      showBanner("RUTE CINCIN SELESAI", "Six for six. Parcels are loaded for the villages.", 2.6);
      setTimeout(() => startSortie(2), 2600);
    } else {
      showBanner(`CINCIN ${state.ringIndex} LEWAT`, `+300 · next ring over the ${state.ringIndex % 2 ? "volcano shoulder" : "open sea"}.`, 2.0);
    }
  }
}

function handleGround(contact) {
  const p = state.plane;
  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + 6 &&
                   p.z > RUNWAY.zNear && p.z < RUNWAY.zFar;
  const hdg = headingDeg(p);
  const aligned = hdg < 28 || hdg > 332;
  if (state.sortie === 3 && contact === "terrain" && onRunway && aligned &&
      speedKt(p) < 98 && p.climb > -10) {
    state.score += 800;
    finishGame(true, "Touchdown on the home strip as the last light fades. +800");
    return;
  }
  const violence = Math.abs(p.climb) + Math.max(0, speedKt(p) - 80) * 0.35;
  const damage = contact === "sea" ? 16 + violence : 26 + violence * 1.6;
  p.hull -= damage;
  p.climb = 11;
  p.y += 26;
  p.speed = Math.max(34, p.speed * 0.72);
  if (p.hull <= 0) {
    finishGame(false, contact === "sea" ? "She ditched hard and the floats gave way." :
                                           "The island shoulder caught a float. Hull gone.");
  } else {
    showBanner(contact === "sea" ? "SPLASH! FLOATS HOLD" : "HARD KNOCK ON THE SLOPE",
               `Hull ${Math.round(p.hull)}% · climb away and settle her down.`, 2.6);
    warningBeep();
  }
}

let last = performance.now(), beepAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shotMode) { drawScene(ctx, state); return; }
  state.time += dt;
  if (state.banner && state.time > state.bannerUntil) state.banner = null;

  if (state.phase === "fly") {
    state.elapsed += dt;
    state.parcelCooldown = Math.max(0, state.parcelCooldown - dt);
    const contact = stepFlight(state.plane, readInput(), dt, state.time);
    if (contact) handleGround(contact);
    checkRingPass();
    stepParcels(dt);
    if (state.plane.stalled && state.time - beepAt > 0.9) { warningBeep(); beepAt = state.time; }
    if (state.plane.fuel <= 0 && state.plane.y < 30 && speedKt(state.plane) < 45) {
      finishGame(false, "Out of fuel and out of sky over the dark water.");
    }
  }
  engineSound(state.plane.throttle, state.plane.speed, state.phase === "fly");
  drawScene(ctx, state);
  if (state.phase === "menu") {
    drawOverlay(ctx, "SENJA POS KEPULAUAN API", [
      "Dusk mail over the Ember Isles — one little seaplane, three sorties.",
      "Thread lantern rings over volcanoes, drop parcels on village greens,",
      "then land home on the lit strip before fuel and light run out.",
      "",
      "Bank and pitch: arrow keys or A D · Throttle W S · Mouse steers",
      "SPACE drops a parcel · P pause · M mute · Ride thermals, mind the stall",
    ], "Press ENTER or click to take off");
  } else if (state.phase === "paused") {
    drawOverlay(ctx, "PAUSED", ["The mail waits, the sun holds still."], "Press P to fly on");
  } else if (state.phase === "done") {
    drawOverlay(ctx, state.endTitle, state.endLines, "Press ENTER to fly the route again");
  }
}

// Screenshot presets: ?shot=1..4 freezes a representative moment of real play.
const shotMode = new URLSearchParams(location.search).get("shot");
function applyShot(n) {
  state.phase = "fly";
  state.time = 12.5;
  state.elapsed = 96 + n * 47;
  if (n === 1) {
    state.sortie = 1; state.score = 300;
    state.rings[0].done = true; state.ringIndex = 1;
    state.plane = newPlane(640, 462, 1380, 24);
    state.plane.bank = 0.34; state.plane.pitch = 0.18;
  } else if (n === 2) {
    state.sortie = 2; state.score = 1250;
    state.plane = newPlane(-2180, 345, 560, 9);
    state.plane.bank = -0.16; state.plane.pitch = -0.08; state.plane.throttle = 0.52;
    state.parcels = [{ x: -1885, y: 212, z: 1380, vx: 0, vy: -10, vz: 20, spin: 0.2 }];
  } else if (n === 3) {
    state.sortie = 3; state.score = 2680;
    state.plane = newPlane(-30, 152, -1080, 3);
    state.plane.bank = 0.07; state.plane.pitch = -0.22; state.plane.throttle = 0.44;
    state.plane.speed = 41; state.plane.fuel = 31;
  } else {
    state.sortie = 1; state.score = 1500;
    state.rings.forEach((r, i) => { r.done = i < 5; });
    state.ringIndex = 5;
    state.plane = newPlane(1620, 520, 6050, 38);
    state.plane.bank = 0.62; state.plane.pitch = 0.24; state.plane.throttle = 0.88;
  }
}
if (shotMode) applyShot(Number(shotMode) || 1);

function beginOrRestart() {
  startAudio();
  if (state.phase === "menu" || state.phase === "done") {
    state.score = 0; state.elapsed = 0;
    startSortie(1);
  }
}

addEventListener("keydown", e => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  startAudio();
  if (e.code === "Enter") beginOrRestart();
  if (e.code === "Space" && state.phase === "fly") dropParcel();
  if (e.code === "KeyP" && (state.phase === "fly" || state.phase === "paused")) {
    state.phase = state.phase === "fly" ? "paused" : "fly";
  }
  if (e.code === "KeyM") toggleMute();
});
addEventListener("keyup", e => keys.delete(e.code));
canvas.addEventListener("pointermove", e => {
  const rect = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - rect.left) * 1280 / rect.width,
            y: (e.clientY - rect.top) * 720 / rect.height };
  mouseAt = state.time;
});
canvas.addEventListener("pointerdown", () => { beginOrRestart(); });
canvas.addEventListener("wheel", e => {
  e.preventDefault();
  state.plane.throttle = clamp(state.plane.throttle - Math.sign(e.deltaY) * 0.06, 0, 1);
}, { passive: false });

function fitCanvas() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
addEventListener("resize", fitCanvas);
fitCanvas();
requestAnimationFrame(frame);
