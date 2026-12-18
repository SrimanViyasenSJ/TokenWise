import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  MessagesSquare,
  Recycle,
  WandSparkles,
  Lightbulb,
  PiggyBank,
  Wallet,
  Settings as Gear,
  ShieldCheck,
  Pause,
  Play,
} from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { demo } from "./demo";
import { Context, useApp, type State } from "./context";
import { day, defaults, platform, type Data, type Prefs } from "./model";
import { db, snapshot, remove } from "./db";
import { extension, preferences, save } from "./preferences";
import { Dashboard, metrics } from "./Dashboard";
import { Settings, Budgets } from "./Settings";
import { Optimizer } from "./Optimizer";
import { detect, rank } from "./analytics";
import { fmt } from "./util";
import { Button } from "./components/ui/button";
const pages = {
  Overview: LayoutDashboard,
  "Usage Analytics": ChartNoAxesCombined,
  Conversations: MessagesSquare,
  "Token Waste": Recycle,
  "Prompt Optimizer": WandSparkles,
  Recommendations: Lightbulb,
  Savings: PiggyBank,
  Budgets: Wallet,
  Settings: Gear,
};
const popup = location.pathname.endsWith("popup.html");
function Logo() {
  return (
    <div className="logo">
      <img src="/48.png" width="30" alt="" />
      TokenWise
    </div>
  );
}
function Popup() {
  const { data, prefs: p, save, go } = useApp(),
    rows = data.messages.filter((m) => day(m.at) === day());
  const issues = detect(rows, p, data.feedback),
    { saved, value } = metrics(rows, issues, p.weights);
  const top = rank(issues, data.feedback)[0],
    budget = data.budgets.find((b) => b.id === "Daily");
  const [status, set] = useState("No supported tab"),
    [tab, pick] = useState<number>();
  useEffect(() => {
    if (extension)
      void chrome.tabs
        .query({ active: true, currentWindow: true })
        .then(async ([t]) => {
          const site = platform(t?.url || "");
          if (!site || !t.id) return;
          await chrome.action.setBadgeText({ text: "" });
          await chrome.action.setTitle({ title: "TokenWise" });
          try {
            const state = await chrome.tabs.sendMessage(t.id, {
              action: "status",
            });
            set(site + " · " + state);
            if (state === "Ready") pick(t.id);
          } catch {
            set(
              site +
                " · " +
                (p.paused ? "Paused" : "Reload tab or check access"),
            );
          }
        });
  }, [p.paused]);
  const used = rows.reduce((v, m) => v + m.tokens, 0);
  return (
    <main className="popup">
      <div className="between">
        <Logo />
        <button aria-label="Settings" onClick={() => go("Settings")}>
          <Gear size={16} />
        </button>
      </div>
      <p>
        {p.paused
          ? "Paused"
          : p.enabled.length
            ? "Tracking enabled"
            : "Tracking off"}{" "}
        · {status}
      </p>
      <section>
        <p>Today · estimated visible tokens</p>
        <h1>{fmt(used)}</h1>
        {budget ? (
          <>
            <progress value={used} max={budget.limit} />
            {fmt(budget.limit)} daily limit
          </>
        ) : (
          <p>No daily budget</p>
        )}
        <p>Efficiency · {value}</p>
        <p>Potential savings · {fmt(saved)}</p>
        {top && <strong>{top.list[0].action}</strong>}
      </section>
      <Button onClick={() => go("Overview")}>Open dashboard</Button>
      <div className="row">
        <button
          disabled={!tab || p.paused}
          onClick={() => {
            if (tab)
              void chrome.tabs
                .sendMessage(tab, { action: "open" })
                .then(() => window.close());
          }}
        >
          Optimize current prompt
        </button>
        <button
          disabled={!p.enabled.length}
          onClick={() => save({ paused: !p.paused })}
        >
          {p.paused ? <Play size={14} /> : <Pause size={14} />}
          {p.paused ? "Resume" : "Pause"}
        </button>
      </div>
    </main>
  );
}
function App() {
  const [real, load] = useState<Data>(),
    [sample, simulate] = useState<Data>(),
    [local, configure] = useState<Prefs>(),
    [mock, adjust] = useState(defaults),
    [error, report] = useState(""),
    [page, navigate] = useState(
      decodeURIComponent(location.hash.slice(1)) || "Overview",
    );
  useEffect(() => {
    const sub = liveQuery(snapshot).subscribe({
      next: load,
      error: (e) => report(String(e)),
    });
    const read = () =>
      preferences()
        .then(configure)
        .catch((e) => report(String(e)));
    const failure = (e: PromiseRejectionEvent) => report(String(e.reason));
    window.addEventListener("unhandledrejection", failure);
    void read();
    if (extension) chrome.storage.onChanged.addListener(read);
    return () => {
      sub.unsubscribe();
      window.removeEventListener("unhandledrejection", failure);
      if (extension) chrome.storage.onChanged.removeListener(read);
    };
  }, []);
  const data = sample || real,
    prefs = sample ? mock : local;
  if (!data || !prefs)
    return (
      <section className="animate-pulse">
        {error || "Loading local analytics…"}
      </section>
    );
  const state: State = {
    data,
    prefs,
    demo: !!sample,
    go: (name) => {
      if (popup && extension)
        void chrome.tabs.create({
          url: "dashboard.html#" + encodeURIComponent(name),
        });
      else {
        navigate(name);
        window.scrollTo(0, 0);
      }
    },
    toggle: () => {
      simulate(sample ? undefined : demo());
      adjust({ ...defaults, theme: prefs.theme });
      navigate("Overview");
    },
    save: async (patch) => {
      const next = { ...prefs, ...patch };
      if (sample) adjust(next);
      else {
        await save(next);
        configure(next);
      }
    },
    write: async (k, row, del) => {
      if (sample) {
        simulate(
          (prev) =>
            prev && {
              ...prev,
              [k]: [
                ...prev[k].filter((r) => r.id !== row.id),
                ...(del ? [] : [row]),
              ],
            },
        );
        return;
      }
      if (del) await db.table(k).delete(row.id);
      else await db.table(k).put(row);
      if (extension && k === "budgets")
        await chrome.storage.local.set({ budgetChange: Date.now() });
    },
    erase: async (ids) => {
      if (sample)
        simulate({
          ...sample,
          messages: sample.messages.filter((m) => !ids.includes(m.id)),
          optimizations: sample.optimizations.filter(
            (o) => !ids.includes(o.submitted),
          ),
          tasks: sample.tasks.filter(
            (t) => !t.ids.some((id) => ids.includes(id)),
          ),
        });
      else await remove(ids);
    },
  };
  return (
    <Context.Provider value={state}>
      <div data-theme={prefs.theme}>
        {error && (
          <div role="alert">
            {error}
            <button onClick={() => report("")}>Close</button>
          </div>
        )}
        {popup ? (
          <Popup />
        ) : (
          <div className="shell">
            <aside>
              <Logo />
              <nav>
                {Object.entries(pages).map(([name, Icon]) => (
                  <button
                    key={name}
                    className={page === name ? "active" : ""}
                    onClick={() => state.go(name)}
                  >
                    <Icon size={17} />
                    {name}
                  </button>
                ))}
              </nav>
              <footer>
                <button onClick={state.toggle}>
                  {sample ? "Exit demo" : "Explore demo"}
                </button>
                <p>
                  <ShieldCheck size={16} /> Stored locally
                </p>
              </footer>
            </aside>
            <main>
              {sample && (
                <div className="banner between">
                  Demo Data · Synthetic activity
                  <button onClick={state.toggle}>Exit demo</button>
                </div>
              )}
              <motion.div
                key={page + !!sample}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
              >
                {["Settings", "Budgets", "Prompt Optimizer"].includes(page) ? (
                  <>
                    <h1>{page}</h1>
                    {page === "Settings" ? (
                      <Settings />
                    ) : page === "Budgets" ? (
                      <Budgets />
                    ) : (
                      <Optimizer />
                    )}
                  </>
                ) : (
                  <Dashboard page={page} />
                )}
              </motion.div>
            </main>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
);
