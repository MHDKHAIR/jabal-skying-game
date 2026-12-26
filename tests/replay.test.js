import test from "node:test";
import assert from "node:assert/strict";
import { recorder, fps, jumps, sample } from "../src/replay.js";
import { step, newRun, recover } from "../src/run.js";
import { travelTo, board, advanceLift } from "../src/resort.js";
import { interpolate, snapshot, suspension } from "../src/suspension.js";
import { forecasts, updateWeather } from "../src/weather.js";
import { surface } from "../src/mountain.js";
import { orbitCamera } from "../src/orbit.js";

test("a long session retains exactly 20 seconds, in order, with both endpoints", () => {
  const tape = recorder(),
    r = newRun();
  for (let i = 0; i <= 63 * fps; i++) {
    r.time = i / fps;
    tape.record(r, {}, false);
  }
  const frames = tape.clip();
  assert.equal(frames.length, 20 * fps + 1);
  assert.equal(sample(frames, -1).r.time, 43);
  assert.equal(sample(frames, frames.length).r.time, 63);
  frames.forEach(({ r }, i) => assert.equal(r.time, (43 * fps + i) / fps));
});

test("weather fades and reverses at the same pace in live play and replay", () => {
  const tape = recorder();
  const r = newRun();
  tape.record(r, {});
  assert.equal(r.snow, 0);
  for (let i = 0; i < 6 * fps; i++) {
    updateWeather(r, forecasts.snowyWind, 1 / fps);
    tape.record(r, {});
  }
  const peak = snapshot(r);
  assert.ok(peak.snow > 0.95 && peak.snow < 0.96);
  assert.equal(peak.wind, peak.snow);
  updateWeather(r, forecasts.sunny, 1 / fps);
  tape.record(r, {});
  assert.ok(r.snow < peak.snow && r.wind < peak.wind);
  assert.ok(r.windTravel > peak.windTravel);
  const frames = tape.clip();
  for (const t of [0, 0.25, 0.5, 1]) {
    const live = interpolate(peak, r, t);
    const replay = sample(frames, frames.length - 2 + t).r;
    for (const key of ["snow", "wind", "windTravel"])
      assert.equal(live[key], replay[key]);
  }
});

test("backflip replay keeps trick history, peak, score and impact without modifying live play", () => {
  const r = newRun(true),
    tape = recorder();
  r.pending = "back";
  for (let i = 0; i < 8 * fps; i++) {
    step(r, {}, 0, 1 / fps);
    tape.record(r, {}, false);
  }
  const live = structuredClone(r);
  const frames = tape.clip(),
    markers = jumps(frames);
  assert.equal(markers.length, 1);
  const { start, peak } = markers[0];
  assert.ok(peak > start);
  assert.deepEqual(frames[start].r.air.tricks, []);
  assert.equal(frames[peak].r.jump, Math.max(...frames.map((f) => f.r.jump)));
  assert.equal(r.score, 750);
  assert.ok(frames.some((f) => f.motion.shock > 0.3));
  const pose = structuredClone(sample(frames, peak + 0.5));
  for (let i = frames.length - 1; i >= 0; i -= 0.5) sample(frames, i);
  assert.deepEqual(sample(frames, peak + 0.5), pose);
  assert.deepEqual(r, live);
});

test("a clip may start or end airborne and contains a separate marker for each jump", () => {
  const frames = [2, 3, 1, 0, 0, 1, 5].map((jump) => ({
    r: { jump, air: !!jump },
  }));
  assert.deepEqual(jumps(frames), [
    { start: 0, peak: 1 },
    { start: 5, peak: 6 },
  ]);
});

test("recovery, fast travel, boarding and lift skips are cuts, cabin travel is continuous", () => {
  const r = newRun(),
    tape = recorder(),
    snap = () => tape.record(r, {}, false);
  r.x = 9;
  snap();
  recover(r);
  snap();
  travelTo(r, 0);
  snap();
  assert.ok(board(r, 1));
  snap();
  advanceLift(r, 1);
  snap();
  advanceLift(r, 30);
  snap();
  const frames = tape.clip();
  for (const pos of [0, 1, 2, 4])
    assert.equal(sample(frames, pos + 0.75), frames[pos]);
  assert.equal(frames[3].r.ride.elapsed, 0);
  assert.equal(frames[4].r.ride.elapsed, 1);
  assert.equal(sample(frames, 3.5).r.d, (frames[3].r.d + frames[4].r.d) / 2);
  assert.equal(sample(frames, 5).r.ride, null);
});

test("scrubbing stored poses never advances the live suspension filters", () => {
  const live = suspension(),
    reference = suspension(),
    r = newRun();
  live(r, 0, surface);
  reference(r, 0, surface);
  r.pitch = -0.42;
  const recorded = { pitch: 0.4, bank: 0.01, back: 4, y: 0, cameraY: 2 };
  for (let i = 0; i < fps; i++)
    assert.equal(live(r, 1 / fps, surface, recorded).pitch, 0.4);
  assert.equal(
    live(r, 1 / fps, surface).pitch,
    reference(r, 1 / fps, surface).pitch,
  );
});

test("weather, leg motion and pole stroke are preserved between ticks", () => {
  const tape = recorder(),
    r = newRun();
  for (let i = 0; i < fps * 2; i++) {
    if (i) updateWeather(r, forecasts.snowy, 1 / fps);
    tape.record(r, { brake: i > 0 });
  }
  const frames = tape.clip();
  assert.equal(frames[0].r.snow, 0);
  const half = sample(frames, 0.5);
  assert.ok(half.r.snow > 0 && half.r.snow < frames[1].r.snow);
  assert.ok(
    half.motion.brake > 0 && half.motion.brake < frames[1].motion.brake,
  );
  const i = frames.findIndex(
    (f, i) => i > 0 && f.motion.stroke < frames[i - 1].motion.stroke,
  );
  assert.ok(i > 0 && Math.cos(sample(frames, i - 0.5).motion.stroke) > 0.99);
});

test("changing a review camera does not change the live viewing angle", () => {
  const live = orbitCamera(),
    review = orbitCamera();
  live.rotate(30, 12, 400, 600);
  const angle = live.yaw;
  review.setAngle(Math.PI, 0.15, 4);
  assert.equal(review.yaw, Math.PI);
  assert.equal(review.active, true);
  review.reset();
  assert.equal(live.yaw, angle);
  assert.equal(live.active, true);
});
