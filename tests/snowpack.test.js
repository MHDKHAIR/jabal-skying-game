import test from "node:test";
import assert from "node:assert/strict";
import { Group, Matrix4 } from "three";
import { lake, caves, cliffs, line, stormDepth } from "../src/mountain.js";
import { zermatt, rockies, regions } from "../src/regions.js";
import { selectRegion, setTravel, travelTo } from "../src/resort.js";
import { newRun, newPlayerRun, step } from "../src/run.js";
import { forecast, updateWeather } from "../src/weather.js";
import { recorder, sample } from "../src/replay.js";
import { sampleSnow, snowSeason, maxDrift } from "../src/snowpack.js";
import { tracks, bootprints } from "../src/tracks.js";

test.afterEach(() => selectRegion(zermatt));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + " vs " + b);

test("snow settles remotely, survives clearing and stays out of ice, caves and launches", () => {
  const season = snowSeason();
  const valley = season("auto", 45);
  assert.ok(sampleSnow(valley.depth, 36, 4770) > 0.035);
  assert.equal(sampleSnow(valley.depth, 0, 0), 0);
  const summit = season("auto", 120);
  assert.ok(sampleSnow(summit.depth, 0, 0) > 0.09);
  assert.equal(season("sunny", 200), summit);
  for (const { x, d } of [lake, ...caves, ...cliffs]) {
    assert.equal(sampleSnow(summit.depth, x, d), 0);
    assert.equal(sampleSnow(summit.deposited, x, d), 0);
  }
  assert.equal(sampleSnow(snowSeason()("sunny", 0).depth, 0, 0), 0);
});

test("wind redistributes a finite layer without manufacturing or losing snow", () => {
  const season = snowSeason();
  const initial = season("snowy", 20);
  const shifted = season("sunnyWind", 65);
  const total = (a) => a.reduce((sum, value) => sum + value, 0);
  assert.ok(Math.abs(total(initial.depth) - total(shifted.depth)) < 0.001);
  assert.ok(shifted.depth.some((x) => x > 0.18));
  assert.ok(shifted.depth.some((x) => x > 0 && x < 0.05));
  assert.ok(shifted.depth.every((x) => x >= 0 && x <= maxDrift + 1e-6));
  assert.ok(initial.depth.every((x) => x <= 0.10001));
  assert.ok(season("snowyWind", 170).depth.every((x) => x <= maxDrift + 1e-6));
});

test("blizzards form deeper drifts without increasing total snowfall", () => {
  const normal = snowSeason()("snowyWind", 10);
  const storm = snowSeason()("blizzard", 10);
  const total = (pack) => pack.depth.reduce((a, b) => a + b, 0);
  assert.ok(Math.max(...storm.depth) > Math.max(...normal.depth));
  assert.ok(Math.abs(total(storm) - total(normal)) < 0.001);
  const deep = snowSeason()("blizzard", 100);
  assert.ok(deep.depth.every((x) => x >= 0 && x <= maxDrift + 1e-6));
});

test("regional layers remain independent and continue to collect snow while away", () => {
  const season = snowSeason();
  const first = season("snowy", 8);
  near(sampleSnow(first.depth, 0, 0), 0.04);
  selectRegion(rockies);
  const second = season("snowy", 8);
  assert.equal(sampleSnow(second.depth, 0, 0), 0);
  near(sampleSnow(season("snowy", 12).depth, 0, 0), 0.02);
  selectRegion(zermatt);
  near(sampleSnow(season("snowy", 12).depth, 0, 0), 0.06);
  near(sampleSnow(first.depth, 0, 0), 0.04);
});

test("replay shares snapshots between half-second ticks and restores earlier cover", () => {
  const season = snowSeason(),
    clip = recorder(),
    r = newRun();
  for (let i = 0; i <= 900; i++) {
    r.pack = season("snowy", r.time);
    clip.record(r, {});
    step(r, {}, 1, 1 / 90);
  }
  const frames = clip.clip();
  assert.equal(new Set(frames.map((f) => f.r.pack)).size, 21);
  near(sampleSnow(sample(frames, 899).r.pack.depth, 0, 0), 0.0475);
  near(sampleSnow(sample(frames, 91.5).r.pack.depth, 0, 0), 0.005);
  assert.ok(travelTo(r, 4));
  near(sampleSnow(r.pack.depth, r.x, r.d), 0.05);
});

test("ski and board edges respond to settled snow independently of falling flakes", () => {
  const season = snowSeason();
  const bare = season("sunny", 0),
    covered = season("snowy", 35);
  for (const sport of ["ski", "board"]) {
    function ride(pack, snowfall, offset = 0) {
      const r = Object.assign(newRun(false, undefined, sport), {
        d: 180,
        x: line(180) + offset,
        pack,
        speed: 15,
        invincible: 1,
      });
      for (let i = 0; i < 12; i++) step(r, { left: true }, snowfall, 1 / 90);
      return r;
    }
    const dry = ride(bare, 0);
    const storm = ride(bare, 1);
    const fresh = ride(covered, 0);
    assert.equal(storm.speed, dry.speed);
    assert.equal(storm.turn, dry.turn);
    assert.ok(
      fresh.speed < dry.speed && Math.abs(fresh.turn) < Math.abs(dry.turn),
    );
    assert.equal(fresh.offPiste, 0);
    const powder = ride(covered, 0, 19);
    assert.ok(powder.depth > ride(bare, 1, 19).depth + 0.14);
    assert.ok(powder.offPiste > 0);
  }
  for (const travel of ["tour", "boots"]) {
    const pace = (pack) => {
      const r = newRun();
      r.pack = pack;
      setTravel(r, travel);
      step(r, { push: true }, 0, 1 / 90);
      return r.speed;
    };
    assert.ok(pace(covered) < pace(bare));
  }
});

test("both sports can clear all 24 gates through regional storms", () => {
  const dt = 1 / 90;
  for (const place of regions) {
    selectRegion(place);
    for (const sport of ["ski", "board"]) {
      const r = newPlayerRun(false, undefined, sport);
      const season = snowSeason();
      let peak = 0;
      while (r.time < 300 && !r.downhillResult && !r.fall) {
        const offset =
          line(r.d + r.speed * 0.38) - r.x - r.turn * r.speed * 0.25;
        const keys = { right: offset > 2, left: offset < -2 };
        for (let k = 0; k < 12; k++) {
          r.pack = season("auto", r.time + dt);
          updateWeather(r, forecast("auto", r.time, r), dt);
          peak = Math.max(peak, sampleSnow(r.pack.depth, r.x, r.d));
          step(r, keys, r.snow, dt);
        }
      }
      assert.equal(r.downhillResult?.passed, 24, place.name + " " + sport);
      assert.equal(r.hits, 0);
      assert.ok(peak > 0.08);
    }
  }
});

test("tracks fill after saturation even at rest, and new contacts start clean", () => {
  const season = snowSeason();
  const full = season("snowy", 40);
  const partial = season("snowy", 43);
  const buried = season("snowy", 63);
  near(sampleSnow(buried.depth, 0, 0), stormDepth);
  for (const sport of ["ski", "board"]) {
    const scene = new Group();
    const trace = tracks(scene, () => 0);
    const r = Object.assign(newRun(false, undefined, sport), { pack: full });
    const alpha = scene.children[0].geometry.attributes.imprint;
    trace(r, 0);
    r.d += 0.25;
    trace(r, 0);
    assert.equal(alpha.getX(0), 1);
    r.speed = 0;
    r.pack = partial;
    trace(r, 0);
    assert.ok(alpha.getX(0) > 0 && alpha.getX(0) < 1);
    r.pack = buried;
    trace(r, 0);
    assert.equal(alpha.getX(0), 0);
    r.speed = 2;
    trace(r, 0);
    r.d += 0.25;
    trace(r, 0);
    assert.equal(alpha.getX(8), 1);
  }
  const scene = new Group(),
    print = bootprints(scene, () => 0);
  const r = Object.assign(newRun(), { travel: "boots", gait: 1, pack: full });
  const sole = new Matrix4();
  const rim = () => {
    scene.children[0].getMatrixAt(0, sole);
    return sole.elements[5];
  };
  print(r);
  r.stride = Math.PI;
  print(r);
  const height = rim();
  r.gait = 0;
  r.pack = partial;
  print(r);
  assert.ok(rim() > 0 && rim() < height);
  r.pack = buried;
  print(r);
  assert.equal(rim(), 0);
});
