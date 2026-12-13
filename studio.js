function shuffled(items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function interview(bank) {
  const work = bank.intro;
  const additional = shuffled(topics.slice(1)).slice(0, 2);
  const rows = [
    ...work.slice(0, 2),
    {
      q: "May I see your identification, please? (Simulate only.)",
      topic: "intro",
    },
    ...work.slice(2, 4),
    ...shuffled(work.slice(4)).slice(0, 1),
  ];
  for (const topic of additional) {
    const group = bank[topic.id].filter((x) => !x.unseen);
    rows.push(group[0], ...shuffled(group.slice(1)).slice(0, 2));
  }
  return rows.filter((row, i) => rows.findIndex((x) => x.q === row.q) === i);
}
const criteria = [
  "Fluency and coherence — Where did you hesitate or lose the thread?",
  "Lexical resource — Which repeated words could you replace?",
  "Grammatical range and accuracy — Which sentence would you correct?",
  "Pronunciation — Which sounds or stressed words need another take?",
];
function studio(questions, mock, initialTopic = "intro") {
  const bank = Object.fromEntries(
    Object.entries(questions).map(([id, list]) => [
      id,
      list.map((r) => ({ ...r, topic: id })),
    ]),
  );
  const modes = ["Guided", "Semi-guided", "Independent", "Exam"];
  const revision = "Marked for revision";
  workspace.innerHTML = `${studyTitle(mock ? "Part 1 mock interview" : "Speaking studio", "mic", "Speaking Part 1")}
 <div class="row" id="setup">${field("Mode", "mode", modes, mock ? "Exam" : "Guided")}${field("Topic", "group", [...topics.map((t) => t.title), revision], find(initialTopic)?.title)}${field("Seconds", "duration", [15, 20, 30, 45, 60, 90, 120], 30)}</div>
 <section class="sheet"><div id="prompt"></div><div id="timing" class="row"><output class="clock"></output>${action("timer", "Start timer")}${action("resetTimer", "Reset")}</div>
 <div id="audioPanel"></div><div id="controls" class="row"></div></section><div id="reflection"></div>`;
  const mode = byId("mode"),
    group = byId("group"),
    duration = byId("duration"),
    timer = byId("timer"),
    prompt = byId("prompt"),
    controls = byId("controls"),
    reflection = byId("reflection");
  const metadata = read("keywords", {});
  let hintsUsed = false,
    exam,
    rows = [],
    index,
    attempted,
    started,
    interval,
    remaining,
    end,
    complete = false,
    audio,
    sessionName;
  function pause() {
    if (interval) {
      remaining = Math.max(0, end - Date.now());
      clearInterval(interval);
      interval = null;
    }
    timer.textContent = remaining > 0 ? "Resume timer" : "Restart timer";
  }
  function draw() {
    if (interval) remaining = Math.max(0, end - Date.now());
    workspace.querySelector("output").textContent = clockText(
      Math.ceil(remaining / 1000),
    );
    if (remaining === 0) pause();
  }
  function reset() {
    pause();
    remaining =
      (exam ? speakingParts.part1.sessionSeconds : +duration.value) * 1000;
    timer.textContent = "Start timer";
    draw();
  }
  timer.onclick = () => {
    if (interval) {
      pause();
      draw();
      return;
    }
    if (!remaining) reset();
    end = Date.now() + remaining;
    interval = setInterval(draw, 200);
    timer.textContent = "Pause timer";
  };
  byId("resetTimer").onclick = reset;
  duration.onchange = reset;
  function setup() {
    audio?.destroy();
    exam = mode.value === "Exam";
    group.parentElement.hidden = duration.parentElement.hidden = exam;
    const id = topics[group.selectedIndex]?.id;
    rows = exam
      ? interview(bank)
      : id
        ? bank[id].filter((r) => mode.value === "Independent" || !r.unseen)
        : Object.values(bank)
            .flat()
            .filter((r) => metadata[r.q]?.marked);
    index = 0;
    attempted = new Set();
    started = Date.now();
    complete = false;
    sessionName = "Mock interview · " + new Date(started).toISOString();
    reset();
    byId("audioPanel").hidden = byId("timing").hidden = !rows.length;
    audio = recordingPanel(byId("audioPanel"), () =>
      exam ? sessionName : rows[index]?.q,
    );
    renderQuestion();
  }
  function renderQuestion() {
    hintsUsed = false;
    controls.replaceChildren();
    reflection.replaceChildren();
    if (!rows.length) {
      prompt.textContent = "Mark questions in a topic to practise them here.";
      return;
    }
    const row = rows[index],
      note = (metadata[row.q] ??= { keywords: "", marked: false });
    const guided = mode.value === "Guided",
      independent = mode.value === "Independent";
    const hints =
      row.hint || "Choose one idea and support it with a personal detail.";
    prompt.innerHTML = `<small>${index + 1} / ${rows.length} · ${html(find(row.topic).title)}${exam ? " · Aim for 4–5 minutes in total" : ""}</small>
  ${exam && !index ? "<p>Good morning. I’m your examiner. Let’s talk about you. Use fictional identification details.</p>" : ""}
  <h2 tabindex="-1">${html(row.q)}</h2>`;
    if (!exam) {
      prompt.insertAdjacentHTML(
        "beforeend",
        guided
          ? `<p class="hint">${html(row.intent)} · ${html(hints)}</p>`
          : independent
            ? `<details><summary>Reveal hints</summary><p>${html(hints)}</p></details>`
            : `<p class="hint">${html(row.semi || "Think of one personal detail.")}</p>`,
      );
      if (guided && row.patterns?.length)
        prompt.insertAdjacentHTML(
          "beforeend",
          "<details><summary>Sentence patterns</summary><p>" +
            html(row.patterns.join(" · ")) +
            "</p></details>",
        );
      prompt.insertAdjacentHTML(
        "beforeend",
        `<details ${independent ? "" : "open"}><summary>Personal keywords</summary><textarea aria-label="Personal keywords" placeholder="Ideas, not a script">${html(note.keywords)}</textarea></details>`,
      );
      prompt.querySelectorAll("details").forEach(
        (d) =>
          (d.ontoggle = () => {
            if (d.open) hintsUsed = true;
          }),
      );
      prompt.querySelector("textarea").oninput = (e) => {
        note.keywords = e.target.value;
        save("keywords", metadata);
      };
    }
    controls.innerHTML =
      action("previous", "Previous") +
      action(
        "spoken",
        attempted.has(index) ? "Answered ✓" : "Mark answered",
        true,
      ) +
      action("advance", index === rows.length - 1 ? "Finish" : "Next") +
      (exam
        ? ""
        : action("retry", "Retry") +
          action("rephrase", "Rephrase") +
          action("mark", "Review later") +
          action("mistake", "Log mistake") +
          action("finish", "End session"));
    byId("previous").disabled = !index;
    byId("previous").onclick = () => move(-1);
    byId("advance").onclick = () =>
      index === rows.length - 1 ? finish() : move(1);
    byId("spoken").disabled = attempted.has(index);
    byId("spoken").onclick = (e) => {
      attempted.add(index);
      e.target.disabled = true;
      e.target.textContent = "Answered ✓";
      const independentAttempt =
        exam ||
        (independent && !hintsUsed && !prompt.querySelector("details[open]"));
      logActivity("attempts", {
        topic: row.topic,
        question: row.q,
        independent: independentAttempt,
      });
    };
    if (exam) return;
    byId("finish").onclick = finish;
    byId("retry").onclick = byId("rephrase").onclick = (e) => {
      audio.finish();
      reset();
      reflection.textContent =
        e.target.id === "retry"
          ? "Try again. Listen to both takes before moving on."
          : "Keep the idea and change the sentence structure. Record a second take to compare.";
    };
    byId("mark").setAttribute("aria-pressed", note.marked);
    byId("mark").onclick = (e) => {
      note.marked = !note.marked;
      e.target.setAttribute("aria-pressed", note.marked);
      save("keywords", metadata);
    };
    byId("mistake").onclick = () =>
      errorForm(
        reflection,
        { "Topic or question": row.q },
        (saved) =>
          (reflection.textContent = saved
            ? "Saved to your error notebook."
            : ""),
      );
  }
  function move(step) {
    if (!exam) {
      audio.finish();
      reset();
    }
    index += step;
    if (!exam) audio.refresh();
    renderQuestion();
    prompt.querySelector("h2").focus({ preventScroll: true });
    prompt.scrollIntoView({ block: "start" });
  }
  function finish() {
    if (complete) return;
    complete = true;
    pause();
    audio.finish();
    window.scrollTo(0, 0);
    byId("timing").hidden = byId("setup").hidden = true;
    prompt.innerHTML = `<h2>Session summary</h2><p>${attempted.size} of ${rows.length} questions marked answered · ${clockText((Date.now() - started) / 1000)} elapsed</p>`;
    controls.innerHTML = action("restart", "New session", true);
    const summary = {
      mode: mode.value,
      answered: attempted.size,
      total: rows.length,
      at: Date.now(),
      reflection: ["", "", "", ""],
    };
    if (attempted.size) logActivity("sessions", summary);
    reflection.innerHTML =
      "<h2>Self-assessment</h2>" +
      criteria.map((c) => `<label>${c}<textarea></textarea></label>`).join("") +
      "<p>Reflections are saved locally for sessions with marked answers.</p>";
    reflection.querySelectorAll("textarea").forEach(
      (el, i) =>
        (el.oninput = () => {
          const sessions = read("sessions", []),
            session = sessions.find((s) => s.at === summary.at);
          if (session) {
            session.reflection[i] = el.value;
            save("sessions", sessions);
          }
        }),
    );
    byId("restart").onclick = () => {
      byId("setup").hidden = false;
      setup();
    };
  }
  group.onchange = mode.onchange = setup;
  disposeStudy = () => {
    pause();
    audio?.destroy();
  };
  setup();
}
