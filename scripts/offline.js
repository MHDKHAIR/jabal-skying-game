// Bundle the same app into one HTML file, suitable for a local file or USB drive.
import { build } from "vite";
import { readFileSync, writeFileSync } from "node:fs";

function data(name, mime = "image/png") {
  return (
    "data:" +
    mime +
    ";base64," +
    readFileSync("public/" + name).toString("base64")
  );
}
const images = { alps: data("alps.png"), fir: data("fir.png") };
const result = await build({
  plugins: [
    {
      name: "offline-images",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/view.js")) return;
        const changed = code.replace(
          'loader.loadAsync("/" + file + ".png")',
          () => "loader.loadAsync((" + JSON.stringify(images) + ")[file])",
        );
        if (changed === code)
          throw new Error("Offline texture substitution failed");
        return changed;
      },
    },
  ],
  build: {
    write: false,
    assetsInlineLimit: 150000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const find = (ext) => result.output.find((item) => item.fileName.endsWith(ext));
if (result.output.filter((o) => o.type === "chunk").length !== 1)
  throw new Error("Expected one script");
const js = find(".js").code.replace(/<\/script/gi, "<\\/script");
const css = find(".css").source.replaceAll("/cover.png", () =>
  data("cover.png"),
);
const html = find(".html")
  .source.replace(/<link rel="preload"[^>]+>/, "")
  .replace(/<script type="module"[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet"[^>]+>/, () => "<style>" + css + "</style>")
  .replace("</body>", () => '<script type="module">' + js + "</script></body>")
  .replaceAll("/peak.svg", () => data("peak.svg", "image/svg+xml"));
writeFileSync("JABAL.html", html);
