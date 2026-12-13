const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
const server = require("node:http").createServer((req, res) => {
  const path =
    new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
  if (
    !/^(?:assets\/|lessons\/)?[\w-]+\.(?:html|css|js|json|woff2|svg)$/.test(
      path,
    )
  ) {
    res.writeHead(204);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    {
      html: "text/html",
      css: "text/css",
      js: "text/javascript",
      json: "application/json",
      svg: "image/svg+xml",
      woff2: "font/woff2",
    }[path.split(".").pop()] + "; charset=utf-8",
  );
  require("fs").readFile(
    require("node:path").join("dist", path),
    (err, data) => {
      if (err) res.writeHead(404);
      res.end(data);
    },
  );
});
async function test() {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  try {
    const page = await browser.newPage({ hasTouch: true });
    page.setDefaultTimeout(12000);
    let errors = [];
    page.on("pageerror", (err) => {
      console.log(err);
      errors.push(err.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.log(m.text());
        errors.push(m.text());
      }
    });
    page.on("dialog", (d) => {
      console.log(d.message());
      d.accept();
    });
    const base = "http://127.0.0.1:" + server.address().port + "/";
    const go = async (id) => {
      await page.goto(base + "#" + id);
      await page.waitForFunction(
        (id) =>
          lesson(id)
            ? frame?.title === lesson(id).title &&
              !document.querySelector(".preparing")
            : page === id && !document.querySelector("#reader iframe"),
        id,
      );
      await page.waitForTimeout(85);
    };
    await go("words");
    await page.waitForSelector("#stats");
    console.log(
      await page.innerText("#stats"),
      await page.evaluate(() =>
        libraryPromise.then((d) => [
          d.words.length,
          Object.keys(wordStates()).length,
          d.words.filter((x) => !x.examples.length).length,
        ]),
      ),
    );
    assert(
      await page.evaluate(async () => {
        const { words, questions } = await libraryPromise;
        return (
          words.length === 478 &&
          new Set(words.map((x) => x.id)).size === 478 &&
          words.every(
            (w) => wordIds.has(w.id) && w.meaning && w.examples.length,
          ) &&
          Object.keys(questions).length === 18
        );
      }),
    );
    assert.deepEqual(
      await page.evaluate(() =>
        ratings.map((r) => nextDue({ history: [] }, r, 0)),
      ),
      [600000, 86400000, 259200000, 604800000],
    );
    await require("./functional.cjs")(page, go);
    await require("./part2-test.cjs")(page, go);
    await go("library");
    await page.click("#settings");
    await page.selectOption("#palette", "Dark");
    await page.click("#close");
    assert(
      await page.locator("body").evaluate((b) => b.classList.contains("dark")),
    );
    await page.keyboard.press("Tab");
    assert(
      await page.evaluate(() =>
        document.activeElement.matches(":focus-visible"),
      ),
    );
    await go("t02");
    await page.click("#focusMode");
    assert(
      await page.evaluate(() =>
        frame.contentDocument.documentElement.matches(".focused.dark"),
      ),
    );
    await page.keyboard.press("Escape");
    assert.equal(
      await page.getAttribute("#focusMode", "aria-pressed"),
      "false",
    );
    await page.click("#theme");
    assert(
      !(await page.evaluate(() =>
        frame.contentDocument.documentElement.matches(".dark"),
      )),
    );
    await go("studio");
    await page.click("#record");
    await page.waitForSelector("#hold");
    const stream = await page.evaluateHandle(
      () =>
        new Promise((resolve) => {
          const original = MediaRecorder.prototype.stop;
          MediaRecorder.prototype.stop = function () {
            resolve(this.stream);
            return original.call(this);
          };
          document.querySelector("#stop").click();
        }),
    );
    assert(
      await stream.evaluate((s) =>
        s.getTracks().every((t) => t.readyState === "ended"),
      ),
    );
    await page.selectOption("#mode", "Semi-guided");
    await page.fill("#prompt textarea", "personal clue");
    await page.click("#mark");
    await page.selectOption("#group", "Marked for revision");
    assert.equal(await page.inputValue("#prompt textarea"), "personal clue");
    await page.click("#mistake");
    await page.fill("[name=Mistake]", "I has");
    await page.fill("[name=Correction]", "I have");
    await page.click("#reflection .mainAction");
    await go("errors");
    assert.equal(await page.locator("#notesList section").count(), 2);
    await page.fill("#lookup", "not-found");
    assert.match(await page.innerText("#notesList"), /No mistakes/);
    await go("words");
    await page.fill("#lookup", "in my spare time");
    assert(await page.locator("#results h2").count());
    await page.selectOption("#level", "Mastered");
    assert.equal(await page.locator("#results h2").count(), 0);
    for (const id of [
      "words",
      "review",
      "studio",
      "mock",
      "errors",
      "library",
    ]) {
      await go(id);
      assert.deepEqual(
        await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              "button,input:not([type=hidden],[type=file]),textarea,select",
            ),
          ]
            .filter(
              (el) =>
                el.offsetWidth &&
                !el.getAttribute("aria-label") &&
                !el.labels?.length &&
                !el.textContent.trim(),
            )
            .map((e) => e.outerHTML),
        ),
        [],
      );
    }
    for (const id of await page.evaluate(() =>
      catalog.map((i) => i.id).concat("overview"),
    ))
      await go(id);
    await go("library");
    console.log("All catalog routes loaded");
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const id of [
        "library",
        "part1",
        "words",
        "review",
        "errors",
        "studio",
        "mock",
        "intro",
        "l1",
        "l2",
        "phrases",
        "t02",
        "mixed",
        "progress",
        "saved",
      ]) {
        await go(id);
        if (
          process.env.FLUENT_SCREENSHOTS &&
          width === 360 &&
          ["library", "studio", "t02", "words"].includes(id)
        ) {
          await page.screenshot({
            path: require("path").join(
              require("os").tmpdir(),
              "fluent-" + id + ".png",
            ),
          });
        }
        for (const f of page.frames()) {
          const overflow = await f.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (overflow > 1) {
            console.log("overflow", id, width, overflow);
            errors.push(id + width);
          }
        }
      }
      console.log(width, "checked");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
server.listen(0, "127.0.0.1", () =>
  test()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => server.close()),
);
