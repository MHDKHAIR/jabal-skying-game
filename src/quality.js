// Keep terrain contacts and the world scale identical on every device.
export const presets = {
  performance: {
    label: "Performance",
    ratio: 1,
    shadow: 256,
    detail: 0,
    reach: 255,
    wildlife: { animals: 4, reach: 75, prints: 256 },
  },
  auto: {
    label: "Auto",
    ratio: 1.5,
    shadow: 512,
    detail: 1,
    reach: 350,
    wildlife: { animals: 8, reach: 130, prints: 512 },
  },
  high: {
    label: "High",
    ratio: 2,
    shadow: 1024,
    detail: 2,
    reach: 410,
    wildlife: { animals: 12, reach: 200, prints: 1024 },
  },
};
export function qualityKey(key) {
  return Object.hasOwn(presets, key) ? key : "auto";
}
