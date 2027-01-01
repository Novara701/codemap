import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const assets = readdirSync("dist/assets");
const read = (name) => readFileSync("dist/assets/" + name, "utf8");
const worker = assets.find((name) => /^worker-.*\.js$/.test(name));
const script = assets.find((name) => /^index-.*\.js$/.test(name));
const style = assets.find((name) => /^index-.*\.css$/.test(name));
const logo =
  "data:image/svg+xml;base64," +
  readFileSync("dist/logo.svg").toString("base64");
const css = read(style).replace(
  /\/assets\/([a-zA-Z0-9_-]+\.woff2)/g,
  (_, file) =>
    "data:font/woff2;base64," +
    readFileSync("dist/assets/" + file).toString("base64"),
);
const workerExpression =
  "URL.createObjectURL(new Blob([" +
  JSON.stringify(read(worker)) +
  '],{type:"text/javascript"}))';
const js = read(script)
  .replace(
    'new URL("/assets/' + worker + '",import.meta.url)',
    () => workerExpression,
  )
  .replaceAll("/logo.svg", logo)
  .replace(/<\/script/gi, "<\\/script");
assert.ok(js.includes(workerExpression.slice(0, 30)));
const html = readFileSync("dist/index.html", "utf8")
  .replace("/logo.svg", logo)
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () => '<script type="module">' + js + "</script>",
  );
assert.ok(!html.includes("/assets/"));
writeFileSync("Codemap.html", html);
console.log(
  "Packaged Codemap.html with styles, fonts, icons and analysis worker.",
);
