import {
  region,
  eastPeak,
  altitude,
  height,
  avalancheZones,
} from "./mountain.js";
import { avalancheRisk } from "./avalanche.js";
import {
  routes,
  stations,
  destinations,
  discoverySites,
  unlocked,
} from "./resort.js";
import { icon } from "./icons.js";
import { forecast, weatherLabel, weatherTime } from "./weather.js";
import { sampleSnow } from "./snowpack.js";

const symbols = {
  cabin: "House",
  drop: "Wind",
  jumps: "Flag",
  lookout: "Mountain",
};

export function resortMap(r, profile) {
  const stops = stations.length;
  function pick(p) {
    const i = destinations.indexOf(p);
    if (!unlocked(p, profile))
      return `<div class="map-clue">${icon("Lock")}<span>${p.clue}</span></div>`;
    const route = routes[i - stops];
    let symbol = symbols[p.id] ?? "Snowflake";
    const danger = avalancheZones.includes(p) && avalancheRisk(r, p).level;
    if (danger) symbol = "TriangleAlert";
    if (i < stops) symbol = "CableCar";
    if (p === eastPeak || p.name.endsWith("Cliff")) symbol = "Mountain";
    const badge = route
      ? `<b style="background:${route.color}">${i + 1 - stops}</b>`
      : icon(symbol);
    const fresh = Math.round(sampleSnow(r.pack?.depth, p.x, p.d) * 100);
    const conditions = [];
    if (danger)
      conditions.push(
        `<strong class="risk" data-risk="${danger}">${danger}</strong>`,
      );
    if (profile.weather === "auto")
      conditions.push(weatherLabel(forecast("auto", weatherTime(r), p)));
    if (fresh) conditions.push(`${fresh} cm fresh`);
    const report = conditions.length
      ? `<span class="stop-weather">${conditions.join(" · ")}</span>`
      : "";
    return `<div class="map-stop"><button data-action="visit" data-place="${i}">${badge}<span>${p.name}${report}</span><small>${Math.round(altitude + height(p.x, p.d))} m</small></button>
      <button data-inspect="${i}" aria-label="Inspect ${p.name}" title="Inspect ${p.name}">${icon("ZoomIn")}</button></div>`;
  }
  const control = (key, name, label) =>
    `<button data-map="${key}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
  const found = discoverySites.filter((p) => unlocked(p, profile)).length;
  return `<button class="map-region" data-action="regions">${icon("Map")}<strong>${region.name}</strong><span>Change region</span>${icon("ChevronRight")}</button>
  <div class="atlas">
    <figure>
      <div class="relief" tabindex="0" role="group" aria-label="3D mountain. Drag or use arrow keys to rotate and tilt. Pinch or use plus and minus to zoom. Shift-drag or use two fingers to pan."></div>
      <div class="map-tools">
        ${control("in", "ZoomIn", "Zoom in")}
        ${control("out", "ZoomOut", "Zoom out")}
        ${control("rider", "LocateFixed", "Find rider")}
        ${control("reset", "RotateCcw", "Reset view")}
      </div>
      <figcaption aria-live="polite"></figcaption>
    </figure>
    <div class="destinations">
      <h3>Summits</h3>${pick(destinations[0])}${pick(eastPeak)}
      <h3>Avalanche danger</h3>${avalancheZones.map(pick).join("")}
      <h3>Discoveries · ${found} / ${discoverySites.length}</h3>${discoverySites
        .toSorted(
          (a, b) => Number(unlocked(b, profile)) - Number(unlocked(a, profile)),
        )
        .map(pick)
        .join("")}
      <h3>Lift stations</h3>${destinations.slice(1, stops).map(pick).join("")}
      <h3>Trailheads</h3>${destinations
        .slice(stops, stops + routes.length)
        .map(pick)
        .join("")}
      <h3>Landmarks</h3>${destinations
        .slice(stops + routes.length)
        .filter((p) => p !== eastPeak && !p.id && !avalancheZones.includes(p))
        .map(pick)
        .join("")}
    </div>
  </div>
  <p>Select a name to travel or use the magnifier to inspect. Fast travel ends the attempt. ${r.bags ? "Arrive in boots." : "Refill bags on the lift to the top."}</p>`;
}
