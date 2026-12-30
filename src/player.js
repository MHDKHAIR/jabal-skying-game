import { icon } from "./icons.js";
import { burialStatus, slideWarning } from "./avalanche.js";
import { fps, jumps, impacts } from "./replay.js";
import { clamp } from "./mountain.js";
import { displayTrick } from "./freestyle.js";

const label = (ticks) => (ticks / fps).toFixed(2) + " s";
const control = (id, name, symbol) =>
  `<button data-control="${id}" aria-label="${name}" title="${name}">${icon(symbol)}</button>`;

export function replayPlayer(screen, view, frames, exit, notify, back) {
  const end = frames.length - 1;
  const highlights = jumps(frames);
  const crashes = impacts(frames);
  const lastHit = crashes.at(-1);
  const latest =
    lastHit !== undefined && lastHit > (highlights.at(-1)?.peak ?? -1)
      ? { start: lastHit }
      : highlights.at(-1);
  let position = Math.max(0, latest ? latest.start - fps : end - 5 * fps);
  let speed = latest ? 0.5 : 1,
    playing = end > 0;
  const panel = document.createElement("section");
  panel.className = "replay";
  panel.innerHTML = `
    <div class="film-head">
      <div class="film-label">${icon("Clapperboard")} REPLAY</div>
      <div class="film-actions">
        <button data-control="photo" aria-label="Save photo" title="Download photo (P)">${icon("Camera")}<span>Save photo</span></button>
        <button data-control="exit">${icon("ArrowLeft")}${back}</button>
      </div>
    </div>
    <div class="film-caption"></div>
    <div class="film-dock">
      <div class="film-console">
        <div class="film-tools">
          <div class="film-buttons">
            ${control("previous", "Previous frame", "SkipBack")}
            ${control("play", "Pause replay", "Pause")}
            ${control("next", "Next frame", "SkipForward")}
          </div>
          <output></output>
          <div class="film-angles" role="group" aria-label="Camera angle">
            ${["Chase", "Side", "Front", "Above"].map((name) => `<button data-control="${name}">${name}</button>`).join("")}
          </div>
          <div class="film-rates" role="group" aria-label="Playback speed">
            ${[0.25, 0.5, 1].map((n) => `<button data-control="rate" data-rate="${n}" aria-pressed="${n === speed}">${n}×</button>`).join("")}
          </div>
        </div>
        <div class="film-rail">
          <input type="range" aria-label="Replay timeline" min="0" max="${end}" step="1">
          <div>${highlights.map(({ peak }, i) => `<button data-control="jump" data-peak="${peak}" style="left:${(100 * peak) / (end || 1)}%" title="Jump ${i + 1}" aria-label="Jump ${i + 1} peak"></button>`).join("")}
          ${crashes.map((tick, i) => `<button data-control="impact" data-peak="${tick}" style="left:${(100 * tick) / (end || 1)}%" title="Crash ${i + 1}" aria-label="Crash ${i + 1}">${icon("X")}</button>`).join("")}</div>
        </div>
      </div>
    </div>`;
  screen.append(panel);
  const find = (s) => panel.querySelector(s);
  const slider = find("input"),
    toggle = find("[data-control=play]"),
    caption = find(".film-caption"),
    time = find("output");
  let dirty = true,
    width,
    height;
  view.beginReplay();
  function setPlaying(value) {
    playing = value;
    const name = playing ? "Pause replay" : "Play replay";
    toggle.title = name;
    toggle.setAttribute("aria-label", name);
    toggle.innerHTML = icon(playing ? "Pause" : "Play");
  }
  function seek(next) {
    position = clamp(next, 0, end);
    setPlaying(false);
    dirty = true;
  }
  function play() {
    if (!playing && position >= end) position = 0;
    setPlaying(!playing && end > 0);
  }
  function angle(name) {
    dirty = true;
    const distance = Math.max(
      4.05,
      (2.35 * screen.clientHeight) / screen.clientWidth,
    );
    panel
      .querySelectorAll(".film-angles button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.control === name),
      );
    if (name === "Chase") view.review.reset();
    if (name === "Side") view.review.setAngle(-Math.PI / 2, 0.115, distance);
    if (name === "Front") view.review.setAngle(Math.PI, 0.04, distance);
    if (name === "Above") view.review.setAngle(-0.25, 1.21, 6.2);
  }
  function draw(dt) {
    if (
      !playing &&
      !dirty &&
      dt > 0 &&
      width === screen.clientWidth &&
      height === screen.clientHeight
    )
      return false;
    width = screen.clientWidth;
    height = screen.clientHeight;
    dirty = false;
    if (playing) {
      position = Math.min(end, position + dt * fps * speed);
      if (position >= end) setPlaying(false);
    }
    const r = view.playback(frames, position, dt);
    slider.value = Math.round(position);
    slider.style.setProperty("--played", (100 * position) / (end || 1) + "%");
    time.textContent = label(position) + " / " + label(end);
    slider.setAttribute("aria-valuetext", label(position));
    const landing = r.landing;
    const text =
      r.sport === "wing"
        ? (r.canopy ? "Parachute" : "Wingsuit") +
          " · " +
          r.bags +
          (r.bags === 1 ? " bag · " : " bags · ") +
          r.flightScore +
          " pts"
        : r.air
          ? (displayTrick(r.air) || "Jump") + "  ·  " + r.jump.toFixed(1) + " m"
          : r.fall
            ? landing.reason +
              (r.sport === "board" ? " · Board attached" : " · Skis released")
            : landing && r.time - landing.time < 1.6
              ? [
                  landing.name,
                  landing.reason || landing.grade,
                  landing.score ? "+" + landing.score + " pts" : "",
                ]
                  .filter(Boolean)
                  .join("  ·  ")
              : "";
    const message = r.burial
      ? burialStatus(r)
      : (slideWarning(r)?.title ?? text);
    if (caption.textContent !== message) caption.textContent = message;
    return true;
  }
  function savePhoto() {
    setPlaying(false);
    if (dirty) draw(0);
    try {
      const link = document.createElement("a");
      link.href = view.photo();
      if (!link.href.startsWith("data:image/")) throw new Error();
      link.download =
        "JABAL-" +
        Math.round(frames[Math.round(position)].r.time * 1000) +
        ".jpg";
      link.click();
    } catch {
      notify("Photo export unavailable in this browser");
    }
  }
  slider.oninput = () => seek(Number(slider.value));
  panel.onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const action = btn.dataset.control;
    switch (action) {
      case "play":
        return play();
      case "exit":
        return exit();
      case "next":
        return seek(Math.floor(position) + 1);
      case "previous":
        return seek(Math.ceil(position) - 1);
      case "impact":
      case "jump":
        return seek(Number(btn.dataset.peak));
      case "photo":
        return savePhoto();
      case "rate":
        speed = Number(btn.dataset.rate);
        panel
          .querySelectorAll("[data-rate]")
          .forEach((b) => b.setAttribute("aria-pressed", b === btn));
        return;
      default:
        angle(action);
    }
  };
  function key(e) {
    const actions = {
      Escape: exit,
      KeyV: exit,
      Space: play,
      KeyC: () => angle("Chase"),
      KeyP: savePhoto,
      KeyI: () => {
        if (lastHit !== undefined) seek(lastHit);
      },
      ArrowLeft: () => seek(Math.ceil(position) - 1),
      ArrowRight: () => seek(Math.floor(position) + 1),
      Home: () => seek(0),
      End: () => seek(end),
    };
    if (actions[e.code]) {
      e.preventDefault();
      if (!e.repeat || e.code.startsWith("Arrow")) actions[e.code]();
    }
  }
  angle("Side");
  setPlaying(playing);
  draw(0);
  return {
    draw,
    key,
    angle,
    restore(next) {
      next.beginReplay();
      view.review.copyTo(next.review);
      view = next;
      setPlaying(false);
      draw(0);
    },
    pause: () => setPlaying(false),
    close() {
      view.endReplay();
      panel.remove();
    },
  };
}
