// Goal Tracker · To-do widget for Scriptable
// Shows the to-dos you haven't finished yet, read from your app's sync.
// First time: run this script inside Scriptable and paste your sync key
// (Goal Tracker → Settings → App → "Copy key for widget").
// Then add a Scriptable widget to your home screen and pick this script.

const APP_URL = "https://labricakenlester04373.github.io/goal-tracker./";
const KEY = "goalTracker.syncKey";
const GIST = "goalTracker.gistId";
const DESC = "Goal Tracker sync";
const FILE = "goal-tracker.json";

const C = {
  bg1: new Color("#1f1c19"), bg2: new Color("#2a2520"),
  ink: new Color("#ece6da"), mute: new Color("#9a9283"),
  line: new Color("#ece6da", 0.35), flame: new Color("#6fb6ff"), warn: new Color("#e08a6a"),
};

const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "goal-tracker-todo-cache.json");

async function askKey(reset) {
  if (!reset && Keychain.contains(KEY)) return Keychain.get(KEY);
  if (config.runsInWidget) return null;
  const a = new Alert();
  a.title = "Goal Tracker sync key";
  a.message = "In Goal Tracker, open Settings → App and tap \"Copy key for widget\", then paste it here.";
  a.addSecureTextField("ghp_…", "");
  a.addAction("Save");
  a.addCancelAction("Cancel");
  if ((await a.presentAlert()) === -1) return null;
  const k = a.textFieldValue(0).trim();
  if (!k) return null;
  Keychain.set(KEY, k);
  if (Keychain.contains(GIST)) Keychain.remove(GIST);
  return k;
}

async function gh(path, key) {
  const r = new Request("https://api.github.com" + path + (path.includes("?") ? "&" : "?") + "t=" + Date.now());
  r.headers = { Authorization: "token " + key, Accept: "application/vnd.github+json" };
  const j = await r.loadJSON();
  const code = r.response && r.response.statusCode;
  if (code === 401 || code === 403) throw new Error("key");
  if (code && code >= 400) throw new Error("http " + code);
  return j;
}

async function findGist(key) {
  // Always pick the most recently updated Goal Tracker sync (there can be older copies).
  let best = null;
  for (let pg = 1; pg <= 3; pg++) {
    const list = await gh("/gists?per_page=100&page=" + pg, key);
    for (const g of list) {
      if (g.description === DESC && g.files && g.files[FILE] && (!best || g.updated_at > best.updated_at)) best = g;
    }
    if (list.length < 100) break;
  }
  if (!best) throw new Error("nogist");
  return best.id;
}

async function loadState(key) {
  const id = await findGist(key);
  const g = await gh("/gists/" + id, key);
  const f = g.files && g.files[FILE];
  if (!f) throw new Error("nogist");
  let text = f.content;
  if (f.truncated) text = await new Request(f.raw_url + "?t=" + Date.now()).loadString();
  const S = JSON.parse(text);
  S.__info = { id: id.slice(0, 6), updated: g.updated_at };
  return S;
}

function ymd(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function summarize(S) {
  const all = (S.todos || []).filter(t => !t.deleted);
  const open = all.filter(t => !t.done).sort((a, b) => (a.at || 0) - (b.at || 0));
  const today = ymd(new Date());
  const doneToday = all.filter(t => t.done && t.doneAt && ymd(new Date(t.doneAt)) === today).length;
  return { open: open.map(t => t.text), doneToday, at: Date.now(), info: S.__info, total: all.length };
}

async function getData() {
  let key = await askKey(false);
  if (!key) return { error: "key" };
  try {
    const d = summarize(await loadState(key));
    fm.writeString(cachePath, JSON.stringify(d));
    return d;
  } catch (e) {
    let cached = null;
    try { if (fm.fileExists(cachePath)) cached = JSON.parse(fm.readString(cachePath)); } catch (_) {}
    if (String(e.message) === "key" && !config.runsInWidget) {
      key = await askKey(true);
      if (key) return getData();
    }
    if (cached) { cached.stale = true; return cached; }
    return { error: String(e.message) === "key" ? "key" : String(e.message) === "nogist" ? "nogist" : "net" };
  }
}

function addLine(st, text, size, color, weight) {
  const t = st.addText(text);
  t.font = weight === "bold" ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = 1;
  return t;
}

function buildWidget(d) {
  const fam = config.widgetFamily || "large";
  const w = new ListWidget();
  w.url = APP_URL;
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);

  if (fam.startsWith("accessory")) {
    if (d.error) { addLine(w, "To do · open Scriptable", 12, Color.white()); return w; }
    const n = d.open.length;
    if (fam === "accessoryCircular") {
      const t = w.addText(String(n)); t.font = Font.boldSystemFont(22); t.centerAlignText();
      const s = w.addText("to do"); s.font = Font.systemFont(10); s.centerAlignText();
      return w;
    }
    addLine(w, n ? "To do · " + n + " left" : "To do · all clear", 13, Color.white(), "bold");
    d.open.slice(0, fam === "accessoryRectangular" ? 2 : 1).forEach(x => addLine(w, "○ " + x, 12, Color.white()));
    return w;
  }

  const g = new LinearGradient();
  g.colors = [C.bg1, C.bg2]; g.locations = [0, 1];
  w.backgroundGradient = g;
  const small = fam === "small";
  w.setPadding(small ? 14 : 16, small ? 14 : 18, small ? 12 : 16, small ? 14 : 18);

  const head = w.addStack(); head.centerAlignContent();
  const h = head.addText("TO DO");
  h.font = Font.semiboldSystemFont(small ? 11 : 12); h.textColor = C.mute;
  head.addSpacer();
  const fl = head.addText("🔥"); fl.font = Font.systemFont(small ? 12 : 13);
  w.addSpacer(small ? 6 : 8);

  if (d.error) {
    const msg = d.error === "key" ? "Open Scriptable and run this script once to add your sync key."
      : d.error === "nogist" ? "Couldn't find your Goal Tracker sync. Check the key in Scriptable."
      : "No connection yet. It will try again soon.";
    const t = w.addText(msg); t.font = Font.systemFont(13); t.textColor = C.ink;
    w.addSpacer();
    return w;
  }

  const max = small ? 4 : fam === "medium" ? 4 : fam === "extraLarge" ? 14 : 11;
  if (!d.open.length) {
    const t = w.addText("All clear ✓"); t.font = Font.semiboldSystemFont(small ? 16 : 18); t.textColor = C.ink;
    w.addSpacer(4);
    const s = w.addText(d.doneToday ? d.doneToday + " done today" : "Nothing on your list");
    s.font = Font.systemFont(12); s.textColor = C.mute;
  } else {
    d.open.slice(0, max).forEach((x, i) => {
      if (i) w.addSpacer(small ? 4 : 6);
      const r = w.addStack(); r.centerAlignContent(); r.spacing = small ? 6 : 8;
      const dot = r.addText("○"); dot.font = Font.systemFont(small ? 12 : 14); dot.textColor = C.line;
      const t = r.addText(x); t.font = Font.systemFont(small ? 13 : 15); t.textColor = C.ink; t.lineLimit = 1;
    });
  }

  w.addSpacer();
  const foot = w.addStack(); foot.centerAlignContent();
  const more = d.open.length - max;
  const left = foot.addText(
    !d.open.length ? "Updated" : (more > 0 ? "+" + more + " more · " : "") + (d.doneToday ? d.doneToday + " done today" : d.open.length + " left")
  );
  left.font = Font.systemFont(11); left.textColor = d.stale ? C.warn : C.mute;
  foot.addSpacer();
  const tm = foot.addDate(new Date(d.at)); tm.applyTimeStyle();
  tm.font = Font.systemFont(11); tm.textColor = C.mute;
  return w;
}

const data = await getData();
const widget = buildWidget(data);
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  if (data.info) console.log("Sync " + data.info.id + "… updated " + data.info.updated + " · " + data.open.length + " open of " + data.total + " to-dos");
  await widget.presentLarge();
}
Script.complete();
