import * as T from "three";
import {
  altitude,
  avalancheZones,
  clamp,
  eastPeak,
  height,
} from "./mountain.js";
import { avalancheRisk } from "./avalanche.js";
import { destinations, routes, stations, unlocked } from "./resort.js";
import { mapPoint, relief } from "./relief.js";

export function mountMap(dialog, rider, profile) {
  const box = dialog.querySelector(".relief");
  const caption = dialog.querySelector("figcaption");
  let model;
  try {
    model = relief();
  } catch (error) {
    console.warn("Could not display terrain", error);
    dialog.classList.add("map-unavailable");
    return;
  }
  const { renderer, scene } = model;
  const canvas = renderer.domElement;
  box.append(canvas);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 6000);
  const tools = dialog.querySelector(".map-tools");
  const pins = [];
  function pin(p, i) {
    const button = document.createElement("button");
    button.className = "map-pin";
    button.textContent = p.name;
    if (avalancheZones.includes(p)) {
      const level = avalancheRisk(rider, p).level;
      button.dataset.risk = level;
      button.textContent += " · " + level;
    }
    button.dataset.inspect = i;
    button.setAttribute("aria-label", "Inspect " + p.name);
    const route = routes[i - stations.length];
    if (route) button.style.backgroundColor = route.color;
    box.append(button);
    pins.push({ button, point: mapPoint(p), w: button.offsetWidth, i });
  }
  // Reserve space for the summits and lift network before labelling
  // nearby trailheads. Every place can also be inspected from the list.
  const peak = destinations.indexOf(eastPeak);
  const order = [...new Set([0, peak, ...destinations.keys()])];
  for (const i of order)
    if (unlocked(destinations[i], profile)) pin(destinations[i], i);
  const dot = document.createElement("i");
  dot.className = "map-rider";
  dot.title = "Your position";
  box.append(dot);
  const here = mapPoint(rider);
  const zoomOut = tools.querySelector('[data-map="out"]');
  const zoomIn = tools.querySelector('[data-map="in"]');
  let width, h, zoom, yaw, tilt, selected;
  const target = new T.Vector3();
  const pan = new T.Vector2();
  const screen = (point) => {
    const p = point.clone().project(camera);
    return [((1 + p.x) * width) / 2, ((1 - p.y) * h) / 2];
  };
  function render() {
    if (!width || !h) return;
    camera.position
      .setFromSphericalCoords(3000, Math.PI / 2 - tilt, yaw)
      .add(target);
    camera.lookAt(target);
    const scale =
      Math.max(0.01, Math.min((width - 34) / 1220, (h - 76) / 1010)) * zoom;
    const edge = (Math.max(0, zoom - 1) * scale * 950) / zoom;
    pan.clampScalar(-edge, edge);
    const offset =
      selected === null ? 10 : clamp(target.z * 0.00055, -0.23, 0.23) * h;
    camera.left = (-width / 2 - pan.x) / scale;
    camera.right = (width / 2 - pan.x) / scale;
    camera.top = (h / 2 + pan.y + offset) / scale;
    camera.bottom = (-h / 2 + pan.y + offset) / scale;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const [rx, ry] = screen(here);
    dot.style.transform = `translate(${rx}px,${ry}px)`;
    const occupied = [
      { x: width - 56, y: 0, w: 56, h: tools.offsetHeight + 16 },
      { x: rx - 8, y: ry - 8, w: 16, h: 16 },
    ];
    for (const { button, point, w } of pins) {
      const [cx, cy] = screen(point);
      const x = Math.round(cx - w / 2),
        y = Math.round(cy - 38);
      const collision = occupied.some(
        (b) =>
          x + w + 4 > b.x &&
          x < b.x + b.w + 4 &&
          y + 32 > b.y &&
          y < b.y + b.h + 3,
      );
      button.hidden =
        x < 4 || x + w > width - 4 || y < 4 || y + 36 > h - 33 || collision;
      if (button.hidden) continue;
      button.style.transform = `translate(${x}px,${y}px)`;
      occupied.push({ x, y, w, h: 36 });
    }
    zoomOut.disabled = zoom <= 1;
    zoomIn.disabled = zoom >= 8;
  }
  function inspect(i) {
    selected = i;
    const p = i === -1 ? rider : destinations[i];
    target.copy(mapPoint(p));
    pan.set(0, 0);
    zoom = 3;
    const elevation = Math.round(altitude + height(p.x, p.d));
    caption.textContent = `${i === -1 ? "Your position" : p.name} · ${elevation} m`;
    if (avalancheZones.includes(p))
      caption.textContent = p.name + " · " + avalancheRisk(rider, p).level;
    if (i !== -1) {
      const go = document.createElement("button");
      go.textContent = "Fast travel";
      go.dataset.action = "visit";
      go.dataset.place = i;
      caption.append(go);
    }
    pins.sort((a, b) => Number(b.i === i) - Number(a.i === i));
    render();
  }
  function reset() {
    selected = null;
    target.set(0, 0, 0);
    pan.set(0, 0);
    zoom = 1;
    yaw = -0.83;
    tilt = 0.59;
    caption.textContent = matchMedia("(pointer: coarse)").matches
      ? "Drag to rotate · Pinch to zoom"
      : "Drag to rotate · Scroll to zoom · Shift-drag to pan";
    pins.sort((a, b) => order.indexOf(a.i) - order.indexOf(b.i));
    render();
  }
  function resize() {
    const ratio = Math.min(2, devicePixelRatio);
    if (
      width === box.clientWidth &&
      h === box.clientHeight &&
      renderer.getPixelRatio() === ratio
    )
      return;
    width = box.clientWidth;
    h = box.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, h, false);
    render();
  }
  function magnify(ratio, x = width / 2, y = h / 2) {
    const next = clamp(zoom * ratio, 1, 8);
    if (next === 1 && selected !== null) return reset();
    const anchor = new T.Vector2(x - width / 2, y - h / 2);
    pan
      .sub(anchor)
      .multiplyScalar(next / zoom)
      .add(anchor);
    zoom = next;
    render();
  }
  function rotate(dx, dy) {
    yaw -= dx * 0.009;
    tilt = clamp(tilt + dy * 0.006, 0.22, 1.52);
    render();
  }

  const pointers = new Map();
  const pair = () => {
    const [a, b] = pointers.values();
    return { center: a.clone().lerp(b, 0.5), distance: a.distanceTo(b) };
  };
  let drag = false;
  box.onpointerdown = (e) => {
    if (pointers.size === 2) return;
    drag = pointers.size > 0;
    e.target.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
  };
  box.onpointermove = (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x,
      dy = e.clientY - last.y;
    if (!drag && Math.hypot(dx, dy) < 4) return;
    drag = true;
    const before = pointers.size === 2 && pair();
    last.set(e.clientX, e.clientY);
    if (before) {
      const after = pair();
      const bounds = box.getBoundingClientRect();
      pan.add(after.center).sub(before.center);
      magnify(
        after.distance / Math.max(1, before.distance),
        after.center.x - bounds.left,
        after.center.y - bounds.top,
      );
    } else if (e.shiftKey || e.buttons === 2) {
      pan.x += dx;
      pan.y += dy;
      render();
    } else rotate(dx, dy);
  };
  box.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  box.oncontextmenu = (e) => e.preventDefault();
  box.onwheel = (e) => {
    e.preventDefault();
    const bounds = box.getBoundingClientRect();
    magnify(
      Math.exp(-e.deltaY * 0.002),
      e.clientX - bounds.left,
      e.clientY - bounds.top,
    );
  };
  box.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case "ArrowLeft":
        rotate(-15, 0);
        break;
      case "ArrowRight":
        rotate(15, 0);
        break;
      case "ArrowUp":
        rotate(0, 15);
        break;
      case "ArrowDown":
        rotate(0, -15);
        break;
      case "+":
      case "=":
        magnify(1.35);
        break;
      case "-":
        magnify(1 / 1.35);
        break;
      case "Home":
        reset();
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  dialog.querySelector(".atlas").onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (box.contains(button) && drag && e.detail) return;
    if (button.dataset.inspect !== undefined)
      return inspect(Number(button.dataset.inspect));
    switch (button.dataset.map) {
      case "reset":
        reset();
        break;
      case "rider":
        inspect(-1);
        break;
      case "in":
        magnify(1.5);
        break;
      case "out":
        magnify(1 / 1.5);
        break;
    }
  };
  reset();
  resize();
  const lost = () => dialog.classList.add("map-unavailable");
  const restored = () => {
    dialog.classList.remove("map-unavailable");
    render();
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  if (renderer.getContext().isContextLost()) lost();
  const observer = new ResizeObserver(resize);
  observer.observe(box);
  return () => {
    observer.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("webglcontextrestored", restored);
    canvas.remove();
  };
}
