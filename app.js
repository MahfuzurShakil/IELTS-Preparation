const $ = (selector) => document.querySelector(selector);
const icon = (name) =>
  `<svg aria-hidden="true"><use href="/assets/icons.svg#${name}"/></svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
const names =
  "layers list-checks messages-square briefcase-business building-2 house headphones clock-3 users-round cooking-pot plane car laptop dumbbell shopping-bag cloud-sun gift graduation-cap baby camera target shuffle".split(
    " ",
  );
const guides = speakingParts.part1.lessons.slice(0, 3),
  topics = catalog.slice(3, -1),
  groups = [topics, guides, catalog.slice(-1)];
const find = (id) => catalog.find((item) => item.id === id);
const roadmap = {
  id: "overview",
  file: "workbook",
  title: "Overview & roadmap",
};
const lesson = (id) => (id === roadmap.id ? roadmap : find(id));
let tab = 0,
  page,
  frame;
try {
  window.notebookStorage = window.localStorage;
  localStorage.setItem("storage-test", "1");
  localStorage.removeItem("storage-test");
} catch {
  const cache = new Map();
  window.notebookStorage = {
    getItem: (key) => cache.get(key),
    setItem: (key, value) => cache.set(key, value),
    removeItem: (key) => cache.delete(key),
  };
  alert("Storage unavailable. Export your progress before leaving this page.");
}
const legacyKeys = [
  ...new Set([...catalog.map((i) => i.key), "saved", "last"]),
];
const keys = [
  ...legacyKeys,
  "part2",
  ...catalog.map((i) => "section-" + i.id),
  "size",
  "spacing",
  "dark",
  "sepia",
  "recent",
  "words",
  "errors",
  "keywords",
  "activity",
  "plan",
  "attempts",
  "sessions",
];
const wordIds = new Set(
  catalog.flatMap((i) => i.checks.filter(isWordKey).map((k) => i.id + "/" + k)),
);
part2Keys.words.forEach((id) => wordIds.add(id));
const baseStorage = notebookStorage;
protectStorage(baseStorage);
function read(key, fallback) {
  try {
    return JSON.parse(notebookStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    notebookStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    alert("Could not save. Export your progress and check device storage.");
    throw error;
  }
}
function preferences() {
  const dark = read("dark", false);
  const sepia = read("sepia", false) && !dark;
  document.body.classList.toggle("sepia", sepia);
  $("#palette").selectedIndex = dark ? 2 : sepia ? 1 : 0;
  $("#spacing").selectedIndex = read("spacing", 0);
  document.body.classList.toggle("dark", dark);
  $("#theme").innerHTML = icon(dark ? "sun" : "moon");
  const size = read("size", 0);
  document.body.style.setProperty("--p2-size", [1, 1.13, 1.25][size] + "rem");
  document.body.style.setProperty(
    "--p2-leading",
    [1.8, 1.55, 2.1][read("spacing", 0)],
  );
  Array.from($("#sizes").children).forEach((b, i) =>
    b.setAttribute("aria-pressed", size === i),
  );
  document.querySelectorAll("#reader iframe").forEach((reader) => {
    const root = reader.contentDocument?.documentElement;
    if (!root) return;
    root.classList.toggle("dark", dark);
    root.classList.toggle("sepia", sepia);
    root.style.setProperty("--leading", [1.8, 1.55, 2.1][read("spacing", 0)]);
    root.style.setProperty("--scale", [1, 1.13, 1.25][size]);
  });
}
$("#theme").onclick = () => {
  save("sepia", false);
  save("dark", !read("dark", false));
  preferences();
};
$("#settings").onclick = () => $("dialog").showModal();
$("#close").onclick = () => $("dialog").close();
Array.from($("#sizes").children).forEach(
  (b, i) =>
    (b.onclick = () => {
      save("size", i);
      preferences();
    }),
);
function count(item) {
  const state = read(item.key, {});
  const checks = state.checks ?? state;
  return item.checks.filter((key) => checks[key]).length;
}
function render() {
  const saved = read("saved", []);
  let items = groups[tab];
  if (page === "saved")
    items = catalog.filter((item) => saved.includes(item.id));
  if (page === "progress") items = catalog.filter((item) => count(item) > 0);
  const query = $(".bar input").value.trim().toLowerCase();
  items = items.filter((item) => item.title.toLowerCase().includes(query));
  $("#cards").replaceChildren();
  for (const item of items) {
    const index = catalog.indexOf(item),
      done = count(item),
      total = item.checks.length;
    const number = String(topics.indexOf(item) + 1).padStart(2, "0");
    const category = topics.includes(item)
      ? "Topic " + number
      : guides.includes(item)
        ? "Guide 0" + (index + 1)
        : "Practice";
    const card = document.createElement("article");
    card.innerHTML = `<a href="#${item.id}"><div class="category"><span class="tone${(index + 3) % 6}">${icon(names[index])}</span>${category}</div><h2>${item.title}</h2><div class="meter"><progress value="${done}" max="${total}"></progress>${done} / ${total}</div></a>
<button aria-label="Bookmark ${item.title}" aria-pressed="${saved.includes(item.id)}">${icon("bookmark")}</button>`;
    card.querySelector("button").onclick = () => {
      save(
        "saved",
        saved.includes(item.id)
          ? saved.filter((id) => id !== item.id)
          : [...saved, item.id],
      );
      render();
    };
    $("#cards").append(card);
  }
  if (!items.length)
    $("#cards").textContent = query
      ? "No matches. Try another search."
      : page === "saved"
        ? "Tap the bookmark on a topic or guide to save it here."
        : "Check off an activity in a lesson to see your progress here.";
}
function select(index, query = "") {
  tab = index;
  Array.from($("#tabs").children).forEach((button, i) =>
    button.setAttribute("aria-pressed", i === tab),
  );
  $(".bar input").placeholder =
    page === "part1"
      ? ["Search topics...", "Search guides...", "Search practice..."][tab]
      : "Search...";
  $(".bar input").value = query;
  render();
}
Array.from($("#tabs").children).forEach(
  (b, i) => (b.onclick = () => select(i)),
);
$(".bar input").oninput = render;
function setupSections(doc, item) {
  const sidebar = doc.querySelector(".sidebar");
  const nav = sidebar.querySelector("nav");
  const buttons = Array.from(nav.querySelectorAll("button"));
  const picker = doc.createElement("select");
  picker.className = "section-picker";
  picker.setAttribute("aria-label", "Lesson section");
  if (item.id === "intro") {
    nav.className = "intro-sections";
    doc.querySelector(".main").prepend(nav);
    const topicNav = doc.createElement("nav");
    topicNav.setAttribute("aria-label", "Speaking Part 1 topics");
    sidebar.prepend(topicNav);
    picker.setAttribute("aria-label", "Choose topic");
    [roadmap, ...topics, ...groups[2]].forEach((entry, index) => {
      const button = doc.createElement("button");
      button.textContent = topics.includes(entry)
        ? String(index).padStart(2, "0") + " · " + entry.title
        : entry.title;
      button.dataset.nav = entry.id;
      if (entry === item) button.setAttribute("aria-current", "page");
      button.onclick = () => (location.hash = entry.id);
      topicNav.append(button);
      picker.add(new Option(button.textContent, entry.id));
    });
    picker.value = item.id;
    picker.onchange = () => (location.hash = picker.value);
    const progress = doc.createElement("div");
    progress.className = "mobile-progress";
    sidebar.prepend(progress);
    const counter = doc.querySelector("#progressText");
    const syncProgress = () => {
      progress.textContent = counter.textContent + " activities completed";
    };
    new MutationObserver(syncProgress).observe(counter, { childList: true });
    syncProgress();
  } else {
    buttons.forEach((button, i) =>
      picker.add(new Option(button.firstChild.textContent, i)),
    );
    picker.onchange = () => buttons[picker.selectedIndex].click();
  }
  const toggle = doc.createElement("button");
  toggle.className = "tool-toggle";
  toggle.textContent = "Tools";
  toggle.setAttribute("aria-expanded", "false");
  toggle.onclick = () =>
    toggle.setAttribute(
      "aria-expanded",
      toggle.getAttribute("aria-expanded") !== "true",
    );
  sidebar.prepend(picker, toggle);
  const key = "section-" + item.id;
  const sync = () => {
    const index = buttons.findIndex(
      (button) => button.getAttribute("aria-current") === "page",
    );
    if (index >= 0) {
      if (item.id !== "intro") picker.selectedIndex = index;
      save(key, index);
    }
  };
  const observer = new MutationObserver(sync);
  observer.observe(nav, {
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-current"],
  });
  buttons[read(key, 0)]?.click();
  sync();
}
function createLessonMenu(doc, picker, buttons) {
  const trigger = doc.createElement("button");
  trigger.className = "lesson-picker";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.innerHTML = "<span></span>" + icon("chevron-down");
  picker.after(trigger);
  picker.hidden = true;

  const menu = doc.createElement("dialog");
  menu.className = "lesson-menu";
  menu.setAttribute("aria-labelledby", "menu-title");
  const title =
    picker.getAttribute("aria-label") === "Lesson section"
      ? "Choose a section"
      : "Choose a topic";
  menu.innerHTML = `<header><strong id="menu-title">${title}</strong>
    <button aria-label="Close">${icon("x")}</button></header><div></div>`;
  doc.body.append(menu);
  menu.querySelector("button").onclick = () => menu.close();
  menu.onclick = (event) => {
    if (event.target === menu) menu.close();
  };
  const list = menu.querySelector("div");
  const options = buttons.map((button, index) => {
    const option = doc.createElement("button");
    option.append(
      button.querySelector("svg").cloneNode(true),
      picker.options[index].text,
    );
    option.onclick = () => {
      menu.close();
      button.click();
    };
    list.append(option);
    return option;
  });
  trigger.onclick = () => {
    menu.showModal();
    const active = options[picker.selectedIndex];
    active.focus({ preventScroll: true });
    active.scrollIntoView({ block: "center" });
  };
  return (index) => {
    const label = picker.options[index].text;
    trigger.querySelector("span").textContent = label;
    trigger.setAttribute("aria-label", title + ", " + label);
    options.forEach((option, i) =>
      option.setAttribute("aria-current", i === index ? "page" : "false"),
    );
  };
}
function enhanceNavigation(doc, item) {
  const buttons = Array.from(doc.querySelectorAll(".sidebar nav button"));
  const workbook = item.file === "workbook";
  const picker = doc.querySelector("#mobile-topic, .section-picker");
  const tools = doc.querySelector("#mobile-tools, .tool-toggle");
  tools.setAttribute("aria-label", "Lesson tools");
  tools.innerHTML = icon("settings-2");
  buttons.forEach((button, index) => {
    const topic = find(button.dataset.nav);
    const symbol = topic
      ? names[catalog.indexOf(topic)]
      : ["book-open", "mic", "messages-square", "list-checks", "target"][
          index
        ] || "layers";
    button.insertAdjacentHTML("afterbegin", icon(symbol));
  });
  const arrows = [-1, 1].map((step) => {
    const arrow = doc.createElement("button");
    arrow.className = "step";
    arrow.innerHTML = icon(step === 1 ? "arrow-right" : "arrow-left");
    arrow.setAttribute(
      "aria-label",
      (step === 1 ? "Next" : "Previous") +
        (workbook || item.id === "intro" ? " topic" : " section"),
    );
    arrow.onclick = () => buttons[picker.selectedIndex + step]?.click();
    return arrow;
  });
  picker.before(arrows[0]);
  picker.after(arrows[1]);
  const updateMenu = createLessonMenu(doc, picker, buttons);
  const update = () => {
    const current = buttons.findIndex(
      (b) => b.getAttribute("aria-current") === "page",
    );
    arrows[0].disabled = current <= 0;
    arrows[1].disabled = current === buttons.length - 1;
    const active = buttons[current];
    if (!active) return;
    updateMenu(current);
    if (workbook && frame?.contentDocument === doc)
      remember(active.dataset.nav);
    const sidebar = doc.querySelector(".sidebar");
    if (
      sidebar.clientHeight &&
      active.offsetTop + active.offsetHeight >
        sidebar.scrollTop + sidebar.clientHeight
    )
      sidebar.scrollTop = active.offsetTop - sidebar.clientHeight / 2;
    if (active.offsetTop < sidebar.scrollTop)
      sidebar.scrollTop = active.offsetTop;
  };
  new MutationObserver(update).observe(doc.querySelector(".sidebar nav"), {
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-current"],
  });
  update();
}
function openLesson(item) {
  // Keep the current lesson painted until the new document has its final layout.
  const next = document.createElement("iframe");
  next.className = "preparing";
  next.title = item.title;
  next.onload = async () => {
    if (!next.isConnected) return;
    preferences();
    const doc = next.contentDocument;
    if (item.file === "workbook") {
      next.contentWindow.show(item.id);
    } else setupSections(doc, item);
    enhanceNavigation(doc, item);
    next.contentWindow.scrollTo({ top: 0, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    if (!next.isConnected) return;
    await doc.fonts.ready;
    requestAnimationFrame(() => {
      if (!next.isConnected) return;
      if (frame !== next) frame?.remove();
      next.classList.remove("preparing");
      frame = next;
      watchReading(next, item);
    });
  };
  next.src = "lessons/" + item.file + ".html";
  $("#reader").append(next);
}
function remember(id) {
  save("last", id);
  history.replaceState(null, "", "#" + id);
  document.title = lesson(id).title + " · FluentPath";
}
let returnPosition = 0;
history.scrollRestoration = "manual";
function route() {
  const id = location.hash.slice(1),
    item = lesson(id);
  leaveStudy();
  byId("part2Saved").hidden = true;
  const returning = frame && (id || "library") === page;
  if (item && !frame) returnPosition = window.scrollY;
  window.scrollTo(0, 0);
  $("#reader .preparing")?.remove();
  if (!item) {
    frame?.remove();
    frame = null;
  }
  document.body.classList.toggle("reading", !!item);
  $("#reader").hidden = $("#course").hidden = !item;
  $("main").hidden = $("nav").hidden = !!item;
  preferences();
  document.title = (item?.title || "IELTS Practice") + " · FluentPath";
  if (item) {
    page ??= "part1";
    openLesson(item);
    return;
  }
  if (studyRoute(id)) {
    page = id;
    return;
  }
  page = ["saved", "progress", "part1"].includes(id) ? id : "library";
  const home = page === "library";
  const part = page === "part1";
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.classList.toggle("active", a.hash === "#" + (part ? "library" : page)),
    );
  $(".hero").hidden = !(home || part);
  $("#summary").hidden = home || part;
  $("#parts").hidden = !home;
  $(".bar").hidden = $("#cards").hidden = home;
  $("#tabs").hidden = !part;
  $(".hero h1").textContent = home ? "IELTS Speaking" : "Speaking Part 1";
  $(".label span").textContent = home ? "STUDY LIBRARY" : "IELTS SPEAKING";
  $(".hero p").hidden = home;
  if (page === "progress") {
    const done = catalog.reduce((sum, i) => sum + count(i), 0),
      total = catalog.reduce((sum, i) => sum + i.checks.length, 0);
    $("#summary").innerHTML =
      `<h1>Your progress</h1><p>${done} of ${total} activities completed on this browser</p><progress value="${done}" max="${total}"></progress>`;
  } else $("#summary").innerHTML = "<h1>Saved</h1>";
  const last = lesson(read("last", ""));
  $("#start").href = last ? "#" + last.id : home ? "#part1" : "#intro";
  $("#start").innerHTML =
    (last ? "Continue learning" : home ? "Explore Part 1" : "Start learning") +
    icon("arrow-right");
  $("#recent").hidden = !home;
  showResume(home, last);
  p2.home(home, page);
  if (home || page === "progress") dashboard(!home);
  if (home) return;
  if (part && !returning) tab = 0;
  select(tab, returning ? $(".bar input").value : "");
  if (returning) window.scrollTo(0, returnPosition);
}
window.onhashchange = route;
route();
$("#backup").onclick = () => {
  const saved = Object.fromEntries(
    keys.filter((k) => read(k, null) !== null).map((k) => [k, read(k, null)]),
  );
  saved.saved ??= [];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ format: backupFormat, saved })], {
      type: "application/json",
    }),
  );
  a.download = "FluentPath.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
const file = $("[type=file]");
$("#restore").onclick = () => file.click();
file.onchange = async () => {
  if (!file.files.length) return;
  try {
    const entries = backupEntries(JSON.parse(await file.files[0].text()));
    if (!confirm("Replace matching progress and notes with this backup?"))
      return;
    stopReading?.();
    restoreEntries(baseStorage, entries);
    location.reload();
  } catch {
    alert(
      "Could not restore this backup. Check the file and available storage.",
    );
  } finally {
    file.value = "";
  }
};
