const assert = require("node:assert/strict");
module.exports = async function part2Test(p, go) {
  const visit = async (id) => {
    await go("part2" + (id ? "/" + id : ""));
    await p.waitForSelector("#p2body");
  };
  const click = (s) => p.click(s);
  const get = () => p.evaluate(() => p2.data());
  await visit();
  assert.equal(await p.locator(".module").count(), 10);
  await p.fill("#p2search", "four core frameworks");
  assert.equal(await p.locator(".module").count(), 1);
  await click(".module a");
  await p.waitForSelector(".railLinks [aria-current=page]");
  await click("#course");
  await click(".libraryTabs a[href='#part2/topics']");
  await p.waitForSelector("#p2filter");
  assert.equal(await p.locator("#matches article").count(), 15);
  await click("#matches article a");
  await p.waitForSelector(".mapGrid");
  await click("[data-jump='1']");
  assert(await p.locator(".readingText .cue").first().isVisible());
  await visit("p2-b4-story-match");
  await p.locator("[data-task=choose]").first().click();
  assert.match(await p.innerText("#p2body"), /Match: real creation/);
  await visit("p2-ibdr");
  assert.equal(await p.locator("blockquote:visible").count(), 0);
  await click("#focusMode");
  assert(await p.isHidden(".p2nav"));
  await p.keyboard.press("Escape");
  await p
    .locator("[data-word]")
    .first()
    .evaluate((el) => {
      el.value = "Learning";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  await p
    .locator("[data-task=star]")
    .first()
    .evaluate((el) => el.click());
  await click("[data-task=bank]");
  await p.waitForSelector("#results select");
  assert.equal(
    await p.locator("#results select").first().inputValue(),
    "Learning",
  );
  await visit("stories/p2-b4-story-01");
  assert(await p.locator("#storyEditor .hint").count());
  await click("#cancelStory");
  await click("#createStory");
  await p.fill("[name=title]", "Story Alpha");
  await p.fill("[name=keywords]", "keywords");
  await click("#storyEditor .mainAction");
  await click("#stories button:text('Edit')");
  await p.fill("[name=title]", "Story Beta");
  await click("#storyEditor .mainAction");
  await p.fill("#storyQuery", "alpha");
  assert.equal(await p.locator("#stories section").count(), 0);
  await p.fill("#storyQuery", "Beta");
  await click("#stories button:text('Reviewed')");
  assert((await get()).stories[0].reviewed);
  await visit("unseen");
  await click("[data-task=draw]");
  await p.waitForSelector("#turnNotes");
  const card = p.url().split("/").at(-1);
  await visit("unseen");
  await click("[data-task=draw]");
  await p.waitForSelector("#turnNotes");
  assert(!p.url().endsWith(card));
  await visit("card/" + card);
  assert.match(await p.innerText(".turn small"), /Revision/);
  await visit("card/P2-B3-T01-C01");
  assert.equal(await p.locator(".turn li").count(), 4);
  assert.match(await p.innerText("#turnHelp"), /Thinking/);
  await p.selectOption("#turnMode", "Semi-guided");
  assert(!/Framework option/.test(await p.locator("#turnHelp").textContent()));
  await p.selectOption("#turnMode", "Independent");
  assert.equal(await p.innerText("#turnHelp"), "");
  await p.fill("#turnNotes", "keyword set");
  await p.reload();
  await p.waitForSelector("#turnNotes");
  assert.equal(await p.inputValue("#turnNotes"), "keyword set");
  await click("#runTurn");
  await click("#runTurn");
  await click("#resetTurn");
  await click("#skipTurn");
  await click("#record");
  await p.waitForSelector("#hold");
  await p.waitForTimeout(650);
  await click("#endTurn");
  await p.waitForSelector("audio");
  await p
    .locator("audio")
    .first()
    .evaluate((el) => el.play());
  assert(
    await p.evaluate(async () => {
      const a = p2.data().attempts.at(-1);
      return (await audioStore((s) => s.getAll())).some(
        (t) => t.attemptId === a.id,
      );
    }),
  );
  await click("#turnReview summary");
  await p.locator("[data-review]").first().selectOption("Developing");
  await click("#retryTurn");
  await click("#skipTurn");
  await click("#endTurn");
  assert.equal((await get()).attempts.length, 2);
  await p.evaluate(() => {
    const now = Date.now;
    window.advance = (ms) => (Date.now = () => now() + ms);
  });
  await visit("card/P2-B4-MOCK-01");
  assert.equal(await p.innerText("#countdown"), "01:00");
  assert.equal(await p.locator("#resetTurn,#runTurn,#skipTurn").count(), 0);
  assert(!/Do you usually plan/.test(await p.locator("#p2body").textContent()));
  await p.fill("#turnNotes", "only notes");
  await p.evaluate(() => window.advance(60000));
  await p.waitForFunction(() =>
    document.querySelector("#turnStage").textContent.endsWith("Speak"),
  );
  assert.equal(await p.inputValue("#turnNotes"), "only notes");
  await p.evaluate(() => window.advance(180000));
  await p.waitForSelector("#retryTurn");
  assert.match(await p.innerText("#turnReview"), /Do you usually plan/);
  assert.equal((await get()).attempts.at(-1).spoken, 120);
  await p.evaluate(() => window.advance(0));
  await visit("history");
  assert(
    await p.evaluate(() => {
      const current = p2.data();
      try {
        backupEntries({
          format: "fluentpath-v3",
          saved: { part2: { ...current, attempts: [{}] } },
        });
        return false;
      } catch {
        return (
          backupEntries({
            format: "fluentpath-v2",
            saved: { saved: ["intro"] },
          }).length === 1
        );
      }
    }),
  );
  await click("#settings");
  const dl = p.waitForEvent("download");
  await click("#backup");
  const file = await (await dl).path();
  await click("#close");
  await visit("stories");
  await click("#stories button:text('Delete')");
  assert.equal((await get()).stories.length, 0);
  await Promise.all([
    p.waitForEvent("load"),
    p.setInputFiles("[type=file]", file),
  ]);
  assert.equal((await get()).stories[0].title, "Story Beta");
  assert.equal((await get()).attempts.length, 3);
  assert(await p.evaluate(() => p2.valid(p2.data())));
  console.log("Part 2 functional checks passed");
  for (const id of await p.evaluate(() => part2Keys.pages)) {
    await visit(id);
    assert(await p.locator(".readingText").count(), id);
    assert.equal(
      await p
        .locator(".readingText")
        .getByText(/Integration notes|Codex/)
        .count(),
      0,
    );
  }
  for (const id of await p.evaluate(() => part2Keys.cards)) {
    await visit("card/" + id);
    assert.equal(await p.locator(".turn li").count(), 4, id);
  }
  await visit("unseen");
  assert.equal(await p.locator("[data-task=draw]").count(), 0);
  console.log("All Part 2 lessons and cards opened");
  for (const width of [360, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    for (const id of [
      "",
      "topics",
      "p2-ibdr",
      "p2-b3-topic-01",
      "p2-phrases",
      "card/P2-B3-T11-C01",
      "stories",
      "history",
    ]) {
      await visit(id);
      if (id === "stories") await click("#createStory");
      await p.evaluate(() =>
        document
          .querySelectorAll("#p2body details")
          .forEach((d) => (d.open = true)),
      );
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert(overflow <= 1, id + " " + width + " overflow " + overflow);
    }
    console.log("Part 2 viewport", width);
  }
  await visit("p2-b3-topic-01");
  await click("#settings");
  await p.selectOption("#palette", "Dark");
  await p.selectOption("#spacing", "Relaxed");
  await click("#sizes button:last-child");
  await click("#close");
  assert(
    await p.evaluate(
      () =>
        getComputedStyle(document.querySelector(".readingText")).fontSize ===
        "20px",
    ),
  );
  await click("#settings");
  await p.selectOption("#palette", "Sepia");
  await click("#sizes button:first-child");
  await click("#close");
  await p.focus(".railLinks a[aria-current=page]");
  await p.keyboard.press("Tab");
  assert(
    await p.evaluate(() => document.activeElement.matches(":focus-visible")),
  );
  const pdf = await p.pdf({ format: "A4" });
  assert(pdf.length > 10000);
  console.log("Part 2 print", pdf.length);
};
