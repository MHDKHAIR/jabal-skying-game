import "@fontsource/barlow-condensed/latin-900-italic.css";
import "./style.css";
import {
  setTravel,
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
import { finish, altitude, surface, gates, lips } from "./mountain.js";
import { initSound, wind, thump } from "./audio.js";

const $ = (s) => document.querySelector(s);
const screen = $("#screen"),
  canvas = $("#world"),
  modal = $("dialog");
const profile = load();
const num = (n) => Math.round(n).toLocaleString("en-US");
const two = (n) => String(n).padStart(2, "0");
const clock = (t) => two(Math.floor(t / 60)) + ":" + two(Math.floor(t % 60));
let previousTick,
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
function weather() {
  return `<div class="weather" role="group" aria-label="Weather">
    <button data-action="clear" aria-pressed="${!profile.snow}">${icon("Sun")}Clear</button>
    <button data-action="snow" aria-pressed="${profile.snow}">${icon("Snowflake")}Snowy</button>
  </div>`;
}
function menu() {
  if (mode !== "menu") wind(false);
  clearTimeout(noticeTimer);
  $("#toast").textContent = "";
  mode = "menu";
  canvas.hidden = true;
  $("#cover").hidden = false;
  $("#cover").classList.toggle("storm", profile.snow);
  const score = xp(profile);
  screen.innerHTML = `
    <header>
      <div class="level"><img src="/peak.svg" alt="">
        <div><div class="stats"><b>LVL ${two(1 + Math.floor(score / 500))}</b> <span>${score % 500} / 500 XP</span></div>
        <div class="bar"><i style="width:${(score % 500) / 5}%"></i></div></div>
      </div>
      <div class="tools">${sound()}${document.fullscreenEnabled ? circle("full", document.fullscreenElement ? "Minimize" : "Maximize", "Toggle fullscreen") : ""}</div>
    </header>
    <main>
      <div class="brand"><h1>JABAL</h1><div class="subtitle"><i></i>ALPINE SKIING</div></div>
      <nav aria-label="Main menu">
      ${button("start", "Play", "Start skiing" + icon("ArrowRight"), "primary")}
      ${button("map", "Map", "Explore mountain")}
      ${button("park", "Wind", "Freestyle park")}
      ${button("skier", "UserRound", "Character")}
      ${button("goals", "Trophy", "Achievements")}
      ${button("controls", "Gamepad2", "Controls")}
      </nav>
    </main>
    <footer>
      <div class="location"><span class="flag"></span><div><strong>Zermatt, Switzerland</strong>
        <small>${num(altitude)} m <span>•</span> ${profile.snow ? "−8" : "−3"}°C</small></div>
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
    `<p>${profile.earned.length} of ${goals.length} unlocked · ${num(xp(profile))} XP earned</p><p>Best trick · ${num(profile.record)} pts<br>Best park run · ${num(profile.parkBest)} pts</p>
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
  const list = [
    ["Ski / Walk on skis / Boots", "1 / 2 / 3"],
    ["Show or hide skis on pack", "B in boots"],
    ["Walk forward / back", "W / S"],
    ["Turn / walk faster", "A or D / Shift"],
    ["Mountain map", "M outside park"],
    ["Instant replay / return", "V"],
    ["Replay play / pause", "Space"],
    ["Replay step one frame", "← / →"],
    ["Save replay photo", "P"],
    ["Last crash in replay", "I"],
    ["Look around", "Drag the mouse"],
    ["Zoom in or out", "Mouse wheel"],
    ["Reset camera", "C or double-click"],
    ["Steer", "A / D or ← / →"],
    ["Push", "W or ↑"],
    ["Brake", "S or ↓"],
    ["Tuck for speed", "Shift"],
    ["Jump", "Space"],
    ["Queue park backflip", "F before ramp"],
    ["Front / back flip", "W / S or ↑ / ↓"],
    ["Spin 360°", "A / D or ← / →"],
    ["Side flip", "Q / E"],
    ["Grab a ski", "Hold Z / X"],
    ["Rotate faster", "Shift"],
    ["Recover to trail", "R"],
    ["Pause or resume", "Esc"],
  ];
  dialog(
    "Controls",
    `<p>Beyond the blue markers, deeper snow slows your turns and cushions landings. Jump anywhere or ride straight over the blue arrows in Freestyle park. Tap a direction in the air for one full rotation. Tap again to chain tricks. Finish upright to score.</p>
    ${list.map(([text, key]) => `<div class="row">${text}<kbd>${key}</kbd></div>`).join("")}
    <p>Choose Instant replay in Pause or after finishing. Drag the timeline to rewind up to 20 seconds. Select a diamond for a jump peak or a red × for a crash. Drag the scene to frame a photo.</p>
    <p>A glancing hit costs speed. Hard collisions and missed landings release both skis. Wait for automatic recovery or press R to return to the trail.</p>
    <p>On touchscreens, tap Backflip near a ramp to queue it. Controls switch to tricks in midair. Hold Grab for at least 0.2 seconds. Tap early to leave time for landing.</p>`,
    "controls",
  );
}
async function graphics() {
  if (view) return true;
  try {
    game = await import("./view.js");
    view = game.createView(canvas);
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
  Object.assign(locker, { angle: 0.48, pose: "stand", zoom: false });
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
      <div class="lineup" role="group" aria-label="Skier">
      ${game.skiers.map((s, i) => `<button data-action="rider" data-index="${i}"><span class="swatch" style="--coat:${s.coat};--yoke:${s.yoke};--pants:${s.pants}"></span><span>${s.name}<small>${s.kit}</small></span>${icon("Check")}</button>`).join("")}
      </div>
      <div class="stances" role="group" aria-label="Preview pose">
        ${["stand", "carve", "tuck", "boots"].map((pose, i) => `<button data-action="pose" data-pose="${pose}" aria-pressed="${i === 0}">${["Stand", "Carve", "Tuck", "Boots"][i]}</button>`).join("")}
      </div>
      ${button("select", "Check", "Select skier", "primary")}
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
  wind(false);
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
  wind(false);
  dialog(
    "Paused",
    `<p>${run.park ? "Freestyle park" : "Zermatt"} · ${num(run.d)} m of ${num(finish)} m · ${num(run.score)} pts</p>
    ${weather()}
    <nav>${button("resume", "Play", "Resume", "primary")}
    ${button("replay", "Clapperboard", "Instant replay")}
    ${button("restart", "RotateCcw", run.explore ? "Return to summit" : "Restart run")}
    ${button("recover", "Mountain", run.ride ? "Finish ride" : "Recover to trail")}
    ${button("sound", profile.sound ? "Volume2" : "VolumeX", profile.sound ? "Mute sound" : "Enable sound")}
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
  wind(false);
  if (run.park) profile.parkBest = Math.max(run.score, profile.parkBest);
  else if (!profile.best || run.time < profile.best) profile.best = run.time;
  save(profile);
  dialog(
    "Run complete",
    `<p>${run.park ? "Park best · " + num(profile.parkBest) + " pts" : "Zermatt · Personal best " + clock(profile.best)}</p>
    <div class="row">Time <b>${clock(run.time)}</b></div>
    <div class="row">${run.park ? "Ramps <b>" + run.launches + " / 12" : "Gates <b>" + run.passed + " / 24"}</b></div>
    <div class="row">Freestyle score <b>${num(run.score)} pts</b></div>
    <div class="row">Best trick <b>${num(run.bestTrick)} pts</b></div>
    <div class="row">Landed combos <b>${run.combos}</b></div>
    <div class="row">Top speed <b>${num(run.top)} km/h</b></div>
    <div class="row">Distance <b>${num(run.distance)} m</b></div>
    <nav>${button("restart", "RotateCcw", "Ski again", "primary")}${button("replay", "Clapperboard", "Instant replay")}${button("menu", "House", "Main menu")}</nav>`,
    "results",
    false,
  );
}
async function start(park = false, destination = null) {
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
    view.start(profile.skier, profile.snow, park);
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
  run = game.newRun(park, game.skiers[profile.skier]);
  previousTick = null;
  if (destination !== null) travelTo(run, destination);
  recording = game.recorder();
  recording.record(run, keys, profile.snow);
  close();
  canvas.hidden = false;
  $("#cover").hidden = true;
  screen.innerHTML = `<div class="hud">
    <header><div class="readout">${icon("Flag")}<b id="gates"></b><span id="time"></span></div>
    <div class="tools">${park ? "" : circle("map", "Map", "Mountain map")}${circle("pause", "Pause", "Pause game")}</div></header>
    <div class="locomotion" role="group" aria-label="Travel mode">
      ${["Ski", "Walk on skis", "Boots"].map((label, i) => '<button data-action="travel" data-travel="' + modes[i] + '"><kbd>' + (i + 1) + "</kbd>" + label + "</button>").join("")}
    </div>
    <button class="carry" data-action="carry" hidden>${icon("Backpack")}<span></span></button>
    <div class="boarding"></div>
    <button data-action="recenter" class="recenter" aria-label="Reset camera" title="Reset camera (C)" hidden>${icon("RotateCcw")}<span>Reset view</span></button>
    <div class="score"><strong id="points">0</strong> PTS</div>
    <div id="trick" hidden><b></b><small></small><div class="rotation"><i></i></div></div>
    <div class="meter"><div><b id="speed"></b> km/h</div><small id="alt"></small><small id="depth" hidden></small></div>
    <div id="hint"></div><div class="progress"><i></i></div>
    <button class="queue" data-action="queue" hidden>Backflip</button><div class="touch ground">${["left", "right", "brake", "jump"].map((k, i) => `<button data-key="${k}" aria-label="${k}">${["←", "→", "Brake", "Jump"][i]}</button>`).join("")}</div>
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
    if (run.park || run.air || run.stun || run.ride)
      return notify("Map available on the mountain while grounded");
    keys = {};
    stopOrbitDrag();
    wind(false);
    mode = "map";
  }
  dialog(
    "Mountain map",
    resortMap(mode === "map" ? run : null),
    "mountain-map",
  );
}
function switchMode(travel) {
  if (mode !== "run" || !setTravel(run, travel)) return;
  keys = {};
  travelHud();
}
function toggleCarry() {
  if (mode !== "run" || run.ride || run.travel !== "boots") return;
  run.carry = !run.carry;
  travelHud();
}
function travelHud() {
  const hud = $(".hud");
  const station = nearby(run);
  const key = [
    run.travel,
    run.carry,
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
  $(".carry").hidden = !boots || !!run.ride;
  $(".carry span").textContent = run.carry ? "Hide skis" : "Carry skis";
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
  view.draw(
    game.interpolate(previousTick, run, acc * 90),
    profile.snow,
    dt,
    keys,
  );
  wind(
    profile.sound,
    run.speed,
    run.jump || run.travel !== "ski"
      ? 0
      : (Math.abs(run.lean) + Number(!!keys.brake)) * (1 - run.depth) +
          run.depth * 0.22,
  );
  $("#speed").textContent = num(run.speed * 3.6);
  $("#alt").textContent =
    num(altitude + surface(run.x, run.d, run.park)) + " m altitude";
  const depth = $("#depth");
  depth.hidden = run.depth < 0.1;
  if (!depth.hidden)
    depth.textContent = "Powder · " + Math.round(run.depth * 100) + " cm";
  $("#gates").textContent = run.explore
    ? num(run.walked) + " m"
    : run.park
      ? run.launches + " / " + lips.length
      : run.passed + " / " + gates.length;
  $("#time").textContent = clock(run.time);
  $(".progress i").style.width = (run.d / finish) * 100 + "%";
  const touch = matchMedia("(pointer:coarse)").matches;
  const { air, landing } = run;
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
  if (air)
    hint = touch
      ? "Tap a trick · Finish upright"
      : "W / S  Flip    ·    A / D  Spin    ·    Q / E  Roll    ·    Z / X  Grab";
  else if (run.ride) hint = "";
  else if (run.travel !== "ski")
    hint = touch ? "" : "W / S  Walk    ·    A / D  Turn    ·    Shift  Faster";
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
        ? landing.reason + " · Skis released"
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
    const beat = Math.floor(run.stride / Math.PI + 0.5);
    acc += dt;
    const passed = run.passed,
      previousLanding = run.landing;
    while (!run.done && acc >= 1 / 90) {
      previousTick = game.snapshot(run);
      game.step(run, keys, Number(profile.snow), 1 / 90);
      recording.record(run, keys, profile.snow);
      keys.jump = false;
      keys.trick = null;
      acc -= 1 / 90;
    }
    if (
      profile.sound &&
      run.travel !== "ski" &&
      run.gait > 0.25 &&
      Math.floor(run.stride / Math.PI + 0.5) !== beat
    )
      thump(run.travel === "boots" ? 0.36 : 0.18, false);
    if (profile.sound && run.landing && previousLanding !== run.landing)
      thump(run.stun ? 1 : run.impact, !!run.stun);
    if (run.bestTrick > profile.record) {
      profile.record = run.bestTrick;
      save(profile);
    }
    const rewards = check(run, profile);
    if (rewards.length) notify(rewards.join("  /  "));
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
document.addEventListener("click", async (e) => {
  const action = e.target.closest("button")?.dataset.action;
  if (!action) return;
  if (profile.sound) initSound();
  switch (action) {
    case "replay":
      return openReplay();
    case "recenter":
      return recenter();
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
    case "start":
      return start();
    case "park":
      return start(true);
    case "restart":
      return start(run.park, run.explore ? 0 : null);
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
      locker.pose = e.target.closest("button").dataset.pose;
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
      btn.title = locker.zoom ? "Show full skier" : "Inspect gear";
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
      wind(profile.sound && mode === "menu");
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
    case "clear":
    case "snow":
      profile.snow = action === "snow";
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
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (mode === "replay") return playback.key(e);
  if (e.repeat) return;
  if (e.code === "KeyV") return openReplay();
  if (e.code === "KeyM" && (mode === "map" || mode === "run"))
    return mode === "map" ? resume() : openMap();
  if (mode !== "run") return;
  if (e.code === "KeyC") return recenter();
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
  if (e.code === "KeyR") {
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
