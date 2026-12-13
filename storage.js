const recordObject = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const stringValue = (x) => typeof x === "string";
const validTime = (x) => Number.isFinite(x) && x >= 0 && x < 8640000000000000;
const strings = (x) => Array.isArray(x) && x.every(stringValue);
const listOf = (x, test) =>
  Array.isArray(x) && x.every((row) => recordObject(row) && test(row));
const mapOf = (x, test) => recordObject(x) && Object.values(x).every(test);
const booleanValue = (x) => typeof x === "boolean";
function validEntry(key, value) {
  switch (key) {
    case "part2":
      return p2.valid(value);
    case "last":
      return !!lesson(value);
    case "saved":
      return strings(value) && value.every(find);
    case "dark":
    case "sepia":
      return booleanValue(value);
    case "size":
    case "spacing":
      return [0, 1, 2].includes(value);
    case "plan":
      return (
        Array.isArray(value) &&
        value.length === 5 &&
        value.every((n) => Number.isInteger(n) && n > 0 && n <= 999)
      );
    case "recent":
      return listOf(
        value,
        (r) =>
          lesson(r.id) &&
          stringValue(r.label) &&
          Number.isFinite(r.y) &&
          (r.section === undefined ||
            (Number.isInteger(r.section) &&
              r.section >= 0 &&
              Number.isFinite(r.offset))) &&
          validTime(r.date),
      );
    case "words":
      return (
        recordObject(value) &&
        Object.keys(value).every((k) => wordIds.has(k)) &&
        mapOf(
          value,
          (w) =>
            recordObject(w) &&
            levels.includes(w.level) &&
            (w.star === undefined || booleanValue(w.star)) &&
            (w.due === undefined || validTime(w.due)) &&
            listOf(
              w.history,
              (r) => validTime(r.at) && ratings.includes(r.rating),
            ),
        )
      );
    case "errors":
      return listOf(
        value,
        (n) =>
          noteFields.every((k) => stringValue(n[k])) &&
          validTime(n.created) &&
          categories.includes(n.category) &&
          statuses.includes(n.status) &&
          booleanValue(n.recurring) &&
          Array.isArray(n.reviews) &&
          n.reviews.every(validTime),
      );
    case "activity":
      return mapOf(
        value,
        (d) =>
          recordObject(d) &&
          strings(d.viewed) &&
          strings(d.studied) &&
          validTime(d.seconds),
      );
    case "keywords":
      return mapOf(
        value,
        (v) =>
          recordObject(v) && stringValue(v.keywords) && booleanValue(v.marked),
      );
    case "sessions":
      return listOf(
        value,
        (s) =>
          validTime(s.at) &&
          stringValue(s.mode) &&
          Number.isInteger(s.answered) &&
          Number.isInteger(s.total) &&
          strings(s.reflection) &&
          s.reflection.length === 4,
      );
    case "attempts":
      return listOf(
        value,
        (a) =>
          validTime(a.at) &&
          find(a.topic) &&
          stringValue(a.question) &&
          booleanValue(a.independent),
      );
  }
  if (key.startsWith("section-"))
    return Number.isInteger(value) && value >= 0 && value < 100;
  const item = catalog.find((i) => i.key === key);
  if (!item || !recordObject(value)) return false;
  if (
    ["workbook", "phrases"].includes(item.file) &&
    (!mapOf(value.checks, booleanValue) || !mapOf(value.notes, stringValue))
  )
    return false;
  return Object.entries(value).every(([k, v]) => {
    if (k === "checks") return mapOf(v, booleanValue);
    if (k === "notes" && item.id !== "intro") return mapOf(v, stringValue);
    if (k === "quiz")
      return mapOf(v, (x) => stringValue(x) || Number.isInteger(x));
    if (k === "last") return !!lesson(v);
    if (item.checks.includes(k)) return booleanValue(v);
    return stringValue(v) || booleanValue(v);
  });
}
const backupFormat = "fluentpath-v3";
function backupEntries({ format, saved }) {
  const legacy = format === "speaking-notebook-all-in-one-v1";
  if (
    (!legacy && format !== "fluentpath-v2" && format !== backupFormat) ||
    !recordObject(saved)
  )
    throw Error("Unsupported backup");
  const entries = Object.entries(saved);
  if (
    !entries.length ||
    !entries.every(
      ([k, v]) => (legacy ? legacyKeys : keys).includes(k) && validEntry(k, v),
    )
  )
    throw Error("Invalid learning data");
  return entries;
}
// Leave unreadable values intact in localStorage. Use a temporary overlay until a valid restore.
function protectStorage(storage) {
  const damaged = new Map();
  for (const key of keys) {
    try {
      const raw = storage.getItem(key);
      if (
        raw !== null &&
        raw !== undefined &&
        !validEntry(key, JSON.parse(raw))
      )
        throw Error();
    } catch {
      damaged.set(key, null);
    }
  }
  if (!damaged.size) return;
  alert(
    "Unreadable data preserved for " +
      [...damaged.keys()].join(", ") +
      ". Changes to those sections are temporary. Import a valid backup to recover.",
  );
  window.notebookStorage = {
    getItem: (k) => (damaged.has(k) ? damaged.get(k) : storage.getItem(k)),
    setItem: (k, v) =>
      damaged.has(k) ? damaged.set(k, v) : storage.setItem(k, v),
    removeItem: (k) =>
      damaged.has(k) ? damaged.set(k, null) : storage.removeItem(k),
  };
}
function restoreEntries(storage, entries) {
  const old = [];
  try {
    for (const [key, value] of entries) {
      const previous = storage.getItem(key);
      storage.setItem(key, JSON.stringify(value));
      old.push([key, previous]);
    }
  } catch (error) {
    for (const [key, value] of old.reverse())
      value == null ? storage.removeItem(key) : storage.setItem(key, value);
    throw error;
  }
}
