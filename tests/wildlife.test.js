import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { height, trees, finish } from "../src/mountain.js";
import {
  habitats,
  habitat,
  population,
  wildlife,
  wildlifePose,
} from "../src/wildlife.js";
import { wildlifeView } from "../src/wildlifeView.js";
import { presets } from "../src/quality.js";
import { newRun, step } from "../src/run.js";
import { recorder, sample, fps } from "../src/replay.js";
import { travelTo } from "../src/resort.js";

const homes = habitats();
const dist = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
const at = (kind) => homes.findIndex((h) => h.kind === kind);
function session(x, d) {
  const run = Object.assign(newRun(), { x, d, speed: 0, travel: "boots" }),
    advance = wildlife();
  let ticks = 0;
  run.wildlife = advance(run);
  function play(seconds, check) {
    for (let i = 0; i < seconds * fps; i++) {
      run.time = ++ticks / fps;
      run.wildlife = advance(run);
      if (check) check(run.wildlife);
    }
    return run.wildlife.current;
  }
  return { run, play };
}

test("the deterministic resort has exactly 100 animals and a separate refuge for every fox and hare", () => {
  assert.ok(trees.length > 18000);
  assert.equal(homes.length, 100);
  assert.deepEqual(population, {
    deer: 24,
    ibex: 16,
    fox: 18,
    hare: 36,
    eagle: 6,
  });
  for (const [kind, count] of Object.entries(population))
    assert.equal(homes.filter((h) => h.kind === kind).length, count);
  assert.equal(
    new Set(homes.filter((h) => h.den).map((h) => h.x + "," + h.d)).size,
    54,
  );
  for (const h of homes) {
    if (h.kind === "eagle") continue;
    assert.ok(habitat(h));
    if (h.den) {
      assert.ok(habitat(h.den) && habitat(h.field));
      assert.ok(dist(h, h.den) > 1.9);
    }
  }
  assert.deepEqual(session(0, 0).play(9), session(0, 0).play(9));
});

for (const kind of ["fox", "hare"])
  test(
    kind +
      " follows the entrance, hides while threatened and emerges when clear",
    () => {
      for (const [id, h] of homes.entries()) {
        if (h.kind !== kind) continue;
        const { run, play } = session(h.field.x, h.field.d);
        const states = new Set();
        const watch = (f) => {
          const a = f.current[id];
          states.add(a.state);
          assert.ok(habitat(a));
        };
        const a = play(6, watch)[id];
        assert.equal(a.state, "hidden", "site " + id);
        assert.ok(dist(a, h.den) < 0.01);
        assert.ok(states.has("flee") && states.has("enter"));
        assert.ok(run.wildlife.prints.some((p) => p.kind === kind));
        run.x += 50;
        const b = play(12, watch)[id];
        assert.ok(states.has("emerge"));
        assert.notEqual(b.state, "hidden");
        assert.ok(dist(b, h) > 1);
      }
    },
  );

test("an eagle circles closer to a standing player, leaves on movement and never follows the lift", () => {
  const { run, play } = session(-99, 0);
  assert.ok(play(1).every((a) => a.state !== "visit"));
  let nearest = Infinity;
  play(18, (f) => {
    const visitors = f.current.filter((a) => a.state === "visit");
    assert.ok(visitors.length <= 1);
    for (const a of visitors) {
      nearest = Math.min(nearest, dist(a, run));
      assert.ok(a.y >= height(a.x, a.d) + 3.79);
    }
  });
  assert.ok(nearest < 16);
  run.speed = 2;
  assert.ok(play(1).every((a) => a.state !== "visit"));
  run.speed = 0;
  run.ride = {};
  assert.ok(play(4).every((a) => a.state !== "visit"));
  run.ride = null;
  run.sport = "wing";
  assert.ok(play(4).every((a) => a.state !== "visit"));
});

test("speed affects escape distance, weather ages tracks and ground animals stay off the pistes", () => {
  const home = homes[at("deer")];
  const quiet = session(home.x - 18, home.d),
    fast = session(home.x - 18, home.d);
  fast.run.speed = 23;
  fast.run.snow = 1;
  assert.equal(quiet.play(0.2)[0].state, "alert");
  assert.equal(fast.play(0.2)[0].state, "flee");
  assert.ok(fast.run.wildlife.age > quiet.run.wildlife.age);
  const { run, play } = session(0, 0);
  let prior;
  run.speed = 10;
  play(finish / 10, (f) => {
    run.d = run.time * 10;
    if (f === prior) return;
    prior = f;
    for (const [id, a] of f.current.entries()) {
      if (homes[id].kind !== "eagle") assert.ok(habitat(a), "site " + id);
    }
    assert.ok(f.prints.length <= 1024);
  });
  play(720, () => {
    run.d = (run.time * 10) % finish;
  });
  assert.equal(run.wildlife.prints.length, 1024);
});

test("wildlife snapshots rewind with the 20 second clip without mutating live positions or prints", () => {
  const { run, play } = session(-99, 0),
    tape = recorder();
  let original;
  play(26, () => {
    tape.record(run, {});
    if (run.time === 10) original = structuredClone(run.wildlife);
    if (run.time === 15) travelTo(run, 8);
  });
  const frames = tape.clip();
  assert.equal(frames.length, 1801);
  const end = structuredClone(run.wildlife);
  const then = sample(frames, 4 * fps).r;
  assert.deepEqual(then.wildlife, original);
  const mid = sample(frames, 4 * fps + 0.5).r;
  assert.deepEqual(
    wildlifePose(mid.wildlife, at("eagle"), mid.time),
    wildlifePose(original, at("eagle"), mid.time),
  );
  for (let i = 1800; i >= 0; i -= 17.5) sample(frames, i);
  assert.deepEqual(run.wildlife, end);
});

test("wildlife leaves ski physics, scoring, timing and recovery alone", () => {
  const solo = newRun(),
    live = newRun(),
    advance = wildlife();
  for (let i = 0; i < 900; i++) {
    const keys = { jump: i === 80 };
    for (const r of [solo, live]) step(r, { ...keys }, 0, 1 / fps);
    live.wildlife = advance(live);
  }
  const { wildlife: frame, ...player } = live;
  assert.ok(frame);
  assert.deepEqual(player, solo);
});

test("rendering uses fixed batches and stays within capacity across quality changes and replay seeks", () => {
  const group = new Group(),
    draw = wildlifeView(group, height);
  const { run, play } = session(-99, 0);
  const initial = run.wildlife;
  play(20);
  for (const quality of Object.values(presets)) {
    draw(run, quality);
    assert.equal(group.children.length, 5);
    for (const mesh of group.children.filter((o) => o.isInstancedMesh)) {
      assert.ok(mesh.count <= mesh.instanceMatrix.count);
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    }
    assert.ok(group.children.at(-2).count > 0);
    draw({ ...run, time: 0, wildlife: initial }, quality);
    assert.equal(group.children.at(-2).count, 0);
  }
});
