const escapeText = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const byId = (id) => document.getElementById(id);
byId("palette").onchange = (e) => {
  save("dark", e.target.selectedIndex === 2);
  save("sepia", e.target.selectedIndex === 1);
  preferences();
};
byId("spacing").onchange = (e) => {
  save("spacing", e.target.selectedIndex);
  preferences();
};
function focusReading(on) {
  document.body.classList.toggle(
    "p2-focus",
    on && workspace.classList.contains("partTwo"),
  );
  frame?.contentDocument?.documentElement.classList.toggle("focused", on);
  byId("focusMode").textContent = on ? "Exit focus" : "Focus";
  byId("focusMode").setAttribute("aria-pressed", on);
}
byId("focusMode").onclick = (e) =>
  focusReading(e.currentTarget.getAttribute("aria-pressed") !== "true");
const escapeFocus = (e) => {
  if (e.key === "Escape") focusReading(false);
};
document.addEventListener("keydown", escapeFocus);
let stopReading, disposeStudy;
function leaveStudy() {
  routeNumber++;
  workspace.classList.remove("partTwo", "p2Library", "p2Reader", "p2Tool");
  document.body.classList.remove("longRead");
  byId("course").href = "#part1";
  byId("course").textContent = "Speaking Part 1";
  workspace.onclick = workspace.oninput = workspace.onchange = null;
  stopReading?.();
  stopReading = null;
  disposeStudy?.();
  disposeStudy = null;
  focusReading(false);
  byId("focusMode").hidden = true;
}
function watchReading(next, item) {
  const doc = next.contentDocument,
    w = next.contentWindow,
    work = item.file === "workbook";
  const buttons = [
    ...doc.querySelectorAll(
      item.id === "intro" ? ".intro-sections button" : ".sidebar nav button",
    ),
  ];
  const current = () =>
    buttons.find((b) => b.getAttribute("aria-current") === "page");
  const id = () => (work ? current()?.dataset.nav : item.id);
  const bar = doc.createElement("div");
  bar.className = "readingSteps no-print";
  bar.innerHTML =
    "<button>← Previous section</button><button>Next section →</button>";
  doc.querySelector(".main").append(bar);
  const launch = doc.createElement("div");
  launch.className = "readingSteps no-print";
  doc.querySelector(".main").append(launch);
  const [prev, after] = bar.children;
  const topSteps = bar.cloneNode(true);
  topSteps.classList.add("focusSteps");
  doc.querySelector(".main").prepend(topSteps);
  let headings = [],
    index = -1,
    timer,
    active;
  function position() {
    index = work
      ? headings.findLastIndex((h) => h.getBoundingClientRect().top <= 125)
      : buttons.indexOf(current());
    prev.disabled = index <= (work ? -1 : 0);
    after.disabled = index >= (work ? headings : buttons).length - 1;
    bar.hidden = topSteps.hidden = work && !headings.length;
    topSteps.firstChild.disabled = prev.disabled;
    topSteps.lastChild.disabled = after.disabled;
  }
  function move(step) {
    if (work) {
      if (index + step < 0) w.scrollTo(0, 0);
      else headings[index + step]?.scrollIntoView();
    } else buttons[index + step]?.click();
  }
  topSteps.firstChild.onclick = prev.onclick = () => move(-1);
  topSteps.lastChild.onclick = after.onclick = () => move(1);
  function record() {
    if (!active || id() !== active) return;
    position();
    const label = work
      ? headings[index]?.querySelector("h3")?.textContent
      : [...(current()?.childNodes || [])]
          .find((n) => n.nodeType === 3)
          ?.textContent.trim();
    const entry = {
      id: active,
      label: label || "Overview",
      y: Math.max(0, w.scrollY),
      ...(work && index >= 0
        ? {
            section: index,
            offset: headings[index].getBoundingClientRect().top,
          }
        : {}),
      date: Date.now(),
    };
    save(
      "recent",
      [entry, ...read("recent", []).filter((r) => r.id !== active)].slice(0, 6),
    );
  }
  function start() {
    clearTimeout(timer);
    const changed = active !== id();
    active = id();
    launch.innerHTML = topics.includes(find(active))
      ? "<button>Speaking studio →</button><button>Vocabulary →</button>"
      : active === "mixed"
        ? "<button>Speaking studio →</button><button>Mock interview →</button>"
        : "";
    if (launch.children.length) {
      launch.firstChild.onclick = () =>
        (location.hash = active === "mixed" ? "studio" : "studio/" + active);
      launch.lastChild.onclick = () =>
        (location.hash = active === "mixed" ? "mock" : "words");
    }
    headings = [...doc.querySelectorAll(".lesson.active .section-head")];
    if (changed) {
      track("viewed", active);
      save("last", active);
      const saved = read("recent", []).find((r) => r.id === active);
      const anchor = headings[saved?.section];
      w.scrollTo(
        0,
        anchor && Number.isFinite(saved.offset)
          ? anchor.getBoundingClientRect().top + w.scrollY - saved.offset
          : saved?.y || 0,
      );
    }
    record();
  }
  watchActivity(doc);
  doc.addEventListener("change", (e) => {
    if (e.target.matches("input[type=checkbox]:checked[data-check]"))
      track("studied", id());
  });
  const observer = new MutationObserver(start);
  observer.observe(buttons[0].parentNode, {
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-current"],
  });
  w.addEventListener("scroll", () => {
    clearTimeout(timer);
    timer = setTimeout(record, 180);
  });
  doc.addEventListener("keydown", escapeFocus);
  window.addEventListener("pagehide", record);
  stopReading = () => {
    clearTimeout(timer);
    observer.disconnect();
    record();
    window.removeEventListener("pagehide", record);
  };
  byId("focusMode").hidden = false;
  start();
}
function showResume(home, last) {
  const recent = read("recent", []).filter((r) => lesson(r.id));
  const entry = recent.find((r) => r.id === last?.id);
  byId("recent").innerHTML =
    home && recent.length > 1
      ? '<div class="row"><strong>Recently studied</strong> ' +
        recent
          .filter((r) => r.id !== last?.id)
          .slice(0, 3)
          .map(
            (r) =>
              '<a href="#' +
              r.id +
              '">' +
              escapeText(lesson(r.id).title) +
              "</a>",
          )
          .join("") +
        "</div>"
      : "";
  const p = document.querySelector(".hero p");
  p.hidden = home && !last;
  p.textContent = last
    ? [
        last.title,
        last !== roadmap && entry?.label,
        last.checks &&
          Math.round((100 * count(last)) / last.checks.length) + "% checked",
        entry && new Date(entry.date).toLocaleDateString(),
      ]
        .filter(Boolean)
        .join(" · ")
    : "18 topics · 3 study guides · Mixed practice";
}
const workspace = byId("workspace"),
  html = escapeText;
const options = (values, value) =>
  values
    .map((v) => `<option ${v === value ? "selected" : ""}>${html(v)}</option>`)
    .join("");
const field = (label, id, values, value) =>
  `<label>${label}<select id="${id}">${options(values, value)}</select></label>`;
const action = (id, label, primary = false) =>
  `<button type="button" id="${id}" class="${primary ? "mainAction" : ""}">${label}</button>`;
let libraryPromise,
  routeNumber = 0;
function studyRoute(id) {
  const token = ++routeNumber;
  const selected = id.startsWith("studio/") ? find(id.slice(7)) : null;
  if (topics.includes(selected)) id = "studio";
  const isPart2 = id === "part2" || id.startsWith("part2/");
  const active =
    isPart2 || ["words", "review", "errors", "studio", "mock"].includes(id);
  workspace.hidden = !active;
  byId("daily").hidden = id && id !== "library" && id !== "progress";
  byId("studyLinks").hidden = ["saved", "progress"].includes(id);
  for (const link of byId("studyLinks").children)
    link.setAttribute(
      "aria-current",
      link.hash === "#" + id ? "page" : "false",
    );
  if (!active) return false;
  for (const selector of [
    ".hero",
    "#summary",
    "#recent",
    "#parts",
    ".bar",
    "#cards",
  ])
    $(selector).hidden = true;
  $("nav a.active")?.classList.remove("active");
  if (isPart2) {
    byId("studyLinks").hidden = true;
    workspace.classList.add("partTwo");
    p2.open(id, token);
    return true;
  }
  document.title =
    byId("studyLinks").querySelector("[aria-current=page]").textContent +
    " · FluentPath";
  if (id === "errors") {
    notebook(workspace);
    return true;
  }
  workspace.innerHTML = "<p>Opening lessons…</p>";
  libraryPromise ??= loadLibrary();
  libraryPromise
    .then(async (data) => {
      if (token !== routeNumber) return;
      if (id === "words" || id === "review") {
        const words = await p2.load("part2-words");
        if (token === routeNumber)
          vocabulary([...data.words, ...words], id === "review");
      } else studio(data.questions, id === "mock", selected?.id);
    })
    .catch((error) => {
      libraryPromise = null;
      if (token === routeNumber)
        workspace.textContent =
          "Could not open the lessons. Reload the page to retry.";
      console.error(error);
    });
  return true;
}
// Read the same lesson text learners see. Never execute scripts from a parsed document.
async function loadLibrary() {
  const questions = {},
    words = [];
  const parts = await Promise.all(
    [...guides, topics[0], topics[1]].map(async (item) => {
      const response = await fetch("lessons/" + item.file + ".html");
      if (!response.ok) throw Error(item.file);
      const source = await response.text();
      const doc = new DOMParser().parseFromString(source, "text/html");
      if (item.file === "workbook") {
        const data = JSON.parse(
          source.match(/const DATA=(.*?);\s*let stopAll/)[1],
        );
        for (const [id, group] of Object.entries(data)) {
          const nodes = [...doc.querySelectorAll("#" + id + " .guide")];
          const patterns = [
            ...doc.querySelectorAll(
              "#" + id + "-4 + .table-wrap tbody td:first-child",
            ),
          ].map((n) => n.textContent);
          questions[id] = group.guided.map((r, i) => ({
            ...r,
            patterns,
            intent: nodes[i]?.querySelector(".tag")?.textContent,
          }));
          for (const q of group.unseen) questions[id].push({ q, unseen: true });
        }
      }
      if (item.id === "intro") {
        questions.intro = JSON.parse(
          source.match(/const Q=(.*?); const U=/)[1],
        ).map((r) => ({
          q: r.q,
          intent: r.kind,
          hint: [r.frame, r.steps, r.keys, r.analysis].join(" · "),
          semi: r.keys,
        }));
      }
      return [
        ...doc.querySelectorAll(".vocab-item,.v-card,.phrase,.link-item"),
      ].flatMap((node) => {
        const input = node.querySelector("input"),
          meaning = node.querySelector(".meaning");
        if (!input || !meaning) return [];
        const key = input.dataset.check || input.dataset.save;
        const owner = item.file === "workbook" ? find(key.split("-")[0]) : item;
        return [
          {
            id: owner.id + "/" + key,
            owner,
            key,
            term: node.querySelector("h4,strong").textContent,
            meaning: meaning.textContent,
            pattern: node.querySelector(".pattern,.subtle")?.textContent,
            examples: [...node.querySelectorAll("li,p.usage")].map(
              (n) => n.textContent,
            ),
          },
        ];
      });
    }),
  );
  words.push(...parts.flat());
  return { words, questions };
}
const levels = ["New", "Learning", "Mastered"];
const ratings = ["Forgot", "Difficult", "Good", "Easy"];
function isWordKey(key) {
  return /^(v[-0-9]|ph\d|link\d|t\d+-v)/.test(key);
}
function wordStates() {
  const states = read("words", {}),
    legacy = {};
  for (const item of catalog) {
    const data = (legacy[item.key] ??= read(item.key, {}));
    for (const key of item.checks.filter(isWordKey)) {
      const id = item.id + "/" + key;
      const w = (states[id] ??= { history: [], level: "New" });
      if ((data.checks ?? data)[key]) w.level = "Mastered";
      else if (w.level === "Mastered") w.level = "Learning";
    }
  }
  for (const id of part2Keys.words)
    states[id] ??= { history: [], level: "New" };
  return states;
}
function nextDue(w, rating, now) {
  const previous = w.history.at(-1);
  const interval = Math.max(
    1,
    Math.round(((w.due || 0) - (previous?.at || 0)) / 86400000),
  );
  const days = [
    10 / 1440,
    1,
    previous ? Math.min(60, interval * 2) : 3,
    previous ? Math.min(90, interval * 4) : 7,
  ][ratings.indexOf(rating)];
  return now + Math.round(days * 86400000);
}
function studyTitle(title, symbol, category) {
  return (
    '<div class="studyTitle"><div class="label">' +
    icon(symbol) +
    html(category) +
    "</div><h1>" +
    html(title) +
    "</h1></div>"
  );
}
function vocabulary(words, review) {
  const states = wordStates(),
    state = (x) => states[x.id];
  function persist(x) {
    if (x.owner.file === "part2") {
      p2.saveWord(states);
      return;
    }
    const data = read(x.owner.key, {});
    if (["workbook", "phrases"].includes(x.owner.file)) {
      data.checks ??= {};
      data.notes ??= {};
    }
    (data.checks ?? data)[x.key] = state(x).level === "Mastered";
    const savedWords = Object.fromEntries(
      Object.entries(states).filter(
        ([, w]) => w.level !== "New" || w.history.length || w.star,
      ),
    );
    try {
      restoreEntries(notebookStorage, [
        [x.owner.key, data],
        ["words", savedWords],
      ]);
    } catch {
      alert("Unable to save this vocabulary change. Check available storage.");
      location.reload();
    }
  }
  const modes = [
    "Recall Bengali",
    "Recall English",
    "Original sentence",
    "In context",
  ];
  workspace.innerHTML = `${studyTitle(review ? "Daily review" : "Vocabulary", review ? "list-checks" : "book-open", "IELTS Speaking")}<p id="stats"></p><p>Mark Mastered only after speaking independently in several situations.</p>
 <div class="row">${field("Topic", "topic", ["All topics", ...new Set(words.map((x) => x.owner.title))])}
 ${field("Status", "level", ["All states", ...levels])}
 <label><input type="checkbox" id="starred"> Bookmarked</label>
 ${review ? field("Task", "task", modes) + field("Limit", "limit", [5, 10, 15, 20], 10) + action("begin", "Start review", true) : '<label>Search <input id="lookup" type="search"></label>'}</div><div id="results"></div>`;
  const results = byId("results");
  function stats() {
    byId("stats").textContent =
      levels
        .map(
          (level) =>
            words.filter((x) => state(x).level === level).length + " " + level,
        )
        .join(" · ") +
      " · " +
      words.filter((x) => state(x).due <= Date.now()).length +
      " due";
  }
  function matches() {
    const query = byId("lookup")?.value.toLowerCase().trim() || "";
    return words.filter(
      (x) =>
        (!byId("topic").selectedIndex ||
          byId("topic").value === x.owner.title) &&
        (!byId("level").selectedIndex ||
          byId("level").value === state(x).level) &&
        (!byId("starred").checked || state(x).star) &&
        [x.term, x.meaning, ...x.examples]
          .join(" ")
          .toLowerCase()
          .includes(query),
    );
  }
  function card(x) {
    const div = document.createElement("section"),
      w = state(x);
    div.className = "sheet";
    div.innerHTML = `<small>${html(x.owner.title)}</small><h2>${html(x.term)}</h2><p lang="bn">${html(x.meaning)}</p><p>${html(x.pattern)}</p><ol>${x.examples.map((e) => "<li>" + html(e) + "</li>").join("")}</ol><div class="row"><select aria-label="Learning status">${options(levels, w.level)}</select><button aria-pressed="${!!w.star}">Bookmark</button><small>${w.history.length} reviews</small></div>`;
    div.querySelector("select").onchange = (e) => {
      w.level = e.target.value;
      w.due = w.level === "New" ? undefined : Date.now();
      persist(x);
      stats();
      if (!review && byId("level").selectedIndex) list();
    };
    div.querySelector("button").onclick = (e) => {
      w.star = !w.star;
      e.target.setAttribute("aria-pressed", w.star);
      persist(x);
      if (!review && byId("starred").checked) list();
    };
    return div;
  }
  function list(limit = 12) {
    const all = matches();
    results.innerHTML = "<p>" + all.length + " expressions</p>";
    results.append(...all.slice(0, limit).map(card));
    if (all.length > limit) {
      results.insertAdjacentHTML("beforeend", action("more", "Show more"));
      byId("more").onclick = () => list(limit + 12);
    }
  }
  stats();
  if (p2.wordFilter) {
    byId("topic").value = p2.wordFilter;
    p2.wordFilter = null;
  }
  if (!review) {
    workspace
      .querySelectorAll(".row input,.row select")
      .forEach((el) => (el.oninput = () => list()));
    list();
    return;
  }
  byId("begin").onclick = () => {
    byId("begin").textContent = "Restart review";
    const now = Date.now(),
      task = byId("task").selectedIndex;
    const priority = (x) => {
      const w = state(x);
      if (!w.due) return w.level === "New" ? 0 : 1;
      if (w.due > now) return -1;
      return (
        2 +
        (now - w.due) / 86400000 +
        ([3, 2, 0, 0][ratings.indexOf(w.history.at(-1)?.rating)] || 0)
      );
    };
    const queue = matches()
      .sort((a, b) => priority(b) - priority(a))
      .slice(0, +byId("limit").value);
    function draw(i) {
      const x = queue[i];
      if (!x) {
        results.innerHTML =
          "<h2>" + (i ? i + " expressions reviewed" : "No matches") + "</h2>";
        return;
      }
      const context = shuffled(topics.filter((t) => t !== x.owner))[0].title;
      results.innerHTML = `<section class="sheet"><p>${i + 1} / ${queue.length} · ${modes[task]}</p><h2>${html(task === 1 ? x.meaning : x.term)}</h2><p>${task === 3 ? "Use it while talking about " + html(context) + ", or choose another situation." : task === 2 ? "Say a new sentence about your life." : "Say it aloud before checking."}</p>${action("reveal", "Reveal", true)}</section>`;
      byId("reveal").onclick = () => {
        results.replaceChildren(card(x));
        const row = document.createElement("div");
        row.className = "row";
        for (const rating of ratings) {
          const b = document.createElement("button");
          b.textContent = rating;
          b.onclick = () => {
            const w = state(x),
              at = Date.now();
            w.due = nextDue(w, rating, at);
            w.history.push({ at, rating });
            if (w.level === "New" || ratings.indexOf(rating) < 2)
              w.level = "Learning";
            persist(x);
            stats();
            draw(i + 1);
          };
          row.append(b);
        }
        results.append(row);
        row.firstChild.focus();
      };
      byId("reveal").focus();
    }
    draw(0);
  };
}
const categories = [
  "Grammar",
  "Tense",
  "Articles",
  "Prepositions",
  "Vocabulary",
  "Word choice",
  "Sentence structure",
  "Linking expressions",
  "Fluency",
  "Pronunciation",
  "Other",
];
const statuses = ["New", "Reviewing", "Resolved"];
const noteFields = [
  "Mistake",
  "Correction",
  "Explanation",
  "Example",
  "Topic or question",
];
function errorForm(container, note, done) {
  const form = document.createElement("form");
  form.className = "sheet";
  form.innerHTML =
    noteFields
      .map(
        (key, i) =>
          `<label>${key}<textarea name="${key}" ${i < 2 ? "required" : ""}>${html(note[key])}</textarea></label>`,
      )
      .join("") +
    field("Category", "category", categories, note.category) +
    field("Status", "status", statuses, note.status) +
    `<label><input type="checkbox" name="recurring" ${note.recurring ? "checked" : ""}> Recurring</label><div class="row"><button class="mainAction">Save mistake</button>${action("cancelNote", "Cancel")}</div>`;
  container.replaceChildren(form);
  form.querySelector("textarea").focus();
  byId("cancelNote").onclick = () => done(false);
  form.onsubmit = (e) => {
    e.preventDefault();
    const errors = read("errors", []);
    const entry = {
      created: Date.now(),
      reviews: [],
      ...note,
      ...Object.fromEntries(new FormData(form)),
      category: byId("category").value,
      status: byId("status").value,
      recurring: form.elements.recurring.checked,
    };
    if (!entry.Mistake.trim() || !entry.Correction.trim())
      return alert("Enter the mistake and correction.");
    if (note.created)
      errors[errors.findIndex((x) => x.created === note.created)] = entry;
    else errors.push(entry);
    save("errors", errors);
    done(true);
  };
}
function notebook(root) {
  root.innerHTML = `${studyTitle("Error notebook", "list-checks", "IELTS Speaking")}<p>Say the correction before revealing it. Recurring mistakes come first.</p><div class="row">${action("addNote", "Add mistake", true)}<label>Search <input id="lookup" type="search"></label>${field("Category", "filterCategory", ["All categories", ...categories])}${field("Status", "filterStatus", ["All states", ...statuses])}</div><div id="editor"></div><div id="notesList"></div>`;
  const edit = (note) =>
    errorForm(byId("editor"), note, () => {
      byId("editor").replaceChildren();
      list();
    });
  byId("addNote").onclick = () => edit({});
  function list() {
    const entries = read("errors", []);
    const priority = (n) => (n.status === "Resolved" ? 2 : n.recurring ? 0 : 1);
    const filtered = entries
      .filter(
        (n) =>
          (!byId("filterCategory").selectedIndex ||
            n.category === byId("filterCategory").value) &&
          (!byId("filterStatus").selectedIndex ||
            n.status === byId("filterStatus").value) &&
          noteFields.some((k) =>
            n[k]
              .toLowerCase()
              .includes(byId("lookup").value.trim().toLowerCase()),
          ),
      )
      .sort(
        (a, b) =>
          priority(a) - priority(b) ||
          (a.reviews.at(-1) || 0) - (b.reviews.at(-1) || 0),
      );
    const output = byId("notesList");
    output.innerHTML = filtered.length ? "" : "<p>No mistakes here yet.</p>";
    filtered.forEach((n) => {
      const section = document.createElement("section");
      section.className = "sheet";
      section.innerHTML = `<small>${n.category} · ${n.status} · ${new Date(n.created).toLocaleDateString()}${n.recurring ? " · Recurring" : ""}</small><p>${html(n[noteFields[4]])}</p><h2>${html(n.Mistake)}</h2><details><summary>Reveal correction</summary><h3>${html(n.Correction)}</h3><p>${html(n.Explanation)}</p><p>${html(n.Example)}</p><div class="row"><button>Reviewed</button><button>Resolved</button></div></details><div class="row"><button>Edit</button><button>Delete</button></div>`;
      const [review, resolve, change, remove] =
        section.querySelectorAll("button");
      review.onclick = resolve.onclick = (e) => {
        n.reviews.push(Date.now());
        n.status = e.target === resolve ? "Resolved" : "Reviewing";
        save("errors", entries);
        list();
      };
      change.onclick = () => edit(n);
      remove.onclick = () => {
        if (confirm("Delete this mistake?")) {
          save(
            "errors",
            entries.filter((x) => x !== n),
          );
          byId("editor").replaceChildren();
          list();
        }
      };
      output.append(section);
    });
  }
  root.querySelectorAll("input,select").forEach((el) => (el.oninput = list));
  list();
}
function logActivity(key, entry) {
  const rows = read(key, []);
  rows.push({ at: Date.now(), ...entry });
  save(key, rows);
}
const dayKey = (at = Date.now()) => new Date(at).toLocaleDateString("sv-SE");
const targets = [
  "Topics studied",
  "Expressions reviewed",
  "Questions answered",
  "Mistakes reviewed",
  "Active minutes",
];
const defaults = [1, 10, 5, 3, 45];
function dashboard(progress) {
  const daily = byId("daily");
  const today = dayKey(),
    isToday = (at) => dayKey(at) === today;
  const plan = read("plan", defaults),
    activity = read("activity", {}),
    day = activity[today] || {};
  const errors = read("errors", []),
    attempts = read("attempts", []),
    sessions = read("sessions", []);
  const states = Object.values(wordStates()),
    reviews = states.flatMap((w) => w.history);
  const longTurns = p2.today(isToday);
  const counts = [
    (day.studied?.length || 0) + longTurns.topics,
    states.filter((w) => w.history.some((r) => isToday(r.at))).length,
    new Set(attempts.filter((a) => isToday(a.at)).map((a) => a.question)).size +
      longTurns.cards,
    errors.filter((e) => e.reviews.some(isToday)).length,
    Math.floor((day.seconds || 0) / 60),
  ];
  const links = ["#part1", "#review", "#studio", "#errors", "#progress"];
  const total = (key) =>
    new Set(Object.values(activity).flatMap((d) => d[key] || [])).size;
  daily.innerHTML = `<section class="sheet"><div class="row"><h2>Today’s study plan</h2><button id="editPlan">Edit targets</button></div>
 <div class="plan">${targets.map((t, i) => `<a href="${links[i]}"><span>${t}</span><strong>${counts[i]} / ${plan[i]}</strong><progress max="${plan[i]}" value="${counts[i]}" aria-label="${t}"></progress></a>`).join("")}</div>
 <form hidden class="row">${targets.map((t, i) => `<label>${t}<input type="number" required min="1" max="999" value="${plan[i]}"></label>`).join("")}<button>Save targets</button></form>
 <div class="row"><a href="#review">${states.filter((w) => w.due <= Date.now()).length} words due</a><a href="#errors">${errors.filter((n) => n.status !== "Resolved").length} open mistakes</a><a href="#studio">Practise speaking →</a></div>
 <p>Tick a lesson activity to count a topic. Mark answers in the studio to count questions.</p></section>
 <details class="sheet" ${progress ? "open" : ""}><summary>Overall progress · ${sessions.length} speaking sessions</summary>
 <p>${total("viewed")} topics viewed · ${total("studied")} studied · ${new Set(attempts.filter((a) => a.independent).map((a) => a.topic)).size} practised independently</p>
 <p>${levels.map((l) => states.filter((w) => w.level === l).length + " " + l).join(" · ")} · ${reviews.length} reviews</p>
 <p>${attempts.length} answers · ${errors.reduce((n, e) => n + e.reviews.length, 0)} mistake reviews · ${errors.filter((e) => e.status === "Resolved").length} resolved</p>
 ${sessions
   .slice(-10)
   .reverse()
   .map(
     (s) =>
       `<details><summary>${html(s.mode)} · ${new Date(s.at).toLocaleString()} · ${s.answered}/${s.total}</summary>${s.reflection.map((v, i) => (v ? "<p>" + criteria[i] + "<br>" + html(v) + "</p>" : "")).join("")}</details>`,
   )
   .join("")}</details>`;
  daily.insertAdjacentHTML("beforeend", p2.summary());
  const form = daily.querySelector("form");
  byId("editPlan").onclick = () => (form.hidden = !form.hidden);
  form.onsubmit = (e) => {
    e.preventDefault();
    save(
      "plan",
      [...form.querySelectorAll("input")].map((el) => +el.value),
    );
    dashboard(progress);
  };
}
let lastInteraction = 0;
function interacted() {
  lastInteraction = Date.now();
}
function watchActivity(doc) {
  for (const event of ["pointerdown", "keydown", "scroll", "input"])
    doc.addEventListener(event, interacted, true);
}
watchActivity(document);
function track(key, id) {
  const days = read("activity", {}),
    day = (days[dayKey()] ??= { seconds: 0, viewed: [], studied: [] });
  if (key === "seconds") day.seconds += 15;
  else if (topics.includes(find(id)) && !day[key].includes(id))
    day[key].push(id);
  else return;
  save("activity", days);
}
setInterval(() => {
  if (
    !document.hidden &&
    Date.now() - lastInteraction < 60000 &&
    (byId("reader").hidden === false || !workspace.hidden)
  )
    track("seconds");
}, 15000);
