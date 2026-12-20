// flight.js — mail plane physics: throttle, stall, banked turns, wind, fuel, hull.
import { islandHeightAt, thermalLiftAt, SEA_Y } from "./world.js";

export const STALL_KT = 42;

export function newPlane(x, y, z, headingDeg) {
  return {
    x, y, z,
    heading: headingDeg * Math.PI / 180,
    speed: 58,          // metres per second of airspeed
    climb: 0,           // vertical speed, m/s
    bank: 0,            // radians, + right wing down
    pitch: 0,           // -1 dive .. +1 climb demand
    throttle: 0.72,
    fuel: 100,
    hull: 100,
    airborne: true,
    stalled: false,
    gust: 0,
  };
}

export function headingDeg(plane) {
  const d = plane.heading * 180 / Math.PI;
  return ((d % 360) + 360) % 360;
}
export function speedKt(plane) { return plane.speed * 1.944; }
export function altitudeFt(plane) { return Math.max(0, plane.y) * 3.281; }

// input: { pitch: -1..1, roll: -1..1, throttleDelta: -1..1 }
export function stepFlight(plane, input, dt, time) {
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const targetBank = input.roll * 0.95;
  plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 3.2);
  plane.pitch += (input.pitch - plane.pitch) * Math.min(1, dt * 2.6);

  // Airspeed: engine pulls toward throttle speed, climbing bleeds it, diving gains it.
  const engineSpeed = 16 + plane.throttle * 62;
  plane.speed += (engineSpeed - plane.speed) * dt * 0.35;
  plane.speed -= plane.pitch * dt * 9;
  plane.speed = clamp(plane.speed, 8, 96);

  plane.stalled = speedKt(plane) < STALL_KT;
  const liftFactor = clamp((speedKt(plane) - 30) / 55, 0, 1.15);
  let climb = plane.pitch * 17 * liftFactor;
  if (plane.stalled) climb = -13 - plane.pitch * 4; // nose drops, plane mushes down
  climb += thermalLiftAt(plane.x, plane.z, plane.y);
  plane.climb += (climb - plane.climb) * Math.min(1, dt * 1.8);

  // Banked turn: rate grows with bank, eases off at high speed.
  const turnRate = Math.tan(plane.bank) * 9.81 / Math.max(28, plane.speed);
  plane.heading += turnRate * dt;

  // Dusk sea breeze: a slow swing plus gusts that shove the plane sideways.
  plane.gust = Math.sin(time * 0.55) * 2.4 + Math.sin(time * 1.7 + 1.3) * 1.6;
  const windX = -3.2 + plane.gust;       // mostly from the west
  const windZ = Math.sin(time * 0.21) * 1.4;

  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  plane.x += (fx * plane.speed + windX) * dt;
  plane.z += (fz * plane.speed + windZ) * dt;
  plane.y += plane.climb * dt;

  plane.fuel = Math.max(0, plane.fuel - dt * (0.22 + plane.throttle * 0.85));
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  // Ground contact: returns "sea" | "terrain" | null; landing logic lives in main.js.
  const ground = Math.max(SEA_Y, islandHeightAt(plane.x, plane.z));
  if (plane.y <= ground + 2) {
    plane.y = ground + 2;
    return ground <= SEA_Y + 0.5 ? "sea" : "terrain";
  }
  return null;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
