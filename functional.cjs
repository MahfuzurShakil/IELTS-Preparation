const assert = require("node:assert/strict");
module.exports = async function functional(p, go) {
  const click = (s) => p.locator(s).click();
  const value = (s) => p.locator(s).inputValue();
  const state = (k) =>
    p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
  const fill = (s, v) => p.locator(s).fill(v);
  await go("t02");
  await p.locator("#focusMode").tap();
  const lesson = p.frameLocator("#reader iframe");
  await lesson.locator("#t02-3").evaluate((e) => e.scrollIntoView());
  await p.waitForTimeout(300);
  await click("#settings");
  await p.selectOption("#palette", "Sepia");
  await p.selectOption("#spacing", "Relaxed");
  await click("#close");
  await click("#focusMode");
  await lesson.locator("#t02-3").evaluate((e) => e.scrollIntoView());
  await p.waitForTimeout(300);
  const y = (await state("recent"))[0].y;
  assert(y > 300);
  await click(".logo");
  await click("#start");
  await p.waitForFunction(() => frame?.title.includes("Hometown"));
  assert(
    Math.abs((await p.evaluate(() => frame.contentWindow.scrollY)) - y) < 10,
  );
  await lesson.locator('[data-check="t02-v1"]').check();
  await go("words");
  await p.selectOption("#topic", { label: "Hometown & City Life" });
  assert.equal(await value("#results select >> nth=0"), "Mastered");
  await p.locator("#results select").first().selectOption("Learning");
  await p.locator("#results button").first().click();
  await go("review");
  await click("#starred");
  await click("#begin");
  await click("#reveal");
  await p.getByRole("button", { name: "Forgot" }).click();
  await p.reload();
  await p.waitForSelector("#stats");
  assert.equal((await state("words"))["t02/t02-v1"].history.length, 1);
  await go("errors");
  await click("#addNote");
  await fill("[name=Mistake]", "She go");
  await fill("[name=Correction]", "She goes");
  await click("#editor .mainAction");
  await p.getByText("Edit", { exact: true }).click();
  await fill("[name=Example]", "She goes home.");
  await click("#editor .mainAction");
  await click("#notesList summary");
  await p
    .getByText("Resolved", { exact: true })
    .filter({ visible: true })
    .first()
    .click();
  assert.equal((await state("errors"))[0].status, "Resolved");
  await go("studio");
  await p.selectOption("#mode", "Independent");
  await click("#timer");
  await p.waitForTimeout(1150);
  await click("#timer");
  assert.equal(await p.innerText("output"), "00:29");
  await click("#timer");
  await click("#resetTimer");
  assert.equal(await p.innerText("output"), "00:30");
  await click("#record");
  await p.waitForSelector("#hold");
  await p.waitForTimeout(650);
  await click("#hold");
  await click("#hold");
  await p.waitForTimeout(650);
  await click("#stop");
  await p.waitForSelector("audio");
  await p
    .locator("audio")
    .first()
    .evaluate((a) => a.play());
  const download = p.waitForEvent("download");
  await click("#takes a");
  assert((await download).suggestedFilename().startsWith("FluentPath"));
  await click("#record");
  await p.waitForTimeout(700);
  await click("#stop");
  await p.waitForFunction(
    () => document.querySelectorAll("audio").length === 2,
  );
  await p.locator("#takes button").first().click();
  await p.waitForFunction(
    () => document.querySelectorAll("audio").length === 1,
  );
  await click("#spoken");
  await click("#finish");
  await fill("#reflection textarea >> nth=0", "More pauses");
  await go("mock");
  assert.equal(await p.locator("#prompt details").count(), 0);
  for (let i = 0; i < 12; i++) {
    await click("#spoken");
    await click("#advance");
  }
  assert.equal((await state("sessions")).length, 2);
  await go("library");
  await click("#editPlan");
  await fill("#daily input >> nth=0", "2");
  await click("#daily form button");
  await click("#settings");
  const backup = p.waitForEvent("download");
  await click("#backup");
  const path = await (await backup).path();
  const file = require("node:fs").readFileSync(path);
  console.log("Backup", Object.keys(JSON.parse(file).saved));
  await click("#close");
  await go("errors");
  await p.getByRole("button", { name: "Delete" }).click();
  assert.equal((await state("errors")).length, 0);
  const upload = (buffer) =>
    p.setInputFiles("[type=file]", {
      name: "backup.json",
      mimeType: "application/json",
      buffer,
    });
  await upload(
    Buffer.from('{"format":"fluentpath-v2","saved":{"errors":[{}]}}'),
  );
  await p.waitForTimeout(150);
  assert.equal((await state("errors")).length, 0);
  await Promise.all([p.waitForEvent("load"), upload(file)]);
  assert.equal((await state("errors")).length, 1);
  assert.equal(await state("sepia"), true);

  const old = await p.evaluate(() => ({
    format: "speaking-notebook-all-in-one-v1",
    saved: {
      last: "intro",
      saved: ["intro"],
      [find("intro").key]: { v0: true, notes: "old note" },
    },
  }));
  await Promise.all([
    p.waitForEvent("load"),
    upload(Buffer.from(JSON.stringify(old))),
  ]);
  assert.equal((await state("errors")).length, 1);
  assert.equal(await state("last"), "intro");
  assert.equal(
    await p.evaluate(() => wordStates()["intro/v0"].level),
    "Mastered",
  );
  await go("intro");
  await p.evaluate(() =>
    frame.contentDocument.querySelectorAll(".intro-sections button")[2].click(),
  );
  await p.waitForFunction(() => read("section-intro") === 2);
  await go("part1");
  await go("intro");
  assert.equal(
    await p.evaluate(
      () =>
        frame.contentDocument.querySelector(
          ".intro-sections [aria-current=page]",
        ).dataset.nav,
    ),
    "language",
  );
  await go("studio");
  await p.evaluate(() =>
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: () =>
        Promise.reject(new DOMException("Denied", "NotAllowedError")),
    }),
  );
  await click("#record");
  await p.getByText(/Microphone access denied/).waitFor();
  await p.evaluate(() => delete navigator.mediaDevices.getUserMedia);
  await p.evaluate(() => localStorage.setItem("recent", "{broken"));
  await p.reload();
  await p.waitForSelector("#record");
  assert.equal(
    await p.evaluate(() => localStorage.getItem("recent")),
    "{broken",
  );
  await p.evaluate(() => localStorage.removeItem("recent"));
  await p.reload();
  await p.waitForSelector("#record");
  console.log("Functional checks passed");
};
