import { altitude, line, height, finish } from "./mountain.js";
import { routes, stations, destinations } from "./resort.js";
import { icon } from "./icons.js";

// Schematic scale stretches the cross-slope axis to separate the five runs.
export function resortMap(r) {
  const x = (v) => 184 + v * 0.93,
    y = (d) => 44 + (322 * d) / finish;
  const trails = routes
    .map(({ lane, color }, i) => {
      const path = Array.from(
        { length: 121 },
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
 <g transform="translate(${x(s.x) + 9} ${y(s.d) + 8})"><rect y="-16" width="${s.name.length * 7 + 18}" height="22" rx="6" fill="#142d43"/><text x="7" y="-1" fill="white" font-size="12">${s.name}</text></g>`,
    )
    .join("");
  const contour = Array.from(
    { length: 22 },
    (_, j) =>
      `<path d="M-20 ${j * 21 - 25} q80 ${45 * Math.sin(j / 6)} 156 0 t156 0 t156 -10" fill="none" stroke="#90b4c6" stroke-opacity=".38"/>`,
  ).join("");
  const pin = r
    ? `<circle cx="${x(r.x)}" cy="${y(r.d)}" r="13" fill="#fa422458"/><circle cx="${x(r.x)}" cy="${y(r.d)}" r="7" fill="#ff4529" stroke="white" stroke-width="3"/>`
    : "";
  const pick = (p, i) =>
    `<button data-action="visit" data-place="${i}">${i < 3 ? icon("CableCar") : '<b style="background:' + routes[i - 3].color + '">' + (i - 2) + "</b>"}${p.name}<small>${Math.round(altitude + height(p.x, p.d))} m</small></button>`;
  return `<div class="atlas"><figure><svg viewBox="0 0 368 402" aria-label="Five ski routes with three connected gondola stations" role="img">
 <rect width="368" height="402" fill="#dcecf4"/>${contour}${trails}
 <path d="M${x(36)} 46V363" stroke="#203b53" stroke-width="3" stroke-dasharray="4 4"/>${lift}${pin}
 </svg></figure><div class="destinations"><h3>Lift stations</h3>${destinations.slice(0, 3).map(pick).join("")}<h3>Trailheads</h3>${destinations
   .slice(3)
   .map((p, i) => pick(p, i + 3))
   .join("")}</div></div>
 <p>${r ? "The orange dot marks your position. " : ""}Choose a stop to explore on foot. ${r && !r.explore ? "Fast travel ends the timed run." : "Switch to skis whenever you like."}</p>`;
}
