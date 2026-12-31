import { regions, regionById } from "./regions.js";
import { version } from "../package.json";
import { timeLabel, dayMinutes } from "./daylight.js";
import { sampleSnow, snowSeason } from "./snowpack.js";
import { cameraGesture, padInput, swipeTrick } from "./touch.js";
import { presets, qualityKey, activityLevels, activityKey } from "./quality.js";
import { collectGear, nearestGear, pickupReach } from "./recovery.js";
import {
  burialStatus,
  callPatrol,
  canCallPatrol,
  canDig,
  shovelSeconds,
  slideWarning,
} from "./avalanche.js";
import {
  forecast,
  forecasts,
  weatherLabel,
  weatherTime,
  updateWeather,
  weatherChoice,
} from "./weather.js";
import { rings, canLaunch, atCliff } from "./flight.js";
import "@fontsource/barlow-condensed/latin-900-italic.css";
import "./style.css";
import {
  selectRegion,
  discoverySites,
  unlocked,
  setTravel,
  swapGear,
  travelTo,
  board,
  nearby,
  stations,
  advanceLift,
} from "./resort.js";
import { resortMap } from "./map.js";
import { icon } from "./icons.js";
import {
  load,
  save,
  recordsFor,
  goals,
  xp,
  check,
  discover,
  recordResults,
} from "./progress.js";
import { displayTrick } from "./freestyle.js";
import {
  park,
  cliffs,
  crestD,
  inPark,
  cornices,
  features,
  region,
  lake,
  ice,
  finish,
  altitude,
  westLimit,
  eastLimit,
  saddleX,
  eastPeak,
  surface,
  gates,
  lips,
} from "./mountain.js";
import { initSound, silence, gearSound, updateSound } from "./audio.js";

const $ = (s) => document.querySelector(s);
const screen = $("#screen"),
  modal = $("dialog");
let canvas = $("#world"),
  loadingView,
  requestedRenderer = new URLSearchParams(location.search).get("renderer");
const profile = load();
const releasedByRegion = new Map();
const chaseScale = () => (matchMedia("(pointer: coarse)").matches ? 1.2 : 1);
profile.quality = qualityKey(profile.quality);
profile.activity = activityKey(profile.activity);
selectRegion(regionById(profile.region));
const sports = { ski: "Ski", board: "Snowboard", wing: "Wingsuit" };
const num = (n) => Math.round(n).toLocaleString("en-US");
const two = (n) => String(n).padStart(2, "0");
const clock = (t) => two(Math.floor(t / 60)) + ":" + two(Math.floor(t % 60));
let previousTick,
  snowfields,
  advanceWildlife,
  advanceTraffic,
  recording,
  playback,
  view,
  game,
  run,
  mode = "menu",
  panel = "",
  candidate = 0,
  keys = {},
  last = 0,
  acc = 0,
  noticeTimer;
const locker = { angle: 0.48, pose: "stand", zoom: false };
function notify(message) {
  clearTimeout(noticeTimer);
  $("#toast").textContent = message;
  noticeTimer = setTimeout(() => ($("#toast").textContent = ""), 2900);
}
function clearWeatherNotice() {
  const toast = $("#toast");
  if (toast.textContent.startsWith("Weather · ")) toast.textContent = "";
}
function button(action, symbol, label = "", cls = "") {
  return `<button class="${cls}" data-action="${action}">${icon(symbol)}${label}</button>`;
}
function circle(action, symbol, label) {
  return `<button class="circle" aria-label="${label}" title="${label}" data-action="${action}">${icon(symbol)}</button>`;
}
function sound() {
  return circle(
    "sound",
    profile.sound ? "Volume2" : "VolumeX",
    profile.sound ? "Mute sound" : "Enable sound",
  );
}
function soundOptions() {
  return `<div class="sound-mix">
    ${sound()}
    ${["ambience", "effects"]
      .map(
        (key) => `
      <label for="${key}">${key === "ambience" ? "Ambience" : "Effects"}</label>
      <input type="range" id="${key}" min="0" max="100" value="${profile[key]}" ${profile.sound ? "" : "disabled"}>
      <output for="${key}">${profile[key]}%</output>`,
      )
      .join("")}
  </div>`;
}
function qualityOptions() {
  return `<div class="weather graphics" role="group" aria-label="Graphics quality">${Object.entries(
    presets,
  )
    .map(
      ([value, p]) =>
        `<button data-action="quality" data-quality="${value}" aria-pressed="${profile.quality === value}">${p.label}</button>`,
    )
    .join("")}</div>
    <label class="fps-option">Show FPS
      <input type="checkbox" name="showFps" ${profile.showFps ? "checked" : ""}>
    </label>`;
}
function activityOptions() {
  return `<label class="weather forecast">${icon("Users")}Mountain activity
    <select aria-label="Mountain activity" name="activity">
    ${Object.entries(activityLevels)
      .map(
        ([key, count]) =>
          `<option value="${key}" ${key === profile.activity ? "selected" : ""}>${key[0].toUpperCase() + key.slice(1)} · ${count}</option>`,
      )
      .join("")}
    </select></label>`;
}
function resetTraffic() {
  const count = activityLevels[profile.activity];
  advanceTraffic = count ? game.traffic(count) : null;
  run.traffic = advanceTraffic?.(run);
}
function weather() {
  const paused = mode === "pause";
  const time = paused ? weatherTime(run) : 0;
  const current = forecast(profile.weather, time, paused ? run : undefined);
  const report =
    paused && profile.weather === "auto"
      ? `<small class="local-weather">Here · ${weatherLabel(current)} &nbsp; / &nbsp; In 15 s · ${weatherLabel(forecast("auto", time + 15, run))}</small>`
      : "";
  const choices = { auto: { label: "Auto" }, ...forecasts };
  return `<label class="weather forecast">
    ${icon(current.snow > 0.1 ? "Snowflake" : current.wind > 0.1 ? "Wind" : "Sun")}Weather
    <select aria-label="Weather" name="weather">
    ${Object.entries(choices)
      .map(
        ([key, { label }]) =>
          `<option value="${key}" ${key === profile.weather ? "selected" : ""}>${label}</option>`,
      )
      .join("")}
    </select></label>
    ${report}`;
}
const timeModes = {
  auto: "Auto · 24 min day",
  slow: "Slow · 96 min day",
  fast: "Fast · 6 min day",
  fixed: "Fixed time",
};
const presetsByTime = [
  ["Sunrise", "Dawn", 360],
  ["Sun", "Noon", 720],
  ["Sunset", "Dusk", 1050],
  ["Moon", "Night", 1320],
];
function timeButton() {
  const { minute, timeMode } = mode === "pause" ? run : profile;
  const label = timeLabel(minute);
  const speed = timeModes[timeMode].split(" · ")[0];
  return `<button class="weather time-button" data-action="daylight" aria-label="Time of day, ${label}, ${speed}" title="Time of day">
    ${icon("Clock3")}${mode === "pause" ? "Time of day" : ""}<b>${label}</b><span>${speed}</span>
  </button>`;
}
function timeOptions() {
  const { minute, timeMode } = mode === "pause" ? run : profile;
  dialog(
    "Time of day",
    `<output for="minute">${timeLabel(minute)}</output>
    <input id="minute" aria-label="Mountain time" aria-valuetext="${timeLabel(minute)}" type="range" min="0" max="${dayMinutes - 1}" value="${Math.floor(minute)}">
    <div class="time-presets">${presetsByTime
      .map(
        ([symbol, name, value]) =>
          `<button data-action="set-time" data-minute="${value}">${icon(symbol)}${name}</button>`,
      )
      .join("")}</div>
    <label class="weather forecast">Progression
      <select name="timeMode" aria-label="Time progression">${Object.entries(
        timeModes,
      )
        .map(
          ([key, label]) =>
            `<option value="${key}" ${key === timeMode ? "selected" : ""}>${label}</option>`,
        )
        .join("")}</select>
    </label>
    <p>Pick a time to hold it. Choose Auto to keep the clock moving from there.</p>
    ${button("apply-time", "Check", mode === "pause" ? "Apply and resume" : "Apply time", "primary")}`,
    "daylight",
  );
  modal.scrollTop = 0;
  $("#minute").oninput = ({ target }) => {
    const label = timeLabel(target.valueAsNumber);
    $(".daylight output").value = label;
    target.setAttribute("aria-valuetext", label);
    target.dataset.changed = "true";
    $('select[name="timeMode"]').value = "fixed";
  };
}
function menu() {
  silence();
  clearTimeout(noticeTimer);
  $("#toast").textContent = "";
  mode = "menu";
  canvas.hidden = true;
  $("#cover").hidden = false;
  const conditions = forecast(profile.weather);
  $("#cover").classList.toggle("storm", !!conditions.snow);
  const score = xp(profile);
  screen.innerHTML = `
    <header>
      <div class="level"><img src="/peak.svg" alt="">
        <div><div class="stats"><b>LVL ${two(1 + Math.floor(score / 500))}</b> <span>${score % 500} / 500 XP</span></div>
        <div class="bar"><i style="width:${(score % 500) / 5}%"></i></div></div>
      </div>
      <div class="tools">${circle("activity", "Users", "Mountain activity")}${circle("display", "MonitorCog", "Graphics settings")}${sound()}${document.fullscreenEnabled ? circle("full", document.fullscreenElement ? "Minimize" : "Maximize", "Toggle fullscreen") : ""}</div>
    </header>
    <main>
      <div class="brand"><h1>JABAL</h1><div class="subtitle"><i></i>ALPINE SPORTS</div></div>
      <nav aria-label="Main menu">
      ${button("start", "Play", "Play" + icon("ArrowRight"), "primary")}
      ${button("skier", "UserRound", "Character")}
      ${button("goals", "Trophy", "Achievements")}
      ${button("controls", "Gamepad2", "Controls")}
      </nav>
    </main>
    <footer>
      <button class="location" data-action="regions" title="Change region" aria-label="Change region, ${region.name}"><span class="flag ${region.id}"></span><span><strong>${region.name}${region.id === "zermatt" ? ", " + region.country : ""}</strong>
        <small>${num(altitude)} m <span>•</span> ${conditions.snow ? "−8" : "−3"}°C</small></span>${icon("ChevronRight")}</button>
      <div class="conditions">${timeButton()}${weather()}</div>
    </footer>`;
}
let detachMap;
function close() {
  detachMap?.();
  detachMap = null;
  if (panel === "skier") {
    screen.before(canvas);
    canvas.hidden = true;
  }
  modal.close();
  panel = "";
}
function dialog(title, content, id, canClose = true) {
  detachMap?.();
  detachMap = null;
  panel = id;
  modal.className = id;
  modal.innerHTML = `<div class="heading"><h2 id="heading">${title}</h2>${canClose ? circle("close", "X", "Close") : ""}</div>${content}`;
  if (!modal.open) modal.showModal();
}
function regionPicker() {
  const traveling = mode === "map";
  dialog(
    "Choose region",
    `<p>${traveling ? "Changing regions ends this session and its replay. Arrive in boots at the new summit." : "Choose where to start your next run."}</p>
    ${regions
      .map(
        (
          place,
        ) => `<button class="region-choice" data-action="region" data-region="${place.id}" ${place === region ? 'aria-current="true" disabled' : ""}>
      <span class="flag ${place.id}"></span>
      <span><strong>${place.name}</strong><small>${place.country} · ${num(place.altitude)} m</small>
      <small>${place.description}</small></span>
      ${icon(place === region ? "Check" : "ArrowRight")}
    </button>`,
      )
      .join("")}`,
    "regions",
  );
}

async function changeRegion(id) {
  const next = regions.find((r) => r.id === id);
  if (!next || next === region || panel !== "regions") return;
  const traveling = mode === "map";
  mode = "loading";
  const minute = run?.minute;
  const elapsed = traveling ? weatherTime(run) : 0;
  if (traveling) releasedByRegion.set(region, run.slides);
  dialog(next.name, "<p>Preparing the mountain…</p>", "loading", false);
  // Retire the scene before replacing terrain, so no frame can mix regions.
  if (view) await retireView(view, true);
  run = previousTick = recording = advanceWildlife = advanceTraffic = null;
  selectRegion(next);
  profile.region = next.id;
  save(profile);
  close();
  menu();
  if (traveling) return start(true, minute, elapsed);
}

function achievements() {
  const bests = recordsFor(profile);
  dialog(
    "Achievements",
    `<p>${profile.earned.length} of ${goals.length} unlocked · ${num(xp(profile))} XP earned</p><h3>${region.name}</h3><p>4.8 km ski · ${bests.skiTime4800 ? clock(bests.skiTime4800) : "—"}<br>4.8 km board · ${bests.boardTime4800 ? clock(bests.boardTime4800) : "—"}<br>Best trick · ${num(bests.record)} pts<br>Best ski park · ${num(bests.parkBest)} pts<br>Best flight · ${num(bests.flightBest)} pts<br>Best snowboard park · ${num(bests.boardPark)} pts</p>
  ${goals
    .map(([title, desc, value], i) => {
      const done = profile.earned.includes(i);
      return `<div class="goal ${done ? "done" : ""}">${icon(done ? "Check" : "Lock")}<div><b>${title}</b><small>${desc}</small></div><b>+${value} XP</b></div>`;
    })
    .join("")}`,
    "goals",
  );
}
function controls() {
  const touch = matchMedia("(pointer: coarse)").matches;
  const list = [
    ["Ride / Walk on skis / Boots", "1 / 2 / 3"],
    ["Launch at a cliff or above 80 km/h", "L"],
    ["Bank / Dive / Pull up", "A or D / W / S"],
    ["Open or release parachute", "Space"],
    ["Show or hide gear on pack", "B in boots"],
    ["Swap skis and snowboard", "G in boots"],
    ["Walk forward / back", "W / S"],
    ["Turn / walk faster", "A or D / Shift"],
    ["Mountain map", "M on snow"],
    ["Steer", "A / D or ← / →"],
    ["Push", "W or ↑"],
    ["Brake", "S or ↓"],
    ["Tuck for speed", "Shift"],
    ["Jump", "Space"],
    ["Ride switch / turn 180° in the air", "T"],
    ["Queue park backflip", "F before ramp"],
    ["Front / back flip", "W / S or ↑ / ↓"],
    ["Spin 360°", "A / D or ← / →"],
    ["Side flip", "Q / E"],
    ["Grab skis or board", "Hold Z / X"],
    ["Rotate faster", "Shift"],
    ["Stand up after a fall / recover to trail", "R"],
    ["Pick up nearby ski or board", "E"],
    ["Dig out / call ski patrol", "R / E"],
  ];
  list.push(
    ["Instant replay / return", "V"],
    ["Replay play / pause", "Space"],
    ["Replay step one frame", "← / →"],
    ["Save replay photo", "P"],
    ["Look around", "Drag the mouse"],
    ["Zoom in or out", "Mouse wheel"],
    ["Reset camera", "C or double-click"],
    ["Pause or resume", "Esc"],
  );
  list.push(["Last crash in replay", "I"]);
  dialog(
    "Controls",
    `
    ${
      touch
        ? `<p><b>Left thumb</b> · Slide the pad to steer. Small moves make gentle turns. Let go to straighten. Drag up to push on flat snow. In boots or on walking skis, slide up or down to walk as you turn.</p>
    <p><b>Right thumb</b> · Hold Brake or Tuck. Tap Jump or swipe from Jump to do a trick. Swipe up for a frontflip, down for a backflip or sideways for a spin. Tap more tricks in the air, or hold a grab.</p>
    <p><b>Camera</b> · Pinch two fingers together on the scenery to zoom out. Spread to zoom in. Drag one finger to look around. Tap the curved arrow to reset.</p>
    <p><b>Flight</b> · Slide to bank. Hold Dive or Lift. Tap Open parachute to slow down.</p>`
        : ""
    }
    <p>Ride all 4.8 km for a downhill time. Follow red gates, take the blue arrows in Freestyle Park or fly through rings. Each challenge has its own result.</p>
    <p>Use the map to visit West Cliff or East Cliff. Launch from a standstill, or ride above 80 km/h on snow. Each parachute uses one bag, including automatic openings at low altitude and the valley. Release the first canopy to fly again. The last stays open. Ride the lift to ${stations[0].name} to refill.</p>
    ${touch ? "<h3>Keyboard and mouse</h3>" : ""}${list.map(([text, key]) => `<div class="row">${text}<kbd>${key}</kbd></div>`).join("")}
    <p>On touchscreens, hold Tuck for speed, tap Backflip before a ramp and tap tricks in the air. After a crash, stand up and collect your gear before riding again.</p>
    <p>Check Avalanche danger on the map. At Moderate, crossing a slab can trigger a slide. At High, snow can release on its own. Move clear when the snow cracks. If buried, dig out or call patrol before your air runs out. Allow three seconds for patrol to dig after arrival. You can dig while they travel.</p>
    <p>In replay, drag the timeline to rewind up to 20 seconds. Select a diamond for a jump or a red × for a crash.</p>`,
    "controls",
  );
}
function useView(next) {
  view = next;
  canvas = next.canvas;
  next.device.loss.then(() => {
    // start() also races the loss signal, including while compiling shaders.
    if (view === next && mode !== "loading") restoreGraphics(next);
  });
}

async function retireView(old, changingRegion = false) {
  if (!changingRegion) requestedRenderer = "webgl2";
  view = loadingView = null;
  const replacement = canvas.cloneNode(false);
  delete replacement.dataset.renderer;
  canvas.replaceWith(replacement);
  canvas = replacement;
  try {
    await old?.dispose();
  } catch (error) {
    console.warn("Could not release all lost graphics resources.", error);
  }
}

async function restoreGraphics(old) {
  const source = mode;
  mode = "restoring";
  clearInputs();
  stopOrbitDrag();
  silence();
  playback?.pause();
  if (source === "menu") {
    close();
    await retireView(old);
    menu();
    notify("Graphics reset. WebGL 2 will be used for this session.");
    return;
  }

  // Keep the map, pause menu or replay controls underneath this dialog so
  // returning to them does not reset a selection, camera or replay position.
  const status = document.createElement("dialog");
  status.className = "graphics-recovery";
  status.setAttribute("aria-label", "Graphics recovery");
  status.oncancel = (e) => e.preventDefault();
  document.body.append(status);
  status.showModal();
  status.innerHTML = "<h2>Restoring graphics</h2><p>Your run is paused.</p>";
  await retireView(old);
  async function retry() {
    status.innerHTML =
      "<h2>Restoring graphics</h2><p>Preparing WebGL 2. Your run is paused.</p>";
    let next;
    try {
      next = await game.createView(canvas, profile.quality, "webgl2");
      await next.device.guard(next.prepare());
      next.start(profile.skier, chaseScale());
      old.orbit.copyTo(next.orbit);
      next.restoreTracks(recording.clip());
      await next.device.guard(next.firstFrame(run, keys));
      playback?.restore(next);
    } catch (error) {
      console.warn("Graphics recovery failed.", error);
      // Even a failed constructor can leave a context bound to the canvas.
      await retireView(next);
      status.innerHTML = `<h2>Graphics unavailable</h2>
        <p>Your run is still paused. Try again when graphics are available.</p>
        <nav><button class="primary">Try again</button><button>Main menu</button></nav>`;
      status.querySelector(".primary").onclick = retry;
      status.querySelector("button:last-child").onclick = () => {
        status.remove();
        playback = null;
        close();
        menu();
      };
      return;
    }
    useView(next);
    status.remove();
    mode = source;
    last = performance.now();
    if (source === "run") pause();
    if (panel === "pause" && modal.open && !modal.querySelector(".restored"))
      modal
        .querySelector(".heading")
        .insertAdjacentHTML(
          "afterend",
          '<p class="restored">Graphics restored with WebGL 2.</p>',
        );
    else notify("Graphics restored with WebGL 2");
  }
  await retry();
}

async function graphics() {
  if (view) return true;
  try {
    game = await import("./view.js");
    const next = await (loadingView ??= game.createView(
      canvas,
      profile.quality,
      requestedRenderer,
    ));
    if (view !== next) useView(next);
    return true;
  } catch (error) {
    loadingView = null;
    console.error(error);
    dialog(
      "Graphics unavailable",
      "<p>Check your connection and enable WebGL 2 or hardware acceleration in your browser, then reload.</p>",
      "error",
    );
    return false;
  }
}
async function character() {
  if (!(await graphics()) || mode !== "menu" || panel) return;
  candidate = profile.skier;
  Object.assign(locker, {
    angle: 0.36,
    pose: "stand",
    zoom: false,
    sport: "ski",
  });
  dialog(
    "Character",
    `<div class="locker">
    <div class="model">
      <div class="scenery"><img alt="" /></div>
      <div class="stage"></div>
      <span class="rotate">${icon("Rotate3D")} Drag to rotate</span>
      ${circle("zoom", "ZoomIn", "Inspect gear")}
      ${circle("prev", "ChevronLeft", "Previous character")}
      ${circle("next", "ChevronRight", "Next character")}
    </div>
    <div class="equipment">
      <div class="lineup" role="group" aria-label="Character">
      ${game.skiers.map((s, i) => `<button data-action="rider" data-index="${i}"><span class="swatch" style="--coat:${s.coat};--yoke:${s.yoke};--pants:${s.pants}"></span><span>${s.name}<small>${s.kit}</small></span>${icon("Check")}</button>`).join("")}
      </div>
      <div class="stances" role="group" aria-label="Preview pose">
        ${["stand", "carve", "tuck", "boots"].map((pose, i) => `<button data-action="pose" data-pose="${pose}" aria-pressed="${i === 0}">${["Stand", "Carve", "Tuck", "Boots"][i]}</button>`).join("")}
      </div>
      ${button("select", "Check", "Select character", "primary")}
    </div>
  </div>`,
    "skier",
  );
  $(".scenery img").src = view.panoramaUrl;
  $(".stage").append(canvas);
  canvas.hidden = false;
  choose(0);
}
function choose(n) {
  candidate = (candidate + n + game.skiers.length) % game.skiers.length;
  locker.start = performance.now() / 1000;
  document
    .querySelectorAll(".lineup button")
    .forEach((btn, i) => btn.setAttribute("aria-pressed", i === candidate));
}
let drag = null;
modal.addEventListener("pointerdown", (e) => {
  if (panel !== "skier" || e.target !== canvas) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, angle: locker.angle };
});
modal.addEventListener("pointermove", (e) => {
  if (drag?.id === e.pointerId)
    locker.angle = drag.angle + (e.clientX - drag.x) * 0.012;
});
modal.addEventListener("lostpointercapture", (e) => {
  if (drag?.id === e.pointerId) drag = null;
});
modal.addEventListener("keydown", (e) => {
  if (panel !== "skier" || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  e.preventDefault();
  locker.angle += e.key === "ArrowLeft" ? -0.18 : 0.18;
});
function openReplay() {
  if (!["pause", "run"].includes(mode)) return;
  const source = mode;
  stopOrbitDrag();
  clearInputs();
  silence();
  clearTimeout(noticeTimer);
  $("#toast").textContent = "";
  modal.close();
  $(".hud").hidden = true;
  mode = "replay";
  function exit() {
    stopOrbitDrag();
    playback.close();
    playback = null;
    $(".hud").hidden = false;
    mode = source;
    last = performance.now();
    if (source !== "run") modal.showModal();
    else if (document.hidden) pause();
  }
  playback = game.replayPlayer(
    screen,
    view,
    recording.clip(),
    exit,
    notify,
    source === "pause" ? "Back" : "Resume",
  );
  last = performance.now();
}
function pause() {
  if (mode === "replay") return playback.pause();
  if (mode !== "run") return;
  stopOrbitDrag();
  mode = "pause";
  clearInputs();
  silence();
  dialog(
    "Paused",
    `<p>${sports[run.sport]} · ${region.name} · ${num(run.d)} m of ${num(finish)} m · ${run.bags} ${run.bags === 1 ? "bag" : "bags"}<br>Gates ${run.passed}/${gates.length} · Park ${num(run.parkScore)} pts · Flight ${num(run.flightScore)} pts</p>
    ${timeButton()}
    ${weather()}
    ${activityOptions()}
    <h3 class="quality-label">Graphics</h3>${qualityOptions()}
    <h3 class="quality-label">Sound</h3>${soundOptions()}
    <nav>${button("resume", "Play", "Resume", "primary")}
    ${button("replay", "Clapperboard", "Instant replay")}
    ${button("restart", "RotateCcw", "New session")}
    ${run.sport === "wing" || run.dropped || run.burial ? "" : button("recover", "Mountain", run.ride ? "Finish ride" : run.fall ? "Stand up" : "Recover to trail")}
    ${button("menu", "House", "Main menu")}</nav>`,
    "pause",
    false,
  );
}
function resume() {
  close();
  mode = "run";
  last = performance.now();
}
function localWeather(dt = 0) {
  if (!dt) clearWeatherNotice();
  const time = weatherTime(run);
  updateWeather(run, forecast(profile.weather, time, run), dt);
  run.pack = snowfields(profile.weather, time + dt, run.slides);
}
async function start(arrival = false, minute = profile.minute, elapsed = 0) {
  close();
  mode = "loading";
  clearInputs();
  dialog(region.name, "<p>Preparing the mountain…</p>", "loading", false);
  if (!(await graphics())) {
    mode = "menu";
    return;
  }
  const current = view;
  try {
    await current.device.guard(current.prepare());
    current.start(profile.skier, chaseScale());
    stopOrbitDrag();
    run = game.newRun(false, game.skiers[profile.skier]);
    run.minute = minute;
    run.weatherOffset = elapsed;
    if (!arrival) {
      snowfields = snowSeason();
      releasedByRegion.clear();
    } else run.slides = releasedByRegion.get(region) ?? {};
    run.timeMode = profile.timeMode;
    if (arrival) travelTo(run, 0);
    previousTick = null;
    recording = game.recorder();
    localWeather();
    advanceWildlife = game.wildlife();
    resetTraffic();
    run.wildlife = advanceWildlife(run);
    recording.record(run, keys);
    canvas.hidden = false;
    await current.device.guard(current.firstFrame(run, keys));
  } catch (error) {
    canvas.hidden = true;
    if (current.device.lost) {
      const fallback = canvas.dataset.renderer === "webgpu";
      await retireView(current);
      if (fallback) return start(arrival, minute, elapsed);
    } else console.error(error);
    mode = "menu";
    dialog(
      "Loading failed",
      current.device.lost
        ? "<p>Graphics were interrupted. Close this message and select Play to try again.</p>"
        : "<p>Mountain assets unavailable. Check your connection and try again.</p>",
      "error",
    );
    return;
  }
  close();
  $("#cover").hidden = true;
  screen.innerHTML = `<div class="hud ${run.sport}">
    <header><div class="readout">${icon("Flag")}<b id="gates"></b><span id="time"></span></div>
    <div class="tools">${circle("map", "Map", "Mountain map")}${circle("pause", "Pause", "Pause game")}</div></header>
    <div class="locomotion" role="group" aria-label="Travel mode">
      <button data-action="travel" data-travel="ski"><kbd>1</kbd><span></span></button>
      <button data-action="travel" data-travel="tour"><kbd>2</kbd>Walk on skis</button>
      <button data-action="travel" data-travel="boots"><kbd>3</kbd>Boots</button>
      <button data-action="switch" title="Turn 180° (T)"><kbd>T</kbd><span>Switch</span></button>
      <button data-action="swap" hidden><kbd>G</kbd><span></span></button>
    </div>
    <button class="carry" data-action="carry" hidden>${icon("Backpack")}<span></span></button>
    <div class="boarding"></div>
    <div class="recovery" hidden>
      <div class="gear-guide" hidden><span>↑</span><b></b></div>
      <button data-action="stand" hidden>Stand up</button>
      <button data-action="pickup" hidden>Pick up</button>
      <button data-action="rescue" hidden>Call patrol</button>
    </div>
    <div class="flight-guide" hidden></div>
    <button class="carry deploy" data-action="deploy" hidden></button>
    <button class="carry deploy launch" data-action="launch" hidden></button>
    <button data-key="tuck" class="tuck">Tuck</button>
    <div class="camera-zoom" role="group" aria-label="Camera zoom">
      ${circle("farther", "ZoomOut", "Zoom out")}
      ${circle("closer", "ZoomIn", "Zoom in")}
    </div>
    <button data-action="recenter" class="recenter" aria-label="Reset camera" title="Reset camera (C)" hidden>${icon("RotateCcw")}<span>Reset view</span></button>
    <div class="score"><strong id="points">0</strong> PTS</div>
    <div id="trick" hidden><b></b><small></small><div class="rotation"><i></i></div></div>
    <div class="meter"><div><b id="speed"></b> km/h</div><small id="mountain-time" aria-label="Mountain time">${icon("Clock3")}<time></time></small><small id="alt"></small><small id="depth" hidden></small></div>
    <div id="hint"></div><div class="progress"><i></i></div>
    <button class="queue" data-action="queue" hidden>Backflip</button>
    <div class="touch ground">
      <div class="steer-pad" role="group" aria-label="Slide to steer">
        <button data-key="left" aria-label="Left">${icon("ChevronLeft")}</button>
        <i></i>
        <button data-key="right" aria-label="Right">${icon("ChevronRight")}</button>
      </div>
      <button class="secondary-action" data-key="brake">Brake</button>
      <button class="primary-action" data-key="jump">Jump</button>
    </div>
    <div class="touch aerial">${[
      ["leftSpin", "Spin ↶"],
      ["rightSpin", "Spin ↷"],
      ["front", "Front"],
      ["back", "Back"],
      ["leftRoll", "Roll L"],
      ["rightRoll", "Roll R"],
      ["grabLeft", "Grab L"],
      ["grabRight", "Grab R"],
    ]
      .map(([key, label]) => `<button data-key="${key}">${label}</button>`)
      .join("")}</div>
    </div>`;
  acc = 0;
  last = performance.now();
  mode = "run";
  updateRunHud();
  if (document.hidden) pause();
}
const modes = ["ski", "tour", "boots"];
function openMap() {
  if (mode === "run") {
    if (run.sport === "wing") return;
    if (run.dropped)
      return notify("Collect your equipment before using the map");
    if (run.air || run.stun || run.ride)
      return notify("Map available on the mountain while grounded");
    clearInputs();
    stopOrbitDrag();
    silence();
    mode = "map";
  }
  dialog("Mountain map", resortMap(run, profile), "mountain-map");
  detachMap = game.mountMap(modal, run, profile);
}
function changeGear() {
  if (mode !== "run" || !swapGear(run)) return;
  gearSound();
  clearInputs();
  travelHud();
  notify(sports[run.sport] + " equipped");
}
function requestLaunch() {
  if (mode !== "run" || run.sport === "wing") return;
  if (!run.bags)
    return notify(
      `No bags · Ride the lift from ${stations[1].name} to ${stations[0].name}`,
    );
  if (!canLaunch(run))
    return notify("Stand on a summit cliff or ride above 80 km/h");
  clearInputs();
  keys.launch = true;
}
function rampAhead() {
  const distance = lips[run.lipIndex] - run.d;
  return (
    run.sport !== "wing" &&
    run.travel === "ski" &&
    inPark(run.x, run.d, 18) &&
    distance > 0 &&
    distance < 55
  );
}
function switchMode(travel) {
  if (mode !== "run" || run.travel === travel || !setTravel(run, travel))
    return;
  gearSound();
  clearInputs();
  travelHud();
}
function toggleCarry() {
  if (
    mode !== "run" ||
    run.ride ||
    run.stun ||
    run.dropped ||
    run.travel !== "boots"
  )
    return;
  run.carry = !run.carry;
  travelHud();
}
function pickup() {
  if (mode !== "run" || !collectGear(run)) return;
  gearSound();
  clearInputs();
  if (!run.dropped)
    notify(
      run.sport === "board"
        ? "Board recovered · Select Snowboard to ride"
        : "Skis recovered · Select Ski to ride",
    );
  travelHud();
}
function stand() {
  if (mode !== "run" || !run.fall) return;
  clearInputs();
  game.recover(run);
}
function requestPatrol() {
  if (mode !== "run" || !run.burial) return;
  clearInputs();
  callPatrol(run);
}
function recoveryHud(touch) {
  const panel = $(".recovery");
  panel.hidden = !run.fall && !run.dropped;
  if (panel.hidden) return;
  const up = $('[data-action="stand"]'),
    take = $('[data-action="pickup"]'),
    call = $('[data-action="rescue"]'),
    guide = $(".gear-guide");
  const b = run.burial;
  call.hidden = !canCallPatrol(run);
  if (b) {
    const expired = run.time >= b.deadline;
    guide.hidden = take.hidden = true;
    up.hidden = !expired && !canDig(run);
    up.disabled = false;
    up.textContent =
      (touch ? "" : "R · ") +
      (expired ? "Return to summit" : "Dig out · " + b.digSeconds + " s");
    call.textContent = (touch ? "" : "E · ") + "Call patrol";
    return;
  }
  up.hidden = !run.fall;
  up.disabled = !!run.requested;
  up.textContent = run.requested
    ? "Getting ready…"
    : (touch ? "" : "R · ") + "Stand up";
  guide.hidden = !run.dropped;
  take.hidden = !run.dropped;
  if (!run.dropped) return;
  const { range, angle } = nearestGear(run);
  const ready = range <= pickupReach && !run.rising;
  const label = run.sport === "board" ? "board" : "ski";
  guide.querySelector("span").style.transform = "rotate(" + angle + "rad)";
  guide.querySelector("span").hidden = !!run.rising;
  guide.querySelector("b").textContent = run.rising
    ? "Standing up…"
    : (run.sport === "board"
        ? "Snowboard"
        : run.dropped.length === 2
          ? "First ski"
          : "Last ski") +
      " · " +
      range.toFixed(1) +
      " m";
  take.hidden = !ready;
  if (ready) take.textContent = (touch ? "" : "E · ") + "Pick up " + label;
}
function travelHud() {
  const hud = $(".hud");
  const station = nearby(run);
  const key = [
    run.travel,
    run.sport,
    run.carry,
    !!run.canopy,
    !!run.dropped,
    !!run.air,
    run.switchRide,
    run.air?.switchTime != null,
    !!run.stun,
    run.ride?.to,
    station,
  ].join("/");
  if (hud.dataset.state === key) return;
  hud.dataset.state = key;
  const wing = run.sport === "wing";
  hud.classList.toggle("wing", wing);
  $(".flight-guide").hidden = !wing;
  $('[data-action="map"]').hidden = wing;
  const walking = run.travel !== "ski";
  const boots = run.travel === "boots";
  hud.classList.toggle("walking", walking);
  hud.classList.toggle("riding", !!run.ride);
  hud.classList.toggle("busy", !!run.air || !!run.stun);
  hud.classList.toggle("recovering", !!run.stun || !!run.dropped);
  hud.classList.toggle("down", !!run.stun);
  const snowboard = run.sport === "board";
  const stance = $('[data-action="switch"]');
  stance.hidden = wing || walking;
  stance.disabled = run.air?.switchTime != null;
  stance.querySelector("span").textContent = stance.disabled
    ? "180°"
    : run.switchRide
      ? "Forward"
      : "Switch";
  $(".hud").classList.toggle("board", snowboard);
  hud.classList.toggle("ski", run.sport === "ski");
  $('[data-travel="ski"] span').textContent = sports[run.sport];
  $('[data-travel="tour"]').hidden = snowboard;
  $('[data-action="swap"]').hidden = !boots;
  $('[data-action="swap"] span').textContent = snowboard
    ? "Get skis"
    : "Get board";
  $('[data-action="carry"]').hidden =
    !boots || !!run.ride || !!run.dropped || !!run.stun;
  $('[data-action="carry"] span').textContent =
    (run.carry ? "Hide " : "Carry ") +
    (run.sport === "board" ? "board" : "skis");
  $('[data-action="carry"]').setAttribute("aria-pressed", run.carry);
  document
    .querySelectorAll("[data-travel]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.travel === run.travel),
    );
  const buttons = document.querySelectorAll(".ground button");
  const labels = wing
    ? ["Bank left", "Bank right", "Dive", run.canopy ? "Brake" : "Lift"]
    : [
        "Left",
        "Right",
        walking ? "Back" : "Brake",
        walking ? "Forward" : "Jump",
      ];
  buttons.forEach((b, i) => b.setAttribute("aria-label", labels[i]));
  buttons[2].textContent = labels[2];
  buttons[3].textContent = labels[3];
  buttons[2].dataset.key = wing ? "push" : "brake";
  buttons[3].dataset.key = wing ? "brake" : walking ? "push" : "jump";
  $(".boarding").innerHTML = run.ride
    ? button("skip", "CableCar", "Skip to " + stations[run.ride.to].name)
    : station < 0
      ? ""
      : stations
          .map(({ name }, i) =>
            Math.abs(i - station) === 1
              ? '<button data-action="ride" data-station="' +
                i +
                '">' +
                icon("CableCar") +
                name +
                "</button>"
              : "",
          )
          .join("");
}
function burialDetail(b, time) {
  if (time < b.settled) return "Wait for the snow to settle";
  if (time >= b.deadline) return "Rescue failed · Return to the summit";
  const seconds = (end) => Math.ceil(end - time) + " s";
  const left = b.deadline - time;
  const air = "Air left " + (Math.ceil(left * 10) / 10).toFixed(1) + " s";
  const dig = b.dugOut === Infinity ? "" : " · Dig out in " + seconds(b.dugOut);
  const patrol =
    time >= b.arrival
      ? "Patrol clears snow in " + seconds(b.arrival + shovelSeconds)
      : (b.arrival === Infinity
          ? "Patrol estimate " + b.travelSeconds + " s"
          : "Patrol arrives in " + seconds(b.arrival)) +
        " + " +
        shovelSeconds +
        " s to dig";
  return air + dig + "\n" + patrol;
}

function updateRunHud() {
  updateSound(run, view.cameraRight, keys.brake, profile);
  $("#speed").textContent = num(run.speed * 3.6);
  $("#alt").textContent =
    num(altitude + surface(run.x, run.d) + run.jump) + " m altitude";
  const depth = $("#depth");
  const fresh = Math.round(sampleSnow(run.pack.depth, run.x, run.d) * 100);
  depth.hidden = run.ride || (run.depth < 0.1 && fresh < 1);
  if (!depth.hidden)
    depth.textContent =
      run.depth >= 0.1
        ? "Powder · " + Math.round(run.depth * 100) + " cm"
        : "Fresh · " + fresh + " cm";
  if (ice(run.x, run.d) && !run.air && run.sport !== "wing") {
    depth.hidden = false;
    depth.textContent = lake.name + " · Ice";
  }
  travelHud();
  const inLane = inPark(run.x, run.d, 18);
  $("#gates").textContent = inLane
    ? run.parkJumps + " / " + lips.length
    : run.passed + " / " + gates.length;
  $("#time").textContent = clock(run.time - (run.downhillStart ?? 0));
  $("#mountain-time time").textContent = timeLabel(run.minute);
  $(".progress i").style.width = (Math.max(0, run.d) / finish) * 100 + "%";
  const touch = matchMedia("(pointer:coarse)").matches;
  const launchButton = $(".launch"),
    deploy = $('[data-action="deploy"]');
  const wing = run.sport === "wing";
  launchButton.hidden = !canLaunch(run);
  launchButton.textContent = (touch ? "" : "L · ") + "Wingsuit";
  $(".hud").classList.toggle("launchable", !launchButton.hidden);
  deploy.hidden = !wing || (!!run.canopy && (!run.bags || run.d >= finish));
  if (wing) {
    $(".queue").hidden = $("#trick").hidden = true;
    $("#gates").textContent = run.rings + " / " + rings.length;
    $("#points").textContent = num(run.flightScore);
    depth.hidden = false;
    depth.textContent = num(run.jump) + " m above snow";
    const ring = rings[run.ringIndex],
      guide = $(".flight-guide");
    let label = run.rescued
      ? "Auto-open"
      : run.canopy
        ? "Parachute open"
        : "Valley finish";
    if (ring && !run.canopy) {
      const glideHeight =
        surface(run.x, run.d) + run.jump - 0.29 * (ring.d - run.d);
      const dx = ring.x - run.x,
        dy = ring.y - glideHeight;
      label =
        "Ring " +
        (run.ringIndex + 1) +
        "  ·  " +
        num(ring.d - run.d) +
        " m" +
        (Math.abs(dx) > 6
          ? (dx > 0 ? "  → " : "  ← ") + num(Math.abs(dx)) + " m"
          : "") +
        (Math.abs(dy) > 6
          ? (dy > 0 ? "  ↑ " : "  ↓ ") + num(Math.abs(dy)) + " m"
          : "");
    }
    deploy.textContent =
      (touch ? "" : "Space · ") +
      (run.canopy ? "Release canopy" : "Open parachute");
    guide.textContent =
      label + "  ·  " + run.bags + (run.bags === 1 ? " bag" : " bags");
    if (run.canopy) {
      $("#hint").textContent =
        run.bags === 0
          ? `Last canopy · Ride the lift to ${stations[0].name} to refill`
          : touch
            ? "Slide to steer · Hold Brake to slow"
            : "A / D  Steer    ·    W  Dive    ·    S  Brake";
      return;
    }
    const l = run.landing;
    $("#hint").textContent =
      l && run.time - l.time < 1.6
        ? l.grade + (l.score ? " · +" + l.score + " pts" : "")
        : run.jump < 25
          ? "Pull up"
          : run.elapsedFlight < 7
            ? touch
              ? "Slide to bank · Hold Lift to pull up"
              : "A / D  Bank    ·    W  Dive    ·    S  Pull up"
            : "";
    return;
  }
  const { air, landing } = run;
  recoveryHud(touch);
  const next = lips[run.lipIndex];
  const distance = next - run.d;
  const spot = rampAhead();
  if (!run.bags && !run.ride) {
    depth.hidden = false;
    depth.textContent = "0 bags · Lift to " + stations[0].name;
  }
  const queued = $(".queue");
  queued.hidden = !!air || !spot || !!run.stun;
  queued.textContent = run.pending ? "Cancel flip" : "Backflip";
  queued.setAttribute("aria-pressed", !!run.pending);
  $(".hud").classList.toggle("flying", !!air);
  $("#points").textContent = num(inLane ? run.parkScore : run.score);
  let hint = "";
  const feature = features.find(
    (p) => Math.abs(run.x - p.x) < 10 && run.d < p.d && p.d - run.d <= 60,
  );
  const nearbySite =
    run.x > saddleX &&
    discoverySites.find(
      (p) =>
        p.visit &&
        !unlocked(p, profile) &&
        Math.abs(run.x - p.x) < 72 &&
        p.d - run.d < 100 &&
        p.d - run.d > -12,
    );
  const cliffTrail =
    run.travel !== "ski" && run.d < 14 && run.x > -75 && run.x < 150;
  $("#hint").classList.toggle(
    "navigation",
    !!(nearbySite || cliffTrail) && !run.dropped && !run.stun,
  );
  if (air)
    hint = touch
      ? "Tap a trick · Finish upright"
      : "W / S  Flip    ·    A / D  Spin    ·    T  180°    ·    Q / E  Roll    ·    Z / X  Grab";
  else if (run.ride || run.rising) hint = "";
  else if (run.dropped)
    hint =
      nearestGear(run).range <= pickupReach
        ? ""
        : touch
          ? "Turn until the arrow points up, then walk"
          : "A / D  Turn toward your gear    ·    W  Walk";
  else if (atCliff(run))
    hint = run.bags
      ? run.x > 0
        ? "Wingsuit · Bank right toward " + eastPeak.name
        : "Wingsuit · Aim for the orange rings"
      : `Refill at ${stations[0].name} by lift from ${stations[1].name}`;
  else if (cliffTrail) {
    const ledge = cliffs.find((c) => Math.abs(c.x - run.x) < 6);
    if (ledge) hint = ledge.name + " · Follow the orange poles downhill";
    else if (run.d <= crestD + 7)
      hint =
        Math.cos(run.turn) < 0
          ? "← East Cliff    ·    West Cliff →"
          : "← West Cliff    ·    East Cliff →";
    else hint = "Cliff trail · Follow orange poles uphill";
  } else if (nearbySite) {
    const side = nearbySite.x - run.x;
    const label = {
      cabin: "Cabin",
      cave: "Cave",
      drop: "Landing zone",
      jumps: "Twin jumps",
    }[nearbySite.id];
    hint =
      label +
      " · " +
      Math.round(Math.hypot(side, nearbySite.d - run.d)) +
      " m  " +
      (Math.abs(side) < 8 ? "↑" : side < 0 ? "←" : "→");
  } else if (run.travel !== "ski")
    hint = touch ? "" : "W / S  Walk    ·    A / D  Turn    ·    Shift  Faster";
  else if (feature)
    hint =
      feature.name +
      (cornices.includes(feature)
        ? " · " + Math.ceil(feature.d - run.d) + " m · Ride straight"
        : " · Stay between the walls");
  else if (run.x < westLimit + 7 || run.x > eastLimit - 7)
    hint = "Turn back toward the trails";
  else if (run.x > saddleX && run.d < 350)
    hint = eastPeak.name + " · Steer left toward " + region.trails.at(-1);
  else if (spot)
    hint =
      "Ramp in " +
      Math.ceil(distance) +
      " m  ·  " +
      (Math.abs(run.x - park.x) > 5
        ? run.x > park.x
          ? "Steer left"
          : "Steer right"
        : run.pending
          ? "Backflip queued"
          : touch
            ? "Ride over the arrows"
            : "F  Queue backflip");
  else if (run.time < 6 && !run.stun)
    hint = touch
      ? "Slide to steer · Pinch to zoom"
      : "A / D  Steer    ·    Space  Jump    ·    M  Map    ·    L  Wingsuit above 80 km/h";
  $("#hint").textContent = hint;
  const card = $("#trick");
  const warning = slideWarning(run);
  if (run.burial || warning) {
    $("#hint").textContent = "";
    card.hidden = false;
    const b = run.burial;
    card.className = b ? "fall avalanche burial" : "fall avalanche";
    card.querySelector("b").textContent = b ? burialStatus(run) : warning.title;
    const tumbling = b && run.time < b.settled;
    card.querySelector("small").textContent = b
      ? burialDetail(b, run.time)
      : warning.detail +
        (warning.remaining ? " · " + warning.remaining.toFixed(1) + " s" : "");
    const progress = !b
      ? warning.progress
      : tumbling
        ? run.stun / landing.duration
        : Math.max(0, b.deadline - run.time) / (b.deadline - b.settled);
    card.querySelector("i").style.width = 100 * progress + "%";
    return;
  }
  card.hidden =
    !air &&
    (!landing ||
      (landing.grade === "Crash" ? !run.fall : run.time - landing.time > 2.1));
  if (!card.hidden && !air) $("#hint").textContent = "";
  if (!card.hidden) {
    card.className = air ? "air" : landing.grade === "Crash" ? "fall" : "land";
    const title = air
      ? displayTrick(air) || "In the air"
      : landing.name || landing.grade;
    card.querySelector("b").textContent = title;
    card.querySelector("small").textContent = air
      ? run.airtime.toFixed(1) +
        " s   ·   " +
        run.jump.toFixed(1) +
        " m" +
        (air.queued ? "   ·   Next trick queued" : "")
      : run.fall
        ? landing.reason +
          (run.sport === "board" ? " · Board attached" : " · Skis released")
        : landing.reason ||
          (landing.score
            ? landing.grade +
              " ×" +
              landing.factor +
              "   ·   +" +
              num(landing.score) +
              " pts"
            : "Jump landed");
    card.querySelector("i").style.width =
      (run.fall
        ? (100 * run.stun) / landing.duration
        : air?.active
          ? air.rotation / 3.6
          : 100) + "%";
  }
}
// Count scene draws against wall time, independent of the 90 Hz simulation,
// the simulation delta cap and the playback speed.
const fpsLabel = document.createElement("span");
fpsLabel.id = "fps";
let fpsMode, fpsStart, draws;
function updateFps(t, rendered) {
  const active =
    profile.showFps &&
    !document.hidden &&
    (mode === "run" || mode === "replay");
  if (!active) {
    if (fpsMode) fpsLabel.remove();
    fpsMode = null;
    return;
  }
  if (fpsMode !== mode || !fpsLabel.isConnected) {
    fpsMode = mode;
    fpsStart = t;
    draws = 0;
    fpsLabel.textContent = "— FPS";
    $(mode === "run" ? ".readout" : ".film-label").append(fpsLabel);
    return;
  }
  if (rendered) draws++;
  const elapsed = t - fpsStart;
  if (elapsed < 500) return;
  fpsLabel.textContent = Math.round((1000 * draws) / elapsed) + " FPS";
  fpsStart = t;
  draws = 0;
}
function frame(t) {
  const dt = Math.max(0, Math.min(0.15, (t - last) / 1000));
  last = t;
  const replayDrawn = mode === "replay" && playback.draw(dt);
  if (panel === "skier" && view) view.preview(candidate, t / 1000, locker);
  if (mode === "run") {
    acc += dt;
    let previousResults;
    const passed = run.passed,
      before = weatherLabel(run);
    while (acc >= 1 / 90) {
      previousTick = game.snapshot(run);
      previousResults ??= previousTick;
      localWeather(1 / 90);
      game.step(run, keys, run.snow, 1 / 90);
      if (advanceTraffic) run.traffic = advanceTraffic(run, previousTick);
      run.wildlife = advanceWildlife(run);
      recording.record(run, keys);
      keys.launch = keys.jump = keys.switchStance = false;
      keys.trick = null;
      acc -= 1 / 90;
    }
    const bests = recordsFor(profile);
    if (run.bestTrick > bests.record) {
      bests.record = run.bestTrick;
      save(profile);
    }
    const site = discover(run, profile);
    const results = recordResults(profile, previousResults ?? run, run);
    const rewards = check(run, profile);
    const now = weatherLabel(run);
    if (site) notify(`${site.name} discovered · Fast travel unlocked`);
    else if (results.length) notify(results.join(" / "));
    else if (rewards.length) notify(rewards.join("  /  "));
    else if (
      passed < run.passed ||
      (profile.weather === "auto" && now !== before)
    ) {
      clearWeatherNotice();
      if (!$("#toast").textContent)
        notify(
          passed < run.passed
            ? "Gate " + run.passed + "  /  24"
            : "Weather · " + now,
        );
    }
    view.draw(game.interpolate(previousTick, run, acc * 90), dt, keys);
    updateRunHud();
  }
  updateFps(t, mode === "run" || replayDrawn);
  requestAnimationFrame(frame);
}
function dismiss() {
  if (mode === "pause" && panel === "daylight") {
    mode = "run";
    return pause();
  }
  if (mode === "map" && panel === "regions") return openMap();
  if (mode === "map" || mode === "pause") resume();
  else if (mode !== "loading") close();
}
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  dismiss();
});
modal.addEventListener("input", ({ target }) => {
  if (!target.matches(".sound-mix input")) return;
  profile[target.id] = target.valueAsNumber;
  target.nextElementSibling.value = target.value + "%";
  save(profile);
});
document.addEventListener("change", (e) => {
  if (e.target.matches('input[name="showFps"]')) {
    profile.showFps = e.target.checked;
    save(profile);
    return;
  }
  if (e.target.matches('select[name="activity"]')) {
    profile.activity = activityKey(e.target.value);
    save(profile);
    if (mode === "pause") resetTraffic();
    return;
  }
  if (!e.target.matches('select[name="weather"]')) return;
  clearWeatherNotice();
  profile.weather = weatherChoice(e.target.value);
  save(profile);
  if (mode === "menu") menu();
  else if (mode === "pause") {
    mode = "run";
    pause();
  }
  $('select[name="weather"]')?.focus({ preventScroll: true });
});
document.addEventListener("click", async (e) => {
  const action = e.target.closest("button")?.dataset.action;
  if (!action) return;
  if (profile.sound) initSound();
  switch (action) {
    case "daylight":
      return timeOptions();
    case "set-time": {
      const slider = $("#minute");
      slider.value = e.target.closest("button").dataset.minute;
      slider.dispatchEvent(new Event("input"));
      return;
    }
    case "apply-time": {
      const slider = $("#minute");
      const source = mode === "pause" ? run : profile;
      profile.minute = slider.dataset.changed
        ? slider.valueAsNumber
        : source.minute;
      profile.timeMode = $('select[name="timeMode"]').value;
      save(profile);
      if (mode === "pause") {
        run.minute = profile.minute;
        run.timeMode = profile.timeMode;
        return resume();
      }
      close();
      return menu();
    }
    case "regions":
      return regionPicker();
    case "region":
      return changeRegion(e.target.closest("button").dataset.region);
    case "stand":
      return stand();
    case "pickup":
      return pickup();
    case "activity":
      return dialog(
        "Mountain activity",
        activityOptions() +
          "<p>Choose how many skiers and snowboarders share the main mountain. Private keeps the slopes to yourself. Wildlife is independent.</p>",
        "activity",
      );
    case "replay":
      return openReplay();
    case "recenter":
      return recenter();
    case "farther":
    case "closer":
      if (mode === "run")
        cameraControl().zoomBy(action === "farther" ? 1.3 : 1 / 1.3);
      return;
    case "deploy":
      if (mode === "run" && run.sport === "wing") keys.jump = true;
      return;
    case "swap":
      return changeGear();
    case "switch":
      if (mode === "run") keys.switchStance = true;
      return;
    case "launch":
      return requestLaunch();
    case "travel":
      return switchMode(e.target.closest("button").dataset.travel);
    case "carry":
      return toggleCarry();
    case "map":
      return openMap();
    case "visit": {
      const id = Number(e.target.closest("button").dataset.place);
      if (mode === "map" && travelTo(run, id, profile)) {
        localWeather();
        return resume();
      }
      return;
    }
    case "ride":
      if (
        mode === "run" &&
        board(run, Number(e.target.closest("button").dataset.station))
      )
        clearInputs();
      return;
    case "rescue":
      return requestPatrol();
    case "skip":
      if (run.ride) {
        advanceLift(run, 30);
        localWeather();
      }
      return;
    case "queue":
      if (mode === "run" && rampAhead()) {
        if (run.air) keys.trick = "back";
        else run.pending = run.pending ? null : "back";
      }
      return;
    case "start":
    case "restart":
      return start();
    case "pause":
      return pause();
    case "resume":
      return resume();
    case "recover":
      if (run.ride) {
        advanceLift(run, 30);
        localWeather();
        return resume();
      }
      if (!run.stun) run.hits++;
      game.recover(run);
      return resume();
    case "menu":
      close();
      return menu();
    case "controls":
      return controls();
    case "goals":
      return achievements();
    case "skier":
      return character();
    case "rider":
      return choose(
        Number(e.target.closest("button").dataset.index) - candidate,
      );
    case "pose":
      if (locker.pose === e.target.closest("button").dataset.pose) return;
      if (locker.pose === "boots") locker.angle = 0.36;
      locker.pose = e.target.closest("button").dataset.pose;
      locker.start = performance.now() / 1000;
      if (locker.pose === "boots") locker.angle = Math.PI + 0.24;
      document
        .querySelectorAll(".stances button")
        .forEach((btn) =>
          btn.setAttribute("aria-pressed", btn.dataset.pose === locker.pose),
        );
      return;
    case "zoom": {
      locker.zoom = !locker.zoom;
      const btn = e.target.closest("button");
      btn.title = locker.zoom ? "Show full character" : "Inspect gear";
      btn.setAttribute("aria-label", btn.title);
      btn.innerHTML = icon(locker.zoom ? "ZoomOut" : "ZoomIn");
      return;
    }
    case "next":
      return choose(1);
    case "prev":
      return choose(-1);
    case "select":
      profile.skier = candidate;
      save(profile);
      close();
      notify(game.skiers[candidate].name + " selected");
      return;
    case "close":
      return dismiss();
    case "sound":
      profile.sound = !profile.sound;
      if (profile.sound) initSound();
      else silence();
      if (mode === "pause") {
        $(".sound-mix").outerHTML = soundOptions();
        $(".sound-mix button").focus({ preventScroll: true });
        save(profile);
        return;
      }
      break;
    case "full":
      try {
        await (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen());
      } catch {
        notify("Fullscreen unavailable");
      }
      return;
    case "display":
      return dialog(
        "Graphics",
        `<p>Choose the graphics quality for this device.</p>${qualityOptions()}
        <p><b>Performance</b> shortens the view distance and simplifies snow and rock detail.</p>
        <p><b>Auto</b> adjusts resolution as you ride.</p>
        <p><b>High</b> keeps full detail, sharper shadows and a longer view distance. It works best with a dedicated GPU.</p>
        <small>JABAL · v${version}${view ? (canvas.dataset.renderer === "webgpu" ? " · WebGPU" : " · WebGL 2") : ""}</small>`,
        "display",
      );
    case "quality":
      profile.quality = qualityKey(e.target.closest("button").dataset.quality);
      view?.setQuality(profile.quality);
      if (mode === "menu") close();
      break;
  }
  save(profile);
  if (mode === "pause") {
    mode = "run";
    pause();
  } else menu();
});
document.addEventListener("fullscreenchange", () => {
  if (mode === "menu") menu();
});
const tricks = {
  KeyW: "front",
  ArrowUp: "front",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "leftSpin",
  ArrowLeft: "leftSpin",
  KeyD: "rightSpin",
  ArrowRight: "rightSpin",
  KeyQ: "leftRoll",
  KeyE: "rightRoll",
};
const bindings = {
  KeyZ: "grabLeft",
  KeyX: "grabRight",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "push",
  KeyW: "push",
  ArrowDown: "brake",
  KeyS: "brake",
  ShiftLeft: "tuck",
  ShiftRight: "tuck",
  Space: "jump",
};
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLSelectElement) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (mode === "replay") return playback.key(e);
  if (e.repeat) return;
  if (e.code === "KeyV") return openReplay();
  if (e.code === "KeyM" && (mode === "map" || mode === "run"))
    return mode === "map" ? resume() : openMap();
  if (mode !== "run") return;
  if (e.code === "KeyC") return recenter();
  if (e.code === "KeyE" && run.burial) return requestPatrol();
  if (e.code === "KeyE" && run.dropped) return pickup();
  if (e.code === "KeyL") return requestLaunch();
  if (e.code === "KeyG") return changeGear();
  if (e.code === "KeyB") return toggleCarry();
  if (e.code === "KeyT") {
    keys.switchStance = true;
    return;
  }
  if (/^Digit[123]$/.test(e.code))
    return switchMode(modes[Number(e.code[5]) - 1]);
  if (run.ride && e.code !== "Escape") return;
  if (
    !bindings[e.code] &&
    !tricks[e.code] &&
    !["Escape", "KeyR", "KeyF"].includes(e.code)
  )
    return;
  e.preventDefault();

  if (e.code === "Escape") {
    pause();
    return;
  }
  if (e.code === "KeyF" && rampAhead() && !run.stun && !run.air) {
    run.pending = run.pending ? null : "back";
    return;
  }
  if (run.sport === "wing" && ["KeyR", "KeyF"].includes(e.code)) return;
  if (e.code === "KeyR") {
    if (run.fall) return stand();
    if (run.dropped) return;
    if (!run.stun) run.hits++;
    game.recover(run);
  }
  if (run.sport !== "wing" && tricks[e.code] && (run.air || keys.jump)) {
    keys.trick = tricks[e.code];
    return;
  }
  if (bindings[e.code]) keys[bindings[e.code]] = true;
});
window.addEventListener("keyup", (e) => {
  if (bindings[e.code] && bindings[e.code] !== "jump")
    keys[bindings[e.code]] = false;
});
// Capture only the snow view. HUD buttons, multi-touch steering and the
// separate character viewer retain their own pointer handling.
const gesture = cameraGesture();
function stopOrbitDrag() {
  for (const id of gesture.ids) {
    gesture.end(id);
    if (screen.hasPointerCapture(id)) screen.releasePointerCapture(id);
  }
  screen.classList.remove("orbiting");
}
function recenter() {
  stopOrbitDrag();
  if (playback) return playback.angle("Chase");
  view.orbit.reset(chaseScale());
  $(".recenter").hidden = true;
}
const onSnow = (e) =>
  (mode === "run" || mode === "replay") &&
  !e.target.closest("button, input, .steer-pad, .film-console");
function cameraControl() {
  if (playback) {
    playback.angle("Free");
    return view.review;
  }
  $(".recenter").hidden = false;
  return view.orbit;
}
screen.addEventListener("pointerdown", (e) => {
  if (!onSnow(e) || ![0, 2].includes(e.button)) return;
  if (
    !gesture.start(e.pointerId, e.clientX, e.clientY, e.pointerType === "touch")
  )
    return;
  screen.setPointerCapture(e.pointerId);
  screen.classList.add("orbiting");
});
screen.addEventListener("pointermove", (e) => {
  const movement = gesture.move(e.pointerId, e.clientX, e.clientY);
  if (!movement) return;
  const camera = cameraControl();
  if (movement.factor) camera.zoomBy(movement.factor);
  else
    camera.rotate(
      movement.dx * (e.pointerType === "touch" ? 0.65 : 1),
      movement.dy * (e.pointerType === "touch" ? 0.55 : 1),
      screen.clientWidth,
      screen.clientHeight,
    );
});
screen.addEventListener("lostpointercapture", (e) => {
  if (gesture.end(e.pointerId)) screen.classList.remove("orbiting");
});
screen.addEventListener("contextmenu", (e) => {
  if (onSnow(e)) e.preventDefault();
});
screen.addEventListener("dblclick", (e) => {
  if (onSnow(e)) recenter();
});
screen.addEventListener(
  "wheel",
  (e) => {
    if (!onSnow(e) || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    cameraControl().zoom(
      e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? screen.clientHeight : 1),
    );
  },
  { passive: false },
);
const heldPointers = new Map();
let steering;
function releasePad() {
  if (!steering) return;
  if (steering.pushing) keys.push = false;
  steering.pad.classList.remove("engaged");
  steering.pad.style.removeProperty("--stick-x");
  steering.pad.style.removeProperty("--stick-y");
  steering = null;
  delete keys.steer;
  delete keys.walk;
}
function clearInputs() {
  releasePad();
  for (const { button } of heldPointers.values())
    button.classList.remove("held");
  heldPointers.clear();
  keys = {};
}
function steer(e) {
  const { pad, rect, walking } = steering;
  const x = e.clientX - rect.left - rect.width / 2;
  const y = e.clientY - rect.top - rect.height / 2;
  const input = padInput(x / (rect.width * 0.31), y / 34, walking);
  keys.steer = input.steer;
  keys.walk = input.walk;
  if (!walking && run.sport !== "wing") {
    const pushing = steering.startY - e.clientY > 34;
    if (pushing !== steering.pushing) keys.push = steering.pushing = pushing;
  }
  pad.style.setProperty(
    "--stick-x",
    (input.steer * (rect.width - 60)) / 2 + "px",
  );
  pad.style.setProperty(
    "--stick-y",
    (steering.pushing ? -26 : -input.walk * 26) + "px",
  );
}
screen.addEventListener("pointerdown", (e) => {
  if (mode !== "run") return;
  const pad = e.target.closest(".steer-pad");
  if (pad) {
    if (steering) return;
    pad.setPointerCapture(e.pointerId);
    steering = {
      pad,
      id: e.pointerId,
      startY: e.clientY,
      pushing: false,
      rect: pad.getBoundingClientRect(),
      walking: run.travel !== "ski" && run.sport !== "wing",
    };
    pad.classList.add("engaged");
    steer(e);
    return;
  }
  const button = e.target.closest("[data-key]");
  if (!button) return;
  const key = button.dataset.key;
  button.setPointerCapture(e.pointerId);
  button.classList.add("held");
  heldPointers.set(e.pointerId, { button, key, x: e.clientX, y: e.clientY });
  if (Object.values(tricks).includes(key)) keys.trick = key;
  else keys[key] = true;
});
screen.addEventListener("pointermove", (e) => {
  if (e.pointerId === steering?.id) return steer(e);
  const hold = heldPointers.get(e.pointerId);
  if (hold?.key !== "jump" || hold.swiped || !(keys.jump || run.air)) return;
  const trick = swipeTrick(e.clientX - hold.x, e.clientY - hold.y);
  if (trick) {
    keys.trick = trick;
    hold.swiped = true;
  }
});
function releaseControl(e) {
  if (steering?.id === e.pointerId) return releasePad();
  const hold = heldPointers.get(e.pointerId);
  if (!hold) return;
  heldPointers.delete(e.pointerId);
  for (const other of heldPointers.values()) if (other.key === hold.key) return;
  hold.button.classList.remove("held");
  if (hold.key !== "jump") keys[hold.key] = false;
}
screen.addEventListener("lostpointercapture", releaseControl);
screen.addEventListener("pointercancel", releaseControl);
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    fpsMode = null;
    fpsLabel.remove();
    pause();
  }
});
menu();
requestAnimationFrame(frame);
