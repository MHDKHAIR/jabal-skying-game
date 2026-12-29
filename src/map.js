import {
  caves,
  cliffs,
  park,
  parkEnd,
  cornices,
  shoulder,
  lake,
  altitude,
  line,
  height,
  finish,
} from "./mountain.js";
import { routes, stations, destinations } from "./resort.js";
import { icon } from "./icons.js";

// Schematic scale stretches the cross-slope axis to separate the five runs.
export function resortMap(r) {
  const x = (v) => 184 + v * 0.88,
    y = (d) => 58 + (398 * d) / finish;
  const trails = routes
    .map(({ lane, color }, i) => {
      const path = Array.from(
        { length: 1 + finish / 20 },
        (_, j) => x(line(j * 20, lane)).toFixed(1) + "," + y(j * 20).toFixed(1),
      ).join(" ");
      return `<g><polyline points="${path}" fill="none" stroke="white" stroke-width="10"/>
  <polyline points="${path}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round"/>
  <circle cx="${x(line(0, lane))}" cy="32" r="13" fill="${color}"/>
  <text x="${x(line(0, lane))}" y="37" fill="white" text-anchor="middle">${i + 1}</text></g>`;
    })
    .join("");
  const lift = stations
    .map(
      (
        s,
      ) => `<circle cx="${x(s.x)}" cy="${y(s.d)}" r="6" fill="#132c43" stroke="white" stroke-width="2"/>
 <g transform="translate(${x(s.x) + 9} ${y(s.d) + (s.name === "Summit" ? 42 : s.name === "Alpine Village" ? -8 : 6)})"><rect y="-16" width="${s.name.length * 7 + 18}" height="22" rx="6" fill="#142d43"/><text x="7" y="-1" fill="white" font-size="12">${s.name}</text></g>`,
    )
    .join("");
  const contour = Array.from(
    { length: 26 },
    (_, j) =>
      `<path d="M-20 ${j * 21 - 25} q80 ${45 * Math.sin(j / 6)} 156 0 t156 0 t156 -10" fill="none" stroke="#90b4c6" stroke-opacity=".38"/>`,
  ).join("");
  const pin = r
    ? `<circle cx="${x(r.x)}" cy="${y(r.d)}" r="13" fill="#fa422458"/><circle cx="${x(r.x)}" cy="${y(r.d)}" r="7" fill="#ff4529" stroke="white" stroke-width="3"/>`
    : "";
  const stops = stations.length;
  const pick = (p, i) =>
    `<button data-action="visit" data-place="${i}">${i < stops ? icon("CableCar") : i >= stops + routes.length ? icon(p === park ? "Wind" : p.name.endsWith("Cliff") ? "Mountain" : "Snowflake") : '<b style="background:' + routes[i - stops].color + '">' + (i + 1 - stops) + "</b>"}${p.name}<small>${Math.round(altitude + height(p.x, p.d))} m</small></button>`;
  return `<div class="atlas"><figure><svg viewBox="0 0 368 490" aria-label="4.8 km descent with five trails, five lift stops, two cliffs and a freestyle park" role="img">
 <rect width="368" height="490" fill="#dcecf4"/>${contour}${trails}
 <g transform="translate(${x(lake.x)} ${y(lake.d)})"><ellipse rx="27" ry="10" fill="#6ecce6" stroke="#fff" stroke-width="2"/><rect x="9" y="-11" width="96" height="22" rx="7" fill="#095976"/><text x="17" y="4" fill="white" font-size="12">${lake.name}</text></g>
 <path d="M${x(36)} ${y(stations[0].d)}V${y(stations.at(-1).d)}" stroke="#203b53" stroke-width="3" stroke-dasharray="4 4"/>${lift}
 <path d="M${x(park.x)} ${y(park.d)}V${y(parkEnd)}" stroke="#126597" stroke-width="6" stroke-dasharray="9 3" />
 <g transform="translate(${x(park.x)} ${y(park.d)})"><rect x="-105" y="-15" width="105" height="21" rx="6" fill="#126597"/><text font-size="12" fill="white" x="-98" y="0">Freestyle Park</text></g>
 ${cliffs.map((p) => `<g transform="translate(${x(p.x)} ${y(p.d)})"><path d="M-7 5L0 -7L7 5Z" fill="#eb4922" stroke="white" stroke-width="2"/><text y="19" font-size="12" text-anchor="middle" fill="#102642" stroke="#edf7ff" stroke-width="3" paint-order="stroke">${p.name}</text></g>`).join("")}
 ${[...caves, ...cornices, shoulder].map((p) => `<g transform="translate(${x(p.x)} ${y(p.d)})"><circle r="9" fill="#102642" stroke="white" stroke-width="2"/><path d="${caves.includes(p) ? "M-4 4V0a4 4 0 0 1 8 0V4" : "M-5 3L0 -3L5 3"}" fill="none" stroke="white" stroke-width="2"/><text x="${p.x < 0 ? 13 : -13}" text-anchor="${p.x < 0 ? "start" : "end"}" y="4" font-size="12" fill="#102642" stroke="#edf7ff" stroke-width="3" paint-order="stroke">${p.name}</text></g>`).join("")}${pin}
 </svg></figure><div class="destinations"><h3>Lift stations</h3>${destinations.slice(0, stops).map(pick).join("")}<h3>Trailheads</h3>${destinations
   .slice(stops, stops + routes.length)
   .map((p, i) => pick(p, i + stops))
   .join("")}<h3>Landmarks</h3>${destinations
   .slice(stops + routes.length)
   .map((p, i) => pick(p, i + stops + routes.length))
   .join("")}</div></div>
 <p>Fast travel ends the attempt. Arrive in boots. ${r.bags ? "Use Wingsuit at either cliff." : "Refill bags on the lift from High Pass to Summit."}</p>`;
}
