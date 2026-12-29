import test from "node:test";
import assert from "node:assert/strict";
import { zermatt, rockies, regions } from "../src/regions.js";
import {
  eastPeak,
  lake,
  height,
  finish,
  cliffs,
  crestD,
  upperLimit,
  jumpGap,
} from "../src/mountain.js";
import { canLaunch } from "../src/flight.js";
import {
  selectRegion,
  destinations,
  discoverySites,
  setTravel,
  travelTo,
  unlocked,
} from "../src/resort.js";
import { discover, load, save } from "../src/progress.js";
import { newPlayerRun, step } from "../src/run.js";
import { reliefGeometry, mapPoint } from "../src/relief.js";

test.afterEach(() => selectRegion(zermatt));

// Turn, then walk using the same continuous steering and stride as touch.
function hike(r, x, d, snow = 0) {
  const until = r.time + 120;
  while (Math.hypot(x - r.x, d - r.d) > 0.35 && r.time < until) {
    const angle = Math.atan2(x - r.x, d - r.d) - r.turn;
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
    step(
      r,
      {
        steer: Math.max(-1, Math.min(1, turn * 6)),
        push: Math.abs(turn) < 0.3,
        tuck: true,
      },
      snow,
      1 / 90,
    );
  }
  for (let i = 0; i < 60; i++) step(r, {}, snow, 1 / 90);
  assert.ok(
    Math.hypot(x - r.x, d - r.d) < 1,
    `stuck at ${r.x}, ${r.d} walking to ${x}, ${d}`,
  );
}

for (const region of regions) {
  for (const cliff of cliffs)
    for (const snow of [0, 1]) {
      test(`${region.name} walk from the lift via the lookout to ${cliff.name} in ${snow ? "snow" : "sun"}`, () => {
        selectRegion(region);
        const r = newPlayerRun();
        assert.ok(travelTo(r, 0));
        const resets = r.resets;
        hike(r, 34, crestD, snow);
        assert.equal(discover(r, {})?.id, "lookout");
        hike(r, cliff.x, crestD, snow);
        hike(r, cliff.x, cliff.d - 1, snow);
        assert.equal(r.travel, "boots");
        assert.equal(r.resets, resets);
        assert.ok(canLaunch(r));
        step(r, { launch: true }, snow, 1 / 90);
        for (let i = 0; i < 90; i++) step(r, {}, snow, 1 / 90);
        assert.equal(r.sport, "wing");
        assert.ok(r.jump > 16 && !r.canopy);
      });
    }
  test(region.name + " relief and markers follow the playable mountain", () => {
    selectRegion(region);
    const geometry = reliefGeometry();
    const positions = geometry.attributes.position;
    const { widthSegments: cols, heightSegments: rows } = geometry.parameters;
    for (const j of [0, rows / 2, rows]) {
      const x = 96;
      const index = j * (cols + 1) + cols / 2;
      const d =
        finish - geometry.attributes.uv.getY(index) * (finish - upperLimit);
      const point = mapPoint({ x, d });
      assert.equal(positions.getX(index), point.x);
      assert.ok(Math.abs(positions.getY(index) - point.y) < 0.001);
      assert.ok(Math.abs(positions.getZ(index) - point.z) < 0.001);
    }
    const peak = mapPoint(eastPeak),
      summit = mapPoint({ x: 0, d: 0 });
    assert.ok(peak.x > summit.x);
    assert.ok(
      Math.abs(peak.y - summit.y - (height(eastPeak.x, 0) - height(0, 0))) <
        0.001,
    );
    geometry.dispose();
  });

  test(
    region.name +
      " discoveries require a ground visit and are reachable from public stops",
    () => {
      selectRegion(region);
      const profile = { region: region.id };
      for (const site of discoverySites) {
        const r = newPlayerRun();
        const id = destinations.indexOf(site);
        const start =
          site.id === "lookout"
            ? destinations[0]
            : site.id === "crossing"
              ? lake
              : eastPeak;
        assert.equal(travelTo(r, id, profile), false);
        assert.equal(r.travel, "ski");
        for (const state of [
          { air: true },
          { ride: {} },
          { sport: "wing" },
          { stun: 1 },
        ])
          assert.equal(
            discover({ ...(site.visit ?? site), ...state }, profile),
            undefined,
          );
        assert.ok(
          travelTo(
            r,
            destinations.findIndex((p) => p.name === start.name),
            profile,
          ),
        );
        if (site.id === "lookout") hike(r, 34, crestD);
        else assert.ok(setTravel(r, "ski"));
        if (["drop", "cabin", "cave", "jumps"].includes(site.id)) {
          while (r.d < site.d && r.time < 240) step(r, {}, 0, 1 / 90);
          assert.ok(Math.abs(r.d - site.d) < 1, site.name);
          assert.ok(setTravel(r, "boots"));
          hike(r, site.x, site.d);
          if (site.id === "cave" || site.id === "jumps")
            assert.ok(setTravel(r, "ski"));
        }
        let found;
        for (let i = 0; i < 90 * 60 && !found; i++) {
          step(r, {}, 0, 1 / 90);
          found = discover(r, profile);
        }
        assert.equal(found, site);
        assert.equal(r.hits, 0);
        assert.equal(discover(r, profile), undefined);
        if (site.id === "cave" || site.id === "jumps") {
          const end =
            site.id === "cave"
              ? region.cavern.d + 46
              : region.jumps.d + jumpGap + 58;
          for (let i = 0; i < 90 * 35 && r.d < end; i++) step(r, {}, 0, 1 / 90);
          assert.ok(r.d >= end && !r.hits && !r.air, site.name);
          assert.equal(r.launches, site.id === "cave" ? 0 : 2);
        }
        assert.equal(
          profile.discoveries[region.id].filter((k) => k === site.id).length,
          1,
        );
        const next = newPlayerRun();
        assert.ok(travelTo(next, id, profile));
        assert.equal(next.travel, "boots");
        assert.deepEqual([next.x, next.d], [site.x, site.d]);
      }
    },
  );
}

test("unlocks survive reloads and remain local to the visited region", (t) => {
  let stored = JSON.stringify({ skiTime4800: 218 });
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: () => stored,
      setItem: (_, data) => (stored = data),
    },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
  const profile = load();
  const original = discoverySites[0];
  assert.ok(!unlocked(original, profile));
  discover({ ...original }, profile);
  selectRegion(rockies);
  const loaded = load();
  assert.ok(!unlocked(discoverySites[0], loaded));
  loaded.region = rockies.id;
  discover({ ...discoverySites[1] }, loaded);
  selectRegion(zermatt);
  const back = load();
  assert.equal(back.skiTime4800, 218);
  assert.ok(unlocked(original, back));
  assert.ok(!unlocked(discoverySites[1], back));
  save({ ...back, discoveries: { zermatt: "glade", rockies: null } });
  assert.equal(unlocked(original, load()), false);
});
