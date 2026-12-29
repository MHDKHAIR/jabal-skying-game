import test from "node:test";
import assert from "node:assert/strict";
import { BufferAttribute } from "three";
import { writeSpindrift } from "../src/effects.js";
import {
  caves,
  ice,
  lake,
  surface,
  caveLength,
  caveRadius,
} from "../src/mountain.js";
import { newRun } from "../src/run.js";
import { recorder, sample } from "../src/replay.js";
import {
  forecast,
  forecasts,
  stageSeconds,
  updateWeather,
  weatherChoice,
} from "../src/weather.js";

test("manual weather stays fixed and previous snow preferences still work", () => {
  assert.equal(weatherChoice(undefined, true), "snowy");
  assert.equal(weatherChoice(undefined, false), "sunny");
  assert.equal(weatherChoice("auto", true), "auto");
  assert.equal(weatherChoice("constructor"), "sunny");
  const combinations = new Set();
  for (const [choice, target] of Object.entries(forecasts)) {
    assert.equal(forecast(choice, 999), target);
    const r = newRun();
    updateWeather(r, forecast(choice));
    combinations.add([r.snow, r.wind].join());
  }
  assert.deepEqual(combinations, new Set(["0,0", "0,1", "1,0", "1,1"]));
});

test("snow settles on clothing, rewinds with a clip and sheds in shelter and sun", () => {
  const r = newRun();
  const recording = recorder();
  updateWeather(r, forecasts.snowy);
  assert.equal(r.clothingSnow, 0);
  for (let i = 0; i < 900; i++) {
    updateWeather(r, forecasts.snowy, 1 / 90);
    recording.record(r, {});
  }
  const covered = r.clothingSnow;
  assert.ok(covered > 0.8 && covered < 1);
  const clip = recording.clip();
  assert.equal(sample(clip, 899).r.clothingSnow, covered);
  const partial = sample(clip, 90.5).r.clothingSnow;
  assert.ok(
    partial > clip[90].r.clothingSnow && partial < clip[91].r.clothingSnow,
  );
  Object.assign(r, caves[0]);
  updateWeather(r, forecasts.snowy, 1);
  assert.ok(r.clothingSnow < covered);
  r.x = 0;
  for (let i = 0; i < 2700; i++) updateWeather(r, forecasts.sunny, 1 / 90);
  assert.ok(r.clothingSnow < 0.06);
  assert.equal(sample(clip, 899).r.clothingSnow, covered);
});

test("Auto changes one condition per stage, cycles and can be overridden", () => {
  const stages = ["sunny", "sunnyWind", "snowyWind", "snowy", "sunny"];
  for (const [i, key] of stages.entries()) {
    const time = i * stageSeconds;
    assert.equal(forecast("auto", time), forecasts[key]);
    assert.equal(forecast("auto", time + stageSeconds - 0.01), forecasts[key]);
  }
  const r = newRun();
  updateWeather(r, forecast("auto", stageSeconds));
  for (let i = 0; i < 540; i++)
    updateWeather(r, forecast("snowy", stageSeconds), 1 / 90);
  assert.ok(r.snow > 0.95 && r.wind < 0.05);
});

test("wind lifts powder ahead in sunshine, follows terrain and avoids caves and ice", () => {
  const r = newRun();
  updateWeather(r, forecasts.sunnyWind);
  const grains = new BufferAttribute(new Float32Array(4000 * 3), 3);
  const mist = new BufferAttribute(new Float32Array(1000 * 3), 3);
  const field = () => {
    const { count, wisps } = writeSpindrift(r, surface, grains, mist);
    assert.ok(wisps > 0 && wisps <= mist.count);
    assert.ok(count > 0 && count <= grains.count);
    let ahead = 0;
    for (let i = 0; i < count; i++) {
      const x = grains.getX(i),
        y = grains.getY(i),
        d = -grains.getZ(i);
      assert.ok(y > surface(x, d));
      assert.ok(!ice(x, d));
      for (const c of caves)
        assert.ok(
          Math.abs(x - c.x) >= caveRadius ||
            Math.abs(d - c.d) >= caveLength / 2,
        );
      if (
        Math.abs(x - r.x) < 6 &&
        d > r.d &&
        d < r.d + 18 &&
        y - surface(x, d) > 0.3
      )
        ahead++;
    }
    return ahead;
  };
  assert.ok(field() > 0);
  const start = grains.array.slice();
  updateWeather(r, forecasts.sunnyWind, 0.1);
  field();
  assert.notDeepEqual(grains.array, start);
  r.windTravel = 0;
  field();
  assert.deepEqual(grains.array, start);
  for (const { x, d } of [...caves, lake]) {
    Object.assign(r, { x, d });
    field();
  }
});
