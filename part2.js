// Part 2 uses the existing hash router, preferences, vocabulary, audio and error notebook.
const p2 = (() => {
  const cache = new Map();
  function load(name) {
    if (!cache.has(name))
      cache.set(
        name,
        fetch(name + ".json")
          .then((r) => {
            if (!r.ok) throw Error(name);
            return r.json();
          })
          .catch((e) => {
            cache.delete(name);
            throw e;
          }),
      );
    return cache.get(name);
  }
  const uid = () =>
    crypto.randomUUID?.() ||
    Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  const data = () =>
    read("part2", {
      version: 1,
      seen: {},
      saved: [],
      marks: [],
      checks: {},
      notes: {},
      stories: [],
      attempts: [],
      prepared: {},
      settings: {},
    });
  const update = (change) => {
    const d = data();
    change(d);
    save("part2", d);
  };
  const modes = ["Guided", "Semi-guided", "Independent", "Exam"];
  const isCard = (id) => part2Keys.cards.includes(id);
  const seenKey = (id) => isCard(id) || part2Keys.pages.includes(id);
  const validMap = (v, fn) =>
    mapOf(v, fn) &&
    Object.keys(v).every(
      (k) =>
        /^[a-zA-Z0-9_.:/-]+$/.test(k) && !Object.hasOwn(Object.prototype, k),
    );
  function valid(d) {
    return (
      recordObject(d) &&
      d.version === 1 &&
      validMap(d.seen, validTime) &&
      Object.keys(d.seen).every(seenKey) &&
      strings(d.saved) &&
      d.saved.every(seenKey) &&
      strings(d.marks) &&
      d.marks.every(isCard) &&
      validMap(d.checks, validTime) &&
      validMap(d.notes, stringValue) &&
      validMap(d.prepared, validTime) &&
      recordObject(d.settings) &&
      Object.entries(d.settings).every(([k, v]) =>
        k === "auto"
          ? booleanValue(v)
          : ["prep", "talk"].includes(k) &&
            ["30", "45", "60", "75", "90", "120"].includes(v),
      ) &&
      (!d.last ||
        (part2Keys.pages.includes(d.last.id) &&
          validTime(d.last.at) &&
          Number.isFinite(d.last.y) &&
          stringValue(d.last.name) &&
          strings(d.last.open))) &&
      listOf(
        d.stories,
        (s) =>
          stringValue(s.id) &&
          stringValue(s.title) &&
          validMap(s.fields, stringValue) &&
          validTime(s.created) &&
          validTime(s.reviewed),
      ) &&
      listOf(
        d.attempts,
        (a) =>
          stringValue(a.id) &&
          isCard(a.card) &&
          validTime(a.at) &&
          modes.includes(a.mode) &&
          stringValue(a.notes) &&
          validTime(a.prep) &&
          validTime(a.spoken) &&
          mapOf(a.review, stringValue),
      )
    );
  }
  function saveWord(states) {
    save(
      "words",
      Object.fromEntries(
        Object.entries(states).filter(
          ([, w]) => w.level !== "New" || w.history.length || w.star,
        ),
      ),
    );
  }
  function today(isToday) {
    const d = data();
    return {
      topics: new Set(
        Object.entries(d.checks)
          .filter(([k, v]) => k.startsWith("p2-b3-topic-") && isToday(v))
          .map(([k]) => k.split("/")[0]),
      ).size,
      cards: new Set(d.attempts.filter((a) => isToday(a.at)).map((a) => a.card))
        .size,
    };
  }
  function summary() {
    const d = data(),
      a = d.attempts,
      completed = Object.keys(d.checks),
      sections = new Set(completed.map((k) => k.split("/")[0]));
    return (
      '<details class="sheet"><summary>Speaking Part 2 · ' +
      a.length +
      " long turns</summary><p>" +
      part2Keys.pages.filter((k) => d.seen[k]).length +
      " sections viewed · " +
      sections.size +
      " with completed work · " +
      completed.filter((k) => /^p2-(ibdr|starr|dfer|pmbi|framework)/.test(k))
        .length +
      " framework activities</p><p>" +
      new Set(a.map((x) => x.card)).size +
      " cards attempted · " +
      a.filter((x) => modes.indexOf(x.mode) >= 2).length +
      " independent or exam attempts · " +
      Object.keys(d.prepared).length +
      " preparations · " +
      a.filter((x) => x.mode === "Exam" && x.card.includes("MOCK")).length +
      " mocks</p><p>" +
      d.stories.length +
      " stories · " +
      d.stories.filter((x) => x.reviewed).length +
      " reviewed · " +
      a.filter((x) => /DIAG|BASE/.test(x.card)).length +
      ' diagnostic attempts</p><div class="row"><a href="#part2/history">Review attempts →</a></div></details>'
    );
  }
  function home(home, page) {
    const d = data(),
      last = d.last;
    if (home && last && last.at >= (read("recent", [])[0]?.date || 0)) {
      byId("start").href = "#part2/" + last.id;
      byId("start").innerHTML = "Continue learning" + icon("arrow-right");
      const p = $(".hero p");
      p.hidden = false;
      p.textContent =
        "Part 2 · " +
        last.name +
        " · " +
        new Date(last.at).toLocaleDateString();
    }
    if (page === "saved" && d.saved.length) {
      byId("part2Saved").hidden = false;
      byId("part2Saved").innerHTML =
        '<div class="row"><a href="#part2/saved">Speaking Part 2 · ' +
        d.saved.length +
        " saved →</a></div>";
    }
  }
  const link = (key, label) =>
    '<a href="#part2/' + key + '">' + html(label) + "</a>";
  const btn = (task, label, value = "", pressed) =>
    '<button type="button" data-task="' +
    task +
    '" data-key="' +
    html(value) +
    '" ' +
    (pressed === undefined ? "" : 'aria-pressed="' + pressed + '"') +
    ">" +
    html(label) +
    "</button>";
  function toggle(field, key) {
    update((d) => {
      d[field] = d[field].includes(key)
        ? d[field].filter((x) => x !== key)
        : [...d[field], key];
    });
  }
  const inline = (s) =>
    html(s)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>")
      .replace(
        /https:\/\/[\w./-]*[\w/-]/g,
        (url) => '<a href="' + url + '">' + url + "</a>",
      );
  const input = (key, label, d, area = false) =>
    "<label>" +
    html(label) +
    (area
      ? '<textarea data-note="' +
        key +
        '">' +
        html(d.notes[key]) +
        "</textarea>"
      : '<input data-note="' + key + '" value="' + html(d.notes[key]) + '">') +
    "</label>";
  const tick = (key, label, d) =>
    '<label class="tick"><input type="checkbox" data-tick="' +
    key +
    '" ' +
    (d.checks[key] ? "checked" : "") +
    ">" +
    inline(label) +
    "</label>";
  const hash = (s) =>
    Array.from(s)
      .reduce(
        (n, c) => Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0,
        2166136261,
      )
      .toString(36);
  const fold = (name, body) =>
    "<details><summary>" + inline(name) + "</summary>" + body + "</details>";
  const unseen = (c) => c.id.startsWith("P2-B4-U");
  const mock = (c) => c.id.includes("-MOCK-");
  function status(c, d) {
    return (
      (d.attempts.some((a) => a.card === c.id)
        ? "Attempted"
        : d.seen[c.id]
          ? "Viewed"
          : "Never viewed") +
      (d.marks.includes(c.id) ? " · Marked for revision" : "")
    );
  }
  function cue(c) {
    return (
      "<h2>" +
      html(c.title) +
      "</h2><p>You should say:</p><ul>" +
      c.prompts.map((p) => "<li>" + inline(p) + "</li>").join("") +
      "</ul>"
    );
  }
  function cardLink(c, d) {
    const hide = unseen(c) || mock(c);
    return (
      '<section class="cue"><small>' +
      html(c.heading) +
      " · " +
      status(c, d) +
      "</small>" +
      (hide ? "" : cue(c)) +
      '<div class="row">' +
      link(
        "card/" + c.id,
        hide
          ? d.seen[c.id]
            ? "Revise card"
            : "Reveal & practise"
          : "Practise →",
      ) +
      btn("saved", "Save", c.id, d.saved.includes(c.id)) +
      btn("marks", "Review later", c.id, d.marks.includes(c.id)) +
      "</div>" +
      (hide || !c.hints.length
        ? ""
        : fold(
            "Thinking hints · try first",
            c.hints.map((s) => "<p>" + inline(s) + "</p>").join(""),
          )) +
      "</section>"
    );
  }
  async function open(route, token) {
    const [, key, arg, extra] = route.split("/");
    workspace.innerHTML = "<p>Opening Part 2…</p>";
    document.title = "Speaking Part 2 · FluentPath";
    try {
      const index = await load("part2-index"),
        pages = index.modules.flatMap((m) => m.lessons);
      const current = pages.find((l) => l.id === key),
        module = index.modules.find((m) => m.lessons.includes(current));
      const needsCards =
        current?.cards.length ||
        ["card", "cards", "history", "saved", "unseen"].includes(key);
      const [lessons, cards, words] = await Promise.all([
        module ? load(module.id) : [],
        needsCards ? speakingParts.part2.loadCards() : [],
        current?.words.length ? load("part2-words") : [],
      ]);
      if (routeNumber !== token) return;
      const d = data();
      const library =
        !key || ["topics", "cards", "saved", "unseen"].includes(key);
      workspace.classList.toggle("p2Library", library);
      workspace.classList.toggle("p2Reader", !!current);
      if (!library && !current) workspace.classList.add("p2Tool");
      if (current) {
        document.body.classList.add("reading", "longRead");
        $("nav").hidden = true;
        const course = byId("course");
        course.hidden = false;
        course.href = "#part2";
        course.textContent = "Speaking Part 2";
      }
      workspace.innerHTML =
        (current
          ? ""
          : '<div class="row p2nav">' +
            (library
              ? '<a href="#part1">Part 1</a>'
              : '<a href="#part2">Speaking Part 2</a>') +
            (library
              ? '<a href="#words">Vocabulary</a><a href="#review">Daily review</a><a href="#errors">Error notebook</a>'
              : link("topics", "Topics") + link("cards", "Cue cards")) +
            link("stories", "My stories") +
            link("history", "Attempts") +
            link("p2-b4-mocks", "Mock studio") +
            "</div>") + '<div id="p2body"></div>';
      const root = byId("p2body");
      byId("focusMode").hidden = library;
      workspace.oninput = (e) => {
        const k = e.target.dataset.note;
        if (k) update((s) => (s.notes[k] = e.target.value));
      };
      workspace.onchange = (e) => {
        const k = e.target.dataset.tick;
        if (k)
          update((s) => {
            if (e.target.checked) s.checks[k] = Date.now();
            else delete s.checks[k];
          });
      };
      workspace.onclick = (e) => {
        const b = e.target.closest("[data-task]");
        if (!b) return;
        const { task, key: k } = b.dataset;
        if (["saved", "marks"].includes(task)) {
          toggle(task, k);
          b.setAttribute("aria-pressed", data()[task].includes(k));
          if (
            library &&
            (key === "saved" || byId("p2filter")?.value === "Saved")
          )
            byId("p2search").oninput();
        }
        if (task === "print") window.print();
        if (task === "draw") draw();
        if (task === "error")
          errorForm(
            byId("mistakeBox"),
            { "Topic or question": "Part 2 · " + k },
            (ok) =>
              (byId("mistakeBox").textContent = ok
                ? "Saved to Error notebook."
                : ""),
          );
        if (task === "bank") {
          api.wordFilter = k;
          location.hash = "words";
        }
        if (task === "choose") {
          const feedback = b.parentElement.nextElementSibling;
          feedback.hidden = false;
          for (const option of b.parentElement.children)
            option.setAttribute("aria-pressed", option === b);
          update((s) => (s.notes[k] = b.textContent));
        }
      };
      if (current) {
        document.title = current.name + " · FluentPath";
        reader(
          root,
          lessons.find((l) => l.id === key),
          module,
          pages,
          cards,
          words,
          d,
        );
      } else if (key === "stories") {
        const section = (await load("p2-story-bank")).find(
          (l) => l.id === "p2-b4-story-templates",
        );
        if (token === routeNumber) stories(root, index.templates, arg, section);
      } else if (key === "card" && isCard(arg)) {
        const card = cards.find((c) => c.id === arg);
        const help =
          card.module === "p2-final-practice" ? [] : await load(card.module);
        if (token !== routeNumber) return;
        longTurn(
          root,
          card,
          index.assess,
          help.find((x) => x.id === card.section),
          extra,
        );
      } else if (key === "history") historyView(root, cards, d);
      else if (["topics", "cards", "saved", "unseen"].includes(key))
        browse(root, key, pages, cards, d, index.modules);
      else path(root, index.modules, d);
    } catch (error) {
      if (routeNumber === token)
        workspace.textContent = "Unable to open Part 2. Reload to retry.";
      console.error(error);
    }
  }
  const topicIcons = [
    "users-round",
    "plane",
    "gift",
    "laptop",
    "briefcase-business",
    "graduation-cap",
    "target",
    "camera",
    "baby",
    "headphones",
    "dumbbell",
    "cooking-pot",
    "cloud-sun",
    "messages-square",
    "layers",
  ];
  const moduleIcons = [
    "book-open",
    "layers",
    "messages-square",
    "graduation-cap",
    "clock-3",
    "users-round",
    "briefcase-business",
    "cloud-sun",
    "bookmark",
    "mic",
  ];
  function tile(id, title, label, symbol, tone, detail, d, kind = "") {
    const savedId = id.replace(/^card\//, "");
    return `<article class="${kind}"><a href="#part2/${id}"><div class="category"><span class="tone${tone % 6}">${icon(symbol)}</span>${html(label)}</div><h2>${html(title)}</h2>${detail}</a>
    <button data-task="saved" data-key="${savedId}" aria-label="Bookmark ${html(title)}" aria-pressed="${d.saved.includes(savedId)}">${icon("bookmark")}</button></article>`;
  }
  function meter(n, total, label) {
    return `<div class="meter"><progress value="${n}" max="${total}" aria-label="${label}"></progress>${n} / ${total}</div>`;
  }
  function libraryHeader(key, modules, d) {
    const hero = $(".hero");
    hero.hidden = false;
    $(".hero h1").textContent = "Speaking Part 2";
    $(".label span").textContent = "IELTS SPEAKING";
    $(".hero p").hidden = false;
    $(".hero p").textContent = "10 modules · 15 topics · 151 cue cards";
    byId("start").href = "#part2/" + (d.last?.id || modules[0].lessons[0].id);
    byId("start").innerHTML =
      (d.last ? "Continue learning" : "Start learning") + icon("arrow-right");
    $('nav a[href="#library"]').classList.add("active");
    byId("focusMode").hidden = true;
    const tabs = [
      ["", "Modules"],
      ["topics", "Topics"],
      ["cards", "Cue cards"],
      ["unseen", "Unseen"],
      ["saved", "Saved"],
    ];
    return (
      '<div class="libraryBar p2bar"><div class="libraryTabs">' +
      tabs
        .map(
          ([id, label]) =>
            `<a href="#part2${id ? "/" + id : ""}" aria-current="${id === (key || "") ? "page" : "false"}">${label}</a>`,
        )
        .join("") +
      '</div><div class="p2tools">' +
      (key
        ? '<select aria-label="Filter results" id="p2filter">' +
          options(
            key === "topics"
              ? [
                  "All topics",
                  "IBDR",
                  "STARR",
                  "DFER",
                  "PMBI",
                  "Saved",
                  "Practised",
                ]
              : [
                  "All",
                  "Never viewed",
                  "Viewed",
                  "Attempted",
                  "Marked for revision",
                  "Saved",
                ],
          ) +
          "</select>"
        : "") +
      "<label>" +
      icon("search") +
      '<input type="search" id="p2search" aria-label="Search Part 2" placeholder="Search ' +
      ({
        topics: "topics",
        cards: "cue cards",
        saved: "saved items",
        unseen: "card IDs",
      }[key] || "modules") +
      '..."></label></div></div>'
    );
  }
  function path(root, modules, d) {
    root.innerHTML =
      libraryHeader("", modules, d) +
      '<div class="libraryGrid" id="matches"></div>' +
      summary();
    function list() {
      const query = byId("p2search").value.trim().toLowerCase();
      const snapshot = data();
      const results = modules
        .map((m, i) => {
          const matches = m.lessons.filter((l) =>
            l.name.toLowerCase().includes(query),
          );
          if (!matches.length && !m.title.toLowerCase().includes(query))
            return "";
          const studied = m.lessons.filter(
            (l) =>
              Object.keys(d.checks).some((k) => k.startsWith(l.id + "/")) ||
              d.attempts.some((a) => l.cards.includes(a.card)),
          ).length;
          const target =
            query && matches.length && !m.title.toLowerCase().includes(query)
              ? matches[0]
              : m.lessons[0];
          return tile(
            target.id,
            query && !m.title.toLowerCase().includes(query) ? target.name : m.title,
            "Module " + m.number,
            moduleIcons[i],
            i,
            meter(studied, m.lessons.length, "Sections practised"),
            snapshot,
            "module",
          );
        })
        .join("");
      byId("matches").innerHTML = results || "<p>No matching modules.</p>";
    }
    byId("p2search").oninput = list;
    list();
  }
  function draw() {
    const { seen } = data();
    const fresh = part2Keys.cards.filter(
      (k) => k.startsWith("P2-B4-U") && !seen[k],
    );
    if (fresh.length) location.hash = "part2/card/" + shuffled(fresh)[0];
    else location.hash = "part2/unseen";
  }
  function browse(root, key, pages, cards, d, modules) {
    const fresh = cards.filter((c) => unseen(c) && !d.seen[c.id]).length;
    root.innerHTML =
      libraryHeader(key, modules, d) +
      (key === "unseen"
        ? "<p>" +
          fresh +
          " never viewed · " +
          (fresh
            ? "A card leaves this pool as soon as you reveal it."
            : "All cards revealed. Choose one below for revision.") +
          "</p>" +
          (fresh ? btn("draw", "Draw a new card") : "")
        : "") +
      '<div class="libraryGrid" id="matches"></div>';
    function list() {
      d = data();
      const filter = byId("p2filter"),
        q = byId("p2search").value.trim().toLowerCase();
      const results = [];
      for (const l of pages) {
        if (
          key === "topics"
            ? !l.topic
            : key !== "saved" || !d.saved.includes(l.id)
        )
          continue;
        const n = l.cards.filter((id) =>
          d.attempts.some((a) => a.card === id),
        ).length;
        if (
          filter.selectedIndex &&
          !(filter.value === "Saved"
            ? d.saved.includes(l.id)
            : filter.value === "Practised"
              ? n
              : l.frameworks?.includes(filter.value))
        )
          continue;
        if ((l.name + " " + (l.frameworks || "")).toLowerCase().includes(q))
          results.push(
            tile(
              l.id,
              l.name.replace(/^Topic \d+ — /, ""),
              l.topic ? "Topic " + l.topic : "Section",
              topicIcons[+l.topic - 1] || "book-open",
              (+l.topic || 1) + 2,
              l.topic
                ? meter(n, 5, "Cue cards attempted")
                : "<small>Saved section</small>",
              d,
            ),
          );
      }
      for (const c of cards) {
        if (
          (key === "unseen" && !unseen(c)) ||
          (key === "saved" && !d.saved.includes(c.id))
        )
          continue;
        const label = unseen(c) || mock(c) ? c.heading : c.id + " · " + c.title;
        if (
          !label.toLowerCase().includes(q) ||
          (filter.selectedIndex &&
            !(filter.value === "Saved"
              ? d.saved.includes(c.id)
              : status(c, d).includes(filter.value)))
        )
          continue;
        results.push(
          tile(
            "card/" + c.id,
            unseen(c) || mock(c) ? c.heading : c.title,
            c.id,
            "mic",
            results.length,
            "<small>" + status(c, d) + "</small>",
            d,
          ),
        );
      }
      byId("matches").innerHTML =
        results.join("") || "<p>No matching items.</p>";
    }
    byId("p2search").oninput = byId("p2filter").onchange = list;
    list();
  }
  function renderTable(b, l, d, words) {
    const { header: h, rows } = b;
    const id = l.id + "/";
    if (h[0] === "Expression")
      return rows
        .map((r, i) =>
          wordView(
            words.find((w) => w.id === l.words[i]),
            d,
          ),
        )
        .join("");
    if (h[0] === "Thinking angle")
      return (
        '<div class="mapGrid">' +
        rows
          .map(
            ([label, task]) =>
              "<label><strong>" +
              html(label) +
              "</strong><small>" +
              html(task) +
              '</small><input data-note="' +
              id +
              hash(label) +
              '" value="' +
              html(d.notes[id + hash(label)]) +
              '"></label>',
          )
          .join("") +
        "</div>"
      );
    if (h[1] === "Learner notes" || h[1] === "Learner input") {
      return rows
        .map(([label, task]) =>
          input(id + hash(label), label + (task ? " · " + task : ""), d),
        )
        .join("");
    }
    if (h[0] === "Day")
      return rows
        .map(
          ([day, focus, task]) =>
            tick(
              id + "day" + day,
              "Day " + day + " · " + focus + " — " + task,
              d,
            ) + input(id + "plan" + day, "Your schedule", d),
        )
        .join("");
    if (h[0] === "ID" || h[0] === "Common mistake" || h[0] === "Ideas") {
      return rows
        .map((r) => {
          const hasId = h[0] === "ID",
            match = r[0].startsWith("P2-B4-M"),
            framework = r[0].startsWith("P2-FQ-");
          const key = id + (hasId ? r[0] : hash(r[0]));
          const n = match ? 3 : hasId ? 2 : 1;
          const choices = match
            ? ["Match", "Possible with more information", "Switch subject"]
            : framework
              ? ["IBDR", "STARR", "DFER", "PMBI"]
              : [];
          const feedback = r
            .slice(n)
            .map(
              (x, j) =>
                "<p><strong>" +
                inline(h[n + j]) +
                "</strong> · " +
                inline(x) +
                "</p>",
            )
            .join("");
          const drill = ["Situation", "Drill"].includes(h[1]);
          return (
            '<div class="exercise"><small>' +
            inline(hasId ? r[0] : h[0]) +
            "</small><h3>" +
            inline(r.slice(hasId ? 1 : 0, n).join(" → ")) +
            "</h3>" +
            (choices.length
              ? '<div class="row">' +
                choices
                  .map((c) => btn("choose", c, key, d.notes[key] === c))
                  .join("") +
                "</div><div " +
                (d.notes[key] ? "" : "hidden") +
                ">" +
                feedback +
                "</div>"
              : (drill ? feedback : "") +
                input(key, "Your attempt", d) +
                (drill ? "" : fold("Reveal & compare", feedback))) +
            tick(key, "Practised", d) +
            "</div>"
          );
        })
        .join("");
    }
    const result =
      '<div class="tableBox"><table><thead><tr>' +
      h.map((t) => '<th scope="col">' + inline(t) + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (r) =>
            "<tr>" +
            r
              .map(
                (v, i) =>
                  '<td data-title="' + html(h[i]) + '">' + inline(v) + "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</tbody></table></div>";
    if (
      h[1] === "Focus to check after speaking" ||
      h[1] === "Follow-up options"
    )
      return fold("After your attempt · reveal", result);
    if (h[0] === "Round" && h[1] === "Target")
      return (
        result +
        link("card/P2-B2-DIAG-01/ladder", "Start the 30 → 120 second ladder")
      );
    return result;
  }
  let wordCache;
  function wordView(w, d, block) {
    const status = wordCache[w.id];
    return (
      '<div class="exercise"><h3>' +
      inline(block?.heading || w.term) +
      "</h3>" +
      fold(
        "Meaning, usage & examples",
        block
          ? block.rows.map((s) => "<p>" + inline(s) + "</p>").join("")
          : "<p>" +
              inline(w.meaning) +
              (w.pattern ? " · " + inline(w.pattern) : "") +
              "</p><ol>" +
              w.examples.map((x) => "<li>" + inline(x) + "</li>").join("") +
              "</ol>",
      ) +
      '<div class="row"><select data-word="' +
      w.id +
      '" aria-label="Learning status for ' +
      html(w.term) +
      '">' +
      options(levels, status.level) +
      "</select>" +
      btn("star", "Bookmark", w.id, !!status.star) +
      "</div></div>"
    );
  }
  function reader(root, l, m, pages, cards, words, d) {
    const position = pages.findIndex((p) => p.id === l.id),
      key = l.id;
    const word = (id) => words.find((x) => x.id === id);
    wordCache = wordStates();
    function block(b) {
      if (typeof b === "string") {
        if (b.startsWith("- [ ] "))
          return tick(key + "/" + hash(b), b.slice(6), d);
        if (b.includes("Possible reconstruction (reveal):")) {
          const [prompt, answer] = b.split("Possible reconstruction (reveal):");
          return (
            "<p>" +
            inline(prompt) +
            "</p>" +
            input(key + "/repair", "Your repair", d, true) +
            fold("Possible reconstruction", inline(answer))
          );
        }
        const p = "<p>" + inline(b.replace(/^- /, "• ")) + "</p>";
        return /^\*\*(Sample opening|Thinking map|Possible notes|Revealable hints|Illustrative thinking map)/.test(
          b,
        )
          ? fold("Reveal example", p)
          : p;
      }
      if (b.card)
        return cardLink(
          cards.find((c) => c.id === b.card),
          d,
        );
      if (b.word) return wordView(word(b.word), d, b);
      if (b.header) return renderTable(b, l, d, words);
      if (b.quote)
        return fold(
          "Reveal demonstration",
          "<blockquote>" + inline(b.quote) + "</blockquote>",
        );
      if (b.code)
        return fold("Reveal notes", "<pre>" + html(b.code) + "</pre>");
      if (b.heading) return "<h3>" + inline(b.heading) + "</h3>";
      throw Error("Unknown content block");
    }
    const groups = [{ title: "", body: [] }];
    for (const b of l.blocks) {
      if (b.heading && !b.word)
        groups.push({ title: b.heading, anchor: b.anchor, body: [] });
      else groups.at(-1).body.push(b);
    }
    const body = groups
      .map((g) => {
        let contents = g.body.map(block).join("");
        if (g.anchor?.startsWith("p2-b4-story-"))
          contents += link("stories/" + g.anchor, "Use this template →");
        if (/^Technique |^Adaptation drill|^G\d/.test(g.title))
          contents +=
            input(key + "/" + hash(g.title), "Your response", d, true) +
            tick(key + "/" + hash(g.title), "Practised", d);
        if (g.title.startsWith("Mixed review"))
          contents +=
            btn("mix", "Shuffle five topics") + '<div id="mixedSet"></div>';
        return g.title
          ? fold(g.title.replace(/^\d+\.\d+ /, ""), contents)
          : contents;
      })
      .join("");
    const siblings = l.topic ? pages.filter((p) => p.topic) : m.lessons;
    const short = (p) =>
      p.name
        .replace(/Framework \d+ — /, "")
        .replace(/^Topic (\d+) — /, "$1 · ")
        .replace(/^Batch (\d+) · /, "Overview · ");
    const arrow = (step, label) =>
      pages[position + step]
        ? `<a href="#part2/${pages[position + step].id}" aria-label="${label} section">${icon(step > 0 ? "arrow-right" : "arrow-left")}</a>`
        : "<span></span>";
    const menu = `<aside class="p2nav lessonRail">
      <div class="railLinks"><a href="#part2${l.topic ? "/topics" : ""}">${icon("book-open")}${l.topic ? "All topics" : "All modules"}</a>
      ${siblings.map((p, i) => `<a href="#part2/${p.id}" aria-current="${p.id === key ? "page" : "false"}">${icon(p.topic ? topicIcons[i] : moduleIcons[+m.number - 1])}<span>${html(short(p))}</span></a>`).join("")}</div>
      <div class="railPicker">${arrow(-1, "Previous")}<select aria-label="Choose section" id="sectionPick">${siblings.map((p) => `<option value="${p.id}" ${p.id === key ? "selected" : ""}>${html(short(p))}</option>`).join("")}</select>${arrow(1, "Next")}</div></aside>`;
    const title = l.name
      .replace(/Framework \d+ — /, "")
      .replace(/^(Topic \d+ — |\d+\.\d+ |Batch \d+ · )/, "");
    const sections = groups.slice(1);
    const jump = sections.length
      ? `<div class="jumpLinks noPrint">${sections
          .map(
            (g, i) =>
              `<button data-jump="${i}">${html(
                g.title
                  .replace(/^\d+\.\d+ /, "")
                  .split(" — ")[0]
                  .replace(/ \(.*\)$/, "")
                  .replace("Topic mind map & subject bank", "Mind map")
                  .replace("Active vocabulary bank", "Vocabulary")
                  .replace("Reusable sentence patterns", "Patterns")
                  .replace("Practice studio & checkpoint", "Practice"),
              )}</button>`,
          )
          .join("")}</div>`
      : "";
    const actions =
      btn("saved", "Save section", key, d.saved.includes(key)) +
      btn("print", "Print / Save PDF") +
      (l.words.length
        ? btn("bank", "Revise vocabulary", word(l.words[0]).owner.title)
        : "") +
      (m.number === "09" ? link("stories", "My story bank") : "") +
      (key === "p2-b4-unseen" ? link("unseen", "Draw unseen cards →") : "");
    root.innerHTML =
      menu +
      `<div class="lessonPage"><div class="lessonTitle"><small>PART 2 · MODULE ${m.number}${l.topic ? " · TOPIC " + l.topic : ""}</small><h1>${html(title)}</h1><div class="leadText"></div></div>
    ${jump}<section class="sheet readingText">${body}</section><div class="row lessonActions noPrint">${actions}</div>` +
      '<div class="row">' +
      tick(key + "/complete", "I practised this section", d) +
      btn("error", "Log a mistake", l.name) +
      (position < pages.length - 1
        ? link(pages[position + 1].id, "Next section →")
        : "") +
      '</div><div id="mistakeBox"></div>' +
      input(key + "/personal", "Personal keywords & reflection", d, true) +
      "</div>";
    const lead = root.querySelector(".readingText > p:first-child");
    if (lead) root.querySelector(".leadText").append(lead);
    const active = root.querySelector(".railLinks [aria-current=page]");
    if (active && active.offsetTop > active.parentNode.clientHeight - 80)
      active.parentNode.scrollTop = active.offsetTop - 110;
    const sectionsUI = [...root.querySelectorAll(".readingText > details")];
    if (
      sectionsUI.length &&
      !/demonstration|sample|reveal|thinking map/i.test(
        sectionsUI[0].firstElementChild.textContent,
      )
    )
      sectionsUI[0].open = true;
    root.querySelectorAll("[data-jump]").forEach(
      (b) =>
        (b.onclick = () => {
          const panel = sectionsUI[Number(b.dataset.jump)];
          panel.open = true;
          panel.firstElementChild.focus({ preventScroll: true });
          panel.scrollIntoView({ block: "start" });
        }),
    );
    byId("sectionPick").onchange = (e) =>
      (location.hash = "part2/" + e.target.value);
    root.onchange = (e) => {
      const id = e.target.dataset.word;
      if (id) {
        wordCache[id].level = e.target.value;
        wordCache[id].due = e.target.value === "New" ? undefined : Date.now();
        saveWord(wordCache);
      }
    };
    root.onclick = async (e) => {
      const { task, key: k } = e.target.dataset;
      if (task === "star") {
        wordCache[k].star = !wordCache[k].star;
        saveWord(wordCache);
        e.target.setAttribute("aria-pressed", wordCache[k].star);
      }
      if (task === "mix") {
        const draw = shuffled(
          m.lessons.filter((p) => p.topic).map((p) => shuffled(p.cards)[0]),
        );
        byId("mixedSet").innerHTML = draw
          .map((id) => link("card/" + id + "/independent", id))
          .join("");
      }
    };
    const panels = [...root.querySelectorAll("details")];
    if (d.last?.id === key) {
      panels.forEach((el, i) => (el.open = d.last.open.includes(String(i))));
      window.scrollTo(0, d.last.y);
    }
    function remember() {
      update((s) => {
        s.seen[key] = Date.now();
        s.last = {
          id: key,
          name: l.name,
          at: Date.now(),
          y: scrollY,
          open: panels.flatMap((p, i) => (p.open ? [String(i)] : [])),
        };
      });
    }
    let wait;
    function changed() {
      if (printing) return;
      clearTimeout(wait);
      wait = setTimeout(remember, 240);
    }
    remember();
    window.addEventListener("scroll", changed);
    window.addEventListener("pagehide", remember);
    root.addEventListener("toggle", changed, true);
    let printing = false;
    const beforePrint = () => {
      printing = true;
      for (const p of panels) {
        p.dataset.wasOpen = p.open;
        p.open = true;
      }
    };
    const afterPrint = () => {
      printing = false;
      for (const p of panels) p.open = p.dataset.wasOpen === "true";
    };
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    disposeStudy = () => {
      clearTimeout(wait);
      remember();
      window.removeEventListener("scroll", changed);
      root.removeEventListener("toggle", changed, true);
      window.removeEventListener("pagehide", remember);
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
  }

  const storyFields = {
    category: "Category or topic IDs (up to three)",
    kind: "Real, ongoing, future plan or hypothetical?",
    when: "Approximate time & place",
    people: "People involved · aliases only",
    background: "Background or reason",
    event: "Main event",
    details: "Two important details",
    challenge: "Challenge",
    action: "Actions",
    example: "Concrete example",
    result: "Result or expected benefit",
    feeling: "Feelings & significance",
    lesson: "Lesson learned",
    keywords: "5–8 reusable English chunks",
    fits: "Applicable cue cards",
    avoid: "Cards that do not fit, and why",
    correction: "Last practice date & correction",
  };
  function stories(root, templates, arg, section) {
    root.innerHTML =
      studyTitle("My story bank", "book-open", "Speaking Part 2") +
      '<p>Use keywords and aliases. Change the focus, keep the facts. Stories stay in this browser and your private backup.</p><div class="row">' +
      action("createStory", "New story", true) +
      link("p2-b4-story-templates", "10 starters") +
      link("p2-b4-story-adapt", "Adaptation drills") +
      link("p2-b4-story-match", "Match or switch") +
      '</div><div id="storyEditor"></div><label>Search stories <input id="storyQuery" type="search"></label><div id="stories"></div>';
    const editor = byId("storyEditor");
    function edit(story) {
      const fields = story?.fields || {};
      editor.innerHTML =
        '<form class="sheet"><label>Story title <input required name="title" value="' +
        html(story?.title) +
        '"></label><label>Starter <select name="template"><option value="">Custom</option>' +
        templates
          .map(
            (t) =>
              '<option value="' +
              t.id +
              '" ' +
              (t.id === (fields.template || arg) ? "selected" : "") +
              ">" +
              html(t.name) +
              "</option>",
          )
          .join("") +
        "</select></label>" +
        Object.entries(storyFields)
          .map(
            ([k, label]) =>
              "<label>" +
              label +
              '<textarea name="' +
              k +
              '">' +
              html(fields[k]) +
              "</textarea></label>",
          )
          .join("") +
        '<div class="row"><button class="mainAction">Save story</button>' +
        action("cancelStory", "Cancel") +
        "</div></form>";
      const starter = editor.querySelector("select");
      const guide = document.createElement("div");
      starter.parentElement.after(guide);
      starter.onchange = () => {
        const first = section.blocks.findIndex(
          (b) => b.anchor === starter.value,
        );
        if (!starter.value || first < 0) {
          guide.replaceChildren();
          return;
        }
        const prompts = section.blocks.slice(first + 1).find((b) => b.header);
        guide.innerHTML =
          '<div class="hint">' +
          prompts.rows
            .map((r) => "<p>" + inline(r.join(" · ")) + "</p>")
            .join("") +
          "</div>";
      };
      starter.onchange();
      editor.querySelector("input").focus();
      byId("cancelStory").onclick = () => editor.replaceChildren();
      editor.firstChild.onsubmit = (e) => {
        e.preventDefault();
        const { title, ...values } = Object.fromEntries(new FormData(e.target));
        if (!title.trim()) return;
        const entry = {
          id: uid(),
          created: Date.now(),
          reviewed: 0,
          ...story,
          title,
          fields: values,
        };
        update((s) => {
          s.stories = s.stories.filter((x) => x.id !== entry.id);
          s.stories.unshift(entry);
        });
        editor.replaceChildren();
        byId("storyQuery").value = "";
        list();
      };
    }
    function list() {
      const el = byId("stories");
      el.replaceChildren();
      for (const s of data().stories) {
        if (
          ![s.title, ...Object.values(s.fields)]
            .join(" ")
            .toLowerCase()
            .includes(byId("storyQuery").value.trim().toLowerCase())
        )
          continue;
        const div = document.createElement("section");
        div.className = "sheet";
        div.innerHTML =
          "<h2>" +
          html(s.title) +
          "</h2><p>" +
          html(s.fields.category) +
          " · " +
          (s.reviewed
            ? "Reviewed " + new Date(s.reviewed).toLocaleDateString()
            : "New") +
          "</p>" +
          fold(
            "Recall first · show my notes",
            Object.entries(storyFields)
              .map(([k, label]) =>
                s.fields[k]
                  ? "<p><strong>" +
                    label +
                    "</strong> · " +
                    html(s.fields[k]) +
                    "</p>"
                  : "",
              )
              .join(""),
          ) +
          '<div class="row"><button>Reviewed</button><button>Edit</button><button>Delete</button></div>';
        const [review, change, remove] = div.querySelectorAll("button");
        change.onclick = () => edit(s);
        review.onclick = () => {
          update(
            (d) => (d.stories.find((x) => x.id === s.id).reviewed = Date.now()),
          );
          list();
        };
        remove.onclick = () => {
          if (confirm("Delete this story?")) {
            update((d) => (d.stories = d.stories.filter((x) => x.id !== s.id)));
            editor.replaceChildren();
            list();
          }
        };
        el.append(div);
      }
      if (!el.childElementCount)
        el.innerHTML = byId("storyQuery").value
          ? "<p>No matching stories.</p>"
          : '<div class="storyStart"><h2>Choose a starting point</h2><div class="libraryGrid">' +
            templates
              .slice(0, 3)
              .map(
                (t, i) =>
                  '<article><a href="#part2/stories/' +
                  t.id +
                  '"><div class="category"><span class="tone' +
                  i +
                  '">' +
                  icon(topicIcons[i]) +
                  "</span>Starter 0" +
                  (i + 1) +
                  "</div><h2>" +
                  html(t.name.split(" — ").at(-1)) +
                  "</h2></a></article>",
              )
              .join("") +
            "</div></div>";
    }
    byId("createStory").onclick = () => edit();
    byId("storyQuery").oninput = list;
    list();
    if (templates.some((t) => t.id === arg)) edit();
  }
  function past(a) {
    return fold(
      new Date(a.at).toLocaleString() +
        " · " +
        a.mode +
        " · " +
        clockText(a.spoken),
      "<p>Preparation · " +
        clockText(a.prep) +
        "</p><p>Notes · " +
        html(a.notes) +
        "</p>" +
        Object.entries(a.review)
          .filter(([, v]) => v)
          .map(([k, v]) => "<p>" + html(k) + " · " + html(v) + "</p>")
          .join(""),
    );
  }
  function historyView(root, cards, d) {
    root.innerHTML =
      studyTitle(
        "Long-turn history",
        "chart-no-axes-column",
        "Speaking Part 2",
      ) +
      "<p>Compare your ideas, notes and next goal. Listen to saved takes on the same card after speaking.</p>" +
      summary() +
      [...new Set(d.attempts.map((a) => a.card).reverse())]
        .map(
          (id) =>
            '<section class="sheet">' +
            link("card/" + id, cards.find((c) => c.id === id).title) +
            d.attempts
              .filter((a) => a.card === id)
              .reverse()
              .map(past)
              .join("") +
            "</section>",
        )
        .join("");
  }
  const api = {
    open,
    load,
    summary,
    today,
    home,
    valid,
    saveWord,
    data,
    update,
    uid,
    link,
    btn,
    inline,
    fold,
    cue,
    unseen,
    mock,
    modes,
    past,
  };
  return api;
})();
