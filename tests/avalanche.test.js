import test from "node:test";
import assert from "node:assert/strict";
import { regions, zermatt } from "../src/regions.js";
import {
  avalancheZones,
  eastLimit,
  shoulder,
  surface,
  westLimit,
} from "../src/mountain.js";
import {
  destinations,
  selectRegion,
  setTravel,
  travelTo,
  walkable,
} from "../src/resort.js";
import { newPlayerRun, recover, step } from "../src/run.js";
import { maxDrift, sampleSnow, snowSeason } from "../src/snowpack.js";
import {
  avalancheRisk,
  burialCover,
  canDig,
  finishRescue,
  slideFront,
  slideShake,
  slideWarning,
  warningSeconds,
} from "../src/avalanche.js";
import { soundscape, soundEvents } from "../src/soundscape.js";
import { impacts, recorder, sample } from "../src/replay.js";
import { traffic } from "../src/traffic.js";

test.afterEach(() => selectRegion(zermatt));
const dt = 1 / 90;
function arrive(seconds, sport = "ski") {
  const r = newPlayerRun(false, undefined, sport);
  assert.ok(travelTo(r, destinations.indexOf(shoulder)));
  r.pack = snowSeason()("snowy", seconds);
  return r;
}
function advance(r, seconds, keys = {}) {
  for (let i = 0; i < Math.round(seconds / dt); i++) step(r, keys, 0, dt);
}
function checkRecovery(r) {
  assert.equal(r.hits, 1);
  assert.equal(r.stun, 0);
  assert.equal(r.burial, null);
  assert.equal(r.fall, null);
  assert.equal(r.travel, "boots");
  assert.ok(r.carry && !r.dropped);
  assert.ok(walkable(r, r.x, r.d));
  const d = r.d;
  advance(r, 1, { push: true });
  assert.ok(r.d > d + 0.4);
  assert.ok(setTravel(r, "ski"));
  advance(r, 1, { push: true });
  assert.ok(r.speed > 0);
  assert.ok(travelTo(r, 0));
}

for (const place of regions) {
  test(
    place.name +
      " map danger predicts the release and each face keeps its own history",
    () => {
      selectRegion(place);
      const r = arrive(35);
      for (const face of avalancheZones) {
        assert.ok(travelTo(r, destinations.indexOf(face)));
        assert.equal(avalancheRisk(r, face).level, "High");
        const previous = r.slides;
        advance(r, 0.1);
        assert.equal(avalancheRisk(r, face).level, "Active");
        assert.equal(previous[face.name], undefined);
        assert.equal(r.slide.path[0].x, face.x);
        assert.ok(slideWarning(r).remaining > 2.3);
        // Allow 1.5 s to read the warning before backing uphill.
        advance(r, 1.4);
        advance(r, 1.5, { brake: true });
        assert.ok(slideShake(r) > 0);
        assert.equal(r.hits, 0);
      }
      assert.equal(Object.keys(r.slides).length, 3);
      assert.ok(travelTo(r, destinations.indexOf(avalancheZones[0])));
      advance(r, 17);
      assert.equal(avalancheRisk(r, avalancheZones[0]).level, "Low");
      assert.equal(r.slide, null);
      assert.equal(slideShake(r), 0);
    },
  );

  test(
    place.name +
      " deeper slabs accelerate, spread and travel farther on every face",
    () => {
      selectRegion(place);
      for (const face of avalancheZones) {
        const crossing = (seconds) => {
          const r = arrive(seconds);
          travelTo(r, destinations.indexOf(face));
          advance(r, 0.6, { push: true });
          return r.slide;
        };
        const small = crossing(15),
          large = crossing(35);
        assert.equal(small.natural, false);
        assert.ok(large.natural);
        assert.ok(large.path.length > small.path.length);
        assert.ok(large.path[5].speed > small.path[5].speed);
        assert.ok(large.path[5].width > small.path[5].width);
        for (const p of large.path) {
          assert.ok(p.x - p.width >= westLimit && p.x + p.width <= eastLimit);
        }
      }
    },
  );

  test(
    place.name +
      " night blizzard patrol clears every zone and restores control",
    () => {
      selectRegion(place);
      for (const face of avalancheZones) {
        const r = arrive(0);
        travelTo(r, destinations.indexOf(face));
        r.minute = 1320;
        r.timeMode = "fixed";
        r.blizzard = r.wind = r.snow = 1;
        r.pack = snowSeason()("blizzard", 70);
        advance(r, 5);
        assert.ok(r.burial.full, face.name);
        assert.equal(burialCover(r), 1);
        advance(r, r.burial.rescue - r.time - 1);
        assert.ok(burialCover(r) > 0 && burialCover(r) < 0.5);
        advance(r, 1.1);
        assert.equal(burialCover(r), 0);
        assert.equal(r.minute, 1320);
        checkRecovery(r);
      }
    },
  );

  test(
    place.name +
      " debris moves once across regional travel without rewriting replay snow",
    () => {
      for (const face of [place.shoulder, ...place.gullies]) {
        selectRegion(place);
        const season = snowSeason();
        const r = arrive(0);
        travelTo(r, destinations.indexOf(face));
        r.weatherOffset = 35;
        const before = (r.pack = season("snowy", 35));
        advance(r, 0.1);
        const end = r.slide.path.at(-1);
        const old = before.depth.slice();
        season("sunny", 35.1, r.slides);
        selectRegion(regions.find((p) => p !== place));
        assert.equal(season("sunny", 60).depth.some(Boolean), false);
        selectRegion(place);
        const after = season("sunny", 60, r.slides);
        assert.deepEqual(before.depth, old);
        const total = (pack) => pack.depth.reduce((sum, n) => sum + n, 0);
        assert.ok(Math.abs(total(after) - total(before)) < 1e-6);
        assert.ok(
          sampleSnow(after.depth, face.x, face.d) <
            sampleSnow(old, face.x, face.d),
        );
        assert.ok(
          sampleSnow(after.depth, end.x, end.d) > sampleSnow(old, end.x, end.d),
        );
        assert.ok(after.depth.every((n) => n >= 0 && n <= maxDrift + 1e-6));
        assert.equal(season("sunny", 90, r.slides), after);
      }
    },
  );

  test(
    place.name + " natural release gives time to back away and follows terrain",
    () => {
      selectRegion(place);
      const r = arrive(35);
      advance(r, 0.5);
      const slide = r.slide;
      assert.ok(slide.natural);
      assert.equal(r.fall, null);
      const start = slideFront(slide, r.time);
      assert.equal(start.d, shoulder.d);
      advance(r, 2, { brake: true });
      assert.ok(r.d < start.d - 0.65);
      advance(r, 3);
      const front = slideFront(slide, r.time);
      assert.ok(front.d > start.d && front.width > start.width);
      assert.notEqual(front.x, start.x);
      assert.ok(surface(front.x, front.d) < surface(start.x, start.d));
      advance(r, 25);
      assert.equal(r.hits, 0);
      assert.equal(r.slide, null);
      // The same old saturated snow cannot release again after fast travel.
      assert.ok(travelTo(r, destinations.indexOf(shoulder)));
      advance(r, 2);
      assert.equal(r.slide, null);
      r.pack = snowSeason()("snowy", 70);
      advance(r, 0.1);
      assert.ok(r.slide.natural);
    },
  );

  test(
    place.name +
      " shallow snow holds, then a crossing triggers partial burial and self-rescue",
    () => {
      selectRegion(place);
      const r = arrive(10, "board");
      advance(r, 1, { push: true });
      assert.equal(r.slide, null);
      advance(r, 1);
      r.pack = snowSeason()("snowy", 15);
      advance(r, 1);
      assert.equal(r.slide, null);
      advance(r, 0.6, { push: true });
      assert.equal(r.slide.natural, false);
      advance(r, 4.5);
      assert.ok(canDig(r));
      assert.equal(r.burial.full, false);
      assert.ok(!travelTo(r, 0) && !setTravel(r, "ski"));
      const before = r.burial;
      recover(r);
      assert.ok(r.burial.dig && !before.dig);
      advance(r, 3.1);
      assert.equal(r.sport, "board");
      assert.ok(Math.abs(r.x - shoulder.x) < 8);
      checkRecovery(r);
    },
  );

  test(
    place.name + " patrol and skip restore control after full burial",
    () => {
      selectRegion(place);
      for (const skip of [true, false]) {
        const r = arrive(35, skip ? "ski" : "board");
        advance(r, warningSeconds + 0.2);
        assert.ok(r.burial.full && r.fall);
        finishRescue(r);
        assert.ok(r.stun);
        advance(r, 2.5);
        recover(r);
        assert.ok(!r.requested && !r.burial.dig);
        if (skip) finishRescue(r);
        else advance(r, 8);
        assert.ok(r.x > shoulder.x + 18);
        checkRecovery(r);
      }
    },
  );
}

test("a rider can steer clear of their own slide on skis or a board", () => {
  for (const sport of ["ski", "board"]) {
    const r = arrive(15, sport);
    assert.ok(setTravel(r, "ski"));
    advance(r, 1.5, { push: true });
    assert.equal(r.slide.natural, false);
    advance(r, 3, { push: true, right: true });
    advance(r, 9, { push: true });
    assert.ok(r.d > r.slide.path.at(-1).d);
    assert.equal(r.hits, 0);
  }
});

test("a replay seek restores the warning, single impact and rescue without changing live state", () => {
  const r = arrive(15),
    tape = recorder();
  for (let i = 0; i < 900; i++) {
    const keys = { push: i < 60 };
    step(r, keys, 0, dt);
    if (canDig(r)) recover(r);
    tape.record(r, keys);
  }
  const frames = tape.clip();
  assert.equal(impacts(frames).length, 1);
  assert.ok(sample(frames, 520).r.burial.dig);
  const warning = sample(frames, 100.5).r;
  assert.equal(warning.burial, null);
  assert.equal(warning.slide, r.slide);
  assert.equal(slideFront(warning.slide, warning.time).d, shoulder.d);
  assert.equal(r.burial, null);
  assert.equal(r.hits, 1);
});

test("a fracture sounds once and the moving rumble follows the camera", () => {
  const r = arrive(35),
    listen = soundEvents(),
    calls = [];
  r.x += 12;
  const draw = () => listen(r, { x: 1, d: 0 }, (name) => calls.push(name));
  draw();
  advance(r, 0.5);
  draw();
  draw();
  assert.deepEqual(calls, ["fracture"]);
  const rumble = (x) => soundscape(r, { x, d: 0 }, false).avalanche;
  assert.ok(rumble(1)[0] > 0 && rumble(1)[2] < 0);
  assert.equal(rumble(-1)[2], -rumble(1)[2]);
  advance(r, 3);
  assert.ok(rumble(1)[1] > 120);
  advance(r, 12);
  assert.equal(rumble(1)[0], 0);
});

test("nearby riders move towards the far edge of the western piste", () => {
  function ride(warning) {
    const r = arrive(35);
    if (!warning) r.pack = snowSeason()("snowy", 5);
    const world = traffic(300);
    let frame = world(r);
    for (let i = 0; i < 90; i++) {
      const previous = { ...r };
      step(r, {}, 0, dt);
      frame = world(r, previous);
    }
    return frame.riders.find((a) => a.id === 248);
  }
  assert.ok(ride(true).x > ride(false).x);
});
