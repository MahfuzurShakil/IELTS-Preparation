// Keep blobs separate from text backups. Wait for transaction completion before reporting a save.
function audioStore(operation) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("fluentpath-audio", 2);
    request.onupgradeneeded = (event) => {
      const store =
        event.oldVersion === 0
          ? request.result.createObjectStore("takes", {
              keyPath: "id",
              autoIncrement: true,
            })
          : request.transaction.objectStore("takes");
      store.createIndex("question", "question");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("takes", "readwrite");
        const result = operation(tx.objectStore("takes"));
        tx.oncomplete = () => resolve(result.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}
function clockText(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function recordingPanel(root, getQuestion, getAttempt = () => undefined) {
  root.innerHTML = `<div class="row">${action("record", "Record")}${action("hold", "Pause recording")}${action("stop", "Stop recording")}<span id="elapsed"></span></div><p role="status"></p><details><summary>Listen & compare</summary><label><input type="checkbox" id="allAudio"> All recordings</label><div id="takes"></div></details>`;
  const status = root.querySelector("p"),
    list = byId("takes"),
    record = byId("record"),
    pause = byId("hold"),
    stop = byId("stop"),
    all = byId("allAudio");
  const urls = [];
  let recorder,
    stream,
    tick,
    started,
    total = 0,
    pending = false,
    disposed = false,
    generation = 0,
    capture = 0;
  function clear() {
    urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
    list.replaceChildren();
  }
  function playback(take) {
    const url = URL.createObjectURL(take.blob);
    urls.push(url);
    const div = document.createElement("div");
    const ext = take.blob.type.includes("mp4")
      ? "m4a"
      : take.blob.type.includes("ogg")
        ? "ogg"
        : "webm";
    div.innerHTML = `<p>${html(take.question)} · ${new Date(take.at).toLocaleString()} · ${clockText(take.seconds)}</p><div class="row"><audio preload="none" controls src="${url}"></audio><a href="${url}" download="FluentPath-${take.at}.${ext}">Download</a><button>Delete</button></div>`;
    div.querySelector("button").onclick = async () => {
      if (!confirm("Delete this recording?")) return;
      try {
        if (take.id) await audioStore((s) => s.delete(take.id));
        div.remove();
        URL.revokeObjectURL(url);
      } catch {
        status.textContent = "Could not delete this recording.";
      }
    };
    list.append(div);
  }
  async function refresh() {
    const current = ++generation;
    clear();
    try {
      const question = getQuestion();
      if (!question && !all.checked) return;
      const takes = await audioStore((s) =>
        all.checked ? s.getAll() : s.index("question").getAll(question),
      );
      if (disposed || current !== generation) return;
      takes
        .reverse()
        .filter((t) => all.checked || t.question === getQuestion())
        .forEach(playback);
      if (!list.children.length) list.textContent = "No recordings yet.";
    } catch {
      status.textContent =
        "Audio storage unavailable. Download each take before moving on.";
    }
  }
  all.onchange = refresh;
  function controls() {
    const live = recorder && recorder.state !== "inactive";
    pause.hidden = stop.hidden = !live;
    pause.disabled = typeof recorder?.pause !== "function";
    record.disabled = !!live || pending;
    pause.textContent =
      recorder?.state === "paused" ? "Resume recording" : "Pause recording";
    byId("elapsed").textContent = live
      ? (started ? "Recording " : "Paused ") +
        clockText((total + (started ? performance.now() - started : 0)) / 1000)
      : "";
  }
  function release() {
    clearInterval(tick);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  function finish() {
    capture++;
    if (recorder?.state === "recording" || recorder?.state === "paused") {
      pending = true;
      if (started) total += performance.now() - started;
      started = 0;
      try {
        recorder.stop();
      } catch {
        pending = false;
        status.textContent = "Recording interrupted.";
      }
    }
    release();
    if (!disposed) controls();
  }
  record.onclick = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      status.textContent =
        "Recording needs a supported browser and HTTPS or localhost.";
      return;
    }
    pending = true;
    controls();
    status.textContent = "Waiting for microphone…";
    const attemptId = getAttempt(),
      question = getQuestion(),
      requestGeneration = capture;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (
        disposed ||
        requestGeneration !== capture ||
        question !== getQuestion()
      ) {
        release();
        pending = false;
        if (!disposed) {
          status.textContent = "Recording cancelled.";
          controls();
        }
        return;
      }
      const chunks = [];
      recorder = new MediaRecorder(stream);
      const at = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => {
        release();
        status.textContent = "Recording interrupted. Check your microphone.";
      };
      recorder.onstop = async () => {
        release();
        const blob = new Blob(chunks, {
          type: recorder.mimeType || chunks[0]?.type || "audio/webm",
        });
        const take = {
          attemptId,
          question,
          at,
          blob,
          seconds: (total + (started ? performance.now() - started : 0)) / 1000,
        };
        try {
          if (!blob.size) {
            status.textContent = "No audio captured. Try again.";
            return;
          }
          await audioStore((s) => s.add(take));
          if (!disposed) {
            status.textContent = "Saved on this device.";
            await refresh();
          }
        } catch {
          if (!disposed) {
            status.textContent = "Save failed. Download now before leaving.";
            playback(take);
          }
        } finally {
          pending = false;
          if (!disposed) {
            record.textContent = "Record again";
            root.querySelector("details").open = true;
            controls();
          }
        }
      };
      recorder.start();
      total = 0;
      started = performance.now();
      pending = false;
      status.textContent = "";
      controls();
      tick = setInterval(controls, 250);
    } catch (error) {
      release();
      pending = false;
      if (!disposed) {
        controls();
        status.textContent =
          error.name === "NotAllowedError"
            ? "Microphone access denied. Allow access to record."
            : "Could not start recording. Check the microphone and browser settings.";
      }
    }
  };
  pause.onclick = () => {
    try {
      if (recorder.state === "paused") {
        recorder.resume();
        started = performance.now();
      } else {
        recorder.pause();
        total += performance.now() - started;
        started = 0;
      }
      controls();
    } catch {
      finish();
    }
  };
  stop.onclick = finish;
  window.addEventListener("pagehide", finish);
  controls();
  refresh();
  return {
    finish,
    refresh,
    destroy() {
      disposed = true;
      finish();
      generation++;
      clear();
      window.removeEventListener("pagehide", finish);
    },
  };
}
