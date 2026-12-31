// The two resorts share the 4.8 km challenge format and lift spacing.
// Coordinates are in metres from the start of the regional downhill.
export const zermatt = {
  id: "zermatt",
  name: "Zermatt",
  country: "Switzerland",
  altitude: 3796,
  // Storm timings in seconds. Crosswind delays the front towards the east.
  storm: { period: 150, valley: 32, climb: 64, crosswind: 12 },
  description: "Cross the high saddle from Kestrel Peak to Eagle Ridge.",
  stations: ["Summit", "High Pass", "Midway", "Alpine Village", "Valley"],
  trails: ["Glacier", "Larch Forest", "Slalom", "Sun Bowl", "Eagle Ridge"],
  bend: 12,
  wave: -7,
  banner: "#007c86",
  eastPeak: { name: "Kestrel Peak", x: 348, d: 0 },
  glade: "Kestrel Glade",
  crossing: "Crystal Crossing",
  cabin: { name: "Larch Hut", x: 379, d: 1030 },
  cavern: { name: "Kestrel Grotto", x: 304, d: 1460 },
  drop: { name: "Ibex Landing", x: 300, d: 720 },
  jumps: { name: "Serac Doubles", x: 305, d: 2110 },
  lake: { name: "Crystal Lake", x: -150, d: 3190, rx: 36, rd: 23 },
  caves: [
    { name: "Blue Ice Cave", x: -142, d: 2656 },
    { name: "Eagle Cave", x: 165, d: 3728 },
  ],
  cornices: [
    { name: "Eagle Drop", x: 142, d: 2656 },
    { name: "Glacier Drop", x: -166, d: 4240 },
  ],
  shoulder: { name: "West Shoulder", x: -194, d: 4000 },
  gullies: [
    { name: "Kestrel Chute", x: 368, d: 608 },
    { name: "Larch Couloir", x: -192, d: 1024 },
  ],
};

export const rockies = {
  id: "rockies",
  name: "Canadian Rockies",
  country: "Canada",
  altitude: 3180,
  storm: { period: 136, valley: 49, climb: 50, crosswind: -14 },
  description: "Ride the fir glades below Elk Peak or glide across Bow Lake.",
  stations: ["Timber Peak", "Fir Pass", "Switchback", "Pine Village", "Valley"],
  trails: ["Bow Basin", "Lynx Woods", "Timber Run", "Chinook", "Wolf Ridge"],
  bend: -9,
  wave: 6,
  banner: "#b6283a",
  eastPeak: { name: "Elk Peak", x: 326, d: 0 },
  glade: "Elk Glade",
  crossing: "Bow Crossing",
  cabin: { name: "Trapper's Cabin", x: 362, d: 1100 },
  cavern: { name: "Lynx Hollow", x: 276, d: 1640 },
  drop: { name: "Caribou Landing", x: 279, d: 780 },
  jumps: { name: "Moraine Doubles", x: 278, d: 2260 },
  lake: { name: "Bow Lake", x: -148, d: 1870, rx: 38, rd: 25 },
  caves: [
    { name: "Frost Cave", x: -159, d: 998 },
    { name: "Bear Cave", x: 152, d: 3250 },
  ],
  cornices: [
    { name: "Wolf Drop", x: 148, d: 1560 },
    { name: "Bow Drop", x: -166, d: 3880 },
  ],
  shoulder: { name: "Bow Shoulder", x: -194, d: 3640 },
  gullies: [
    { name: "Elk Chute", x: 328, d: 544 },
    { name: "Fir Couloir", x: -184, d: 2256 },
  ],
};
export const regions = [zermatt, rockies];
export function regionById(id) {
  return regions.find((r) => r.id === id) ?? zermatt;
}
