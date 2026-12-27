import { presets, qualityKey, activityLevels, activityKey } from "./quality.js";
import { collectGear, nearestGear, pickupReach } from "./recovery.js";
import {
  forecast,
  forecasts,
  stageSeconds,
  updateWeather,
  weatherChoice,
} from "./weather.js";
import { rings } from "./flight.js";
import "@fontsource/barlow-condensed/latin-900-italic.css";
import "./style.css";
import {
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
import { load, save, goals, xp, check } from "./progress.js";
import { displayTrick } from "./freestyle.js";
import {
  cornices,
  caves,
  ice,
  finish,
  altitude,
  surface,
  gates,
  lips,
} from "./mountain.js";
import { initSound, silence, gearSound, updateSound } from "./audio.js";

const $ = (s) => document.querySelector(s);
const screen = $("#screen"),
  canvas = $("#world"),
  modal = $("dialog");
const profile = load();
profile.quality = qualityKey(profile.quality);
profile.activity = activityKey(profile.activity);
const features = [...caves, ...cornices];
const sports = { ski: "Ski", board: "Snowboard", wing: "Wingsuit" };
if (!Object.hasOwn(sports, profile.sport)) profile.sport = "ski";
const num = (n) => Math.round(n).toLocaleString("en-US");
const two = (n) => String(n).padStart(2, "0");
const clock = (t) => two(Math.floor(t / 60)) + ":" + two(Math.floor(t % 60));
let previousTick,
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
    .join("")}</div>`;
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
  advanceTraffic = !run.park && count ? game.traffic(count) : null;
  run.traffic = advanceTraffic?.(run);
}
function weather() {
  const current = forecast(profile.weather, mode === "pause" ? run.time : 0);
  const choices = { auto: { label: "Auto" }, ...forecasts };
  return `<label class="weather forecast">
    ${icon(current.wind ? "Wind" : current.snow ? "Snowflake" : "Sun")}Weather
    <select aria-label="Weather" name="weather">
    ${Object.entries(choices)
      .map(
        ([key, { label }]) =>
          `<option value="${key}" ${key === profile.weather ? "selected" : ""}>${label}</option>`,
      )
      .join("")}
    </select></label>
    ${mode === "pause" && profile.weather === "auto" ? `<small>Auto · ${current.label} · Changes every ${stageSeconds}s</small>` : ""}`;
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
      <div class="sports" role="group" aria-label="Sport">${Object.entries(
        sports,
      )
        .map(
          ([id, label]) =>
            `<button data-action="sport" data-sport="${id}" aria-pressed="${profile.sport === id}">${label}</button>`,
        )
        .join("")}</div>
      ${button("start", "Play", { ski: "Start skiing", board: "Start riding", wing: "Start flying" }[profile.sport] + icon("ArrowRight"), "primary")}
      ${profile.sport === "wing" ? button("cliff", "Mountain", "Cliff launch") + '<p class="wing-info">Fly through 12 rings. Press Space to launch from the cliff or deploy your parachute in flight.</p>' : button("map", "Map", "Explore mountain") + button("park", "Wind", "Freestyle park")}
      ${button("skier", "UserRound", "Character")}
      ${button("goals", "Trophy", "Achievements")}
      ${button("controls", "Gamepad2", "Controls")}
      </nav>
    </main>
    <footer>
      <div class="location"><span class="flag"></span><div><strong>Zermatt, Switzerland</strong>
        <small>${num(altitude)} m <span>•</span> ${conditions.snow ? "−8" : "−3"}°C</small></div>
      </div>
      ${weather()}
    </footer>`;
}
function close() {
  if (panel === "skier") {
    screen.before(canvas);
    canvas.hidden = true;
  }
  modal.close();
  panel = "";
}
function dialog(title, content, id, canClose = true) {
  panel = id;
  modal.className = id;
  modal.innerHTML = `<div class="heading"><h2 id="heading">${title}</h2>${canClose ? circle("close", "X", "Close") : ""}</div>${content}`;
  if (!modal.open) modal.showModal();
}
function achievements() {
  dialog(
    "Achievements",
    `<p>${profile.earned.length} of ${goals.length} unlocked · ${num(xp(profile))} XP earned</p><p>Best trick · ${num(profile.record)} pts<br>Best ski park · ${num(profile.parkBest)} pts<br>Best flight · ${num(profile.flightBest)} pts<br>Best snowboard park · ${num(profile.boardPark)} pts</p>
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
  const flying = profile.sport === "wing",
    riding = profile.sport === "board";
  const list = flying
    ? [
        ["Bank left / right", "A / D or ← / →"],
        ["Dive", "W or ↑"],
        ["Pull up", "S or ↓"],
        ["Glide", "Release keys"],
        ["Cliff launch / open parachute", "Space"],
        ["Steer / brake under canopy", "A or D / S"],
      ]
    : [
        riding
          ? ["Snowboard / Boots", "1 / 3"]
          : ["Ski / Walk on skis / Boots", "1 / 2 / 3"],
        ["Show or hide gear on pack", "B in boots"],
        ["Swap skis and snowboard", "G in boots"],
        ["Walk forward / back", "W / S"],
        ["Turn / walk faster", "A or D / Shift"],
        ["Mountain map", "M outside park"],
        ["Steer", "A / D or ← / →"],
        ["Push", "W or ↑"],
        ["Brake", "S or ↓"],
        ["Tuck for speed", "Shift"],
        ["Jump", "Space"],
        ["Queue park backflip", "F before ramp"],
        ["Front / back flip", "W / S or ↑ / ↓"],
        ["Spin 360°", "A / D or ← / →"],
        ["Side flip", "Q / E"],
        [riding ? "Grab the board" : "Grab a ski", "Hold Z / X"],
        ["Rotate faster", "Shift"],
        ["Stand up after a fall / recover to trail", "R"],
        ["Pick up nearby ski or board", "E"],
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
  if (!flying) list.push(["Last crash in replay", "I"]);
  const intro = flying
    ? "<p>Follow the orange ring. The blue ring shows the next turn. Each ring is worth 100 points, or 250 in the centre. Deploy with Space near the valley. Landing early ends the flight without a personal best. The reserve opens automatically at low altitude or the finish.</p>"
    : (riding
        ? "<p>Carve on the board’s edge and brake sideways. Both feet stay fixed to the board. Switch to boots to carry it.</p>"
        : "") +
      "<p>Beyond the blue markers, deeper snow slows your turns and cushions landings. Jump anywhere or ride straight over the blue arrows in Freestyle park. Tap a direction in the air for one full rotation. Tap again to chain tricks. Finish upright to score.</p>";
  dialog(
    "Controls",
    `${intro}
    ${list.map(([text, key]) => `<div class="row">${text}<kbd>${key}</kbd></div>`).join("")}
    <p>Choose Instant replay in Pause or after finishing. Drag the timeline to rewind up to 20 seconds. Select a diamond for a jump peak or a red × for a crash. Drag the scene to frame a photo.</p>
    ${
      flying
        ? ""
        : `<p>A glancing hit costs speed. Hard collisions and missed landings release both skis. A snowboard stays attached. Wait for automatic recovery or press R to return to the trail.</p>
    <p>On touchscreens, tap Backflip near a ramp to queue it. Controls switch to tricks in midair. Hold Grab for at least 0.2 seconds. Tap early to leave time for landing.</p>`
    }`,
    "controls",
  );
}
async function graphics() {
  if (view) return true;
  try {
    game = await import("./view.js");
    view = game.createView(canvas, profile.quality);
    return true;
  } catch (error) {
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
  const sport = profile.sport;
  Object.assign(locker, {
    angle: sport === "board" ? 0.87 : 0.36,
    pose: "stand",
    zoom: false,
    sport,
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
      ${
        sport === "wing"
          ? ""
          : `<div class="stances" role="group" aria-label="Preview pose">
        ${["stand", "carve", "tuck", "boots"].map((pose, i) => `<button data-action="pose" data-pose="${pose}" aria-pressed="${i === 0}">${["Stand", "Carve", "Tuck", "Boots"][i]}</button>`).join("")}
      </div>`
      }
      ${button("select", "Check", { ski: "Select skier", board: "Select rider", wing: "Select flyer" }[sport], "primary")}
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
canvas.addEventListener("pointerdown", (e) => {
  if (panel !== "skier") return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, angle: locker.angle };
});
canvas.addEventListener("pointermove", (e) => {
  if (drag?.id === e.pointerId)
    locker.angle = drag.angle + (e.clientX - drag.x) * 0.012;
});
canvas.addEventListener("lostpointercapture", () => {
  drag = null;
});
modal.addEventListener("keydown", (e) => {
  if (panel !== "skier" || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  e.preventDefault();
  locker.angle += e.key === "ArrowLeft" ? -0.18 : 0.18;
});
function openReplay() {
  if (!["pause", "run", "finish"].includes(mode)) return;
  const source = mode;
  stopOrbitDrag();
  keys = {};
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
    source === "finish" ? "Results" : source === "pause" ? "Back" : "Resume",
  );
  last = performance.now();
}
function pause() {
  if (mode === "replay") return playback.pause();
  if (mode !== "run") return;
  stopOrbitDrag();
  mode = "pause";
  keys = {};
  silence();
  dialog(
    "Paused",
    `<p>${sports[run.sport]} · ${run.park ? "Freestyle park" : "Zermatt"} · ${num(run.d)} m of ${num(finish)} m · ${num(run.score)} pts</p>
    ${weather()}
    ${run.park ? "" : activityOptions()}
    <h3 class="quality-label">Graphics</h3>${qualityOptions()}
    <h3 class="quality-label">Sound</h3>${soundOptions()}
    <nav>${button("resume", "Play", "Resume", "primary")}
    ${button("replay", "Clapperboard", "Instant replay")}
    ${button("restart", "RotateCcw", run.explore ? "Return to summit" : "Restart run")}
    ${run.sport === "wing" || run.dropped ? "" : button("recover", "Mountain", run.ride ? "Finish ride" : run.fall ? "Stand up" : "Recover to trail")}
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
function results() {
  stopOrbitDrag();
  mode = "finish";
  silence();
  if (run.sport === "wing") {
    const early = run.d < finish;
    if (!early) profile.flightBest = Math.max(profile.flightBest, run.score);
    save(profile);
    dialog(
      run.rescued
        ? "Low altitude"
        : early
          ? "Early landing"
          : "Flight complete",
      `
    <p>${run.rescued ? "Your reserve opened early. Stay higher to reach the finish." : early ? "Glide closer to the valley before opening your parachute to set a best." : "Zermatt · Personal best " + num(profile.flightBest) + " pts"}</p>
    <div class="row">Rings <b>${run.rings} / ${rings.length}</b></div>
    <div class="row">Bullseyes <b>${run.precision}</b></div>
    <div class="row">Flight score <b>${num(run.score)} pts</b></div>
    <div class="row">Glide distance <b>${num(run.flightDistance)} m</b></div>
    <div class="row">Top speed <b>${num(run.flightTop)} km/h</b></div>
    <div class="row">Time <b>${clock(run.time)}</b></div>
    <nav>${button("restart", "RotateCcw", "Fly again", "primary")}${button("replay", "Clapperboard", "Instant replay")}${button("menu", "House", "Main menu")}</nav>`,
      "results",
      false,
    );
    return;
  }
  const board = run.sport === "board";
  const parkKey = board ? "boardPark" : "parkBest",
    timeKey = board ? "boardBest" : "best";
  if (!run.mixed) {
    if (run.park) profile[parkKey] = Math.max(profile[parkKey], run.score);
    else if (!profile[timeKey] || run.time < profile[timeKey])
      profile[timeKey] = run.time;
  }
  save(profile);
  dialog(
    "Run complete",
    `<p>${run.mixed ? "Mixed equipment · Unranked" : run.park ? "Park best · " + num(profile[parkKey]) + " pts" : "Zermatt · Personal best " + clock(profile[timeKey])}</p>
    <div class="row">Time <b>${clock(run.time)}</b></div>
    <div class="row">${run.park ? "Ramps <b>" + run.launches + " / 12" : "Gates <b>" + run.passed + " / 24"}</b></div>
    <div class="row">Freestyle score <b>${num(run.score)} pts</b></div>
    <div class="row">Best trick <b>${num(run.bestTrick)} pts</b></div>
    <div class="row">Landed combos <b>${run.combos}</b></div>
    <div class="row">Top speed <b>${num(run.top)} km/h</b></div>
    <div class="row">Distance <b>${num(run.distance)} m</b></div>
    <nav>${button("restart", "RotateCcw", board ? "Ride again" : "Ski again", "primary")}${button("replay", "Clapperboard", "Instant replay")}${button("menu", "House", "Main menu")}</nav>`,
    "results",
    false,
  );
}
async function start(park = false, destination = null, cliff = false) {
  close();
  mode = "loading";
  keys = {};
  dialog("Zermatt", "<p>Preparing the mountain…</p>", "loading", false);
  if (!(await graphics())) {
    mode = "menu";
    return;
  }
  try {
    await view.prepare();
    view.start(profile.skier, park);
  } catch (error) {
    console.error(error);
    mode = "menu";
    dialog(
      "Loading failed",
      "<p>Mountain assets unavailable. Check your connection and try again.</p>",
      "error",
    );
    return;
  }
  stopOrbitDrag();
  run = game.newRun(park, game.skiers[profile.skier], profile.sport, cliff);
  previousTick = null;
  if (destination !== null) travelTo(run, destination);
  recording = game.recorder();
  updateWeather(run, forecast(profile.weather));
  advanceWildlife = park ? null : game.wildlife();
  resetTraffic();
  if (advanceWildlife) run.wildlife = advanceWildlife(run);
  recording.record(run, keys);
  close();
  canvas.hidden = false;
  $("#cover").hidden = true;
  const wing = run.sport === "wing";
  screen.innerHTML = `<div class="hud ${run.sport}">
    <header><div class="readout">${icon("Flag")}<b id="gates"></b><span id="time"></span></div>
    <div class="tools">${park || wing ? "" : circle("map", "Map", "Mountain map")}${circle("pause", "Pause", "Pause game")}</div></header>
    <div class="locomotion" role="group" aria-label="Travel mode">
      <button data-action="travel" data-travel="ski"><kbd>1</kbd><span></span></button>
      <button data-action="travel" data-travel="tour"><kbd>2</kbd>Walk on skis</button>
      <button data-action="travel" data-travel="boots"><kbd>3</kbd>Boots</button>
      <button data-action="swap" hidden><kbd>G</kbd><span></span></button>
    </div>
    <button class="carry" data-action="carry" hidden>${icon("Backpack")}<span></span></button>
    <div class="boarding"></div>
    <div class="recovery" hidden>
      <div class="gear-guide" hidden><span>↑</span><b></b></div>
      <button data-action="stand" hidden>Stand up</button>
      <button data-action="pickup" hidden>Pick up</button>
    </div>
    ${wing ? '<div class="flight-guide"></div><button class="carry deploy" data-action="deploy"></button>' : ""}
    <button data-action="recenter" class="recenter" aria-label="Reset camera" title="Reset camera (C)" hidden>${icon("RotateCcw")}<span>Reset view</span></button>
    <div class="score"><strong id="points">0</strong> PTS</div>
    <div id="trick" hidden><b></b><small></small><div class="rotation"><i></i></div></div>
    <div class="meter"><div><b id="speed"></b> km/h</div><small id="alt"></small><small id="depth" hidden></small></div>
    <div id="hint"></div><div class="progress"><i></i></div>
    <button class="queue" data-action="queue" hidden>Backflip</button><div class="touch ground">${(wing ? ["left", "right", "push", "brake"] : ["left", "right", "brake", "jump"]).map((k, i) => `<button data-key="${k}" aria-label="${wing ? ["Bank left", "Bank right", "Dive", "Lift"][i] : k}">${(wing ? ["←", "→", "Dive", "Lift"] : ["←", "→", "Brake", "Jump"])[i]}</button>`).join("")}</div>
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
  renderRun(0);
  if (document.hidden) pause();
}
const modes = ["ski", "tour", "boots"];
function openMap() {
  if (mode === "run") {
    if (run.sport === "wing") return;
    if (run.dropped)
      return notify("Collect your equipment before using the map");
    if (run.park || run.air || run.stun || run.ride)
      return notify("Map available on the mountain while grounded");
    keys = {};
    stopOrbitDrag();
    silence();
    mode = "map";
  }
  dialog(
    "Mountain map",
    resortMap(mode === "map" ? run : null),
    "mountain-map",
  );
}
function changeGear() {
  if (mode !== "run" || !swapGear(run)) return;
  gearSound();
  keys = {};
  travelHud();
  notify(
    sports[run.sport] + " equipped" + (run.explore ? "" : " · Unranked run"),
  );
}
function switchMode(travel) {
  if (mode !== "run" || run.travel === travel || !setTravel(run, travel))
    return;
  gearSound();
  keys = {};
  travelHud();
}
function toggleCarry() {
  if (mode !== "run" || run.ride || run.dropped || run.travel !== "boots")
    return;
  run.carry = !run.carry;
  travelHud();
}
function pickup() {
  if (mode !== "run" || !collectGear(run)) return;
  gearSound();
  keys = {};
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
  keys = {};
  game.recover(run);
}
function recoveryHud(touch) {
  const panel = $(".recovery");
  panel.hidden = !run.fall && !run.dropped;
  if (panel.hidden) return;
  const up = $('[data-action="stand"]'),
    take = $('[data-action="pickup"]'),
    guide = $(".gear-guide");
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
    !!run.dropped,
    !!run.air,
    !!run.stun,
    run.ride?.to,
    station,
  ].join("/");
  if (hud.dataset.state === key) return;
  hud.dataset.state = key;
  const walking = run.travel !== "ski";
  const boots = run.travel === "boots";
  hud.classList.toggle("walking", walking);
  hud.classList.toggle("riding", !!run.ride);
  hud.classList.toggle("busy", !!run.air || !!run.stun);
  hud.classList.toggle("recovering", !!run.stun || !!run.dropped);
  hud.classList.toggle("down", !!run.stun);
  const snowboard = run.sport === "board";
  $(".hud").classList.toggle("board", snowboard);
  $(".hud").classList.toggle("ski", !snowboard);
  $('[data-travel="ski"] span').textContent = sports[run.sport];
  $('[data-travel="tour"]').hidden = snowboard;
  $('[data-action="swap"]').hidden = !boots;
  $('[data-action="swap"] span').textContent = snowboard
    ? "Get skis"
    : "Get board";
  $(".carry").hidden = !boots || !!run.ride || !!run.dropped;
  $(".carry span").textContent =
    (run.carry ? "Hide " : "Carry ") +
    (run.sport === "board" ? "board" : "skis");
  $(".carry").setAttribute("aria-pressed", run.carry);
  document
    .querySelectorAll("[data-travel]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.travel === run.travel),
    );
  const buttons = document.querySelectorAll(".ground button");
  buttons[2].textContent = walking ? "↓" : "Brake";
  buttons[3].textContent = walking ? "↑" : "Jump";
  buttons[2].setAttribute("aria-label", walking ? "Back" : "Brake");
  buttons[3].setAttribute("aria-label", walking ? "Forward" : "Jump");
  buttons[3].dataset.key = walking ? "push" : "jump";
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
function renderRun(dt) {
  view.draw(game.interpolate(previousTick, run, acc * 90), dt, keys);
  updateSound(run, view.cameraRight, keys.brake, profile);
  $("#speed").textContent = num(run.speed * 3.6);
  $("#alt").textContent =
    num(altitude + surface(run.x, run.d, run.park) + run.jump) + " m altitude";
  const depth = $("#depth");
  depth.hidden = run.depth < 0.1;
  if (!depth.hidden)
    depth.textContent = "Powder · " + Math.round(run.depth * 100) + " cm";
  if (ice(run.x, run.d, run.park) && !run.air && run.sport !== "wing") {
    depth.hidden = false;
    depth.textContent = "Crystal Lake · Ice";
  }
  $("#gates").textContent = run.explore
    ? num(run.walked) + " m"
    : run.park
      ? run.launches + " / " + lips.length
      : run.passed + " / " + gates.length;
  $("#time").textContent = clock(run.time);
  $(".progress i").style.width = (run.d / finish) * 100 + "%";
  const touch = matchMedia("(pointer:coarse)").matches;
  if (run.sport === "wing") {
    $("#gates").textContent = run.rings + " / " + rings.length;
    $("#points").textContent = num(run.score);
    depth.hidden = false;
    depth.textContent = num(run.jump) + " m above snow";
    const ring = rings[run.ringIndex],
      guide = $(".flight-guide");
    let label = run.rescued
      ? "Low altitude · Reserve open"
      : run.canopy
        ? "Parachute open"
        : "Valley finish";
    if (ring && !run.canopy) {
      const glideHeight =
        surface(run.x, run.d, false) + run.jump - 0.29 * (ring.d - run.d);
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
    $(".deploy").hidden = !!run.canopy;
    $(".deploy").textContent =
      (touch ? "" : "Space · ") + (run.waiting ? "Launch" : "Open parachute");
    guide.textContent = run.waiting ? "Summit cliff · 43 m drop" : label;
    if (run.waiting || run.manual) {
      $("#hint").textContent = run.waiting
        ? ""
        : touch
          ? "Steer with arrows · Hold Brake to slow"
          : "A / D  Steer    ·    W  Dive    ·    S  Brake";
      const button = $(".ground button:last-child");
      button.textContent = run.manual ? "Brake" : "Lift";
      button.setAttribute("aria-label", button.textContent);
      return;
    }
    const l = run.landing;
    $("#hint").textContent = run.canopy
      ? ""
      : l && run.time - l.time < 1.6
        ? l.grade + (l.score ? " · +" + l.score + " pts" : "")
        : run.jump < 25
          ? "Pull up"
          : run.time < 7
            ? touch
              ? "Bank with arrows · Hold Lift to pull up"
              : "A / D  Bank    ·    W  Dive    ·    S  Pull up"
            : "";
    return;
  }
  const { air, landing } = run;
  recoveryHud(touch);
  const next = lips[run.lipIndex];
  const distance = next - run.d;
  travelHud();
  const spot =
    run.travel === "ski" && run.park && distance > 0 && distance < 55;
  const queued = $(".queue");
  queued.hidden = !!air || !spot || !!run.stun;
  queued.textContent = run.pending ? "Cancel flip" : "Backflip";
  queued.setAttribute("aria-pressed", !!run.pending);
  $(".hud").classList.toggle("flying", !!air);
  $("#points").textContent = num(run.score);
  let hint = "";
  const feature =
    !run.park &&
    features.find(
      (p) => Math.abs(run.x - p.x) < 10 && run.d < p.d && p.d - run.d <= 60,
    );
  if (air)
    hint = touch
      ? "Tap a trick · Finish upright"
      : "W / S  Flip    ·    A / D  Spin    ·    Q / E  Roll    ·    Z / X  Grab";
  else if (run.ride || run.rising) hint = "";
  else if (run.dropped)
    hint =
      nearestGear(run).range <= pickupReach
        ? ""
        : touch
          ? "Turn until the arrow points up, then walk"
          : "A / D  Turn toward your gear    ·    W  Walk";
  else if (run.travel !== "ski")
    hint = touch ? "" : "W / S  Walk    ·    A / D  Turn    ·    Shift  Faster";
  else if (feature)
    hint =
      feature.name +
      (cornices.includes(feature)
        ? " · " + Math.ceil(feature.d - run.d) + " m · Ride straight"
        : " · Stay between the walls");
  else if (Math.abs(run.x) > 199) hint = "Turn back toward the trails";
  else if (spot)
    hint =
      "Ramp in " +
      Math.ceil(distance) +
      " m  ·  " +
      (Math.abs(run.x) > 5
        ? run.x > 0
          ? "Steer left"
          : "Steer right"
        : run.pending
          ? "Backflip queued"
          : touch
            ? "Ride over the arrows"
            : "F  Queue backflip");
  else if (run.time < 6 && !run.stun)
    hint = touch
      ? "Hold arrows to steer · Drag to look"
      : "A / D  Steer    ·    Space  Jump    ·    Drag to look    ·    V  Replay";
  $("#hint").textContent = hint;
  const card = $("#trick");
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
function frame(t) {
  const dt = Math.max(0, Math.min(0.15, (t - last) / 1000));
  last = t;
  if (mode === "replay") playback.draw(dt);
  if (panel === "skier") view.preview(candidate, t / 1000, locker);
  if (mode === "run") {
    acc += dt;
    const passed = run.passed,
      before = forecast(profile.weather, run.time);
    while (!run.done && acc >= 1 / 90) {
      previousTick = game.snapshot(run);
      updateWeather(run, forecast(profile.weather, run.time), 1 / 90);
      game.step(run, keys, run.snow, 1 / 90);
      if (advanceTraffic) run.traffic = advanceTraffic(run, previousTick);
      if (advanceWildlife) run.wildlife = advanceWildlife(run);
      recording.record(run, keys);
      keys.jump = false;
      keys.trick = null;
      acc -= 1 / 90;
    }
    if (run.bestTrick > profile.record) {
      profile.record = run.bestTrick;
      save(profile);
    }
    const rewards = check(run, profile);
    const now = forecast(profile.weather, run.time);
    if (rewards.length) notify(rewards.join("  /  "));
    else if (now !== before) notify("Weather · " + now.label);
    else if (passed < run.passed && !$("#toast").textContent)
      notify("Gate " + run.passed + "  /  24");
    renderRun(dt);
    if (run.done) results();
  }
  requestAnimationFrame(frame);
}
function dismiss() {
  if (mode === "map") resume();
  else if (mode === "pause") resume();
  else if (mode === "finish") {
    close();
    menu();
  } else if (mode !== "loading") close();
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
  if (e.target.matches('select[name="activity"]')) {
    profile.activity = activityKey(e.target.value);
    save(profile);
    if (mode === "pause") resetTraffic();
    return;
  }
  if (!e.target.matches('select[name="weather"]')) return;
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
    case "deploy":
      if (mode === "run" && run.sport === "wing") keys.jump = true;
      return;
    case "swap":
      return changeGear();
    case "cliff":
      return start(false, null, true);
    case "travel":
      return switchMode(e.target.closest("button").dataset.travel);
    case "carry":
      return toggleCarry();
    case "map":
      return openMap();
    case "visit": {
      const id = Number(e.target.closest("button").dataset.place);
      if (mode === "menu") return start(false, id);
      if (mode === "map") {
        travelTo(run, id);
        return resume();
      }
      return;
    }
    case "ride":
      if (
        mode === "run" &&
        board(run, Number(e.target.closest("button").dataset.station))
      )
        keys = {};
      return;
    case "skip":
      if (run.ride) advanceLift(run, 30);
      return;
    case "queue":
      if (mode === "run" && run.park) {
        if (run.air) keys.trick = "back";
        else run.pending = run.pending ? null : "back";
      }
      return;
    case "sport":
      profile.sport = e.target.closest("button").dataset.sport;
      break;
    case "start":
      return start();
    case "park":
      return start(true);
    case "restart":
      return start(run.park, run.explore ? 0 : null, run.cliff);
    case "pause":
      return pause();
    case "resume":
      return resume();
    case "recover":
      if (run.ride) {
        advanceLift(run, 30);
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
      if (locker.pose === "boots")
        locker.angle = locker.sport === "board" ? 0.87 : 0.36;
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
        <small>JABAL · v0.9.9-dev.4</small>`,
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
  if (e.code === "KeyE" && run.dropped) return pickup();
  if (e.code === "KeyG") return changeGear();
  if (e.code === "KeyB") return toggleCarry();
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
  if (
    e.code === "KeyF" &&
    run.park &&
    run.travel === "ski" &&
    !run.stun &&
    !run.air &&
    lips[run.lipIndex] - run.d < 55
  ) {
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
  if (tricks[e.code] && (run.air || keys.jump)) {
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
let cameraDrag = null;
function stopOrbitDrag() {
  if (cameraDrag && screen.hasPointerCapture(cameraDrag.id))
    screen.releasePointerCapture(cameraDrag.id);
  cameraDrag = null;
  screen.classList.remove("orbiting");
}
function recenter() {
  stopOrbitDrag();
  if (playback) return playback.angle("Chase");
  view.orbit.reset();
  $(".recenter").hidden = true;
}
const onSnow = (e) =>
  (mode === "run" || mode === "replay") &&
  !e.target.closest("button, input, .film-console");
function cameraControl() {
  if (playback) {
    playback.angle("Free");
    return view.review;
  }
  $(".recenter").hidden = false;
  return view.orbit;
}
screen.addEventListener("pointerdown", (e) => {
  if (!onSnow(e) || cameraDrag || ![0, 2].includes(e.button)) return;
  screen.setPointerCapture(e.pointerId);
  cameraDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  screen.classList.add("orbiting");
});
screen.addEventListener("pointermove", (e) => {
  if (!cameraDrag || e.pointerId !== cameraDrag.id) return;
  const dx = e.clientX - cameraDrag.x,
    dy = e.clientY - cameraDrag.y;
  if (!dx && !dy) return;
  cameraControl().rotate(dx, dy, screen.clientWidth, screen.clientHeight);
  cameraDrag.x = e.clientX;
  cameraDrag.y = e.clientY;
});
screen.addEventListener("lostpointercapture", (e) => {
  if (cameraDrag?.id === e.pointerId) stopOrbitDrag();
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
screen.addEventListener("pointerdown", (e) => {
  const key = e.target.dataset.key;
  if (!key) return;
  e.target.setPointerCapture(e.pointerId);
  if (Object.values(tricks).includes(key)) keys.trick = key;
  else keys[key] = true;
});
screen.addEventListener("lostpointercapture", (e) => {
  const k = e.target.dataset.key;
  if (k && k !== "jump") keys[k] = false;
});
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
menu();
requestAnimationFrame(frame);
