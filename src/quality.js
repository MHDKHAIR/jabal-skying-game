// Keep terrain contacts and the world scale identical on every device.
export const presets = {
  performance: {
    label: "Performance",
    ratio: 1,
    shadow: 256,
    detail: 0,
    reach: 255,
    riders: { full: 3, visible: 8, reach: 110 },
    wildlife: { animals: 4, reach: 75, prints: 256 },
  },
  auto: {
    label: "Auto",
    ratio: 1.5,
    shadow: 512,
    detail: 1,
    reach: 350,
    riders: { full: 6, visible: 16, reach: 160 },
    wildlife: { animals: 8, reach: 130, prints: 512 },
  },
  high: {
    label: "High",
    ratio: 2,
    shadow: 1024,
    detail: 2,
    reach: 410,
    riders: { full: 10, visible: 24, reach: 200 },
    wildlife: { animals: 12, reach: 200, prints: 1024 },
  },
};
export function qualityKey(key) {
  return Object.hasOwn(presets, key) ? key : "auto";
}

export const activityLevels = {
  private: 0,
  quiet: 150,
  normal: 225,
  busy: 300,
};
export function activityKey(key) {
  return Object.hasOwn(activityLevels, key) ? key : "normal";
}
