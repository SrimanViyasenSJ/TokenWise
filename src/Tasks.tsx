import { useState } from "react";
import { useApp } from "./context";
import { taskStats } from "./analytics";
import { total, type Msg, task } from "./model";
import { handoff } from "./util";
import { Copy, useTokens } from "./Optimizer";
import { Button } from "./components/ui/button";
export function Detail({ ms }: { ms: Msg[] }) {
  const { write, erase } = useApp();
  const [summary, set] = useState(() => handoff(ms)),
    estimate = useTokens(summary, ms[0].model);
  return (
    <>
      <section>
        <h2>
          {ms[0].site} · {ms[0].cid.slice(0, 10)}
        </h2>
        <p>
          {total(ms)} visible tokens · {ms[0].method}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              ids = f.getAll("ids").map(String);
            if (!ids.length) return alert("Select one or more messages.");
            void write(
              "tasks",
              task.parse({
                id: crypto.randomUUID(),
                cid: ms[0].cid,
                ids,
                name: f.get("name"),
                status: f.get("status"),
                rating: Number(f.get("rating")),
                minutes: Number(f.get("minutes")),
              }),
            );
            e.currentTarget.reset();
          }}
        >
          {ms.map((m) => (
            <div className="between" key={m.id}>
              <label>
                <input type="checkbox" defaultChecked name="ids" value={m.id} />
                {m.role} · {m.tokens} tokens · {new Date(m.at).toLocaleString()}
              </label>
              <button
                type="button"
                onClick={() => {
                  if (confirm("Delete this message record?"))
                    void erase([m.id]);
                }}
              >
                Delete
              </button>
            </div>
          ))}
          <h3>Save selection as task</h3>
          <div className="row">
            <input required name="name" placeholder="Task name" />
            <select aria-label="Outcome" name="status">
              {task.shape.status.options.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              required
              name="minutes"
              placeholder="Minutes"
            />
            <input
              type="number"
              min="1"
              max="5"
              name="rating"
              placeholder="Rating 1–5"
            />
            <Button>Save task</Button>
          </div>
        </form>
      </section>
      <section>
        <h2>Context handoff</h2>
        <p>
          Review extracted lines for accuracy before copying. Enable raw
          retention in Settings for automatic excerpts from future messages.
        </p>
        <textarea
          aria-label="Summary"
          value={summary}
          onChange={(e) => set(e.target.value)}
        />
        <p>
          {total(ms)} visible → {estimate.tokens} summary ·{" "}
          {Math.max(0, total(ms) - estimate.tokens)} estimated reduction ·{" "}
          {estimate.method}
        </p>
        <Copy text={summary} />
      </section>
    </>
  );
}
export function Tasks() {
  const { data, write } = useApp(),
    s = taskStats(data);
  return (
    <section>
      <h2>Task efficiency · all time</h2>
      {!s.tasks.length ? (
        <p>Open a conversation and save selected messages as a task.</p>
      ) : (
        <>
          <p>
            Completion {s.rate}% · {s.average ?? "—"} tokens per completed task
            · {s.follow} follow-ups per task · Satisfaction{" "}
            {s.satisfaction ?? "—"}/5
          </p>
          <p>
            Mean completed task usage with submitted edits {s.optimized ?? "—"}{" "}
            vs without {s.regular ?? "—"} tokens. This comparison is
            observational.
          </p>
          {s.tasks.map((t) => (
            <div key={t.id} className="between">
              <div>
                <strong>{t.name}</strong> · {t.status} · {t.minutes} min ·{" "}
                {t.rating || "—"}/5
                <p>
                  {t.input} in · {t.output} out · {t.prompts} prompts ·{" "}
                  {t.follows} follow-ups · {t.accepted} matched edits
                </p>
              </div>
              <button
                onClick={() =>
                  write(
                    "tasks",
                    data.tasks.find((r) => r.id === t.id)!,
                    true,
                  )
                }
              >
                Remove
              </button>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
