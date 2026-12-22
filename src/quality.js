// Keep terrain contacts and the world scale identical on every device.
export const presets = {
  performance: {
    label: "Performance",
    ratio: 1,
    shadow: 256,
    detail: 0,
    reach: 255,
  },
  auto: { label: "Auto", ratio: 1.5, shadow: 512, detail: 1, reach: 350 },
  high: { label: "High", ratio: 2, shadow: 1024, detail: 2, reach: 410 },
};
export function qualityKey(key) {
  return Object.hasOwn(presets, key) ? key : "auto";
}
