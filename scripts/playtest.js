import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { line } from "../src/mountain.js";
import { newPlayerRun, step } from "../src/run.js";

// Plan a clean descent with the same controls available to the player.
// The browser receives only key presses or touches, never a position update.
function descent() {
  const run = newPlayerRun();
  const inputs = [];
  for (let i = 0; i < 2000 && !run.downhillResult; i++) {
    const offset =
      line(run.d + run.speed * 0.38) - run.x - run.turn * run.speed * 0.25;
    const direction = offset > 2 ? "right" : offset < -2 ? "left" : null;
    if (inputs.at(-1)?.direction !== direction)
      inputs.push({ direction, frames: 0 });
    inputs.at(-1).frames++;
    const keys = { left: direction === "left", right: direction === "right" };
    for (let j = 0; j < 12; j++) step(run, keys, 0, 1 / 90);
  }
  assert.equal(run.downhillResult?.passed, 24);
  return { inputs, elapsed: run.downhillResult.elapsed };
}

async function play(page, url, touch, route, webgpu) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  // Advance 12 physics ticks per draw regardless of browser or input latency.
  await page.addInitScript(() => {
    // Three's WebGPU renderer schedules a callback alongside the game loop.
    // Run each callback once per tick, leaving new requests for the next one.
    const pending = new Map();
    let now = 0,
      id = 0;
    performance.now = () => now;
    window.requestAnimationFrame = (callback) => {
      pending.set(++id, callback);
      return id;
    };
    window.cancelAnimationFrame = (key) => pending.delete(key);
    window.advance = (count) => {
      for (let i = 0; i < count; i++) {
        now += 133.334;
        for (const [key, callback] of [...pending]) {
          if (pending.delete(key)) callback(now);
        }
      }
    };
  });
  const advance = (frames = 1) =>
    page.evaluate((n) => window.advance(n), frames);
  const find = (selector) => page.locator(selector);
  const hit = (button) => (touch ? button.tap() : button.click());
  const action = (name) => hit(find(`[data-action="${name}"]`));
  const press = (key) => page.keyboard.press(key);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("jabal-v1")));
  async function visit(name) {
    if (touch) await action("map");
    else await press("m");
    await hit(find("[data-place]").filter({ hasText: name }));
    await advance();
  }

  // Playwright's tap ends immediately. Hold a finger on the actual button
  // while the game advances, including pointer capture and release.
  const session = touch && (await page.context().newCDPSession(page));
  async function hold(control, frames) {
    if (!control) return advance(frames);
    if (!touch) {
      const key = { left: "a", right: "d", push: "w", brake: "s" }[control];
      await page.keyboard.down(key);
      await advance(frames);
      return page.keyboard.up(key);
    }
    const box = await find(`[data-key="${control}"]`).boundingBox();
    assert.ok(box, `Missing touch control: ${control}`);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    await advance(frames);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }

  if (loss && webgpu)
    await page.addInitScript(() => {
      const request = GPUAdapter.prototype.requestDevice;
      GPUAdapter.prototype.requestDevice = async function (...args) {
        const device = await request.apply(this, args);
        window.destroyDevice = () => device.destroy();
        return device;
      };
    });
  async function interrupt(replay = false) {
    const before = await saved();
    const world = find("#world");
    const previous = await world.elementHandle();
    const time = await find("#time").textContent();
    const tick = replay && (await find(".replay input").inputValue());
    // A renderer reset should use the existing mountain images, including
    // when the network is unavailable during the interruption.
    await page.context().setOffline(true);
    const retry = touch && !webgpu && !replay;
    const renderer = await previous.evaluate((canvas, failOnce) => {
      if (failOnce) {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (type === "webgl2" && this.id === "world" && this !== canvas) {
            HTMLCanvasElement.prototype.getContext = get;
            throw new Error("Simulated replacement failure");
          }
          return get.call(this, type, ...args);
        };
      }
      if (canvas.dataset.renderer === "webgpu") window.destroyDevice();
      else
        canvas
          .getContext("webgl2")
          .getExtension("WEBGL_lose_context")
          .loseContext();
      return canvas.dataset.renderer;
    }, retry);
    await page.waitForFunction((canvas) => !canvas.isConnected, previous, {
      polling: 50,
    });
    if (retry) {
      const again = find(".graphics-recovery .primary");
      await again.waitFor();
      assert.match(
        errors.shift() ?? "",
        /WebGLRenderer: Simulated replacement failure/,
      );
      await advance(10);
      assert.equal(await find("#time").textContent(), time);
      await hit(again);
    }
    await find(".graphics-recovery").waitFor({ state: "detached" });
    await page.context().setOffline(false);
    assert.equal(await world.getAttribute("data-renderer"), "webgl2");
    await advance(10);
    assert.equal(await find("#time").textContent(), time);
    assert.deepEqual(await saved(), before);
    if (replay) {
      assert.equal(await find(".replay input").inputValue(), tick);
      await hit(find("[data-control=previous]"));
      await advance();
      assert.equal(
        Number(await find(".replay input").inputValue()),
        Number(tick) - 1,
      );
    } else {
      assert.ok(await find("dialog.pause").isVisible());
      await action("resume");
    }
    console.log(
      renderer,
      "loss recovered on WebGL 2 during",
      replay ? "replay" : "play",
    );
  }
  await page.goto(url);
  await action("display");
  const showFps = page.getByRole("checkbox", { name: "Show FPS" });
  assert.equal(await showFps.isChecked(), false);
  await hit(showFps);
  await hit(find("[data-quality=performance]"));
  await action("activity");
  await find("select[name=activity]").selectOption("private");
  await action("close");
  const mountainTime = () => find("#mountain-time time").textContent();
  const progression = find("select[name=timeMode]");
  const capture = (name) =>
    page.screenshot({
      path: `node_modules/.jabal-materials/${webgpu ? "webgpu" : "webgl2"}-${touch ? "touch" : "desktop"}-${name}.png`,
    });
  const renderer = webgpu ? "webgpu" : "webgl2";
  if (process.argv.includes("--avalanche")) {
    const title = () => find("#trick b").textContent();
    const detail = () => find("#trick small").textContent();
    const call = () => (touch ? action("rescue") : press("e"));
    const reset = async () => {
      await action("pause");
      await action("restart");
      await find("dialog").waitFor({ state: "hidden" });
      await visit("West Shoulder");
    };
    await find("select[name=weather]").selectOption("snowy");
    await action("start");
    await find("#gates").waitFor();
    assert.equal(await find("#world").getAttribute("data-renderer"), renderer);
    await visit("West Shoulder");
    await advance(188);
    assert.equal(await title(), "Snow cracking");
    await capture("fracture");
    await advance(17);
    assert.equal(await title(), "Caught in avalanche");
    assert.ok(await find('[data-action="rescue"]').isHidden());
    await capture("slide");
    await advance(20);
    assert.equal(await title(), "Fully buried");
    assert.match(
      await find('[data-action="stand"]').textContent(),
      /Dig out · 12 s/,
    );
    assert.match(
      await detail(),
      /Air left 1\d\.\d s\nPatrol estimate 6 s \+ 3 s to dig/,
    );
    assert.ok(await find("#toast").isHidden());
    await capture("buried");
    await advance(12);
    assert.equal(await title(), "Fully buried");
    await call();
    await advance();
    assert.equal(await title(), "Patrol en route");
    assert.match(await detail(), /Patrol arrives in 6 s/);
    assert.ok(await find('[data-action="rescue"]').isHidden());
    const clocks = await detail();
    await action("pause");
    await advance(20);
    await action("resume");
    assert.equal(await detail(), clocks);
    await advance(35);
    assert.match(await detail(), /Patrol arrives in 2 s/);
    await capture("patrol");
    await advance(12);
    assert.equal(await title(), "Patrol digging");
    await advance(21);
    assert.equal(await find(".hud.recovering").count(), 0);
    await action("pause");
    await action("replay");
    assert.deepEqual(errors, []);
    await advance(20);
    assert.match(await find(".film-caption").textContent(), /avalanche/i);
    await hit(find("[data-control=exit]"));
    await action("resume");
    await reset();
    await advance(105);
    if (touch) await action("swap");
    await hold("push", 6);
    assert.equal(await title(), "Slab triggered");
    await advance(32);
    assert.equal(await title(), "Partially buried");
    assert.match(await detail(), /Air left (2[89]|30)\.\d s/);
    await capture("partial");
    if (touch) await action("stand");
    else await press("r");
    await advance();
    assert.equal(await title(), "Digging out");
    assert.match(await detail(), /Dig out in 3 s/);
    await advance(24);
    assert.equal(await find(".hud.recovering").count(), 0);
    await hit(find("[data-travel=ski]"));
    await advance(18);
    assert.ok(Number(await find("#speed").textContent()) > 5);
    await reset();
    await advance(185);
    assert.equal(await title(), "Snow cracking");
    await hold("brake", 20);
    await capture("escape");
    await advance(35);
    assert.equal(await find(".hud.recovering").count(), 0);
    assert.ok(await find("#trick").isHidden());
    await travel("rockies");
    await travel("zermatt");
    await visit("West Shoulder");
    await advance(30);
    assert.ok(await find("#trick").isHidden());
    assert.equal(await find(".hud.recovering").count(), 0);
    await travel("rockies");
    await visit("Bow Shoulder");
    await advance(210);
    assert.equal(await title(), "Snow cracking");
    await travel("zermatt");
    await page.reload();
    await find("select[name=weather]").selectOption("blizzard");
    await action("daylight");
    await hit(find('[data-minute="1320"]'));
    await action("apply-time");
    await action("start");
    await find("#gates").waitFor();
    await advance(132);
    assert.equal(await mountainTime(), "22:00");
    await action("map");
    const zones = find(".destinations .risk");
    assert.equal(await zones.count(), 3);
    assert.equal(await zones.first().textContent(), "High");
    await capture("danger");
    await hit(
      find(".destinations [data-place]").filter({ hasText: "Kestrel Chute" }),
    );
    await advance(6);
    assert.equal(await title(), "Snow cracking");
    await capture("night-warning");
    await advance(36);
    assert.equal(await title(), "Fully buried");
    await call();
    await advance();
    assert.match(await detail(), /Patrol arrives in 9 s/);
    await advance(72);
    assert.equal(await title(), "Patrol digging");
    await capture("night-rescue");
    await advance(22);
    assert.equal(await find(".hud.recovering").count(), 0);
    await action("map");
    assert.equal(await zones.first().textContent(), "Settling");
    await hit(
      find(".destinations [data-place]").filter({ hasText: "Larch Couloir" }),
    );
    await advance(3);
    assert.equal(await title(), "Snow cracking");
    await advance(185);
    assert.equal(await title(), "Out of air");
    assert.ok(await find('[data-action="rescue"]').isHidden());
    await capture("timeout");
    if (touch) await action("stand");
    else await press("r");
    await advance(2);
    assert.equal(await find(".hud.recovering").count(), 0);
    assert.ok(await find('[data-action="map"]').isVisible());
    assert.deepEqual(errors, []);
    console.log(
      "Avalanche warning, patrol call, countdowns, replay, self-rescue, escape, map danger, night blizzard and timeout passed",
    );
    return;
  }
  if (process.argv.includes("--weather")) {
    const choice = find("select[name=weather]");
    await choice.selectOption("auto");
    await page.reload();
    assert.equal(await choice.inputValue(), "auto");
    await action("start");
    await find("#gates").waitFor();
    assert.equal(await find("#world").getAttribute("data-renderer"), renderer);
    await visit("Valley");
    await advance(240);
    await capture("valley-snow");
    const report = (index) =>
      find(`[data-place="${index}"] .stop-weather`).textContent();
    await action("map");
    assert.equal(await report(0), "Clear");
    const valley = await report(4);
    assert.match(valley, /^Snow · [1-9]\d* cm fresh$/);
    await capture("weather-map");
    await advance(120);
    await hit(find('.destinations [data-place="4"]'));
    await advance();
    await action("pause");
    assert.match(await find(".local-weather").textContent(), /Here · Snow/);
    await capture("weather-pause");
    await choice.selectOption("sunny");
    assert.equal(await find(".local-weather").count(), 0);
    await action("resume");
    await advance(360);
    await action("pause");
    await choice.selectOption("auto");
    await action("resume");
    await visit("Summit");
    await action("pause");
    assert.match(
      await find(".local-weather").textContent(),
      /In 15 s · Blizzard/,
    );
    await action("resume");
    await advance(120);
    await capture("summit-blizzard");
    await action("map");
    assert.match(await report(0), /^Blizzard · [1-9]\d* cm fresh$/);
    assert.equal(await report(4), valley.replace("Snow", "Clear"));
    await action("close");
    await travel("rockies");
    await action("map");
    assert.equal(await report(0), "Blizzard");
    assert.equal(await report(4), "Clear");
    await action("close");
    await travel("zermatt");
    await action("map");
    assert.equal(await report(4), valley.replace("Snow", "Clear"));
    await action("close");
    await action("pause");
    await choice.selectOption("snowy");
    await action("resume");
    await visit("Slalom");
    await hold("push", 22);
    await capture("new-prints");
    await advance(160);
    await capture("filled-prints");
    assert.match(await find("#depth").textContent(), /Fresh · 1[0-6] cm/);
    await action("pause");
    await choice.selectOption("sunny");
    await action("resume");
    const settled = await find("#depth").textContent();
    await advance(60);
    assert.equal(await find("#depth").textContent(), settled);
    await action("pause");
    await action("restart");
    await find("dialog").waitFor({ state: "hidden" });
    await find("#gates").waitFor();
    await advance();
    assert.ok(await find("#depth").isHidden());
    await action("pause");
    await choice.selectOption("blizzard");
    await action("resume");
    await advance(60);
    assert.equal((await saved()).weather, "blizzard");
    await capture("manual-blizzard");
    await page.reload();
    assert.equal(await choice.inputValue(), "blizzard");
    assert.deepEqual(errors, []);
    console.log(
      "Regional storms, blizzards, map, override, travel and Auto passed",
    );
    return;
  }
  await capture("menu");
  await action("daylight");
  await hit(find('[data-minute="1320"]'));
  assert.equal(await progression.inputValue(), "fixed");
  await capture("settings");
  await action("apply-time");
  await page.reload();
  assert.equal(await find(".time-button b").textContent(), "22:00");
  await action("start");
  await find("#gates").waitFor();
  await advance(12);
  assert.equal(await mountainTime(), "22:00");
  await visit("Alpine Village");
  await advance(12);
  assert.equal(await mountainTime(), "22:00");
  await capture("village");
  assert.deepEqual(errors, []);
  await action("pause");
  await action("daylight");
  assert.equal(await progression.inputValue(), "fixed");
  await progression.selectOption("auto");
  await action("apply-time");
  await advance(16);
  assert.equal(await mountainTime(), "22:02");
  await action("pause");
  await action("daylight");
  await find("#minute").fill("960");
  assert.equal(await progression.inputValue(), "fixed");
  await progression.selectOption("auto");
  await action("apply-time");
  await page.reload();
  assert.equal((await saved()).timeMode, "auto");
  console.log("Fixed night, village travel, Auto and saved time passed");
  await action("start");
  await find("#gates").waitFor();
  assert.equal(await find("#world").getAttribute("data-renderer"), renderer);
  if (process.argv.includes("--map")) {
    await advance(10);
    const time = await find("#time").textContent();
    await action("map");
    const area = await find(".relief canvas").boundingBox();
    assert.ok(area?.height > 150);
    assert.equal(await find(".map-clue").count(), 7);
    const x = area.x + area.width / 2,
      y = area.y + area.height / 2;
    const location = () => find(".map-rider").getAttribute("style");
    const start = await location();
    if (touch) {
      const contact = (type, gap) =>
        session.send("Input.dispatchTouchEvent", {
          type: "touch" + type,
          touchPoints: gap
            ? [
                { x: x - gap, y, id: 0 },
                { x: x + gap, y, id: 1 },
              ]
            : [],
        });
      await contact("Start", 40);
      await contact("Move", 80);
      await contact("End");
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 55, y + 20);
      await page.mouse.up();
      assert.notEqual(await location(), start);
      await page.mouse.wheel(0, -300);
    }
    await page.waitForFunction(
      () => !document.querySelector('[data-map="out"]').disabled,
      null,
      { polling: 50, timeout: 3000 },
    );
    assert.notEqual(await location(), start);
    await hit(find('[data-map="reset"]'));
    assert.equal(await location(), start);
    await hit(find(".map-pin").filter({ hasText: "Kestrel Peak" }));
    assert.match(await find("figcaption").textContent(), /Kestrel Peak/);
    await advance(12);
    await action("close");
    assert.equal(await find("#time").textContent(), time);
    await visit("Crystal Lake");
    await hit(find("[data-travel=ski]"));
    await advance(36);
    assert.deepEqual((await saved()).discoveries.zermatt, ["crossing"]);
    await page.reload();
    await action("start");
    await find("#gates").waitFor();
    await advance();
    await action("map");
    await hit(find('.destinations [aria-label="Inspect Crystal Crossing"]'));
    await hit(find("figcaption button"));
    await advance();
    assert.ok(await find("[data-action=swap]").isVisible());
    await travel("rockies");
    await action("map");
    assert.equal(await find(".map-clue").count(), 7);
    assert.ok(
      await find('.destinations [aria-label="Inspect Elk Peak"]').isVisible(),
    );
    assert.deepEqual(errors, []);
    console.log(
      "3D map, discovery, fast travel after reload and region isolation passed",
    );
    return;
  }
  let elapsed = 0;
  for (const { direction, frames } of route.inputs) {
    await hold(direction, frames);
    if (elapsed < 720 && elapsed + frames >= 720) await capture("sunset");
    if (elapsed < 1140 && elapsed + frames >= 1140) await capture("downhill");
    if (loss && !touch && elapsed < 400 && elapsed + frames >= 400)
      await interrupt();
    elapsed += frames;
  }
  assert.equal(await find("#gates").textContent(), "24 / 24");
  assert.match(await mountainTime(), /^19:/);
  assert.equal((await saved()).skiTime4800, route.elapsed);
  // The controlled clock advances 133.334 ms per draw.
  assert.equal(await find(".readout #fps").textContent(), "7 FPS");
  await action("pause");
  assert.ok(await showFps.isChecked());
  await hit(showFps);
  await action("resume");
  await advance();
  assert.equal(await find("#fps").count(), 0);
  await action("pause");
  await hit(showFps);
  await action("resume");
  console.log("Valley reached with all 24 gates");

  await visit("High Pass");
  await hit(find('[data-station="0"]'));
  await advance(10);
  assert.equal(await find(".hud.riding").count(), 1);
  await action("skip");
  await advance();
  assert.ok((await saved()).earned.includes(15));
  await visit("West Cliff");
  if (touch) await action("launch");
  else await press("l");
  await advance(10);
  assert.equal(await find(".hud.wing").count(), 1);
  if (loss && touch && !webgpu) await interrupt();
  if (touch) await action("deploy");
  else await press("Space");
  for (let i = 0; i < 140 && (await find(".hud.wing").count()); i++)
    await advance();
  assert.equal(await find(".hud.wing").count(), 0);

  // In landscape the gear controls share a row with the steering buttons.
  await visit("Slalom");
  if (touch) await action("swap");
  else await press("g");
  await advance();
  if (touch) await hit(find("[data-travel=ski]"));
  else await press("1");
  await advance(20);
  assert.equal(await find(".hud.board:not(.walking)").count(), 1);

  // Start a flip too late to land it, then walk to the dropped board.
  if (touch) await hit(find("[data-key=jump]"));
  else await press("Space");
  await advance(5);
  if (touch) await hit(find("[data-key=front]"));
  else await press("w");
  await advance(12);
  assert.ok(await find("[data-action=stand]").isVisible());
  if (touch) await action("stand");
  else await press("r");
  await advance(30);
  await hold("push", 6);
  if (touch) await action("pickup");
  else await press("e");
  await advance();
  assert.equal(await find(".hud.recovering").count(), 0);

  if (touch) {
    await action("pause");
    await action("replay");
  } else await press("v");
  await advance(5);
  assert.equal(await find(".film-label #fps").textContent(), "7 FPS");
  const impact = find("[data-control=impact]");
  if (touch) await hit(impact);
  else await press("i");
  await advance();
  assert.equal(
    await find(".replay input").inputValue(),
    await impact.getAttribute("data-peak"),
  );
  await advance(8);
  assert.equal(await find(".film-label #fps").textContent(), "0 FPS");
  if (loss) await interrupt(true);
  if (touch) {
    await hit(find("[data-control=exit]"));
    await action("resume");
  } else await press("v");
  await advance();
  assert.ok(await find("#gates").isVisible());

  if (touch) {
    const contact = (type, ...points) =>
      session.send("Input.dispatchTouchEvent", {
        type: "touch" + type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    const centre = async (selector) => {
      const box = await find(selector).boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    await contact("Start", [250, 160], [590, 160]);
    await contact("Move", [330, 160], [510, 160]);
    await contact("End");
    await advance();
    assert.ok(await find(".recenter").isVisible());
    await action("closer");
    await action("farther");
    await action("recenter");
    await visit("Slalom");
    await hit(find("[data-travel=ski]"));
    await advance();
    const [x, y] = await centre(".steer-pad");
    const tuck = await centre(".tuck");
    await contact("Start", [x, y], tuck);
    await contact("Move", [x - 32, y], tuck);
    await advance();
    assert.ok(await find(".steer-pad.engaged").isVisible());
    assert.ok(await find(".tuck.held").isVisible());
    assert.ok(await find(".recenter").isHidden());
    await contact("Cancel");
    assert.equal(await find(".held,.engaged").count(), 0);
    const [jx, jy] = await centre("[data-key=jump]");
    await contact("Start", [jx, jy]);
    await advance();
    // Chrome uses real touch timestamps even with the game clock frozen.
    // An instantaneous flick can suppress the next tap across a reload.
    await page.waitForTimeout(70);
    await contact("Move", [jx, jy - 55]);
    await page.waitForTimeout(170);
    await contact("End");
    await advance();
    assert.match(await find("#trick b").textContent(), /Frontflip/);
    console.log(
      "Pinch zoom, steering with tuck, touch cancellation and jump swipe passed",
    );
  }
  const before = await saved();
  await page.reload();
  assert.deepEqual(await saved(), before);
  await action("goals");
  await find("dialog .goal").first().waitFor({ timeout: 5000 });
  assert.equal(await find(".goal.done").count(), before.earned.length);
  const time = [Math.floor(route.elapsed / 60), Math.floor(route.elapsed % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  assert.ok(
    (await find("dialog").textContent()).includes("4.8 km ski · " + time),
  );
  await action("close");
  await action("display");
  assert.ok(await showFps.isChecked());
  assert.equal(
    await find("[data-quality=performance]").getAttribute("aria-pressed"),
    "true",
  );
  await action("close");
  await action("activity");
  assert.equal(await find("select[name=activity]").inputValue(), "private");
  assert.deepEqual(await saved(), before);
  assert.deepEqual(errors, []);
  console.log(
    "Lift, flight, gear change, recovery, replay and profile reload passed",
  );

  // Cross the unmarked face with normal controls, starting in falling snow.
  // Use a fresh run so no previous jump or impact can satisfy these checks.
  await action("close");
  await find("select[name=weather]").selectOption("snowy");
  await action("start");
  await find("#gates").waitFor();
  await visit("West Shoulder");
  await hold("push", 30);
  assert.match(await find("#depth").textContent(), /Powder/);
  await visit("West Shoulder");
  if (touch) {
    await action("swap");
    await advance();
    await hit(find("[data-travel=ski]"));
  } else await press("1");
  await advance(45);
  await hold("right", 24);
  await advance(84);
  assert.equal(await find(".hud.flying").count(), 1);
  await advance(26);
  assert.equal(await find(".hud.flying").count(), 0);
  assert.equal(await find(".hud.recovering").count(), 0);
  assert.ok(Number(await find("#speed").textContent()) > 10);
  assert.deepEqual(errors, []);
  console.log("Snowy West Shoulder traverse and Glacier Drop landing passed");

  await visit("Kestrel Peak");
  if (touch) await hit(find("[data-travel=ski]"));
  else await press("1");
  await advance(90);
  assert.match(await find("#hint").textContent(), /Kestrel Peak/);
  await hold("left", 120);
  await advance(24);
  assert.equal(await find("#depth").textContent(), "Fresh · 16 cm");
  assert.equal(await find(".hud.recovering").count(), 0);
  assert.ok(Number(await find("#speed").textContent()) > 10);

  await visit("East Cliff");
  if (touch) await action("launch");
  else await press("l");
  await hold("right", 80);
  assert.equal(await find(".hud.wing").count(), 0);
  await advance(16);
  assert.match(await find("#hint").textContent(), /Kestrel Peak/);
  assert.deepEqual(errors, []);
  console.log("Kestrel Peak to Eagle Ridge and East Cliff flight back passed");

  const original = await saved();
  const beforePicker = await find("#time").textContent();
  await action("map");
  await action("regions");
  assert.ok(await find('[data-region="zermatt"]').isDisabled());
  await action("close");
  assert.ok(await find(".atlas").isVisible());
  await action("close");
  assert.equal(await find("#time").textContent(), beforePicker);
  assert.deepEqual(await saved(), original);
  async function travel(id) {
    await action("map");
    await action("regions");
    await hit(find(`[data-region="${id}"]`));
    await find("dialog").waitFor({ state: "hidden" });
    await find("#gates").waitFor();
    await advance();
    assert.equal((await saved()).region, id);
    assert.equal(await find("#world").getAttribute("data-renderer"), renderer);
    assert.ok(await find("[data-action=swap]").isVisible());
  }
  await travel("rockies");
  await visit("Elk Peak");
  if (touch) {
    await action("swap");
    await advance();
    await hit(find("[data-travel=ski]"));
  } else await press("1");
  await advance(90);
  assert.match(await find("#hint").textContent(), /Elk Peak.*Wolf Ridge/);
  await hold("left", 85);
  await advance(23);
  assert.match(await find("#depth").textContent(), /Fresh · 1[23] cm/);
  assert.equal(await find(".hud.recovering").count(), 0);
  assert.ok(Number(await find("#speed").textContent()) > 10);
  await travel("zermatt");
  await visit("Kestrel Peak");
  const returned = await saved();
  for (const key of Object.keys(original)) {
    if (key === "earned") {
      for (const id of original.earned) assert.ok(returned.earned.includes(id));
    } else assert.deepEqual(returned[key], original[key], key);
  }
  await page.reload();
  assert.match(await find(".location").textContent(), /Zermatt/);
  await action("regions");
  await hit(find('[data-region="rockies"]'));
  await find("dialog").waitFor({ state: "hidden" });
  await page.reload();
  assert.match(await find(".location").textContent(), /Canadian Rockies/);
  await action("goals");
  assert.match(await find("dialog h3").textContent(), /Canadian Rockies/);
  assert.equal((await saved()).skiTime4800, original.skiTime4800);
  assert.deepEqual(errors, []);
  console.log("Rockies crossing, return to Zermatt and saved region passed");
}

const route = descent();
const webgpu = process.argv.includes("--webgpu");
const loss = process.argv.includes("--loss");
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  for (const touch of [false, true]) {
    console.log(touch ? "Emulated touch" : "Desktop keyboard");
    const page = await browser.newPage(
      touch
        ? {
            viewport: { width: 844, height: 390 },
            deviceScaleFactor: 2,
            isMobile: true,
            hasTouch: true,
          }
        : { viewport: { width: 1280, height: 720 } },
    );
    const url = new URL(server.resolvedUrls.local[0]);
    if (webgpu) url.searchParams.set("renderer", "webgpu");
    await play(page, url.href, touch, route, webgpu);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
