import { lazy, Suspense, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Leaf,
  Gauge,
  MessagesSquare,
  CheckCheck,
  Wallet,
} from "lucide-react";
import { useApp } from "./context";
import { ago, day, group, platforms, sum, total, type Msg } from "./model";
import { categories, detect, rank, score, type Issue } from "./analytics";
import { cost } from "./budgets";
import { money, fmt } from "./util";
import { Tasks, Detail } from "./Tasks";
import { Access } from "./Settings";
const Charts = lazy(() => import("./charts"));
export function metrics(rows: Msg[], issues: Issue[], weights: number[]) {
  const s = score(rows, issues, weights);
  return {
    value: s ? s.value + "/100" : "Not enough data",
    saved: sum(issues, (i) => i.saved),
    s,
  };
}
function Insights({
  issues,
  full = false,
  waste = false,
}: {
  issues: Issue[];
  full?: boolean;
  waste?: boolean;
}) {
  const { data, write } = useApp(),
    list = rank(issues, data.feedback);
  return (
    <section>
      <h2>
        {waste ? "Potential inefficiencies" : "Personalized recommendations"}
      </h2>
      {!list.length && <p>No patterns detected in this period.</p>}
      {list
        .slice(0, full ? undefined : 3)
        .map(({ type, list, saved, confidence }, i) => (
          <article key={type}>
            <div className="between">
              <strong>{type}</strong>
              <b>≈ {fmt(saved)} tokens</b>
            </div>
            <p>
              #{i + 1} · {list.length} occurrences ·{" "}
              {Math.round(confidence * 100)}% confidence
            </p>
            <p>{list[0].action}</p>
            <details open={waste}>
              <summary>Inspect evidence</summary>
              {list.map((x) => (
                <div key={x.id} className="between">
                  <span>
                    {x.cid.slice(0, 8)} · {x.severity} · {x.evidence}
                  </span>
                  <button
                    onClick={() =>
                      write("feedback", { id: x.id, useful: false })
                    }
                  >
                    Intentional
                  </button>
                </div>
              ))}
            </details>
            <div className="row">
              <button
                onClick={() => write("feedback", { id: type, useful: true })}
              >
                {data.feedback.some((f) => f.id === type && f.useful)
                  ? "✓ Useful"
                  : "Mark useful"}
              </button>
              <button
                onClick={() => write("feedback", { id: type, useful: false })}
              >
                Dismiss
              </button>
            </div>
          </article>
        ))}
      {full && !!data.feedback.length && (
        <button
          onClick={() =>
            data.feedback.forEach((f) => void write("feedback", f, true))
          }
        >
          Reset feedback
        </button>
      )}
    </section>
  );
}
function Conversations({
  rows,
  issues,
  short = false,
}: {
  rows: Msg[];
  issues: Issue[];
  short?: boolean;
}) {
  const { prefs, erase } = useApp();
  const [q, search] = useState(""),
    [sort, order] = useState("Date"),
    [site, filter] = useState("All"),
    [min, lower] = useState(""),
    [max, upper] = useState(""),
    [floor, grade] = useState(""),
    [id, pick] = useState("");
  const list = group(rows, (m) => m.cid)
    .map(([cid, ms]) => {
      const m = ms.at(-1)!,
        x = metrics(
          ms,
          issues.filter((i) => i.cid === cid),
          prefs.weights,
        );
      return {
        cid,
        ms,
        site: m.site,
        Date: m.at,
        Tokens: total(ms),
        Input: total(ms, "user"),
        Output: total(ms, "assistant"),
        Messages: ms.length,
        Savings: x.saved,
        Score: x.s?.value ?? -1,
      };
    })
    .filter(
      (c) =>
        (site === "All" || site === c.site) &&
        (c.site + c.cid).toLowerCase().includes(q.toLowerCase()) &&
        c.Tokens >= +min &&
        (!max || c.Tokens <= +max) &&
        (!floor || c.Score >= +floor),
    )
    .sort(
      (a, b) =>
        Number(b[sort as keyof typeof b]) - Number(a[sort as keyof typeof a]),
    );
  const selected = list.find((c) => c.cid === id);
  if (selected)
    return (
      <>
        <button onClick={() => pick("")}>← All conversations</button>
        <Detail key={selected.ms.map((m) => m.id).join()} ms={selected.ms} />
      </>
    );
  return (
    <section>
      <h2>{short ? "Recent conversations" : "Conversations"}</h2>
      {!short && (
        <div className="row">
          <input
            type="search"
            placeholder="Search ID or platform"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Platform"
            value={site}
            onChange={(e) => filter(e.target.value)}
          >
            {["All", ...platforms].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Min tokens"
            onChange={(e) => lower(e.target.value)}
          />
          <input
            type="number"
            placeholder="Max tokens"
            onChange={(e) => upper(e.target.value)}
          />
          <input
            type="number"
            placeholder="Min score"
            onChange={(e) => grade(e.target.value)}
          />
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Conversation</th>
              {[
                "Date",
                "Messages",
                "Input",
                "Output",
                "Tokens",
                "Savings",
                "Score",
              ].map((k) => (
                <th key={k}>
                  <button onClick={() => order(k)}>
                    {k}
                    {sort === k ? " ↓" : ""}
                  </button>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {list.slice(0, short ? 5 : undefined).map((c) => (
              <tr key={c.cid}>
                <td>
                  <button onClick={() => pick(c.cid)}>
                    {c.site} · {c.cid.slice(0, 10)}
                  </button>
                </td>
                <td>{day(c.Date)}</td>
                <td>{c.Messages}</td>
                <td>{fmt(c.Input)}</td>
                <td>{fmt(c.Output)}</td>
                <td>{fmt(c.Tokens)}</td>
                <td>{c.Savings}</td>
                <td>{c.Score < 0 ? "—" : c.Score}</td>
                <td>
                  {!short && (
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Delete the visible records in this conversation?",
                          )
                        )
                          void erase(c.ms.map((m) => m.id));
                      }}
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p>No conversations match these filters.</p>}
    </section>
  );
}
export function Dashboard({ page }: { page: string }) {
  const { data, prefs: p, demo, go } = useApp();
  const [range, set] = useState("Last 30 days"),
    [from, start] = useState(ago(29)),
    [to, end] = useState(day());
  const first =
      range === "Custom"
        ? from
        : ago(
            range === "Yesterday"
              ? 1
              : range === "Today"
                ? 0
                : parseInt(range.slice(5)) - 1,
          ),
    last = range === "Custom" ? to : range === "Yesterday" ? ago(1) : day();
  const included = (at: number) => day(at) >= first && day(at) <= last;
  const rows = useMemo(
    () =>
      data.messages
        .filter((m) => day(m.at) >= first && day(m.at) <= last)
        .sort((a, b) => a.at - b.at),
    [data, first, last],
  );
  const issues = useMemo(
    () => detect(rows, p, data.feedback),
    [rows, p, data.feedback],
  );
  const { value, saved, s } = metrics(rows, issues, p.weights),
    opts = data.optimizations.filter((o) => included(o.at));
  const reduction = (os: typeof opts) =>
    sum(os, (o) => Math.max(0, o.original - o.optimized));
  const accepted = reduction(opts.filter((o) => o.accepted)),
    matched = opts.filter((o) => o.accepted && o.submitted);
  const input = total(rows, "user"),
    output = total(rows, "assistant"),
    all = total(rows),
    prompts = rows.filter((r) => r.role === "user").length;
  const current = total(data.messages.filter((m) => day(m.at) >= ago(6))),
    prior = total(
      data.messages.filter((m) => day(m.at) >= ago(13) && day(m.at) < ago(6)),
    );
  const detail = page === "Usage Analytics";
  const cards = [
    ["Visible tokens", fmt(all), Activity, "Estimated input plus output"],
    ["Input tokens", fmt(input), ArrowUpRight, "Visible user messages"],
    ["Output tokens", fmt(output), ArrowDownLeft, "Visible assistant messages"],
    [
      "Potential savings",
      fmt(saved),
      Leaf,
      "Heuristic opportunities after removing overlap",
    ],
    [
      "Accepted reduction",
      fmt(accepted),
      CheckCheck,
      "Applied in chat, including unsent drafts",
    ],
    ["Efficiency", value, Gauge, "Heuristic score from at least three prompts"],
    [
      "Conversations",
      fmt(new Set(rows.map((m) => m.cid)).size),
      MessagesSquare,
      "Conversations seen in this range",
    ],
    [
      "API equivalent",
      money(cost(rows, data.prices, p), p.currency),
      Wallet,
      "Manual rates in Settings",
    ],
  ] as const;
  return (
    <>
      <div className="between heading">
        <h1>{page}</h1>
        <div className="row">
          {range === "Custom" && (
            <>
              <input
                aria-label="From"
                type="date"
                value={from}
                onChange={(e) => start(e.target.value)}
              />
              <input
                aria-label="To"
                type="date"
                value={to}
                onChange={(e) => end(e.target.value)}
              />
            </>
          )}
          <select
            aria-label="Date range"
            value={range}
            onChange={(e) => set(e.target.value)}
          >
            {[
              "Today",
              "Yesterday",
              "Last 7 days",
              "Last 30 days",
              "Last 90 days",
              "Custom",
            ].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>
      {page === "Overview" && !demo && !p.enabled.length && <Access />}
      {page === "Conversations" ? (
        <>
          <Conversations rows={rows} issues={issues} />
          <Tasks />
        </>
      ) : page === "Recommendations" || page === "Token Waste" ? (
        <Insights issues={issues} full waste={page === "Token Waste"} />
      ) : page === "Savings" ? (
        <>
          <section>
            <h2>Prompt reductions</h2>
            <p>
              Suggested by rules on recorded prompts ·{" "}
              {sum(rows, (m) => m.format)}
            </p>
            <p>Accepted in chat · {accepted}</p>
            <p>Matched to submissions · {reduction(matched)}</p>
            <p>
              API-equivalent reduction ·{" "}
              {money(
                cost(
                  matched.flatMap((o) =>
                    data.messages
                      .filter((m) => m.id === o.submitted)
                      .map((m) => ({ ...m, tokens: reduction([o]) })),
                  ),
                  data.prices,
                  p,
                ),
                p.currency,
              )}
            </p>
            <p>
              Provider-reported savings unavailable. Edits do not guarantee
              lower bills.
            </p>
          </section>
          <Tasks />
        </>
      ) : !rows.length ? (
        <section className="empty">
          <Activity />
          <h2>No usage in this period</h2>
          <p>
            Open a supported conversation after enabling tracking, or try the
            prompt optimizer.
          </p>
          <button onClick={() => go("Prompt Optimizer")}>
            Optimize a prompt
          </button>
        </section>
      ) : (
        <>
          <div className="cards">
            {cards.map(([label, n, Icon, hint]) => (
              <section key={label} title={hint}>
                <div className="between">
                  {label}
                  <Icon size={17} />
                </div>
                <strong>{n}</strong>
              </section>
            ))}
          </div>
          <p>
            Visible estimates ·{" "}
            {[...new Set(rows.map((m) => m.method))].join(", ")} · Provider
            billing unavailable
          </p>
          <Suspense fallback={<section>Loading charts…</section>}>
            <Charts rows={rows} start={first} end={last} detail={detail} />
          </Suspense>
          <div className="pair">
            <section>
              <h2>Weekly comparison</h2>
              <p>Last 7 days · {fmt(current)} tokens</p>
              <p>Previous 7 days · {fmt(prior)} tokens</p>
              <strong>
                {prior
                  ? Math.round((current / prior - 1) * 100) + "% change"
                  : "No comparison yet"}
              </strong>
              <h3>Efficiency · heuristic</h3>
              {s
                ? categories.map((c, i) => (
                    <div key={c} className="between">
                      {c}
                      <progress max="100" value={s.parts[i]} />
                      {s.parts[i]}
                    </div>
                  ))
                : value}
              <p>
                Each component measures the share of input tokens without
                flagged reductions in that category. Adjust weights in Settings.
              </p>
            </section>
            {detail ? (
              <section>
                <h2>Usage breakdown</h2>
                <p>
                  Average prompt · {Math.round(input / (prompts || 1))} tokens
                </p>
                <p>
                  Average response ·{" "}
                  {Math.round(output / (rows.length - prompts || 1))} tokens
                </p>
                <p>
                  Input / output · {output ? (input / output).toFixed(2) : "—"}
                </p>
                {group(rows, (m) => m.site + " · " + m.model).map(([k, ms]) => (
                  <p key={k}>
                    {k} · {fmt(total(ms))}
                  </p>
                ))}
                <h3>Conversation length</h3>
                {group(
                  group(rows, (m) => m.cid),
                  ([, ms]) =>
                    ms.length < 5 ? "1–4" : ms.length < 11 ? "5–10" : "11+",
                ).map(([k, ms]) => (
                  <p key={k}>
                    {k} messages · {ms.length} chats
                  </p>
                ))}
              </section>
            ) : (
              <Insights issues={issues} />
            )}
          </div>
          {!detail && <Conversations short rows={rows} issues={issues} />}
        </>
      )}
    </>
  );
}
