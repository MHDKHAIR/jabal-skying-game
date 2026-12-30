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
import { newRun, step } from "../src/run.js";
import { zermatt, rockies, regions } from "../src/regions.js";
import { board, selectRegion, stations, travelTo } from "../src/resort.js";
import { recorder, sample } from "../src/replay.js";
import {
  forecast,
  forecasts,
  updateWeather,
  visibility,
  weatherChoice,
  weatherLabel,
  weatherTime,
} from "../src/weather.js";

test.afterEach(() => selectRegion(zermatt));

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

for (const region of regions) {
  test(
    region.name + " storm crosses the valley, middle and summit in order",
    () => {
      selectRegion(region);
      const peaks = [];
      for (const stop of stations.toReversed()) {
        let peak = 0,
          highest = 0;
        let previous = forecast("auto", 0, stop);
        assert.equal(weatherLabel(previous), "Clear");
        for (let i = 1; i <= region.storm.period * 10; i++) {
          const now = forecast("auto", i / 10, stop);
          for (const key of ["wind", "mist", "snow", "blizzard"]) {
            assert.ok(now[key] >= 0 && now[key] <= 1);
            assert.ok(Math.abs(now[key] - previous[key]) < 0.02);
          }
          if (now.snow > highest) {
            highest = now.snow;
            peak = i / 10;
          }
          previous = now;
        }
        assert.ok(highest > 0.5);
        assert.ok(!peaks.length || peak > peaks.at(-1));
        peaks.push(peak);
        assert.deepEqual(previous, forecast("auto", 0, stop));
      }
      assert.equal(
        weatherLabel(forecast("auto", peaks[0], stations[0])),
        "Clear",
      );
      assert.equal(
        weatherLabel(forecast("auto", peaks.at(-1), stations[0])),
        "Blizzard",
      );
      assert.equal(
        weatherLabel(forecast("auto", peaks.at(-1), stations[4])),
        "Clear",
      );
    },
  );
}

test("the storm reaches the eastern peaks from opposite directions", () => {
  selectRegion(zermatt);
  assert.equal(weatherLabel(forecast("auto", 95, zermatt.eastPeak)), "Fog");
  assert.equal(weatherLabel(forecast("auto", 95)), "Blizzard");
  selectRegion(rockies);
  assert.equal(
    weatherLabel(forecast("auto", 85, rockies.eastPeak)),
    "Blizzard",
  );
  assert.equal(weatherLabel(forecast("auto", 85)), "Fog");
});

test("Auto blizzards briefly interrupt heavy snow high above the valley", () => {
  for (const region of regions) {
    selectRegion(region);
    const here = (time) => weatherLabel(forecast("auto", time, stations[0]));
    assert.equal(here(92), "Heavy snow");
    assert.equal(here(97), "Blizzard");
    assert.equal(here(104), "Heavy snow");
    assert.equal(here(97 + region.storm.period), "Blizzard");
    for (let t = 0; t < region.storm.period; t++)
      assert.equal(forecast("auto", t, stations[4]).blizzard, 0);
  }
});

test("blizzard gusts shorten visibility, move flakes faster and rewind with replay", () => {
  const r = newRun();
  const clip = recorder();
  updateWeather(r, forecasts.snowyWind);
  assert.equal(weatherLabel(r), "Heavy snow");
  assert.equal(visibility(r, 255), 86);
  updateWeather(r, forecasts.snowyWind, 1);
  const travel = r.windTravel;
  updateWeather(r, forecasts.blizzard);
  updateWeather(r, forecasts.blizzard, 1);
  assert.ok(r.windTravel > 2 * travel);
  const distance = visibility(r, 255);
  assert.ok(distance >= 42 && distance < 60);
  assert.equal(visibility(r, 410), distance);
  assert.ok(visibility({ ...r, sport: "wing" }, 255) > 85);
  clip.record(r, {});
  r.time = 1;
  assert.ok(visibility(r, 255) < distance);
  for (let i = 0; i < 540; i++) {
    updateWeather(r, forecasts.sunny, 1 / 90);
    r.time += 1 / 90;
    clip.record(r, {});
  }
  assert.equal(weatherLabel(r), "Clear");
  assert.ok(visibility(r, 255) > 230);
  const frames = clip.clip();
  const mid = sample(frames, 0.5).r;
  assert.ok(mid.blizzard < 1 && mid.blizzard > frames[1].r.blizzard);
  assert.equal(visibility(sample(frames, 0).r, 255), distance);
});

test("altitude changes exposure even above the same patch of snow", () => {
  const stop = stations[2];
  const ground = forecast("auto", 65, stop);
  const airborne = forecast("auto", 65, { ...stop, jump: 500 });
  assert.ok(ground.snow > airborne.snow);
  assert.ok(airborne.mist > ground.mist);
  assert.ok(forecast("auto", 74, { ...stop, jump: 500 }).snow > ground.snow);
});

test("Auto advances through lift travel and overrides with daylight fixed", () => {
  const r = newRun();
  r.weatherOffset = 51;
  r.timeMode = "fixed";
  assert.ok(travelTo(r, 1));
  assert.ok(board(r, 0));
  const start = r.minute;
  for (let i = 0; i < 2701; i++) {
    updateWeather(r, forecast("sunny", weatherTime(r), r), 1 / 90);
    step(r, {}, r.snow, 1 / 90);
  }
  assert.equal(r.minute, start);
  assert.equal(r.ride, null);
  assert.equal(r.snow, 0);
  assert.equal(weatherLabel(forecast("auto", weatherTime(r), r)), "Fog");
  const clip = recorder();
  for (let i = 0; i < 1500; i++) {
    updateWeather(r, forecast("auto", weatherTime(r), r), 1 / 90);
    step(r, {}, r.snow, 1 / 90);
    clip.record(r, {});
  }
  assert.ok(r.snow > 0.9 && r.wind > 0.8);
  const frames = clip.clip();
  const fog = sample(frames, 320.5).r;
  assert.ok(fog.mist > 0.5 && fog.snow < 0.18);
  assert.ok(fog.mist > frames[320].r.mist && fog.mist < frames[321].r.mist);
  const elapsed = weatherTime(r);
  assert.ok(travelTo(r, 4));
  updateWeather(r, forecast("auto", weatherTime(r), r));
  assert.equal(weatherTime(r), elapsed);
  assert.equal(weatherLabel(r), "Clear");
  assert.ok(sample(frames, 1499).r.snow > 0.9);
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
