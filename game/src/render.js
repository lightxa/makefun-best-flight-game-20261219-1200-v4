// render.js — chase camera over the Ember Isles at dusk: sky, sea, volcanoes,
// villages, mail rings, home runway, the seaplane, and the lit instrument HUD.
import { ISLANDS, RUNWAY, seeded } from "./world.js";
import { headingDeg, speedKt, altitudeFt, clamp } from "./flight.js";

const W = 1280, H = 720;
const FOCAL = 880;

function projector(plane) {
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const rx = Math.cos(plane.heading), rz = -Math.sin(plane.heading);
  const horizon = H * 0.46 + plane.pitch * 46;
  return (x, y, z) => {
    const dx = x - plane.x, dz = z - plane.z;
    const depth = dx * fx + dz * fz;
    if (depth < 6) return null;
    const side = dx * rx + dz * rz;
    return {
      x: W / 2 + (side / depth) * FOCAL,
      y: horizon - ((y - plane.y) / depth) * FOCAL,
      depth,
      scale: FOCAL / depth,
    };
  };
}

export function drawScene(ctx, state) {
  const { plane, time } = state;
  const project = projector(plane);
  drawSky(ctx, plane, time);
  drawSea(ctx, plane, project, time);
  drawIslands(ctx, plane, project, time);
  drawRunway(ctx, plane, project, time, state.sortie === 3);
  drawDropZones(ctx, state, project, time);
  drawRings(ctx, state, project, time);
  drawParcels(ctx, state, project);
  drawGuideArrow(ctx, state);
  drawSeaplane(ctx, plane, time);
  drawHud(ctx, state);
}

function drawSky(ctx, plane, time) {
  const horizon = H * 0.46 + plane.pitch * 46;
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  g.addColorStop(0, "#1d1140");
  g.addColorStop(0.42, "#5b2358");
  g.addColorStop(0.72, "#c94b4b");
  g.addColorStop(0.92, "#f59a4e");
  g.addColorStop(1, "#ffd98a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, horizon + 62);

  // Early stars up high, fading toward the sunset.
  const rnd = seeded(77);
  ctx.fillStyle = "rgba(255,244,214,0.85)";
  for (let i = 0; i < 90; i++) {
    const sx = rnd() * W, sy = rnd() * horizon * 0.5;
    ctx.globalAlpha = 0.25 + rnd() * 0.65;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Sun low over the sea, sliding with heading so turns feel real.
  const sunBearing = 292; // west-northwest sunset
  let rel = ((sunBearing - headingDeg(plane) + 540) % 360) - 180;
  if (Math.abs(rel) < 70) {
    const sx = W / 2 + rel * 13, sy = horizon - 26;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 240);
    glow.addColorStop(0, "rgba(255,214,140,0.95)");
    glow.addColorStop(0.25, "rgba(255,150,80,0.45)");
    glow.addColorStop(1, "rgba(255,120,70,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 240, sy - 240, 480, 480);
    ctx.fillStyle = "#ffe3a3";
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
  }

  // Layered dusk clouds drifting past.
  for (let layer = 0; layer < 3; layer++) {
    const rndC = seeded(300 + layer * 17);
    ctx.fillStyle = ["rgba(70,32,86,0.75)", "rgba(128,52,92,0.65)", "rgba(240,130,90,0.5)"][layer];
    for (let i = 0; i < 9; i++) {
      const baseX = rndC() * (W + 500) - 250;
      const drift = ((time * (4 + layer * 5) + plane.x * 0.01) % (W + 500));
      let cx = baseX - drift; if (cx < -260) cx += W + 500;
      const cy = 46 + layer * 62 + rndC() * 44;
      const cw = 150 + rndC() * 230, ch = 13 + rndC() * 15;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.28, cy + 5, cw / 3, ch * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSea(ctx, plane, project, time) {
  const horizon = H * 0.46 + plane.pitch * 46;
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, "#e8764f");
  g.addColorStop(0.18, "#8e3a5e");
  g.addColorStop(0.55, "#33204f");
  g.addColorStop(1, "#1b1233");
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, W, H - horizon);

  // Sun glitter path and wave dashes on a world grid, so speed reads on the water.
  const step = 260;
  const gx = Math.floor(plane.x / step), gz = Math.floor(plane.z / step);
  ctx.lineCap = "round";
  for (let i = -14; i <= 14; i++) {
    for (let j = 1; j <= 26; j++) {
      const wx = (gx + i) * step + ((i * 37 + j * 91) % 120);
      const wz = (gz + j) * step;
      const p = project(wx, 0, wz);
      if (!p || p.x < -40 || p.x > W + 40 || p.y < horizon - 4 || p.y > H) continue;
      const wob = Math.sin(time * 2 + wx * 0.02 + wz * 0.013) * 0.5 + 0.5;
      const len = clamp(p.scale * 26, 2, 46);
      ctx.strokeStyle = `rgba(255,${170 + Math.floor(wob * 60)},110,${0.10 + wob * 0.30})`;
      ctx.lineWidth = clamp(p.scale * 1.6, 1, 3.4);
      ctx.beginPath();
      ctx.moveTo(p.x - len / 2, p.y);
      ctx.lineTo(p.x + len / 2, p.y);
      ctx.stroke();
    }
  }
}

function drawIslands(ctx, plane, project, time) {
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const isle of sorted) {
    const dist = Math.hypot(isle.x - plane.x, isle.z - plane.z);
    if (dist > 15000) continue;
    const base = project(isle.x, 0, isle.z);
    if (!base) continue;
    const peak = project(isle.x, isle.h, isle.z);
    const halfW = Math.max(6, (isle.r / Math.max(60, base.depth)) * FOCAL);
    if (base.x + halfW < -80 || base.x - halfW > W + 80) continue;
    const topY = peak ? peak.y : base.y - isle.h * base.scale;

    // Sandy shore ring, then the island body as a shaded dome / cone.
    ctx.fillStyle = "rgba(255,205,150,0.38)";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, halfW * 1.04, Math.max(2, halfW * 0.055), 0, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createLinearGradient(base.x - halfW, 0, base.x + halfW, 0);
    if (isle.kind === "volcano") {
      body.addColorStop(0, "#2c1830"); body.addColorStop(0.55, "#59304a"); body.addColorStop(1, "#8a4a52");
    } else if (isle.kind === "rocks") {
      body.addColorStop(0, "#33253e"); body.addColorStop(0.6, "#5e4453"); body.addColorStop(1, "#97705f");
    } else {
      body.addColorStop(0, "#17352c"); body.addColorStop(0.55, "#26543c"); body.addColorStop(1, "#4d7d46");
    }
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(base.x - halfW, base.y);
    ctx.quadraticCurveTo(base.x - halfW * 0.55, topY + (base.y - topY) * 0.25, base.x, topY);
    ctx.quadraticCurveTo(base.x + halfW * 0.55, topY + (base.y - topY) * 0.25, base.x + halfW, base.y);
    ctx.closePath();
    ctx.fill();

    if (isle.kind === "volcano") drawVolcanoTop(ctx, isle, base, topY, halfW, time);
    if (isle.kind === "village" || isle.kind === "home") drawVillage(ctx, isle, base, topY, halfW, time);
    if (dist < 5200 && base.depth > 200 && isle.kind !== "home") {
      ctx.fillStyle = "rgba(255,232,190,0.9)";
      ctx.font = "600 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isle.name, base.x, topY - 14);
    }
  }
}

function drawVolcanoTop(ctx, isle, base, topY, halfW, time) {
  const capW = halfW * 0.16;
  // Lava throat glow.
  const glow = ctx.createRadialGradient(base.x, topY, 2, base.x, topY, capW * 3.2);
  glow.addColorStop(0, "rgba(255,190,90,0.95)");
  glow.addColorStop(0.4, "rgba(255,90,40,0.55)");
  glow.addColorStop(1, "rgba(255,60,30,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(base.x, topY, capW * 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffb35c";
  ctx.beginPath(); ctx.ellipse(base.x, topY, capW, capW * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  // Lava rivulet down the sunward flank.
  ctx.strokeStyle = "rgba(255,110,50,0.85)";
  ctx.lineWidth = clamp(halfW * 0.012, 1.5, 5);
  ctx.beginPath();
  ctx.moveTo(base.x + capW * 0.4, topY + 2);
  ctx.quadraticCurveTo(base.x + halfW * 0.30, topY + (base.y - topY) * 0.45,
                       base.x + halfW * 0.52, base.y - (base.y - topY) * 0.08);
  ctx.stroke();
  // Smoke puffs leaning with the sea breeze, marking the thermal column.
  for (let i = 0; i < 6; i++) {
    const t = (time * 0.14 + i / 6) % 1;
    const px = base.x - t * halfW * 0.55, py = topY - 8 - t * halfW * 0.85;
    const pr = Math.min(44, capW * (0.8 + t * 2.4));
    ctx.fillStyle = `rgba(235,205,220,${0.26 * (1 - t)})`;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  }
}

function drawVillage(ctx, isle, base, topY, halfW, time) {
  const rnd = seeded(isle.x * 3 + isle.z);
  const houses = 16;
  for (let i = 0; i < houses; i++) {
    const off = (rnd() - 0.5) * halfW * 1.35;
    const slope = 1 - Math.abs(off) / (halfW * 1.05);
    const hy = base.y - (base.y - topY) * Math.max(0.06, slope * 0.55) - rnd() * 6;
    const s = clamp(halfW * 0.035, 1.6, 15);
    ctx.fillStyle = "#3a2440";
    ctx.fillRect(base.x + off - s / 2, hy - s * 0.7, s, s * 0.7);
    ctx.fillStyle = "#7a3b3b";
    ctx.beginPath();
    ctx.moveTo(base.x + off - s * 0.65, hy - s * 0.7);
    ctx.lineTo(base.x + off, hy - s * 1.25);
    ctx.lineTo(base.x + off + s * 0.65, hy - s * 0.7);
    ctx.closePath(); ctx.fill();
    // Lit windows: the village is waiting for its mail.
    const flick = 0.75 + 0.25 * Math.sin(time * 3 + i * 1.7);
    ctx.fillStyle = `rgba(255,214,120,${flick})`;
    ctx.fillRect(base.x + off - s * 0.16, hy - s * 0.5, Math.max(1.4, s * 0.32), Math.max(1.4, s * 0.3));
  }
  // Palm silhouettes on the shore.
  ctx.strokeStyle = "rgba(16,40,32,0.9)";
  for (let i = 0; i < 7; i++) {
    const off = (rnd() - 0.5) * halfW * 1.7;
    const ph = clamp(halfW * 0.16, 4, 54);
    const px = base.x + off, py = base.y - 2;
    ctx.lineWidth = Math.max(1, ph * 0.05);
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + ph * 0.12, py - ph * 0.6, px + ph * 0.3, py - ph);
    ctx.stroke();
    for (let f = 0; f < 5; f++) {
      const a = -0.4 - f * 0.55;
      ctx.beginPath();
      ctx.moveTo(px + ph * 0.3, py - ph);
      ctx.quadraticCurveTo(px + ph * 0.3 + Math.cos(a) * ph * 0.4, py - ph + Math.sin(a) * ph * 0.34,
                           px + ph * 0.3 + Math.cos(a) * ph * 0.62, py - ph + Math.sin(a) * ph * 0.5 + ph * 0.16);
      ctx.stroke();
    }
  }
}

function drawRunway(ctx, plane, project, time, active) {
  const corners = [
    project(RUNWAY.x - RUNWAY.width / 2, RUNWAY.y, RUNWAY.zNear),
    project(RUNWAY.x + RUNWAY.width / 2, RUNWAY.y, RUNWAY.zNear),
    project(RUNWAY.x + RUNWAY.width / 2, RUNWAY.y, RUNWAY.zFar),
    project(RUNWAY.x - RUNWAY.width / 2, RUNWAY.y, RUNWAY.zFar),
  ];
  if (corners.some(c => !c)) return;
  ctx.fillStyle = "#2e2a3d";
  ctx.beginPath();
  corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
  ctx.closePath(); ctx.fill();
  // Centreline dashes and threshold bars.
  ctx.fillStyle = "rgba(255,240,200,0.92)";
  for (let z = RUNWAY.zNear + 26; z < RUNWAY.zFar - 20; z += 62) {
    const a = project(RUNWAY.x - 2.2, RUNWAY.y + 0.4, z);
    const b = project(RUNWAY.x + 2.2, RUNWAY.y + 0.4, z + 34);
    if (!a || !b) continue;
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
                 Math.max(1.5, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(a.y - b.y)));
  }
  // Edge lights, pulsing amber on the final approach sortie.
  for (let z = RUNWAY.zNear; z <= RUNWAY.zFar; z += 56) {
    for (const side of [-1, 1]) {
      const p = project(RUNWAY.x + side * (RUNWAY.width / 2 + 3), RUNWAY.y + 1.5, z);
      if (!p) continue;
      const pulse = active ? 0.65 + 0.35 * Math.sin(time * 5 - z * 0.05) : 0.8;
      ctx.fillStyle = `rgba(255,190,90,${pulse})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2.4, 1.4, 6), 0, Math.PI * 2); ctx.fill();
    }
  }
  const label = project(RUNWAY.x, RUNWAY.y + 26, RUNWAY.zFar);
  if (label && label.depth < 4200) {
    ctx.fillStyle = "rgba(255,232,190,0.95)";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(active ? "LANDASAN RUMAH — MENDARAT DI SINI" : "Landasan Rumah", label.x, label.y);
  }
}

function drawDropZones(ctx, state, project, time) {
  if (state.sortie !== 2) return;
  state.zones.forEach((zone, i) => {
    if (zone.done) return;
    const centre = project(zone.x, 60, zone.z);
    if (!centre) return;
    const rx = Math.max(8, (zone.r / centre.depth) * FOCAL);
    const pulse = 0.7 + 0.3 * Math.sin(time * 4);
    ctx.strokeStyle = i === state.zoneIndex ? `rgba(120,255,190,${pulse})` : "rgba(160,220,255,0.55)";
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, rx, rx * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Beacon column so the target reads from far off.
    const beam = ctx.createLinearGradient(0, centre.y - rx * 1.6, 0, centre.y);
    beam.addColorStop(0, "rgba(120,255,190,0)");
    beam.addColorStop(1, "rgba(120,255,190,0.35)");
    ctx.fillStyle = beam;
    ctx.fillRect(centre.x - 5, centre.y - rx * 1.6, 10, rx * 1.6);
    ctx.fillStyle = "rgba(220,255,235,0.95)";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`ZONA PAKET ${zone.island.toUpperCase()}`, centre.x, centre.y - rx * 0.42);
  });
}

function drawRings(ctx, state, project, time) {
  if (state.sortie !== 1) return;
  state.rings.forEach((ring, i) => {
    if (ring.done) return;
    const p = project(ring.x, ring.y, ring.z);
    if (!p) return;
    const r = Math.max(7, (ring.r / p.depth) * FOCAL);
    const active = i === state.ringIndex;
    const pulse = 0.75 + 0.25 * Math.sin(time * 4.5);
    // Glow halo, solid band, rotating dash ring, number pennant.
    ctx.strokeStyle = active ? `rgba(255,170,70,${0.35 * pulse})` : "rgba(150,180,255,0.22)";
    ctx.lineWidth = Math.max(4, r * 0.22);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = active ? "#ffd166" : "rgba(170,200,255,0.75)";
    ctx.lineWidth = Math.max(3, r * 0.10);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = active ? "#fff3d6" : "rgba(220,235,255,0.8)";
    ctx.lineWidth = Math.max(2, r * 0.045);
    ctx.setLineDash([r * 0.34, r * 0.22]);
    ctx.lineDashOffset = -time * r * 0.9;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Hanging lanterns on the active ring.
    if (active) {
      for (let k = 0; k < 8; k++) {
        const a = time * 0.8 + k * Math.PI / 4;
        const lx = p.x + Math.cos(a) * r, ly = p.y + Math.sin(a) * r;
        ctx.fillStyle = "rgba(255,214,120,0.95)";
        ctx.beginPath(); ctx.arc(lx, ly, Math.max(2, r * 0.05), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = "rgba(255,240,210,0.95)";
    ctx.font = `800 ${clamp(r * 0.42, 13, 44)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), p.x, p.y - r - 12);
  });
}

function drawParcels(ctx, state, project) {
  for (const parcel of state.parcels) {
    const p = project(parcel.x, parcel.y, parcel.z);
    if (!p) continue;
    const s = clamp(p.scale * 7, 3, 26);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(parcel.spin);
    ctx.fillStyle = "#c98d4e";
    ctx.fillRect(-s / 2, -s / 2, s, s * 0.8);
    ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 2;
    ctx.strokeRect(-s / 2, -s / 2, s, s * 0.8);
    ctx.beginPath();
    ctx.moveTo(-s / 2, 0); ctx.lineTo(s / 2, 0);
    ctx.moveTo(0, -s / 2); ctx.lineTo(0, s * 0.3);
    ctx.stroke();
    // Little parachute canopy.
    ctx.fillStyle = "rgba(255,120,90,0.92)";
    ctx.beginPath(); ctx.arc(0, -s * 0.95, s * 0.85, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawGuideArrow(ctx, state) {
  const target = state.target;
  if (!target || state.phase !== "fly") return;
  const plane = state.plane;
  const bearing = Math.atan2(target.x - plane.x, target.z - plane.z) * 180 / Math.PI;
  let rel = ((bearing - headingDeg(plane) + 540) % 360) - 180;
  const dist = Math.hypot(target.x - plane.x, target.z - plane.z);
  ctx.save();
  ctx.translate(W / 2, 118);
  ctx.rotate(rel * Math.PI / 180);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(11, 10); ctx.lineTo(0, 3); ctx.lineTo(-11, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(255,240,210,0.95)";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${target.label} · ${(dist / 1000).toFixed(1)} km`, W / 2, 152);
}

function drawSeaplane(ctx, plane, time) {
  const cx = W / 2, cy = H * 0.70 - plane.pitch * 26;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);
  const bob = Math.sin(time * 2.1) * 2.2;
  ctx.translate(0, bob);

  // Soft shadow glow under the floats.
  ctx.fillStyle = "rgba(20,8,30,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 96, 190, 20, 0, 0, Math.PI * 2); ctx.fill();

  // Twin floats with struts — she is a mail seaplane, built for island hops.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#4a2c3a"; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 34, 34); ctx.lineTo(side * 74, 78);
    ctx.moveTo(side * 88, 26); ctx.lineTo(side * 78, 78);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 72, 0, 96);
    floatGrad.addColorStop(0, "#e8e2d4"); floatGrad.addColorStop(1, "#9a8d7a");
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 38, 84);
    ctx.quadraticCurveTo(side * 120, 70, side * 138, 82);
    ctx.quadraticCurveTo(side * 120, 96, side * 44, 95);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#c94b4b";
    ctx.fillRect(side > 0 ? 96 : -132, 80, 36, 7);
  }

  // High wing with cream and ember stripes, mail sacks slung beneath.
  const wingGrad = ctx.createLinearGradient(-265, 0, 265, 0);
  wingGrad.addColorStop(0, "#8e3a4a"); wingGrad.addColorStop(0.5, "#f2e3c2"); wingGrad.addColorStop(1, "#8e3a4a");
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-268, -34);
  ctx.quadraticCurveTo(0, -58, 268, -34);
  ctx.lineTo(252, -8);
  ctx.quadraticCurveTo(0, -30, -252, -8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,40,50,0.55)"; ctx.lineWidth = 2; ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#a9743c";
    ctx.beginPath(); ctx.ellipse(side * 150, 6, 26, 17, side * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#6e4520"; ctx.stroke();
    ctx.fillStyle = "#fff0d0";
    ctx.font = "800 13px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("POS", side * 150, 11);
    // Wingtip lanterns: red left, green right.
    ctx.fillStyle = side < 0 ? "#ff5a4e" : "#5aff8a";
    ctx.beginPath(); ctx.arc(side * 262, -26, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Fuselage, rounded tail, striped rudder.
  const bodyGrad = ctx.createLinearGradient(0, -46, 0, 58);
  bodyGrad.addColorStop(0, "#fdf3da"); bodyGrad.addColorStop(0.6, "#e9d3a8"); bodyGrad.addColorStop(1, "#b98d5e");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-52, 44);
  ctx.quadraticCurveTo(-58, -30, 0, -42);
  ctx.quadraticCurveTo(58, -30, 52, 44);
  ctx.quadraticCurveTo(0, 62, -52, 44);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(110,70,40,0.5)"; ctx.stroke();
  ctx.fillStyle = "#c94b4b";
  ctx.fillRect(-52, 22, 104, 10);
  // Tailplane and fin peeking past the fuselage.
  ctx.fillStyle = "#e9d3a8";
  ctx.beginPath();
  ctx.moveTo(-118, 40); ctx.lineTo(-40, 26); ctx.lineTo(-40, 46); ctx.lineTo(-108, 54);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(118, 40); ctx.lineTo(40, 26); ctx.lineTo(40, 46); ctx.lineTo(108, 54);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c94b4b";
  ctx.beginPath();
  ctx.moveTo(-7, -2); ctx.quadraticCurveTo(0, -66, 9, -2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(1, -34, 6, 0, Math.PI * 2); ctx.fill();

  // Canopy glass with dusk reflection and the pilot's silhouette.
  const glass = ctx.createLinearGradient(0, -44, 0, 4);
  glass.addColorStop(0, "#ffe0ae"); glass.addColorStop(0.55, "#7a4a7e"); glass.addColorStop(1, "#2c1e4a");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-34, 2);
  ctx.quadraticCurveTo(-30, -40, 0, -44);
  ctx.quadraticCurveTo(30, -40, 34, 2);
  ctx.quadraticCurveTo(0, 12, -34, 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(30,16,40,0.85)";
  ctx.beginPath(); ctx.arc(0, -16, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-13, -8, 26, 14);
  ctx.strokeStyle = "rgba(255,240,210,0.7)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-24, -30); ctx.quadraticCurveTo(-8, -40, 12, -38); ctx.stroke();

  // Propeller blur disc ahead of the nose, strobing with throttle.
  const spin = time * (24 + plane.throttle * 46);
  ctx.strokeStyle = "rgba(255,238,210,0.20)";
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(0, -6, 15, 74, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(60,34,44,0.75)";
  ctx.lineWidth = 7; ctx.lineCap = "round";
  for (let k = 0; k < 2; k++) {
    const a = spin + k * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, -6 + Math.sin(a) * 12);
    ctx.lineTo(Math.cos(a) * 15, -6 + Math.sin(a) * 72);
    ctx.stroke();
  }
  ctx.fillStyle = "#5a3442";
  ctx.beginPath(); ctx.arc(0, -6, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- HUD ----------
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(18,10,34,0.72)";
  ctx.strokeStyle = "rgba(255,190,110,0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

function drawHud(ctx, state) {
  const plane = state.plane;
  // Top instrument strip: ALT / SPD / HDG big and lit.
  panel(ctx, 22, 18, 330, 92);
  ctx.textAlign = "left";
  const cells = [
    ["ALT", `${Math.round(altitudeFt(plane)).toLocaleString("en-US")} ft`],
    ["SPD", `${Math.round(speedKt(plane))} kt`],
    ["HDG", `${String(Math.round(headingDeg(plane))).padStart(3, "0")}°`],
  ];
  cells.forEach(([label, value], i) => {
    const x = 42 + i * 108;
    ctx.fillStyle = "#ffb35c";
    ctx.font = "800 14px system-ui, sans-serif";
    ctx.fillText(label, x, 46);
    ctx.fillStyle = "#fff3d6";
    ctx.font = "800 27px system-ui, sans-serif";
    ctx.fillText(value, x, 84);
  });
  drawCompass(ctx, plane);
  drawGauges(ctx, state);
  drawMissionCard(ctx, state);
  drawMinimap(ctx, state);
  drawWarnings(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner);
  ctx.fillStyle = "rgba(255,240,210,0.82)";
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Arrow keys / A D bank and pitch · W S throttle · mouse steers · SPACE drop parcel · P pause · M mute",
               W / 2, H - 16);
}

function drawCompass(ctx, plane) {
  const cx = W / 2, y = 30, w = 380;
  panel(ctx, cx - w / 2, 16, w, 52);
  const hdg = headingDeg(plane);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - w / 2 + 6, 20, w - 12, 44); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (deg - hdg > 180 ? deg - hdg - 360 : deg - hdg < -180 ? deg - hdg + 360 : deg - hdg) * 3.1;
    const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
    ctx.fillStyle = names[deg] ? "#ffd166" : "rgba(255,240,210,0.75)";
    ctx.font = names[deg] ? "800 19px system-ui, sans-serif" : "600 13px system-ui, sans-serif";
    ctx.fillText(names[deg] || String(Math.floor(deg / 10)).padStart(2, "0"), x, y + 22);
    ctx.fillRect(x - 1, y + 28, 2, 7);
  }
  ctx.restore();
  ctx.fillStyle = "#ff8a5c";
  ctx.beginPath();
  ctx.moveTo(cx - 7, 18); ctx.lineTo(cx + 7, 18); ctx.lineTo(cx, 30);
  ctx.closePath(); ctx.fill();
}

function gauge(ctx, x, y, label, value, color) {
  ctx.fillStyle = "#ffb35c";
  ctx.font = "800 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x, y);
  ctx.fillStyle = "rgba(255,240,210,0.18)";
  ctx.beginPath(); ctx.roundRect(x + 62, y - 11, 128, 13, 6); ctx.fill();
  ctx.fillStyle = value < 25 ? "#ff5a4e" : color;
  ctx.beginPath(); ctx.roundRect(x + 62, y - 11, Math.max(4, 128 * value / 100), 13, 6); ctx.fill();
  ctx.fillStyle = "#fff3d6";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillText(`${Math.round(value)}%`, x + 198, y);
}

function drawGauges(ctx, state) {
  const plane = state.plane;
  panel(ctx, 22, 124, 262, 118);
  gauge(ctx, 40, 152, "FUEL", plane.fuel, "#ffd166");
  gauge(ctx, 40, 182, "HULL", plane.hull, "#7ee2a0");
  gauge(ctx, 40, 212, "THR", plane.throttle * 100, "#8ac6ff");
  // Wind readout with a little arrow.
  ctx.fillStyle = "#ffb35c";
  ctx.font = "800 13px system-ui, sans-serif";
  ctx.fillText("WIND", 40, 234);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "700 14px system-ui, sans-serif";
  const windKt = Math.round(Math.abs(-3.2 + plane.gust) * 1.944);
  ctx.fillText(`${windKt} kt ${plane.gust > 1.6 ? "GUST!" : "from W"}`, 102, 234);
  // Artificial horizon ball.
  const hx = 318, hy = 183, hr = 44;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-plane.bank);
  ctx.translate(0, plane.pitch * 22);
  ctx.fillStyle = "#4a6a9e"; ctx.fillRect(-hr, -hr - 24, hr * 2, hr + 24);
  ctx.fillStyle = "#7a4a30"; ctx.fillRect(-hr, 0, hr * 2, hr + 24);
  ctx.fillStyle = "#fff3d6"; ctx.fillRect(-hr, -1, hr * 2, 2);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,190,110,0.6)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - 26, hy); ctx.lineTo(hx - 8, hy); ctx.lineTo(hx, hy + 6);
  ctx.lineTo(hx + 8, hy); ctx.lineTo(hx + 26, hy);
  ctx.stroke();
}

function drawMissionCard(ctx, state) {
  panel(ctx, W - 352, 18, 330, 118);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffb35c";
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText(`SORTIE ${state.sortie} / 3 · SCORE ${state.score}`, W - 330, 46);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText(state.missionTitle, W - 330, 76);
  ctx.fillStyle = "rgba(255,240,210,0.88)";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText(state.missionText, W - 330, 102);
  // Progress pips.
  for (let i = 0; i < state.goalTotal; i++) {
    ctx.fillStyle = i < state.goalDone ? "#7ee2a0" : "rgba(255,240,210,0.25)";
    ctx.beginPath(); ctx.arc(W - 322 + i * 26, 122, 7, 0, Math.PI * 2); ctx.fill();
  }
  const mm = String(Math.floor(state.elapsed / 60)).padStart(2, "0");
  const ss = String(Math.floor(state.elapsed % 60)).padStart(2, "0");
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`${mm}:${ss}`, W - 42, 122);
}

function drawMinimap(ctx, state) {
  const x = W - 196, y = H - 216, w = 174, h = 174;
  panel(ctx, x, y, w, h);
  const toMap = (wx, wz) => [
    x + w / 2 + (wx - state.plane.x) * 0.011,
    y + h / 2 - (wz - state.plane.z) * 0.011,
  ];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 10); ctx.clip();
  ctx.fillStyle = "#241640"; ctx.fillRect(x, y, w, h);
  for (const isle of ISLANDS) {
    const [mx, my] = toMap(isle.x, isle.z);
    ctx.fillStyle = isle.kind === "volcano" ? "#a04a52" : "#3d7d52";
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(3, isle.r * 0.011), 0, Math.PI * 2);
    ctx.fill();
    if (isle.kind === "volcano") {
      ctx.fillStyle = "#ffb35c";
      ctx.beginPath(); ctx.arc(mx, my, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.target) {
    const [tx, ty] = toMap(state.target.x, state.target.z);
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tx, ty, 8 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  // Plane wedge.
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = "#fff3d6";
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(255,240,210,0.85)";
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("PETA · N up", x + 10, y + 18);
}

function drawWarnings(ctx, state) {
  const plane = state.plane;
  const warnings = [];
  if (plane.stalled && state.phase === "fly") warnings.push("STALL — NOSE DOWN, ADD THROTTLE");
  if (plane.fuel < 22 && state.phase === "fly") warnings.push("LOW FUEL");
  if (plane.hull < 40 && state.phase === "fly") warnings.push("HULL DAMAGED");
  warnings.forEach((text, i) => {
    if (Math.sin(state.time * 7) < -0.25) return;
    ctx.fillStyle = "rgba(120,16,24,0.82)";
    const w = ctx.measureText(text).width + 90;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 168 + i * 40, w, 32, 9); ctx.fill();
    ctx.fillStyle = "#ffe9d6";
    ctx.font = "800 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, W / 2, 190 + i * 40);
  });
}

function drawBanner(ctx, banner) {
  ctx.fillStyle = "rgba(18,10,34,0.78)";
  ctx.beginPath(); ctx.roundRect(W / 2 - 330, H * 0.30, 660, 104, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,190,110,0.6)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.fillText(banner.title, W / 2, H * 0.30 + 46);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.fillText(banner.text, W / 2, H * 0.30 + 80);
}

export function drawOverlay(ctx, title, lines, footer) {
  ctx.fillStyle = "rgba(14,7,28,0.62)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 400, 128, 800, 430);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = "800 52px system-ui, sans-serif";
  ctx.fillText(title, W / 2, 214);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "600 20px system-ui, sans-serif";
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 272 + i * 34));
  ctx.fillStyle = "#ffb35c";
  ctx.font = "800 22px system-ui, sans-serif";
  ctx.fillText(footer, W / 2, 512);
}
