import test from "node:test";
import assert from "node:assert/strict";
import { daylight, timeLabel } from "../src/daylight.js";
import { newRun, step } from "../src/run.js";
import { board, travelTo } from "../src/resort.js";
import { load } from "../src/progress.js";
import { recorder, sample } from "../src/replay.js";

function advance(r, seconds) {
  for (let i = 0; i < seconds * 90; i++) step(r, {}, 0, 1 / 90);
}

test("mountain clock rates leave race timing and ski physics unchanged", () => {
  const baseline = newRun();
  advance(baseline, 4);
  for (const [mode, label] of Object.entries({
    auto: "16:04",
    slow: "16:01",
    fast: "16:16",
    fixed: "16:00",
  })) {
    const r = newRun();
    r.timeMode = mode;
    advance(r, 4);
    assert.equal(timeLabel(r.minute), label);
    assert.equal(r.time, baseline.time);
    assert.equal(r.d, baseline.d);
    assert.equal(r.speed, baseline.speed);
  }
});

test("fast travel preserves the time and Auto resumes from a held minute on a lift", () => {
  const r = newRun();
  r.minute = 1439;
  r.timeMode = "fixed";
  assert.ok(travelTo(r, 0));
  assert.ok(board(r, 1));
  advance(r, 2);
  assert.equal(r.minute, 1439);
  r.timeMode = "auto";
  advance(r, 2);
  assert.equal(timeLabel(r.minute), "00:01");
  assert.ok(r.ride);
});

test("replay seeks across midnight and manual changes never sweep through midday", () => {
  const r = newRun();
  r.minute = 1439.995;
  const clip = recorder();
  clip.record(r, {});
  advance(r, 1 / 90);
  clip.record(r, {});
  r.minute = 360;
  r.timeMode = "fixed";
  clip.record(r, {});
  const frames = clip.clip();
  assert.equal(timeLabel(sample(frames, 2).r.minute), "06:00");
  assert.equal(timeLabel(sample(frames, 0.5).r.minute), "00:00");
  assert.equal(timeLabel(sample(frames, 0).r.minute), "23:59");
  assert.equal(timeLabel(r.minute), "06:00");
});

test("sunrise and sunset reverse the shadow direction only as direct light fades out", () => {
  const dawn = daylight(360),
    sunset = daylight(1080);
  assert.ok(dawn.z > 0 && sunset.z < 0);
  for (const phase of [dawn, sunset]) {
    assert.ok(phase.direct < 1e-10);
    assert.equal(phase.dusk, 1);
  }
  assert.equal(daylight(720).day, 1);
  assert.equal(daylight(720).night, 0);
  assert.equal(daylight(0).night, 1);
  for (let minute = 0; minute < 1440; minute++) {
    const { x, y, z } = daylight(minute);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-10);
  }
});

test("legacy profiles, saved choices and invalid clock settings load safely", (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let saved;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => JSON.stringify(saved) },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  for (const prefs of [
    {},
    { minute: 1440, timeMode: "constructor" },
    { minute: -1, timeMode: [] },
  ]) {
    saved = { ...prefs, record: 525 };
    const p = load();
    assert.equal(p.minute, 960);
    assert.equal(p.timeMode, "auto");
    assert.equal(p.record, 525);
  }
  saved = { minute: 0, timeMode: "fixed" };
  assert.equal(load().minute, 0);
  assert.equal(load().timeMode, "fixed");
});
