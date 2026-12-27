import test from "node:test";
import assert from "node:assert/strict";
import { lake, surface } from "../src/mountain.js";
import { load } from "../src/progress.js";
import { newRun } from "../src/run.js";
import { stations, towers } from "../src/resort.js";
import { soundEvents, soundscape } from "../src/soundscape.js";

const right = { x: 1, d: 0 };
const mix = (props, brake = false) =>
  soundscape({ ...newRun(), speed: 21, ...props }, right, brake);

test("surface layers crossfade with depth and disengage off the snow", () => {
  const piste = mix({});
  assert.ok(piste.edge[0] > 0);
  assert.ok(mix({}, true).edge[0] > piste.edge[0]);
  assert.ok(mix(lake).edge[1] > piste.edge[1]);
  assert.ok(mix({ sport: "board" }).edge[1] < piste.edge[1]);
  assert.ok(mix({ depth: 0.55 }).powder[0] > 0);
  assert.equal(mix({ depth: 0.55 }).edge[0], 0);
  for (const state of [
    { speed: 0 },
    { air: {} },
    { travel: "boots" },
    { ride: {} },
    { stun: 1 },
    { sport: "wing" },
  ]) {
    const layers = mix({ depth: 0.22, ...state }, true);
    assert.equal(layers.powder[0] + layers.edge[0], 0);
  }
});

test("wind in the forest, snowfall and canopy follow live conditions", () => {
  const sunny = mix({ d: 23 });
  const storm = mix({ d: 23, wind: 1, snow: 1 });
  for (const key of ["breeze", "trees", "snowfall"])
    assert.ok(storm[key][0] > sunny[key][0]);
  const flight = mix({ sport: "wing", jump: 43, canopy: 1 });
  assert.equal(flight.trees[0], 0);
  assert.ok(flight.fabric[0] > 0);
  assert.ok(mix(stations[0]).motor[0] > 0);
  assert.equal(mix({ ...stations[0], park: true }).motor[0], 0);
});

test("passing riders fade with distance and change sides as the camera turns", () => {
  const rider = { x: 4, d: 0, speed: 15, lean: 0.5, travel: "ski" };
  const r = { ...newRun(), traffic: { riders: [rider] } };
  const before = structuredClone(r);
  const near = soundscape(r, right);
  const turned = soundscape(r, { x: -1, d: 0 });
  assert.deepEqual(r, before);
  assert.ok(near.right[2] > 0 && turned.left[2] < 0);
  assert.equal(near.right[0], turned.left[0]);
  rider.x = 16;
  assert.ok(soundscape(r, right).right[0] < near.right[0]);
  for (const change of [
    { x: 30 },
    { fall: {} },
    { jump: 1 },
    { travel: "boots" },
  ])
    assert.equal(
      mix({ traffic: { riders: [{ ...rider, ...change }] } }).right[0],
      0,
    );
});

function listen(run) {
  const update = soundEvents(),
    calls = [];
  const draw = () => update(run, right, (...args) => calls.push(args));
  draw();
  return { draw, calls };
}

test("steps, impacts, pulley crossings and deployment play once per event", () => {
  const r = newRun();
  const { draw, calls } = listen(r);
  for (const state of [
    { travel: "boots", stride: Math.PI, gait: 1 },
    { x: lake.x, d: lake.d, stride: 2 * Math.PI },
    { ride: {}, d: towers[2] },
    { ride: null },
    { landing: {}, impact: 0.5 },
    { landing: {}, stun: 1 },
    { sport: "wing", landing: {}, canopy: 0.001 },
    { canopy: 1 },
  ]) {
    Object.assign(r, state);
    draw();
    draw();
  }
  assert.deepEqual(
    calls.map(([name]) => name),
    ["step", "ice", "pulley", "pulley", "land", "crash", "open"],
  );
  const resumed = listen(r);
  resumed.draw();
  assert.equal(resumed.calls.length, 0);
});

test("only nearby, active wildlife makes a sound, with a cooldown", () => {
  const fox = { kind: "fox", x: 4, d: 0, state: "hidden" };
  const bird = {
    kind: "eagle",
    x: -14,
    d: 0,
    y: surface(0, 0, false) + 8,
    state: "visit",
  };
  const r = { ...newRun(), wildlife: { current: [fox, bird] } };
  const { draw, calls } = listen(r);
  r.time = 1;
  draw();
  assert.equal(calls[0][0], "eagle");
  assert.ok(calls[0][2] < 0);
  fox.state = "flee";
  r.time = 2;
  draw();
  assert.equal(calls.length, 1);
  r.time = 10;
  draw();
  assert.equal(calls[1][0], "fox");
  assert.ok(calls[1][2] > 0);
  r.d += 200;
  r.time = 20;
  draw();
  assert.equal(calls.length, 2);
});

test("old profiles keep mute and get valid ambience and effects levels", () => {
  const previous = globalThis.localStorage;
  try {
    globalThis.localStorage = { getItem: () => '{"sound":false}' };
    assert.equal(load().sound, false);
    assert.equal(load().ambience, 85);
    assert.equal(load().effects, 90);
    globalThis.localStorage.getItem = () => '{"effects":0,"ambience":123}';
    assert.equal(load().ambience, 85);
    assert.equal(load().effects, 0);
  } finally {
    if (previous) globalThis.localStorage = previous;
    else delete globalThis.localStorage;
  }
});
