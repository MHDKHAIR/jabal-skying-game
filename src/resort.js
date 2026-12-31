import {
  region,
  loadMountain,
  cliffs,
  park,
  stationGap,
  lake,
  shoulder,
  caveWall,
  clamp,
  finish,
  westLimit,
  eastLimit,
  upperLimit,
  crestD,
  eastPeak,
  line,
  powderDepth,
  stormDepth,
  surface,
  trees,
  gates,
  lips,
} from "./mountain.js";

export let routes, stations, destinations, discoverySites, chalets;
export function selectRegion(next) {
  if (region !== next) loadMountain(next);
  const colors = ["#855ded", "#16867d", "#e33f25", "#1971ce", "#9d4c86"];
  routes = region.trails.map((name, i) => ({
    lane: i - 2,
    name,
    color: colors[i],
  }));
  stations = region.stations.map((name, i) => ({
    name,
    x: 36,
    d: 18 + i * stationGap,
  }));
  const { cabin, cavern, drop, jumps } = region;
  const approach = (place, back) => {
    const side = place.x < eastPeak.x ? "left" : "right";
    return `From ${eastPeak.name}, ride ${place.d - back} m, then head ${side}.`;
  };
  discoverySites = [
    {
      id: "glade",
      name: region.glade,
      x: eastPeak.x,
      d: 480,
      clue: `Ride straight for 480 m from ${eastPeak.name}.`,
    },
    {
      id: "crossing",
      name: region.crossing,
      x: lake.x,
      d: lake.d,
      clue: `Reach the centre of ${lake.name}.`,
    },
    {
      ...drop,
      id: "drop",
      d: drop.d - 11,
      visit: drop,
      clue: approach(drop, 11) + " Find the windsock.",
    },
    {
      ...cabin,
      id: "cabin",
      x: cabin.x - 7,
      d: cabin.d - 14,
      visit: { x: cabin.x, d: cabin.d - 6 },
      clue: approach(cabin, 14) + " Look for the cabin.",
    },
    {
      ...cavern,
      id: "cave",
      d: cavern.d - 65,
      visit: cavern,
      clue: approach(cavern, 65) + " Enter the ice tunnel.",
    },
    {
      ...jumps,
      id: "jumps",
      d: jumps.d - 65,
      visit: { x: jumps.x, d: jumps.d - 17 },
      clue: approach(jumps, 65) + " Follow the twin jumps.",
    },
    {
      id: "lookout",
      name: region.name + " Lookout",
      x: 34,
      d: crestD,
      clue: `Climb uphill behind ${stations[0].name} to the ridge fork.`,
    },
  ];
  destinations = [
    ...stations.map(({ name, x, d }) => ({ name, x: x - 2, d: d - 10 })),
    ...routes.map(({ name, lane }) => ({ name, x: line(0, lane), d: 0 })),
    ...cliffs.map((c) => ({ ...c, d: c.d - 1 })),
    park,
    { name: lake.name, x: lake.x, d: lake.d - 43 },
    ...region.caves.map((c) => ({ ...c, d: c.d - 54 })),
    ...region.cornices.map((c) => ({ ...c, d: c.d - 58 })),
    shoulder,
    eastPeak,
    ...discoverySites,
    ...region.gullies,
  ];
  chalets = stations.flatMap(({ x, d }, i) =>
    [
      [-12, 7],
      [12, 7],
      [13, 22],
      [-13, 23],
      ...(i
        ? [
            [24, 18],
            [25, 3],
            [-13, -11],
          ]
        : []),
    ].map(([a, b]) => ({ x: x + a, d: d + b })),
  );
  chalets.push(cabin);
}
selectRegion(region);
export const towerGap = stationGap / 12;
export const towers = Array.from(
  { length: 12 * (stations.length - 1) + 1 },
  (_, i) => 18 + i * towerGap,
);
export function cable(d) {
  const i = clamp(Math.floor((d - 18) / towerGap), 0, towers.length - 2);
  const t = (d - towers[i]) / towerGap;
  const top = (j) => surface(36, towers[j]) + (j % 12 === 0 ? 7.25 : 16);
  return top(i) * (1 - t) + top(i + 1) * t - 4 * t * (1 - t) * 1.25;
}
export function nearby(r) {
  if (r.sport === "wing" || r.air || r.stun || r.ride || r.dropped) return -1;
  return stations.findIndex((s) => Math.hypot(s.x - r.x, s.d - r.d) <= 16);
}
export function setTravel(r, travel) {
  if (
    r.dropped ||
    r.sport === "wing" ||
    (r.sport === "board" && travel === "tour") ||
    !["ski", "tour", "boots"].includes(travel) ||
    r.ride ||
    r.air ||
    r.stun
  )
    return false;
  if (r.travel === travel) return true;
  if (travel !== "ski") r.downhillStart = null;
  r.travel = travel;
  r.switchRide = false;
  r.skid = 0;
  Object.assign(r, {
    stillTime: 0,
    warmPhase: 0,
    warmBlend: 0,
    pivotStep: 0,
    speed: 0,
    walkSpeed: 0,
    lean: 0,
    balance: 0,
    tuck: 0,
    load: 0,
    impact: 0,
    pending: null,
    landing: null,
    sink: 0,
    gait: 0,
    stride: 0,
  });
  if (travel === "ski")
    r.turn = clamp(
      Math.atan2(Math.sin(r.turn), Math.cos(r.turn)),
      -Math.PI / 2,
      Math.PI / 2,
    );
  r.resets++;
  return true;
}

export function swapGear(r) {
  if (
    r.dropped ||
    r.travel !== "boots" ||
    r.sport === "wing" ||
    r.air ||
    r.stun ||
    r.ride
  )
    return false;
  r.sport = r.sport === "ski" ? "board" : "ski";
  r.downhillStart = null;
  r.stillTime = r.warmPhase = r.warmBlend = 0;
  r.resets++;
  return true;
}
export function unlocked(point, profile) {
  return !point.id || !!profile?.discoveries?.[region.id]?.includes(point.id);
}
export function travelTo(r, index, profile) {
  const point = destinations[index];
  if (
    r.sport === "wing" ||
    !point ||
    !unlocked(point, profile) ||
    r.air ||
    r.stun ||
    r.ride ||
    r.dropped
  )
    return false;
  setTravel(r, "boots");
  Object.assign(r, {
    stillTime: 0,
    warmPhase: 0,
    warmBlend: 0,
    pivotStep: 0,
    stance: 0,
    x: point.x,
    d: point.d,
    turn: 0,
    treeIndex: 0,
    downhillStart: null,
    passed: 0,
    gateIndex: gates.filter((g) => g.d <= point.d).length,
    lipIndex: lips.filter((d) => d <= point.d).length,
    parkScore: 0,
    parkLandings: 0,
    parkJumps: 0,
    parkSport: null,
    pending: null,
    walkSpeed: 0,
    speed: 0,
    gait: 0,
    stride: 0,
    depth: 0,
    sink: 0,
    pitch: 0,
    bank: 0,
    landing: null,
  });
  r.resets++;
  return true;
}

export function board(r, to) {
  const from = nearby(r);
  if (
    r.sport === "wing" ||
    from < 0 ||
    !stations[to] ||
    Math.abs(from - to) !== 1
  )
    return false;
  setTravel(r, "boots");
  r.ride = { from, to, elapsed: 0 };
  r.speed = r.walkSpeed = 0;
  r.x = 36;
  r.d = stations[from].d;
  r.resets++;
  return true;
}
export function advanceLift(r, dt) {
  const ride = r.ride;
  ride.elapsed += dt;
  const t = Math.min(1, ride.elapsed / 30);
  r.d =
    stations[ride.from].d + (stations[ride.to].d - stations[ride.from].d) * t;
  if (t >= 1) {
    r.ride = null;
    travelTo(r, ride.to);
    if (ride.to === 0) r.bags = 2;
    r.rides++;
  }
}
export function blocked(x, d) {
  if (caveWall(x, d, 0.45)) return true;
  if (chalets.some((h) => Math.abs(x - h.x) < 4.4 && Math.abs(d - h.d) < 4.1))
    return true;
  if (Math.abs(x - 36) < 1 && towers.some((t) => Math.abs(d - t) < 1))
    return true;
  return false;
}
export function walkable(r, x, d) {
  if (blocked(x, d)) return false;
  // Only the ridge between the cliff trails extends behind the start.
  if (d < 0 && (x < -82 || x > 149)) return false;
  if (d < 31 && x > -90 && x < 166) {
    // Keep feet on the shelf even if the player holds forward at the lip.
    if (cliffs.some((p) => Math.abs(p.x - x) < 6 && d > p.d && d < p.d + 4))
      return false;
    if (
      Math.abs(surface(x + 0.5, d) - surface(x - 0.5, d)) > 1.55 ||
      Math.abs(surface(x, d + 0.5) - surface(x, d - 0.5)) > 1.55
    )
      return false;
  }
  for (let i = r.treeIndex; i < trees.length && trees[i].d < d + 1; i++) {
    const t = trees[i];
    if ((x - t.x) ** 2 + (d - t.d) ** 2 < 0.8) return false;
  }
  return true;
}

export function pivotSteps(r, turning, dt) {
  r.pivotStep += (Number(turning) - r.pivotStep) * (1 - Math.exp(-12 * dt));
  if (turning) r.stride += dt * 7.4;
}

// Shorten uphill steps in horizontal space as the vertical climb grows.
// The animation and bootprint cadence use the same distance per cycle.
export function strideLength(r) {
  const grade = Math.abs(Math.tan(r.pitch));
  return (r.travel === "tour" ? 1.58 : 1.3) / (1 + 0.85 * grade);
}

export function walk(r, k, cover, dt) {
  const tour = r.travel === "tour";
  const steer = k.steer ?? Number(!!k.right) - Number(!!k.left);
  r.turn += steer * dt * (tour ? 1.87 : 2.35);
  r.turn = Math.atan2(Math.sin(r.turn), Math.cos(r.turn));
  const forward = Number(!!k.push) - Number(!!k.brake) || k.walk || 0;
  const dx = Math.sin(r.turn),
    dd = Math.cos(r.turn);
  r.depth = powderDepth(r.x, r.d, cover);
  r.sink = Math.min(0.13, r.depth * (tour ? 0.16 : 0.24));
  const ground = (x, d) => surface(x, d);
  const y = ground(r.x, r.d);
  const slope = ground(r.x + dx, r.d + dd) - y;
  r.pitch = Math.atan(slope);
  r.bank = Math.atan(ground(r.x + dd, r.d - dx) - y);
  const pace =
    (tour ? 2.45 : 1.75) * (k.tuck ? 1.53 : 1) * (forward < 0 ? 0.65 : 1);
  const resistance = r.pack ? Math.max(r.depth, stormDepth * cover) : r.depth;
  const target =
    (forward * pace * (1 - resistance * 0.61)) /
    (1 + Math.max(0, forward * slope));
  r.walkSpeed += (target - r.walkSpeed) * (1 - Math.exp(-13 * dt));
  if (Math.abs(r.walkSpeed) < 0.008) r.walkSpeed = 0;
  const x = clamp(r.x + dx * r.walkSpeed * dt, westLimit, eastLimit),
    d = clamp(r.d + dd * r.walkSpeed * dt, upperLimit, finish);
  while (r.treeIndex > 0 && trees[r.treeIndex - 1].d > d - 2) r.treeIndex--;
  while (trees[r.treeIndex]?.d < d - 2) r.treeIndex++;
  const ox = r.x,
    od = r.d;
  if (walkable(r, x, r.d)) r.x = x;
  if (walkable(r, r.x, d)) r.d = d;
  const dist = Math.hypot(r.x - ox, r.d - od);
  r.speed = dist / dt;
  r.walked += dist;
  r.stride += (dist * Math.sign(r.walkSpeed) * 2 * Math.PI) / strideLength(r);
  pivotSteps(r, !!steer && r.speed < 0.12, dt);
  r.gait += (Math.min(1, r.speed * 1.1) - r.gait) * (1 - Math.exp(-dt * 12));
  // Passing a gate or lip on foot cannot earn a point or block the next one.
  while (gates[r.gateIndex]?.d <= r.d) r.gateIndex++;
  while (lips[r.lipIndex] <= r.d) r.lipIndex++;
}
