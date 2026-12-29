import test from "node:test";
import assert from "node:assert/strict";
import { zermatt, rockies } from "../src/regions.js";
import {
  eastPeak,
  lake,
  line,
  surface,
  gates,
  trees,
  finish,
  ice,
  saddleX,
} from "../src/mountain.js";
import {
  selectRegion,
  destinations,
  travelTo,
  setTravel,
  blocked,
  stations,
} from "../src/resort.js";
import { habitats, habitat } from "../src/wildlife.js";
import { newPlayerRun, step } from "../src/run.js";
import { load, save, recordResults, recordsFor } from "../src/progress.js";

const dt = 1 / 90;
function visit(name, sport = "ski") {
  const r = newPlayerRun(false, undefined, sport);
  assert.ok(
    travelTo(
      r,
      destinations.findIndex((p) => p.name === name),
    ),
  );
  return r;
}

test.afterEach(() => selectRegion(zermatt));

for (const region of [zermatt, rockies]) {
  test(`${region.name} has trees between the upper ridge and the peak from the start`, () => {
    selectRegion(region);
    const glade = trees.filter(
      ({ x, d }) => d >= 0 && d < 350 && x > line(d, 2) && x < eastPeak.x,
    );
    const start = glade.filter(({ d }) => d < 50);
    assert.ok(start.some(({ x, d }) => x < line(d, 2) + 40));
    assert.ok(start.some(({ x }) => x > eastPeak.x - 40));
    assert.ok(glade.some(({ x, d }) => x > saddleX && d > 150));
    for (const { x, d } of glade) {
      assert.ok(x - line(d, 2) >= 12.5);
      assert.ok(eastPeak.x - x >= 12);
    }
  });
}

test("a round trip restores the original terrain, traffic routes and wildlife", () => {
  const original = { trees, gates, destinations, sites: habitats() };
  const samples = () =>
    [
      [-150, 3190],
      [0, 100],
      [326, 90],
    ].map(([x, d]) => surface(x, d));
  const heights = samples();
  selectRegion(rockies);
  assert.notDeepEqual(samples(), heights);
  assert.notDeepEqual(gates, original.gates);
  assert.ok(trees.length > original.trees.length);
  assert.ok(trees.every((t, i) => !i || trees[i - 1].d <= t.d));
  assert.equal(ice(lake.x, lake.d), true);
  assert.equal(ice(zermatt.lake.x, zermatt.lake.d), false);
  assert.equal(stations[0].name, "Timber Peak");
  assert.equal(eastPeak.name, "Elk Peak");
  assert.ok(destinations.every((p) => !blocked(p.x, p.d)));
  assert.equal(habitats().length, 100);
  for (const p of habitats()) if (p.kind !== "eagle") assert.ok(habitat(p));
  selectRegion(zermatt);
  assert.deepEqual(samples(), heights);
  assert.deepEqual({ trees, gates, destinations, sites: habitats() }, original);
});

test("touring from Wolf Ridge reaches Elk Peak without a reset", () => {
  selectRegion(rockies);
  const r = visit("Wolf Ridge");
  assert.ok(setTravel(r, "tour"));
  const resets = r.resets;
  const start = surface(r.x, r.d);
  while (r.turn < Math.PI / 2 && r.time < 2) step(r, { right: true }, 1, dt);
  while (r.x < eastPeak.x && r.time < 140)
    step(r, { push: true, tuck: true }, 1, dt);
  assert.ok(Math.hypot(r.x - eastPeak.x, r.d - eastPeak.d) < 1);
  assert.ok(surface(r.x, r.d) - start > 70);
  assert.equal(r.resets, resets);
});

for (const snow of [0, 1]) {
  const weather = snow ? "snow" : "sun";
  for (const sport of ["ski", "board"]) {
    test(`${sport} traverses from Elk Peak to Wolf Ridge in ${weather}`, () => {
      selectRegion(rockies);
      const r = visit("Elk Peak", sport);
      assert.ok(setTravel(r, "ski"));
      const resets = r.resets;
      const end = snow ? 24 : 22;
      for (let i = 0; i < (end + 3) * 90; i++)
        step(r, { left: i >= 12 * 90 && i < end * 90 }, snow, dt);
      assert.ok(Math.abs(r.x - line(r.d, 2)) < 10);
      assert.equal(r.depth, 0);
      assert.ok(r.speed > 10);
      assert.equal(r.hits, 0);
      assert.equal(r.resets, resets);
      assert.equal(r.downhillStart, null);
    });
  }
  test(`East Cliff flight lands on Elk Peak in ${weather}`, () => {
    selectRegion(rockies);
    const r = visit("East Cliff");
    step(r, { launch: true }, snow, dt);
    assert.equal(r.sport, "wing");
    while (r.time < 15 && r.sport === "wing")
      step(r, { right: true }, snow, dt);
    assert.equal(r.landing.grade, "Touchdown");
    assert.ok(r.x > saddleX + 50 && r.x < eastPeak.x);
    assert.equal(r.bags, 1);
    const d = r.d;
    for (let i = 0; i < 270; i++) step(r, {}, snow, dt);
    assert.ok(r.d > d + 15 && !r.hits);
  });
}

test("Elk's glade reaches the valley without starting the resort timer", () => {
  selectRegion(rockies);
  const r = visit("Elk Peak", "board");
  assert.ok(setTravel(r, "ski"));
  while (r.travel === "ski" && r.time < 430) step(r, {}, 1, dt);
  assert.equal(r.d, finish);
  assert.equal(r.hits, 0);
  assert.ok(!r.downhillResult);
});

test("Timber Run has a clean 24-gate line", () => {
  selectRegion(rockies);
  const r = newPlayerRun();
  while (!r.downhillResult && r.time < 300) {
    const offset = line(r.d + r.speed * 0.38) - r.x - r.turn * r.speed * 0.25;
    for (let j = 0; j < 12; j++)
      step(r, { left: offset < -2, right: offset > 2 }, 0, dt);
  }
  assert.equal(r.downhillResult?.passed, 24);
  assert.ok(r.downhillResult.clean);
});

test("legacy profiles keep shared settings and independent regional records after reload", (t) => {
  const legacy = {
    quality: "high",
    weather: "snowy",
    earned: [1, 4],
    skiTime4800: 206,
    parkBest: 660,
    flightBest: 210,
    record: 300,
  };
  const storage = new Map([["jabal-v1", JSON.stringify(legacy)]]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  const p = load();
  assert.equal(p.region, zermatt.id);
  p.region = rockies.id;
  assert.equal(recordsFor(p).skiTime4800, 0);
  recordsFor(p).record = 700;
  recordResults(
    p,
    {},
    {
      downhillResult: { sport: "ski", elapsed: 189, passed: 24 },
      parkResult: { sport: "ski", jumps: 5, score: 900 },
      flightResult: { complete: true, score: 510, rings: 10 },
    },
  );
  const back = load();
  assert.equal(back.region, rockies.id);
  assert.deepEqual(recordsFor(back), {
    skiTime4800: 189,
    boardTime4800: 0,
    parkBest: 900,
    boardPark: 0,
    flightBest: 510,
    record: 700,
  });
  back.region = zermatt.id;
  save(back);
  const returned = load();
  for (const [k, v] of Object.entries(legacy)) assert.deepEqual(returned[k], v);
  assert.equal(recordsFor(returned).skiTime4800, 206);
  save({ ...returned, region: "unknown" });
  assert.equal(load().region, zermatt.id);
});
