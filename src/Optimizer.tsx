import { useEffect, useState } from "react";
import { diffWordsWithSpace } from "diff";
import { modes } from "./model";
import { suggest, type Mode } from "./optimize";
import { download } from "./util";
import { Button } from "./components/ui/button";
export function useTokens(text: string, model: string) {
  const [value, set] = useState({ tokens: 0, method: "" });
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        import("./token").then((t) => {
          if (live) set(t.count(text, model));
        }),
      250,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text, model]);
  return value;
}
export function Copy({ text }: { text: string }) {
  const [status, set] = useState("Copy");
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set("Copied");
        } catch {
          set("Copy failed");
        }
        setTimeout(() => set("Copy"), 2000);
      }}
    >
      {status}
    </button>
  );
}
export function Optimizer() {
  const [text, set] = useState(""),
    [mode, choose] = useState<Mode>("Balanced"),
    [edit, change] = useState<string>(),
    [model, pick] = useState("GPT-4o");
  const result = suggest(text, mode),
    other = edit ?? result.output;
  const a = useTokens(text, model),
    b = useTokens(other, model);
  const [undo, remember] = useState<string>();
  return (
    <section>
      <div className="row">
        <select
          aria-label="Mode"
          value={mode}
          onChange={(e) => {
            choose(e.target.value as Mode);
            change(undefined);
          }}
        >
          {modes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select
          aria-label="Tokenizer"
          value={model}
          onChange={(e) => pick(e.target.value)}
        >
          {["GPT-4o", "GPT-4", "Other"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        {a.method}
      </div>
      {mode === "Aggressive" && (
        <p>Review carefully. Compression may change meaning.</p>
      )}
      <div className="pair">
        <label>
          Original · {a.tokens}
          <textarea
            value={text}
            onChange={(e) => {
              set(e.target.value);
              change(undefined);
            }}
            placeholder="Paste a prompt to compare…"
          />
        </label>
        <label>
          Suggestion · {b.tokens}
          <textarea value={other} onChange={(e) => change(e.target.value)} />
        </label>
      </div>
      <h2>
        {Math.max(0, a.tokens - b.tokens)} potential tokens saved ·{" "}
        {Math.max(
          0,
          Math.round((100 * (a.tokens - b.tokens)) / (a.tokens || 1)),
        )}
        %
      </h2>
      <pre>
        {(diffWordsWithSpace(text, other, { maxEditLength: 500 }) ?? []).map(
          (v, i) =>
            v.added ? (
              <ins key={i}>{v.value}</ins>
            ) : v.removed ? (
              <del key={i}>{v.value}</del>
            ) : (
              v.value
            ),
        )}
      </pre>
      <p>
        {result.notes.join(" ") ||
          (text
            ? "Already concise under these rules."
            : "Text stays in this tab.")}
      </p>
      {result.preview && <pre>{result.preview}</pre>}
      <div className="row">
        <Button
          disabled={!other || text === other}
          onClick={() => {
            if (
              mode !== "Aggressive" ||
              confirm("Reviewed the wording and requirements?")
            ) {
              remember(text);
              set(other);
              change(undefined);
            }
          }}
        >
          Apply suggestion
        </Button>
        <button
          disabled={undo === undefined}
          onClick={() => {
            set(undo!);
            remember(undefined);
            change(undefined);
          }}
        >
          Undo
        </button>
        <Copy text={other} />
        <button onClick={() => download(other, "prompt.txt")}>
          Download text
        </button>
      </div>
    </section>
  );
}
