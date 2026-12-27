import {
  caves,
  clamp,
  cornices,
  finish,
  height,
  limit,
  line,
  random,
  shore,
  trailOffset,
  trees,
} from "./mountain.js";
import { blocked, stations } from "./resort.js";

export const population = { deer: 24, ibex: 16, fox: 18, hare: 36, eagle: 6 };
const dt = 1 / 15;
const distance = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
const offset = (p, turn, length) => ({
  x: p.x + length * Math.sin(turn),
  d: p.d + length * Math.cos(turn),
});
const bearing = (a, b) => Math.atan2(b.x - a.x, b.d - a.d);
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const landmarks = [...stations, ...caves, ...cornices];

// Trunks are sorted downhill. A wildlife path must never advance the player's
// collision cursor, even while the player is walking back up the mountain.
function firstTree(d) {
  let lo = 0,
    hi = trees.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (trees[mid].d < d) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function trunkClear(x, d, radius) {
  for (let i = firstTree(d - radius); trees[i]?.d <= d + radius; i++) {
    const t = trees[i];
    if ((t.x - x) ** 2 + (t.d - d) ** 2 < radius ** 2) return false;
  }
  return true;
}

export function habitat({ x, d }, margin = 0) {
  return (
    Math.abs(x) < limit - margin &&
    d > 2 &&
    d < finish - 2 &&
    Math.abs(trailOffset(x, d, false)) > 12 + margin &&
    shore(x, d) > 1.18 &&
    !blocked(x, d, false) &&
    Math.abs(x - 36) > 4 &&
    !landmarks.some((p) => Math.abs(x - p.x) < 19 && Math.abs(d - p.d) < 31) &&
    trunkClear(x, d, 1.05 + margin)
  );
}

function clearPath(a, b) {
  const steps = Math.ceil(distance(a, b) / 0.65);
  let y = height(a.x, a.d);
  for (let i = 1; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps,
      d = a.d + ((b.d - a.d) * i) / steps;
    if (!habitat({ x, d }, 0.36)) return false;
    const next = height(x, d);
    if (Math.abs(next - y) > 0.55) return false;
    y = next;
  }
  return true;
}

// A den is at the back of a short, clear approach. Check the route in
// advance so a frightened animal can always get all the way inside.
function makeHomes() {
  const rand = random(2099),
    homes = [];
  for (const [kind, count] of Object.entries(population)) {
    for (let i = 0; i < count; i++) {
      if (kind === "eagle") {
        homes.push({ kind, x: i ? (i % 2 ? 77 : -77) : -45, d: 48 + i * 450 });
        continue;
      }
      const burrow = kind === "hare" || kind === "fox";
      for (let attempt = 0; ; attempt++) {
        if (attempt === 1000)
          throw new Error("No wildlife habitat for " + kind);
        const side = i % 2 ? 1 : -1;
        const d = 12 + ((i + rand()) * (finish - 36)) / count;
        const x =
          kind === "ibex"
            ? side * (177 + rand() * 25)
            : line(d, i % 3 === 0 ? 0 : side) +
              (rand() < 0.5 ? -1 : 1) * (15 + rand() * 32);
        let home = { x, d };
        // Some deer share a clearing in pairs. Keep their own resting spots.
        if (kind === "deer" && i % 4 === 1 && attempt < 50) {
          home = offset(homes.at(-1), rand() * Math.PI * 2, 10 + rand() * 4);
          if (!clearPath(homes.at(-1), home)) continue;
        }
        // First two burrows are on opposite sides of the Larch trailhead.
        if (burrow && !i && attempt < 80)
          home = kind === "hare" ? { x: -120, d: 18 } : { x: -73, d: 26 };
        if (
          !habitat(home, burrow ? 1.6 : 0.4) ||
          homes.some((h) => distance(h, home) < 10)
        )
          continue;
        if (burrow) {
          const turn =
            !i && attempt < 80
              ? (kind === "hare" ? 1 : -1) * (2.34 + rand() * 0.3)
              : rand() * Math.PI * 2;
          const den = offset(home, turn + Math.PI, 2);
          const field = offset(home, turn, 6 + rand() * 6);
          if (!habitat(den, 1.2) || !clearPath(den, field)) continue;
          home = { ...home, turn, den, field };
        }
        homes.push({ ...home, kind });
        break;
      }
    }
  }
  return homes;
}

let sites;
export function habitats() {
  return (sites ??= makeHomes());
}

const stride = { deer: 2.1, ibex: 1.75, hare: 1.05, fox: 1.25 };
const dash = { deer: 7.5, ibex: 6.4, hare: 5.1, fox: 6 };
function goal(a, player, escape, rand) {
  const h = a.home;
  if (h.den) {
    // Sweep the triangle between both waypoints and the door. Even if
    // interrupted halfway through a walk, the direct return must be clear.
    for (let i = 0; i < 6; i++) {
      const point = offset(h, h.turn + (rand() - 0.5) * 1.65, 3 + rand() * 10);
      if (!clearPath(a, point)) continue;
      const steps = Math.ceil(distance(a, point) / 0.65);
      let safe = true;
      for (let j = 1; j <= steps && safe; j++)
        safe = clearPath(h, {
          x: a.x + ((point.x - a.x) * j) / steps,
          d: a.d + ((point.d - a.d) * j) / steps,
        });
      if (safe) return point;
    }
    return h;
  }
  for (let i = 0; i < 10; i++) {
    const turn = escape
      ? bearing(player, a) + (rand() - 0.5) * 3
      : rand() * Math.PI * 2;
    const point = offset(
      escape ? a : h,
      turn,
      escape ? 8 + rand() * 10 : 3 + rand() * 8,
    );
    if (distance(point, h) < 36 && clearPath(a, point)) return point;
  }
  return a;
}

function ground(a, r, rand, stamp, herdAlarm) {
  const h = a.home,
    kind = h.kind;
  const range = r.ride || r.jump > 12 ? Infinity : distance(a, r);
  const fear = (kind === "hare" ? 9 : 12) + Math.min(18, r.speed * 0.65);
  const danger = range < fear || (herdAlarm && range < fear + 14);
  a.timer -= dt;
  if (a.state === "hidden") {
    if (range < fear + 7 || a.timer > 0) return;
    a.state = "emerge";
    a.target = h;
    a.turn = h.turn;
  } else if (a.state === "emerge") {
    if (danger) {
      a.state = "enter";
      a.target = h.den;
    }
  } else if (a.state !== "enter") {
    if (danger && a.state !== "flee") {
      a.state = "flee";
      a.target = h.den ? h : goal(a, r, true, rand);
    } else if (a.state !== "flee") {
      if (range < fear + 11) {
        a.state = "alert";
        a.target = null;
        a.timer = 1.5;
      } else if (a.timer <= 0 && a.state !== "walk") {
        a.state = "walk";
        a.target = goal(a, r, false, rand);
      }
    }
  }
  const running = a.state === "flee" || a.state === "enter";
  const pace = running ? dash[kind] : 0.95 + 0.35 * Math.sin(a.id);
  const aim = a.target || (a.state === "alert" ? r : null);
  const gap = aim ? angle(a.turn, bearing(a, aim)) : 0;
  a.turn += clamp(gap, -dt * 7, dt * 7);
  const moving = a.target && Math.abs(gap) < 0.5;
  a.speed += ((moving ? pace : 0) - a.speed) * 0.4;
  a.alert += (Number(running || a.state === "alert") - a.alert) * 0.28;
  if (!moving) return;
  const left = distance(a, a.target);
  const step = Math.min(left, a.speed * dt);
  if (left > 0) {
    a.x += ((a.target.x - a.x) * step) / left;
    a.d += ((a.target.d - a.d) * step) / left;
  }
  const beat = Math.floor(a.phase * 2);
  a.phase += step / stride[kind];
  if (
    Math.floor(a.phase * 2) !== beat &&
    a.state !== "enter" &&
    a.state !== "emerge" &&
    range < 90 &&
    (kind !== "hare" || Math.floor(a.phase * 2) % 2 === 0)
  )
    stamp(a);
  if (left > step + 0.001) return;
  if (a.state === "flee" && h.den) {
    a.state = "enter";
    a.target = h.den;
    return;
  }
  if (a.state === "emerge") {
    a.state = "walk";
    a.target = h.field;
    return;
  }
  a.state = a.state === "enter" ? "hidden" : "rest";
  a.timer = 2 + rand() * 4 + 3 * r.snow + 1.5 * r.wind;
  a.target = null;
  a.speed = 0;
}

// Only the nearest bird investigates. Combine inward speed with a steady
// tangential glide so the bird eases into a circle without overshooting.
function soar(a, r, visit) {
  const centre = visit ? r : a.home;
  const radius = visit ? 14 : 44;
  const range = distance(a, centre);
  const inward = clamp((range - radius) * 1.3, -10, 16);
  const tangent = visit ? 9.4 : 12 + 2 * r.wind;
  a.phase += (dt * tangent) / radius;
  const turn = bearing(centre, a) + Math.atan2(tangent, -inward);
  const step = dt * Math.hypot(tangent, inward);
  const delta = angle(a.turn, turn);
  a.turn += clamp(delta, -dt * 2.1, dt * 2.1);
  a.bank += (clamp(-delta * 5, -0.66, 0.66) - a.bank) * 0.14;
  a.x += Math.sin(a.turn) * step;
  a.d += Math.cos(a.turn) * step;
  const low = visit && range < 65;
  const clearance = low
    ? 4.3 + Math.max(0, range - 20) * 0.32
    : 24 + 4 * Math.sin(a.phase * 2);
  const ground = height(a.x, a.d);
  let y = ground + clearance;
  if (low) {
    // Rise above adjacent treetops and cave roofs on the low pass.
    for (let i = firstTree(a.d - 14); trees[i]?.d < a.d + 14; i++) {
      const t = trees[i],
        gap = distance(a, t);
      if (gap < 14)
        y = Math.max(y, height(t.x, t.d) + t.h + 2 - Math.max(0, gap - 3));
    }
    for (const c of caves)
      if (Math.abs(a.x - c.x) < 22 && Math.abs(a.d - c.d) < 31)
        y = Math.max(y, ground + 19);
  }
  a.y = Math.max(ground + 3.8, a.y + clamp(y - a.y, -dt * 7, dt * 7));
  a.state = visit ? "visit" : "glide";
}

function pose(a) {
  const { x, d, y, turn, phase, speed, bank, alert, state } = a;
  return { x, d, y, turn, phase, speed, bank, alert, state };
}

// Share immutable poses between six 90 Hz ticks. Old replay frames retain
// their own positions and prints without copying the mutable simulation.
export function wildlife() {
  const rand = random(523);
  const animals = habitats().map((home, id) => ({
    home,
    id,
    ...(home.field || home),
    y: height(home.x, home.d) + 27,
    turn: home.turn ?? rand() * 6.28,
    phase: rand() * 6.28,
    bank: 0,
    speed: 0,
    alert: 0,
    state: home.kind === "eagle" ? "glide" : "rest",
    timer: rand() * 5,
    target: null,
  }));
  let standing = 0,
    visitor = null,
    tick = 0,
    resets,
    time = 0,
    age = 0;
  let current = animals.map(pose);
  let frame = { time, age, previous: current, current, prints: [] };
  return function advance(r) {
    if (r.resets !== resets) {
      standing = 0;
      visitor = null;
      resets = r.resets;
    }
    if (r.time <= time || ++tick < 6) return frame;
    tick = 0;
    time = r.time;
    age += dt * (1 + 3 * r.snow);
    const still =
      r.sport !== "wing" && !r.ride && !r.air && !r.stun && r.speed < 0.25;
    standing = still ? standing + dt : 0;
    if (!still) visitor = null;
    if (standing >= 2 && !visitor) {
      for (const a of animals)
        if (
          a.home.kind === "eagle" &&
          (!visitor || distance(a, r) < distance(visitor, r))
        )
          visitor = a;
    }
    const previous = current;
    current = previous.slice();
    const fresh = [];
    function stamp(a) {
      fresh.push({
        x: a.x,
        d: a.d,
        turn: a.turn,
        kind: a.home.kind,
        side: Math.floor(a.phase * 2) % 2 ? 1 : -1,
        age,
      });
    }
    for (const a of animals) {
      if (a.home.kind === "eagle") soar(a, r, a === visitor);
      else if (Math.abs(a.d - r.d) < 220 && Math.abs(a.x - r.x) < 220) {
        const herdAlarm =
          a.home.kind === "deer" &&
          previous.some(
            (p, i) =>
              i !== a.id &&
              animals[i].home.kind === "deer" &&
              p.state === "flee" &&
              distance(p, a) < 18,
          );
        let threat = r;
        let gap =
          r.ride || r.jump > 12
            ? Infinity
            : distance(a, r) - Math.min(18, r.speed * 0.65);
        for (const rider of r.traffic?.riders ?? []) {
          if (rider.fall || rider.speed < 1 || Math.abs(rider.d - a.d) > 45)
            continue;
          const proximity =
            distance(a, rider) - Math.min(18, rider.speed * 0.65);
          if (proximity < gap && proximity < 22) {
            gap = proximity;
            threat = { ...rider, snow: r.snow, wind: r.wind };
          }
        }
        ground(a, threat, rand, stamp, herdAlarm);
      } else continue;
      current[a.id] = pose(a);
    }
    let prints = frame.prints;
    if (fresh.length) prints = prints.concat(fresh).slice(-1024);
    frame = { time, age, previous, current, prints };
    return frame;
  };
}

export function wildlifePose(frame, id, time) {
  const a = frame.previous[id],
    b = frame.current[id];
  if (a === b) return b;
  const t = clamp((time - frame.time) / dt, 0, 1);
  const mix = (x, y) => x + (y - x) * t;
  return {
    x: mix(a.x, b.x),
    d: mix(a.d, b.d),
    y: mix(a.y, b.y),
    turn: a.turn + angle(a.turn, b.turn) * t,
    bank: mix(a.bank, b.bank),
    speed: mix(a.speed, b.speed),
    phase: mix(a.phase, b.phase),
    alert: mix(a.alert, b.alert),
    state: b.state,
  };
}
