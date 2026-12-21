import "@fontsource/barlow-condensed/latin-900-italic.css";
import "./style.css";
import { icon } from "./icons.js";
import { newRun, step, recover } from "./run.js";
import { load, save, goals, xp, check } from "./progress.js";
import { finish, altitude, height, gates } from "./mountain.js";
import { initSound, wind } from "./audio.js";

const $ = (s) => document.querySelector(s);
const screen = $("#screen"),
  canvas = $("#world"),
  modal = $("dialog");
const profile = load();
const num = (n) => Math.round(n).toLocaleString("en-US");
const two = (n) => String(n).padStart(2, "0");
const clock = (t) => two(Math.floor(t / 60)) + ":" + two(Math.floor(t % 60));
let view,
  game,
  run,
  mode = "menu",
  panel = "",
  candidate = 0,
  keys = {},
  last = 0,
  acc = 0,
  noticeTimer;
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
    `<p>${profile.earned.length} of ${goals.length} unlocked · ${num(xp(profile))} XP earned</p>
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
    ["Steer", "A / D or ← / →"],
    ["Push", "W or ↑"],
    ["Brake", "S or ↓"],
    ["Tuck for speed", "Shift"],
    ["Jump", "Space"],
    ["Recover to trail", "R"],
    ["Pause or resume", "Esc"],
  ];
  dialog(
    "Controls",
    `<p>Gravity gets you moving. Follow the red gates or explore the forest trails. Reach the valley 2.4 km downhill.</p>
    ${list.map(([text, key]) => `<div class="row">${text}<kbd>${key}</kbd></div>`).join("")}
    <p>On touchscreens, hold the arrows to turn and the centre buttons to brake or jump.</p>`,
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
  if (!(await graphics())) return;
  candidate = profile.skier;
  dialog(
    "Character",
    `<div class="model">${circle("prev", "ChevronLeft", "Previous character")}<div class="stage"></div>${circle("next", "ChevronRight", "Next character")}</div>
  <div class="name"></div>${button("select", "Check", "Select skier", "primary")}`,
    "skier",
  );
  $(".stage").append(canvas);
  canvas.hidden = false;
  choose(0);
}
function choose(n) {
  candidate = (candidate + n + game.skiers.length) % game.skiers.length;
  $(".name").textContent =
    game.skiers[candidate].name + "   /   " + two(candidate + 1);
}
function pause() {
  if (mode !== "run") return;
  mode = "pause";
  keys = {};
  wind(false);
  dialog(
    "Paused",
    `<p>Zermatt · ${num(run.d)} m of ${num(finish)} m</p>
    ${weather()}
    <nav>${button("resume", "Play", "Resume", "primary")}
    ${button("restart", "RotateCcw", "Restart run")}
    ${button("recover", "Mountain", "Recover to trail")}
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
  mode = "finish";
  wind(false);
  if (!profile.best || run.time < profile.best) profile.best = run.time;
  save(profile);
  dialog(
    "Run complete",
    `<p>Zermatt · Personal best ${clock(profile.best)}</p>
    <div class="row">Time <b>${clock(run.time)}</b></div>
    <div class="row">Gates <b>${run.passed} / 24</b></div>
    <div class="row">Top speed <b>${num(run.top)} km/h</b></div>
    <div class="row">Distance <b>${num(run.distance)} m</b></div>
    <nav>${button("restart", "RotateCcw", "Ski again", "primary")}${button("menu", "House", "Main menu")}</nav>`,
    "results",
    false,
  );
}
async function start() {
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
    view.start(profile.skier, profile.snow);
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
  run = newRun();
  close();
  canvas.hidden = false;
  $("#cover").hidden = true;
  screen.innerHTML = `<div class="hud">
    <header><div class="readout">${icon("Flag")}<b id="gates"></b><span id="time"></span></div>
    ${circle("pause", "Pause", "Pause game")}</header>
    <div class="meter"><div><b id="speed"></b> km/h</div><small id="alt"></small></div>
    <div id="hint"></div><div class="progress"><i></i></div>
    <div class="touch">${["left", "right", "brake", "jump"].map((k, i) => `<button data-key="${k}" aria-label="${k}">${["←", "→", "Brake", "Jump"][i]}</button>`).join("")}</div>
    </div>`;
  acc = 0;
  last = performance.now();
  mode = "run";
  renderRun(0);
  if (document.hidden) pause();
}
function renderRun(dt) {
  view.draw(run, profile.snow, dt, !!keys.brake);
  wind(
    profile.sound,
    run.speed,
    run.jump ? 0 : Math.abs(run.lean) + Number(!!keys.brake),
  );
  $("#speed").textContent = num(run.speed * 3.6);
  $("#alt").textContent = num(altitude + height(run.x, run.d)) + " m altitude";
  $("#gates").textContent = run.passed + " / " + gates.length;
  $("#time").textContent = clock(run.time);
  $(".progress i").style.width = (run.d / finish) * 100 + "%";
  $("#hint").textContent = run.stun
    ? "Recovering…"
    : Math.abs(run.x) > 199
      ? "Turn back toward the trails"
      : run.time < 6
        ? matchMedia("(pointer:coarse)").matches
          ? "Hold arrows to steer"
          : "A / D  Steer    ·    S  Brake    ·    Space  Jump    ·    Esc  Pause"
        : "";
}
function frame(t) {
  const dt = Math.max(0, Math.min(0.15, (t - last) / 1000));
  last = t;
  if (panel === "skier") view.preview(candidate, t / 1000);
  if (mode === "run") {
    acc += dt;
    const passed = run.passed;
    while (acc >= 1 / 90) {
      step(run, keys, Number(profile.snow), 1 / 90);
      keys.jump = false;
      acc -= 1 / 90;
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
  if (mode === "pause") resume();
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
    case "start":
    case "restart":
      return start();
    case "pause":
      return pause();
    case "resume":
      return resume();
    case "recover":
      run.hits++;
      recover(run);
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
const bindings = {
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
  if (mode !== "run" || e.ctrlKey || e.altKey || e.metaKey) return;
  if (!bindings[e.code] && !["Escape", "KeyR"].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Escape") {
    pause();
    return;
  }
  if (e.code === "KeyR") {
    run.hits++;
    recover(run);
  }
  if (bindings[e.code]) keys[bindings[e.code]] = true;
});
window.addEventListener("keyup", (e) => {
  if (bindings[e.code] !== "jump") keys[bindings[e.code]] = false;
});
screen.addEventListener("pointerdown", (e) => {
  const key = e.target.dataset.key;
  if (!key) return;
  e.target.setPointerCapture(e.pointerId);
  keys[key] = true;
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
