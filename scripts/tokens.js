import { readFileSync, readdirSync } from "node:fs";
import { encode } from "gpt-tokenizer/encoding/o200k_base";

// Count each file once, including whitespace. This is a source inventory.
// It has no access to the agent session or API usage records.
const phases = {
  "1 · Foundation": [
    ".gitignore",
    "package.json",
    "index.html",
    "public/peak.svg",
    "src/icons.js",
    "src/main.js",
    "src/player.js",
    "src/map.js",
    "src/style.css",
    "src/run.js",
    "src/flight.js",
    "src/collision.js",
    "src/fall.js",
    "src/recovery.js",
    "src/freestyle.js",
  ],
  "2 · Visuals and audio": [
    "src/view.js",
    "src/sky.js",
    "src/quality.js",
    "src/replay.js",
    "src/suspension.js",
    "src/orbit.js",
    "src/skier.js",
    "src/sports.js",
    "src/motion.js",
    "src/idle.js",
    "src/trafficView.js",
    "src/animals.js",
    "src/wildlifeView.js",
    "src/kit.js",
    "src/tailor.js",
    "src/effects.js",
    "src/tracks.js",
    "src/audio.js",
  ],
  "3 · Mountain": [
    "src/mountain.js",
    "src/landmarks.js",
    "src/traffic.js",
    "src/weather.js",
    "src/wildlife.js",
    "src/landscape.js",
    "src/terrain.js",
    "src/ridges.js",
    "src/snow.js",
    "src/resort.js",
    "src/village.js",
  ],
  "4 · Progression": ["src/progress.js"],
  "5 · Testing and tools": [
    "tests/simulation.test.js",
    "tests/freestyle.test.js",
    "tests/motion.test.js",
    "tests/suspension.test.js",
    "tests/orbit.test.js",
    "tests/replay.test.js",
    "tests/fall.test.js",
    "tests/sports.test.js",
    "tests/snow.test.js",
    "tests/alpine.test.js",
    "tests/resort.test.js",
    "tests/animation.test.js",
    "tests/riders.test.js",
    "tests/update.test.js",
    "tests/weather.test.js",
    "tests/wildlife.test.js",
    "scripts/tokens.js",
  ],
};
const seen = new Set();
let total = 0;
for (const [phase, files] of Object.entries(phases)) {
  let count = 0;
  for (const file of files) {
    if (seen.has(file)) throw new Error("Duplicate file " + file);
    seen.add(file);
    const size = encode(readFileSync(file, "utf8")).length;
    if (process.argv.includes("--files")) console.log(file, size);
    count += size;
  }
  total += count;
  console.log(phase.padEnd(27), count.toLocaleString("en-US"));
}
for (const dir of ["src", "scripts", "tests"]) {
  for (const file of readdirSync(dir, { recursive: true })) {
    if (/\.(css|js|ts|html)$/.test(file) && !seen.has(dir + "/" + file))
      throw new Error("Assign a phase to " + file);
  }
}
console.log("Total source tokens".padEnd(27), total.toLocaleString("en-US"));
