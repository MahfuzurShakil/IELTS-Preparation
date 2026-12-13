// A static release with no build dependencies. Only public files belong here.
const fs = require("node:fs");
const path = require("node:path");
const { Script } = require("node:vm");
const files = [
  "index.html",
  "style.css",
  "study.css",
  "reader.css",
  "catalog.js",
  "app.js",
  "part2.js",
  "long-turn.js",
  "part2.css",
  "study.js",
  "studio.js",
  "audio.js",
  "storage.js",
  "assets/icons.svg",
  "assets/speaking.svg",
  "assets/latin.woff2",
  "assets/bengali.woff2",
  "lessons/intro.html",
  "lessons/l1.html",
  "lessons/l2.html",
  "lessons/phrases.html",
  "lessons/workbook.html",
];
for (const file of files) {
  const data = fs.readFileSync(file);
  if (file.endsWith(".js")) new Script(data.toString(), { filename: file });
  if (file.endsWith(".html")) {
    for (const [, source] of data
      .toString()
      .matchAll(/<script>([\s\S]*?)<\/script>/g))
      new Script(source, { filename: file });
  }
  const out = path.join("dist", file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, data);
}
require("./compile-part2.cjs");
console.log("Built", files.length + 14, "static files in dist/");
