import { db, expire, record } from "./db";
import { digest, extract, normalized } from "./features";
import { origin, platform, request, type Platform } from "./model";
import { preferences, save } from "./preferences";
import { count } from "./token";
import { checkAlerts } from "./budgets";
async function sync() {
  const prefs = await preferences();
  const scripts = await chrome.scripting.getRegisteredContentScripts();
  for (const p of ["ChatGPT", "Claude", "Gemini"] as Platform[]) {
    const id = "track-" + p,
      exists = scripts.some((s) => s.id === id);
    if (
      prefs.enabled.includes(p) &&
      (await chrome.permissions.contains({ origins: [origin(p)] }))
    ) {
      if (!exists) {
        await chrome.scripting.registerContentScripts([
          { id, matches: [origin(p)], js: ["content.js"] },
        ]);
        for (const tab of await chrome.tabs.query({ url: origin(p) }))
          if (tab.id)
            await chrome.scripting
              .executeScript({
                target: { tabId: tab.id },
                files: ["content.js"],
              })
              .catch(console.warn);
      }
    } else if (exists)
      await chrome.scripting.unregisterContentScripts({ ids: [id] });
  }
  await expire(prefs.days, prefs.retain);
  await checkAlerts();
}
let queue = Promise.resolve();
function schedule() {
  queue = queue.then(sync).catch(console.error);
}
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") void chrome.tabs.create({ url: "dashboard.html" });
  chrome.alarms.create("retention", { periodInMinutes: 720 });
  schedule();
});
chrome.runtime.onStartup.addListener(schedule);
chrome.alarms.onAlarm.addListener(schedule);
chrome.storage.onChanged.addListener((changes) => {
  if (changes.prefs || changes.budgetChange) schedule();
});
chrome.permissions.onRemoved.addListener(async ({ origins }) => {
  const p = await preferences();
  const enabled = p.enabled.filter((site) => !origins?.includes(origin(site)));
  if (enabled.length !== p.enabled.length) await save({ ...p, enabled });
  schedule();
});
async function handle(input: unknown, sender: chrome.runtime.MessageSender) {
  const site = platform(sender.url || "");
  if (
    sender.id !== chrome.runtime.id ||
    !sender.tab ||
    !site ||
    sender.frameId !== 0
  )
    throw Error("Unsupported source");
  const prefs = await preferences();
  if (
    prefs.paused ||
    !prefs.enabled.includes(site) ||
    !(await chrome.permissions.contains({ origins: [origin(site)] }))
  )
    throw Error("Tracking disabled");
  const r = request.parse(input);
  if (r.kind === "undo")
    return db.optimizations.update(r.id, { accepted: false });
  if (r.kind === "read") {
    if (!r.text.trim() || !r.cid) throw Error("Missing conversation");
    const m = await extract(site, r, prefs.retain);
    const current = await preferences();
    if (!current.enabled.includes(site) || current.paused) return false;
    if (!current.retain) delete m.raw;
    if (await record(m)) await checkAlerts();
    return true;
  }
  const estimate = count(r.text, r.model),
    optimized = count(r.other, r.model).tokens;
  if (r.kind === "count") return { ...estimate, optimized };
  const id = crypto.randomUUID();
  await db.optimizations.put({
    id,
    cid: r.cid ? await digest(site + "/" + r.cid) : site,
    at: Date.now(),
    hash: await normalized(r.other),
    original: estimate.tokens,
    optimized,
    mode: r.mode,
    accepted: true,
    submitted: "",
  });
  return id;
}
chrome.runtime.onMessage.addListener((input, sender, respond) => {
  handle(input, sender).then(
    (value) => respond({ value }),
    (err) => respond({ error: String(err) }),
  );
  return true;
});
