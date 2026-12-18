import { adapter, readInput } from "./adapter";
import {
  platform,
  modes,
  type Platform,
  type Prefs,
  type Request,
} from "./model";
import { suggest, type Mode } from "./optimize";
import { preferences } from "./preferences";
import { diffWordsWithSpace } from "diff";
async function send<T>(request: Request): Promise<T> {
  const result = await chrome.runtime.sendMessage(request);
  if (result.error) throw Error(result.error);
  return result.value;
}
function mount(site: Platform, prefs: Prefs) {
  const api = adapter(site),
    root = document.createElement("div"),
    shadow = root.attachShadow({ mode: "closed" });
  document.body.append(root);
  shadow.innerHTML = `<style>
:host{all:initial;color-scheme:light dark;font:13px system-ui;position:fixed;z-index:2147483646;bottom:14px;${prefs.position === "Left" ? "left" : "right"}:14px}
section{background:Canvas;color:CanvasText;box-shadow:0 5px 25px #15102930;border:1px solid #8886;border-radius:13px;padding:8px;max-width:90vw}
article{width:min(490px,80vw);max-height:65vh;overflow:auto;padding:10px}
button,select{border:none;border-radius:7px;padding:7px;margin:2px;cursor:pointer}
b{color:light-dark(#6d28d9,#c4b5fd)}button.primary{background:#6d28d9;color:white}
textarea,pre{white-space:pre-wrap;overflow-wrap:anywhere;width:100%;max-height:130px;overflow:auto;box-sizing:border-box}textarea{height:95px}
del{background:#f435}ins{background:#0b75}
</style><section><article hidden><strong>Review prompt</strong> <select></select><pre></pre><textarea aria-label="Suggested prompt"></textarea><p></p><small></small><div><button class="primary">Apply</button><button>Copy</button><button>Dismiss</button></div></article>
<b>TokenWise</b> <span></span> <button id="open">Optimize</button><button id="undo" hidden>Undo</button><button id="hide" title="Hide until reload">×</button></section>`;
  const get = <T extends HTMLElement = HTMLElement>(css: string) =>
    shadow.querySelector<T>(css)!;
  const panel = get("article"),
    bar = get("span"),
    editor = get<HTMLTextAreaElement>("textarea"),
    select = get<HTMLSelectElement>("select"),
    apply = get<HTMLButtonElement>(".primary"),
    undo = get("#undo");
  modes.forEach((m) => select.add(new Option(m, m)));
  select.value = "Balanced";
  let timer = 0,
    version = 0,
    original = "",
    beforeEdit = "",
    last = "",
    opt = "",
    route = "",
    active = true,
    hidden = prefs.position === "Hidden",
    warning = "";
  let previous = new Map<string, string>();
  const value = () => {
    const e = api.input();
    return e ? readInput(e) : "";
  };
  function fail(e: unknown) {
    warning = String(e);
    bar.textContent = "Analysis unavailable";
    console.warn("TokenWise", e);
  }
  async function update() {
    const v = ++version,
      text = panel.hidden ? value() : original,
      mode = select.value as Mode;
    const result = suggest(text, mode),
      other = panel.hidden ? result.output : editor.value;
    const c = await send<{ tokens: number; optimized: number; method: string }>(
      { kind: "count", text, other, model: api.model() },
    );
    if (v !== version) return;
    const saved = Math.max(0, c.tokens - c.optimized);
    bar.textContent = "≈ " + c.tokens + " tokens · " + saved + " removable";
    bar.title = c.method;
    bar.setAttribute("aria-label", bar.textContent + " · " + c.method);
    get("small").textContent =
      c.method +
      " · " +
      c.tokens +
      " → " +
      c.optimized +
      " · " +
      Math.round((saved * 100) / (c.tokens || 1)) +
      "% reduction";
    get("p").textContent =
      (result.notes.join(" ") || "Already concise under these rules.") +
      " " +
      result.preview;
    apply.disabled = !other.trim() || other === original;
    if (!panel.hidden) {
      const pre = get("pre");
      pre.replaceChildren();
      for (const part of diffWordsWithSpace(text, other, {
        maxEditLength: 500,
      }) ?? [{ value: text, added: false, removed: false }]) {
        const node = document.createElement(
          part.added ? "ins" : part.removed ? "del" : "span",
        );
        node.textContent = part.value;
        pre.append(node);
      }
    }
  }
  function refresh() {
    clearTimeout(timer);
    timer = window.setTimeout(() => update().catch(fail), 220);
  }
  function open() {
    hidden = false;
    root.hidden = false;
    original = value();
    editor.value = suggest(original, select.value as Mode).output;
    panel.hidden = false;
    refresh();
  }
  get("#open").onclick = open;
  select.onchange = open;
  editor.oninput = refresh;
  get("#hide").onclick = () => {
    hidden = true;
    root.hidden = true;
  };
  get("article button:last-child").onclick = () => {
    panel.hidden = true;
    refresh();
  };
  get("article button:nth-child(2)").onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(editor.value);
      (e.target as HTMLElement).textContent = "Copied";
    } catch (err) {
      fail(err);
    }
  };
  apply.onclick = async () => {
    if (value() !== original) {
      bar.textContent = "Draft changed. Reopen to review.";
      return;
    }
    if (
      select.value === "Aggressive" &&
      !confirm(
        "This can change meaning. Have you reviewed the entire suggestion?",
      )
    )
      return;
    beforeEdit = original;
    last = editor.value;
    if (!api.replace(last)) {
      bar.textContent = "Check editor. Copy manually if needed.";
      return;
    }
    panel.hidden = true;
    undo.hidden = false;
    refresh();
    try {
      opt = await send<string>({
        kind: "apply",
        cid: api.cid(),
        model: api.model(),
        text: original,
        other: last,
        mode: select.value as Mode,
      });
    } catch (e) {
      fail(e);
    }
  };
  undo.onclick = async () => {
    if (value().trim() === last.trim() && api.replace(beforeEdit)) {
      undo.hidden = true;
      refresh();
      if (opt) await send({ kind: "undo", id: opt }).catch(fail);
    } else bar.textContent = "Draft changed. Undo unavailable.";
  };
  function position() {
    const el = api.input();
    if (!el || hidden) return;
    const box = el.getBoundingClientRect();
    const bottom = window.innerHeight - box.top + 10;
    root.style.bottom =
      (bottom > 0 && bottom < window.innerHeight * 0.55 ? bottom : 14) + "px";
  }
  window.addEventListener("resize", position);
  function scan() {
    if (!chrome.runtime.id) {
      stop();
      return;
    }
    const cid = api.cid();
    if (cid !== route) {
      route = cid;
      previous = new Map();
      panel.hidden = true;
      undo.hidden = true;
    }
    root.hidden = hidden || !api.input();
    position();
    if (!bar.textContent && !root.hidden) refresh();
    if (!cid) return;
    const seen = previous;
    for (const { node, key, role, pending } of api.messages()) {
      if (pending) continue;
      const text = node.innerText.trim();
      if (!text || seen.get(key) === text) continue;
      seen.set(key, text);
      send({ kind: "read", cid, key, role, text, model: api.model() })
        .then((ok) => {
          if (!ok && active) seen.delete(key);
        })
        .catch((e) => {
          seen.delete(key);
          fail(e);
        });
    }
  }
  const disconnect = api.observe(scan);
  function input(e: Event) {
    if (api.input()?.contains(e.target as Node)) {
      if (value() !== last) undo.hidden = true;
      refresh();
    }
  }
  document.addEventListener("input", input, true);
  function message(
    msg: { action: string },
    _sender: chrome.runtime.MessageSender,
    respond: (s: string) => void,
  ) {
    if (msg.action === "open" && api.input()) open();
    respond(
      warning
        ? "Analysis error"
        : api.input()
          ? "Ready"
          : "Editor not detected",
    );
  }
  chrome.runtime.onMessage.addListener(message);
  function stop() {
    window.removeEventListener("resize", position);
    active = false;
    clearTimeout(timer);
    disconnect();
    document.removeEventListener("input", input, true);
    chrome.runtime.onMessage.removeListener(message);
    root.remove();
    previous.clear();
  }
  scan();
  return stop;
}
const site = platform(location.href);
const state = globalThis as typeof globalThis & { tokenWise?: boolean };
if (site && !state.tokenWise) {
  state.tokenWise = true;
  let dispose: (() => void) | undefined;
  async function start() {
    dispose?.();
    const p = await preferences();
    if (site && p.enabled.includes(site) && !p.paused) dispose = mount(site, p);
  }
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.prefs) void start();
  });
  void start();
}
