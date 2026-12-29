import test from "node:test";
import assert from "node:assert/strict";
import { zermatt, rockies, regions } from "../src/regions.js";
import { eastPeak, lake, height, finish } from "../src/mountain.js";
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

for (const region of regions) {
  test(region.name + " relief and markers follow the playable mountain", () => {
    selectRegion(region);
    const geometry = reliefGeometry();
    const positions = geometry.attributes.position;
    const { widthSegments: cols, heightSegments: rows } = geometry.parameters;
    for (const j of [0, rows / 2, rows]) {
      const d = (j * finish) / rows;
      const x = 96;
      const point = mapPoint({ x, d });
      const index = j * (cols + 1) + cols / 2;
      assert.equal(positions.getX(index), point.x);
      assert.ok(Math.abs(positions.getY(index) - point.y) < 0.001);
      assert.equal(positions.getZ(index), point.z);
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
        const start = site.id === "glade" ? eastPeak : lake;
        assert.equal(travelTo(r, id, profile), false);
        assert.equal(r.travel, "ski");
        for (const state of [
          { air: true },
          { ride: {} },
          { sport: "wing" },
          { stun: 1 },
        ])
          assert.equal(discover({ ...site, ...state }, profile), undefined);
        assert.ok(
          travelTo(
            r,
            destinations.findIndex((p) => p.name === start.name),
            profile,
          ),
        );
        assert.ok(setTravel(r, "ski"));
        let found;
        for (let i = 0; i < 90 * 60 && !found; i++) {
          step(r, {}, 0, 1 / 90);
          found = discover(r, profile);
        }
        assert.equal(found, site);
        assert.equal(r.hits, 0);
        assert.equal(discover(r, profile), undefined);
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
