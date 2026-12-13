// Compile the four learner editions into addressable lessons. No HTML from source is executed.
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const write = (name, data) =>
  fs.writeFileSync("dist/" + name + ".json", JSON.stringify(data));
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
const plain = (s) => s.replace(/[*\x60]/g, "").trim();
const cells = (s) =>
  s
    .split("|")
    .slice(1, -1)
    .map((x) => x.trim());
const modules = [],
  cards = [],
  words = [],
  templates = [],
  assess = [],
  counts = [];
const sourceId = (s) => s.match(/\{#([\w-]+)\}/)?.[1];
const clean = (s) => s.replace(/ *\{#[\w-]+\}/, "").replace(/^#+ /, "");
const addWord = (id, title, term, meaning, pattern, examples) => {
  assert.equal(examples.length, 3, id);
  assert([id, title, term, meaning, ...examples].every(Boolean), id);
  words.push({
    id,
    owner: { file: "part2", title: "Part 2 · " + title },
    term,
    meaning,
    pattern,
    examples,
  });
};
for (let batch = 1; batch <= 4; batch++) {
  const raw = fs
    .readFileSync("curriculum/batch0" + batch + ".md", "utf8")
    .replaceAll("\r", "")
    .trim();
  assert(!/Integration notes|Codex|Acceptance checks/.test(raw));
  const parts = raw.split(/(?=^# Module \d+ )/m);
  const intro = parts.shift();
  const before = [cards.length, words.length];
  for (const [mi, part] of parts.entries()) {
    const [head, ...body] = part.split("\n");
    const id = sourceId(head),
      number = head.match(/Module (\d+)/)[1];
    const title = clean(head).split(" — ").slice(1).join(" — ");
    const lessons = [];
    const chunks = ((mi === 0 ? intro + "\n" : "") + body.join("\n"))
      .trim()
      .split(/(?=^#{1,2} )/m);
    for (const chunk of chunks) {
      const [h, ...lines] = chunk.trim().split("\n");
      const name = clean(h),
        sid = sourceId(h) || id + "-" + slug(name);
      const page = { id: sid, name, blocks: [], cards: [], words: [] };
      const topic = h.match(/^## Topic (\d+)/)?.[1];
      if (topic) {
        page.topic = topic;
        page.frameworks = lines
          .find((l) => l.includes("Framework options:"))
          .split("**")[2]
          .split("·")[0]
          .trim();
      }
      const blocks = page.blocks;
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i].trim();
        if (!l || l === "---") continue;
        const word = sourceId(l);
        if (word && /-(ph-|voc-|v)\d+$/.test(word)) {
          const group = topic
            ? name
            : word.includes("-ph-")
              ? "Storytelling phrases"
              : "Active vocabulary";
          const rows = [];
          while (i + 1 < lines.length && !/^#/.test(lines[i + 1]))
            rows.push(lines[++i].trim());
          const [meaning, pattern] = rows
            .filter((x) => /^\*\*(বাংলা অর্থ|Pattern|Usage):/.test(x))
            .map((x) => plain(x.split("**").at(-1)));
          addWord(
            word,
            group,
            clean(l).replace(/^\d+\. /, ""),
            meaning,
            pattern,
            rows
              .filter((x) => /^(- |\d+\. )/.test(x))
              .map((x) => x.replace(/^(- |\d+\. )/, "")),
          );
          page.words.push(word);
          blocks.push({ word, rows, heading: clean(l) });
          continue;
        }
        if (/^#/.test(l)) {
          const template = sourceId(l);
          if (template?.startsWith("p2-b4-story-"))
            templates.push({ id: template, name: clean(l) });
          const cid = l.match(/\bP2-[A-Z0-9-]+/)?.[0];
          let j = i + 1;
          while (!lines[j]?.trim() && j < lines.length) j++;
          if (cid && lines[j + 2]?.includes("You should say")) {
            const card = {
              id: cid,
              module: id,
              section: sid,
              title: plain(lines[j]),
              heading: clean(l),
              prompts: lines
                .slice(j + 3, j + 7)
                .map((x) => x.replace(/^- /, "")),
              hints: [],
              follow: [],
            };
            assert.equal(card.prompts.length, 4);
            assert(
              lines.slice(j + 3, j + 7).every((x) => /^- .+/.test(x)),
              cid,
            );
            i = j + 6;
            if (
              topic ||
              (/PREP-\d+/.test(cid) && !cid.endsWith("-00")) ||
              /^\*\*(Revealable hints|Hints)/.test(lines[i + 2])
            ) {
              while (i + 1 < lines.length && !/^#/.test(lines[i + 1])) {
                const hint = lines[++i].trim();
                if (hint && hint !== "---") card.hints.push(hint);
              }
            }
            if (cid.includes("-MOCK-")) {
              const follow = lines[i + 2];
              assert(follow.startsWith("**Reveal after long turn:**"));
              card.follow = follow
                .split("**")
                .at(-1)
                .trim()
                .split(/(?<=\?) /);
              assert.equal(card.follow.length, 2);
              i += 2;
            }
            cards.push(card);
            page.cards.push(cid);
            blocks.push({ card: cid });
            continue;
          }
          blocks.push({ heading: clean(l), anchor: template });
          continue;
        }
        if (l.startsWith("|")) {
          const table = [cells(l)];
          while (lines[i + 1]?.startsWith("|")) table.push(cells(lines[++i]));
          const [header, separator, ...rows] = table;
          assert(
            separator.every((c) => /^:?-+:?$/.test(c)),
            l,
          );
          assert(
            rows.every((r) => r.length === header.length),
            l,
          );
          if (header[0] === "Expression") {
            for (const [term, definition, ...examples] of rows) {
              const wid = sid + "-" + slug(term);
              const [meaning, ...pattern] = definition.split(";");
              addWord(
                wid,
                name.split(" — ").at(-1).split(":")[0],
                term,
                meaning.trim(),
                pattern.join(";").trim(),
                examples,
              );
              page.words.push(wid);
            }
          }
          if (header[1] === "Follow-up options")
            for (const [cid, follow] of rows)
              cards.find((c) => c.id === cid).follow = follow.split(" / ");
          if (header[0] === "Official criterion") assess.push(...rows);
          if (header[1] === "Focus to check after speaking")
            for (const [code, ...tips] of rows)
              cards.find((c) => c.id === "P2-B4-" + code).diagnostic = tips;
          if (header[0] === "Pattern" && topic) {
            assert.equal(rows.length, 6);
            page.patterns = rows.length;
          }
          blocks.push({ header, rows });
          continue;
        }
        if (l.startsWith("\x60\x60\x60")) {
          const code = [];
          while (++i < lines.length && !lines[i].startsWith("\x60\x60\x60"))
            code.push(lines[i]);
          blocks.push({ code: code.join("\n") });
          continue;
        }
        if (l.startsWith(">")) {
          const quote = [l.slice(1)];
          while (lines[i + 1]?.startsWith(">")) quote.push(lines[++i].slice(1));
          blocks.push({ quote: quote.join("\n") });
          continue;
        }
        blocks.push(l);
      }
      lessons.push(page);
    }
    modules.push({
      id,
      title,
      number,
      lessons: lessons.map(({ blocks, ...meta }) => meta),
    });
    write(id, lessons);
  }
  counts.push([cards.length - before[0], words.length - before[1]]);
}
assert.deepEqual(counts, [
  [30, 24],
  [19, 52],
  [75, 180],
  [27, 0],
]);
assert.equal(modules.length, 10);
assert.equal(templates.length, 10);
assert.equal(assess.length, 4);
const lessons = modules.flatMap((m) => m.lessons);
for (const set of [modules, lessons, words, cards, templates])
  assert.equal(new Set(set.map((x) => x.id)).size, set.length);
assert.equal(
  lessons.filter(
    (l) =>
      l.topic &&
      l.patterns === 6 &&
      l.words.length === 12 &&
      l.cards.length === 5,
  ).length,
  15,
);
assert.equal(cards.filter((c) => c.diagnostic).length, 20);
const topics = modules
  .filter((m) => /^0[678]$/.test(m.number))
  .flatMap((m) => JSON.parse(fs.readFileSync("dist/" + m.id + ".json", "utf8")))
  .flatMap((p) => p.blocks);
for (const [re, total] of [
  [/Mixed review/, 3],
  [/Answer-building lab/, 15],
  [/Topic mind map/, 15],
])
  assert.equal(topics.filter((b) => re.test(b.heading)).length, total);
const all = modules
  .flatMap((m) => JSON.parse(fs.readFileSync("dist/" + m.id + ".json", "utf8")))
  .flatMap((p) => p.blocks);
for (const [prefix, total] of [
  ["P2-REC-", 10],
  ["P2-FQ-", 10],
  ["P2-B2-CH-", 6],
  ["P2-B2-REC-", 8],
  ["P2-B2-FL-", 6],
  ["P2-B2-GQ-", 12],
  ["P2-B4-M", 10],
  ["P2-B4-R", 6],
]) {
  assert.equal(
    all.flatMap((b) => b.rows || []).filter((r) => r[0]?.startsWith(prefix))
      .length,
    total,
    prefix,
  );
}
for (const [pattern, count] of [
  [/^Technique /, 7],
  [/^G\d+ /, 10],
  [/^Adaptation drill/, 4],
])
  assert.equal(all.filter((b) => pattern.test(b.heading)).length, count);
assert.equal(words.filter((w) => w.id.startsWith("p2-b2-ph")).length, 28);
assert.equal(words.filter((w) => w.id.startsWith("p2-b2-voc")).length, 24);
assert.equal(
  cards.filter((c) => c.id.includes("MOCK-") && c.follow.length === 2).length,
  6,
);
write("part2-words", words);
write("part2-cards", cards);
write("part2-index", { modules, templates, assess });
// A compact list of keys lets the storage validator run without loading the lessons.
fs.writeFileSync(
  "dist/part2-keys.js",
  "const part2Keys=" +
    JSON.stringify({
      words: words.map((w) => w.id),
      cards: cards.map((c) => c.id),
      pages: lessons.map((l) => l.id),
      modules: modules.map((m) => m.id),
    }) +
    ";\n",
);
console.log(
  "Part 2 cards / expressions by batch",
  counts,
  lessons.length,
  "sections",
);
