import { useState } from "react";
import { useApp } from "./context";
import {
  backup,
  defaults,
  empty,
  origin,
  platforms,
  type Prefs,
} from "./model";
import { extension } from "./preferences";
import { restore } from "./db";
import { categories } from "./analytics";
import { periods, progress } from "./budgets";
import { download, csv } from "./util";
import { Button } from "./components/ui/button";
export function Access() {
  const { prefs: p, save, demo, toggle } = useApp();
  const [warning, set] = useState("");
  return (
    <section>
      <h2>Choose where to track</h2>
      <p>
        TokenWise reads visible chat messages and your draft on sites you
        enable, including existing messages when you open a conversation.
        Counts, fingerprints and usage patterns stay in this browser. Raw
        messages are off by default.
      </p>
      <p>
        Estimates exclude hidden context and billing details. Pause anytime or
        delete local data in Settings.
      </p>
      <div className="row">
        {platforms.map((site) => {
          const on = p.enabled.includes(site);
          return (
            <button
              disabled={demo}
              key={site}
              className={on ? "active" : ""}
              onClick={async () => {
                if (!extension) {
                  set(
                    "Load the unpacked extension in Chrome to enable tracking.",
                  );
                  return;
                }
                try {
                  const origins = [origin(site)];
                  if (!on && !(await chrome.permissions.request({ origins }))) {
                    set("Site access declined.");
                    return;
                  }
                  await save({
                    enabled: on
                      ? p.enabled.filter((x) => x !== site)
                      : [...p.enabled, site],
                  });
                  if (on) await chrome.permissions.remove({ origins });
                  set("");
                } catch (e) {
                  set(String(e));
                }
              }}
            >
              {on ? "Disable" : "Enable"} {site}
            </button>
          );
        })}
      </div>
      {warning && <p role="alert">{warning}</p>}
      <div className="row">
        <Button
          disabled={demo || !p.enabled.length}
          onClick={() => save({ paused: !p.paused })}
        >
          {p.paused ? "Resume" : "Pause"} tracking
        </Button>
        <button onClick={toggle}>{demo ? "Exit demo" : "Explore demo"}</button>
      </div>
    </section>
  );
}
export function Settings() {
  const { prefs: p, data, save, write, demo } = useApp();
  return (
    <>
      <Access />
      <section>
        <h2>Preferences</h2>
        <div className="row">
          <label>
            Theme
            <select
              value={p.theme}
              onChange={(e) =>
                save({ theme: e.target.value as Prefs["theme"] })
              }
            >
              {["System", "Light", "Dark"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Widget
            <select
              value={p.position}
              onChange={(e) =>
                save({ position: e.target.value as Prefs["position"] })
              }
            >
              {["Left", "Right", "Hidden"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Delete after
            <select
              value={p.days}
              onChange={(e) => {
                if (
                  confirm("Apply retention now? Older records will be deleted.")
                )
                  void save({ days: +e.target.value });
              }}
            >
              {[7, 30, 90, 365, 0].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " days" : "Never"}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          <input
            type="checkbox"
            checked={p.retain}
            onChange={(e) => {
              if (
                confirm(
                  e.target.checked
                    ? "Keep future messages as plain text locally for handoff?"
                    : "Erase retained text?",
                )
              )
                void save({ retain: e.target.checked });
            }}
          />{" "}
          Store raw messages for context handoff (unencrypted)
        </label>
        <h3>Similarity threshold · {p.threshold}</h3>
        <input
          aria-label="Similarity"
          type="range"
          min=".5"
          max="1"
          step=".01"
          value={p.threshold}
          onChange={(e) => save({ threshold: +e.target.value })}
        />
        <h3>Heuristic score weights</h3>
        <div className="row">
          {categories.map((x, i) => (
            <label key={x}>
              {x}
              <input
                type="number"
                min="0"
                value={p.weights[i]}
                onChange={(e) =>
                  save({
                    weights: p.weights.map((v, j) =>
                      i === j ? Math.max(0, +e.target.value) : v,
                    ),
                  })
                }
              />
            </label>
          ))}
        </div>
      </section>
      <section>
        <h2>API-equivalent pricing</h2>
        <p>
          Enter rates per million tokens. Match the model label in Usage
          Analytics. Subscription fees are independent of these estimates.
        </p>
        <button
          onClick={() =>
            write("prices", {
              id: "ChatGPTGPT-4o",
              site: "ChatGPT",
              model: "GPT-4o",
              input: 2.5,
              output: 10,
              currency: "USD",
              date: "2026-12-18",
            })
          }
        >
          Use OpenAI GPT-4o rates · USD 2.50 in / 10 out
        </button>
        <div className="row">
          <label>
            Display currency
            <select
              value={p.currency}
              onChange={(e) =>
                save({ currency: e.target.value as Prefs["currency"] })
              }
            >
              <option>USD</option>
              <option>INR</option>
            </select>
          </label>
          <label>
            INR per USD (0 disables conversion)
            <input
              type="number"
              value={p.rate}
              onChange={(e) => save({ rate: Math.max(0, +e.target.value) })}
            />
          </label>
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              site = f.get("site") as (typeof platforms)[number],
              model = String(f.get("model")).trim();
            void write("prices", {
              id: site + model,
              site,
              model,
              input: Number(f.get("input")),
              output: Number(f.get("output")),
              date: String(f.get("date")),
              currency: p.currency,
            });
          }}
        >
          <select aria-label="Provider" name="site">
            {platforms.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <input name="model" required placeholder="Model" />
          {["input", "output"].map((x) => (
            <input
              key={x}
              name={x}
              placeholder={x}
              type="number"
              required
              step="any"
              min="0"
            />
          ))}
          <input type="date" name="date" required aria-label="Rate date" />
          <Button>Save price</Button>
        </form>
        {data.prices.map((r) => (
          <p key={r.id}>
            {r.site} · {r.model} · {r.input} / {r.output} {r.currency} ·{" "}
            {r.date}{" "}
            <button onClick={() => write("prices", r, true)}>Remove</button>
          </p>
        ))}
      </section>
      {!demo && (
        <section>
          <h2>Local data</h2>
          <p>
            JSON includes any retained text and task names. CSV contains message
            metrics only. Preferences and permissions stay on this device.
          </p>
          <div className="row">
            <button
              onClick={() => download(JSON.stringify(data), "tokenwise.json")}
            >
              Export JSON
            </button>
            <button onClick={() => download(csv(data), "tokenwise.csv")}>
              Export CSV
            </button>
            <label>
              Restore JSON
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  try {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const parsed = backup.parse(JSON.parse(await file.text()));
                    if (!p.retain) parsed.messages.forEach((m) => delete m.raw);
                    if (confirm("Replace all analytics with this backup?"))
                      await restore(parsed);
                  } catch (err) {
                    alert("Import failed. " + String(err).slice(0, 200));
                  }
                }}
              />
            </label>
            <button
              className="danger"
              onClick={async () => {
                if (
                  confirm(
                    "Stop tracking and delete all TokenWise records and preferences?",
                  )
                ) {
                  await save(defaults);
                  await restore(empty());
                  if (extension) {
                    await chrome.action.setBadgeText({ text: "" });
                    await chrome.action.setTitle({ title: "TokenWise" });
                    const optional =
                      chrome.runtime.getManifest().optional_host_permissions ||
                      [];
                    const origins = p.enabled
                      .map(origin)
                      .filter((url) => optional.includes(url));
                    if (origins.length)
                      await chrome.permissions.remove({ origins });
                  }
                }
              }}
            >
              Delete all data
            </button>
          </div>
        </section>
      )}
    </>
  );
}
export function Budgets() {
  const { data, prefs, write } = useApp();
  return (
    <>
      <p>
        Local calendar periods, weeks starting Monday. Site limits reset daily.
        Alerts appear on the extension badge and never block sending.
      </p>
      <div className="pair">
        {periods.map((id) => {
          const b = data.budgets.find((x) => x.id === id),
            { used } = progress(id, data, prefs);
          return (
            <section key={id}>
              <h2>
                {id}
                {id === "Monthly cost" ? " · " + prefs.currency : ""}
              </h2>
              <p>
                {used === null ? "Pricing unavailable" : +used.toFixed(4)} /{" "}
                {b?.limit ?? "No limit"}
              </p>
              {b && <progress value={used ?? 0} max={b.limit} />}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void write("budgets", {
                    id,
                    limit: Number(f.get("limit")),
                    alerts: f.getAll("alerts").map(Number),
                    sent: b?.sent || [],
                  });
                }}
              >
                <div className="row">
                  <input
                    type="number"
                    name="limit"
                    aria-label={id + " limit"}
                    min=".000001"
                    required
                    step="any"
                    defaultValue={b?.limit}
                    placeholder="Limit"
                  />
                  <Button>Save</Button>
                  {b && (
                    <button
                      type="button"
                      onClick={() => write("budgets", b, true)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="row">
                  Alerts{" "}
                  {[50, 75, 90, 100].map((a) => (
                    <label key={a}>
                      <input
                        type="checkbox"
                        name="alerts"
                        value={a}
                        defaultChecked={b?.alerts.includes(a)}
                      />
                      {a}%
                    </label>
                  ))}
                </div>
              </form>
            </section>
          );
        })}
      </div>
    </>
  );
}
