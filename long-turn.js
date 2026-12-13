function longTurn(root, card, criteria, lesson, variant) {
  const {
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
  } = p2;
  const id = card.id,
    initial = data(),
    seen = !!initial.seen[id];
  update((d) => (d.seen[id] = Date.now()));
  const fixed = mock(card),
    blind = unseen(card) || /DIAG|BASE|-IND-|^P2-U-/.test(id);
  const ladder = variant === "ladder",
    rounds = [30, 60, 90, 120];
  const goals = [
    "Subject + background + one detail",
    "Add a reason and a concrete example",
    "Add a second detail and its impact",
    "Connect the points and add relevant reflection",
  ];
  let round = 0,
    exam = false,
    phase,
    remaining,
    total,
    deadline,
    tick,
    attempt,
    prep,
    startedSpeaking,
    disposed = false;
  const selected = fixed
    ? "Exam"
    : blind || variant === "independent" || id.endsWith("C05")
      ? "Independent"
      : id.endsWith("C04")
        ? "Semi-guided"
        : "Guided";
  const durations = [30, 45, 60, 75, 90, 120];
  const settings = initial.settings;
  const config = speakingParts.part2;
  document.title = "Long turn · " + id + " · FluentPath";
  root.innerHTML =
    '<div class="row" id="turnSetup">' +
    field(
      "Mode",
      "turnMode",
      fixed ? ["Exam"] : blind ? ["Independent", "Exam"] : modes,
      selected,
    ) +
    '<details id="trainingOptions"><summary>Timing</summary><div class="row">' +
    field(
      "Preparation",
      "prepSeconds",
      durations,
      +settings.prep || config.preparationSeconds,
    ) +
    field(
      "Speaking",
      "talkSeconds",
      durations,
      ladder ? 30 : +settings.talk || config.speakingSeconds,
    ) +
    '<label><input id="autoTalk" type="checkbox" ' +
    (settings.auto === false ? "" : "checked") +
    "> Auto-start speaking</label></div></details></div>" +
    '<section class="sheet turn"><small>' +
    id +
    " · IELTS-style practice" +
    (unseen(card) ? (seen ? " · Revision" : " · First reveal") : "") +
    "</small>" +
    cue(card) +
    '<div id="turnHelp"></div><label id="keywordLabel">Your keywords<textarea rows="2" id="turnNotes" placeholder="Short chunks, not a script"></textarea></label><div class="row" id="stageBar"><strong role="status" id="turnStage"></strong><output class="clock" id="countdown"></output></div><div class="row" id="turnButtons"></div><div id="turnAudio"></div></section><div id="turnReview"></div><div class="row" id="moreTurn">' +
    btn("marks", "Review later", id, initial.marks.includes(id)) +
    link(card.section, "Return to lesson") +
    (unseen(card) ? link("unseen", "Unseen practice") : "") +
    "</div>";
  const mode = byId("turnMode"),
    notes = byId("turnNotes"),
    help = byId("turnHelp"),
    review = byId("turnReview"),
    buttons = byId("turnButtons"),
    auto = byId("autoTalk"),
    studyTime = byId("prepSeconds"),
    talkTime = byId("talkSeconds");
  const audio = recordingPanel(
    byId("turnAudio"),
    () => id + " · " + card.title,
    () => attempt,
  );
  const drafts = "draft/" + id;
  notes.value = initial.notes[drafts] || "";
  notes.oninput = () => update((d) => (d.notes[drafts] = notes.value));
  function support() {
    help.replaceChildren();
    if (exam) return;
    if (ladder) help.innerHTML = "<p>" + goals[round] + "</p>";
    if (mode.value === "Independent") return;
    const source = lesson?.blocks || [];
    const table = source.find(
      (b) => b.header && /Step|Prompt|Stage|Time/.test(b.header[0]),
    );
    const hints = card.hints.filter(
      (x) => !x.startsWith("**Practice") && !x.startsWith("**Reveal only"),
    );
    const limited =
      hints.find((x) => /directions|notes|Hints/i.test(x)) ||
      hints[0] ||
      table?.rows[0]?.at(-1);
    if (mode.value === "Semi-guided") {
      if (limited) help.innerHTML = fold("Thinking hint", inline(limited));
      return;
    }
    const guidance =
      hints.map((h) => "<p>" + inline(h) + "</p>").join("") +
      (table && !lesson.topic
        ? table.rows
            .map((row) => "<p>" + inline(row.join(" · ")) + "</p>")
            .join("")
        : "");
    const vocab =
      source
        .filter((b) => b.word)
        .map((b) => b.heading)
        .join(" · ") ||
      source
        .find((b) => b.header?.[0] === "Expression")
        ?.rows.map((r) => r[0])
        .join(" · ");
    const framework = lesson?.name.match(/IBDR|STARR|DFER|PMBI/)?.[0];
    help.innerHTML = fold(
      "Thinking directions",
      (framework ? "<strong>" + framework + "</strong>" : "") +
        guidance +
        (vocab ? "<p>" + inline(vocab) + "</p>" : ""),
    );
    if (initial.stories.length) {
      help.insertAdjacentHTML(
        "beforeend",
        '<label>Optional story<select id="storyHint"><option value="">Choose a relevant story</option>' +
          initial.stories
            .map(
              (s) =>
                '<option value="' +
                html(s.id) +
                '">' +
                html(s.title) +
                "</option>",
            )
            .join("") +
          '</select></label><p id="storyChunks"></p>',
      );
      byId("storyHint").onchange = (e) =>
        (byId("storyChunks").textContent =
          initial.stories.find((s) => s.id === e.target.value)?.fields
            .keywords || "");
    }
  }
  function stop() {
    clearInterval(tick);
    tick = null;
  }
  function showTime() {
    byId("countdown").textContent = clockText(Math.ceil(remaining / 1000));
  }
  function controls() {
    byId("turnStage").textContent =
      (exam ? "Exam · " : "") +
      phase +
      (tick ? "" : remaining === total ? " · ready" : " · paused");
    buttons.innerHTML =
      (!exam
        ? action(
            "runTurn",
            tick ? "Pause" : remaining === total ? "Start" : "Resume",
            true,
          ) + action("resetTurn", "Reset")
        : "") +
      (phase === "Prepare" && !exam
        ? action("skipTurn", "Skip to speaking")
        : "") +
      (phase === "Speak" && startedSpeaking
        ? action("endTurn", "Finish speaking", true)
        : "") +
      (!exam && phase === "Prepare"
        ? action("clearNotes", "Clear keywords")
        : "");
    if (!exam) {
      byId("runTurn").onclick = () => {
        if (tick) {
          sync();
          if (!tick || phase === "Review") return;
          stop();
          controls();
        } else run();
      };
      byId("resetTurn").onclick = () => {
        audio.finish();
        stage(phase, false);
      };
      if (phase === "Prepare") {
        byId("skipTurn").onclick = () => {
          if (tick) remaining = Math.max(0, deadline - Date.now());
          advance(false);
        };
        byId("clearNotes").onclick = () => {
          notes.value = "";
          notes.oninput();
        };
      }
    }
    if (byId("endTurn"))
      byId("endTurn").onclick = () => {
        if (tick) remaining = Math.max(0, deadline - Date.now());
        finish();
      };
  }
  function sync() {
    if (!tick || disposed) return;
    remaining = Math.max(0, deadline - Date.now());
    showTime();
    if (!remaining) {
      if (phase === "Prepare") advance(true);
      else finish();
    }
  }
  function stage(name, start, at = Date.now()) {
    stop();
    phase = name;
    startedSpeaking = false;
    total = remaining =
      1000 *
      (name === "Prepare"
        ? exam
          ? 60
          : +studyTime.value
        : exam
          ? 120
          : +talkTime.value);
    showTime();
    if (start) run(at);
    else controls();
  }
  function run(at = Date.now()) {
    stop();
    if (phase === "Speak") startedSpeaking = true;
    deadline = at + remaining;
    tick = setInterval(sync, 150);
    controls();
    sync();
  }
  function advance(completed) {
    const at = completed ? deadline : Date.now();
    prep = (total - remaining) / 1000;
    if (completed) update((s) => (s.prepared[attempt] = Date.now()));
    stage("Speak", exam || auto.checked, at);
  }
  function setup() {
    exam = mode.value === "Exam";
    attempt = uid();
    prep = 0;
    byId("trainingOptions").hidden = exam;
    mode.disabled = exam;
    byId("turnSetup").hidden = exam;
    if (exam) {
      focusReading(true);
      root.querySelectorAll("audio").forEach((el) => el.pause());
      window.scrollTo(0, 0);
    }
    byId("turnAudio").classList.toggle("noPlayback", exam);
    byId("moreTurn").hidden = exam;
    review.replaceChildren();
    notes.readOnly = false;
    support();
    stage("Prepare", exam);
  }
  function finish() {
    if (phase !== "Speak" || !startedSpeaking) return;
    const spoken = (total - remaining) / 1000;
    stop();
    phase = "Review";
    audio.finish();
    if (exam) focusReading(false);
    byId("turnAudio").classList.remove("noPlayback");
    byId("moreTurn").hidden = false;
    byId("turnSetup").hidden = true;
    byId("turnStage").textContent = "Review · spoken";
    byId("countdown").textContent = clockText(spoken);
    buttons.replaceChildren();
    notes.readOnly = true;
    const entry = {
      id: attempt,
      card: id,
      mode: mode.value,
      at: Date.now(),
      notes: notes.value,
      prep,
      spoken,
      review: {},
    };
    update((s) => {
      s.attempts.push(entry);
      delete s.notes[drafts];
    });
    const previous = data().attempts.filter(
      (a) => a.card === id && a.id !== attempt,
    );
    const questions = card.follow.length
      ? "<h2>Follow-up</h2>" +
        card.follow.map((q) => "<p>" + html(q) + "</p>").join("")
      : "";
    const scales = [
      "",
      "Needs practice",
      "Developing",
      "Consistent in this attempt",
    ];
    review.innerHTML =
      '<section class="sheet">' +
      questions +
      "<h2>Speaking self-assessment</h2><p>Listen, identify a weakness and rephrase. These observations are not a band score.</p>" +
      criteria
        .map(
          ([area, prompt, drill]) =>
            "<details><summary>" +
            html(area) +
            "</summary><p>" +
            inline(prompt) +
            '</p><label>Self-review<select data-review="' +
            area +
            '">' +
            options(scales) +
            '</select></label><label>Evidence<textarea data-review="' +
            area +
            ' evidence"></textarea></label><p>' +
            inline(drill) +
            "</p></details>",
        )
        .join("") +
      "<h3>Learning checks · separate from IELTS criteria</h3>" +
      (card.diagnostic || []).map((x) => "<p>" + inline(x) + "</p>").join("") +
      [
        "Relevance and idea development",
        "Organisation and preparation",
        "Hesitation and repetition",
        "Independence",
        "Correction",
        "Next goal",
      ]
        .map(
          (label) =>
            "<label>" +
            label +
            '<textarea data-review="' +
            label +
            '"></textarea></label>',
        )
        .join("") +
      '<div class="row">' +
      btn("error", "Log mistake", id) +
      action("retryTurn", "Rephrase & retry", true) +
      link(card.section, "Review lesson") +
      '</div><div id="mistakeBox"></div>' +
      (ladder && round < 3
        ? "<p>Next · " +
          goals[round + 1] +
          "</p>" +
          action("nextRound", "Next · " + rounds[round + 1] + " seconds")
        : "") +
      (previous.length
        ? "<h3>Compare earlier attempts</h3>" +
          previous.reverse().map(past).join("")
        : "") +
      "</section>";
    review.oninput = (e) => {
      const k = e.target.dataset.review;
      if (k)
        update(
          (s) =>
            (s.attempts.find((a) => a.id === attempt).review[k] =
              e.target.value),
        );
    };
    function retry() {
      if (exam) notes.value = "";
      notes.oninput();
      byId("turnSetup").hidden = false;
      setup();
      root.scrollIntoView();
    }
    byId("retryTurn").onclick = retry;
    if (byId("nextRound"))
      byId("nextRound").onclick = () => {
        talkTime.value = rounds[++round];
        retry();
      };
    review.scrollIntoView({ block: "start" });
  }
  mode.onchange = () => {
    audio.finish();
    setup();
  };
  for (const el of [auto, studyTime, talkTime])
    el.onchange = () => {
      update(
        (s) =>
          (s.settings = {
            prep: studyTime.value,
            talk: talkTime.value,
            auto: auto.checked,
          }),
      );
      if (
        el !== auto &&
        ((phase === "Prepare" && el === studyTime) ||
          (phase === "Speak" && el === talkTime))
      )
        stage(phase, false);
    };
  document.addEventListener("visibilitychange", sync);
  disposeStudy = () => {
    disposed = true;
    stop();
    audio.destroy();
    document.removeEventListener("visibilitychange", sync);
  };
  setup();
}
