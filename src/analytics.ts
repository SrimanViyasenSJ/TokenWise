import { group, sum, total, type Msg, type Data, type Prefs } from "./model";
export const categories = [
  "Prompt redundancy",
  "Context",
  "Follow-ups",
  "Code & logs",
  "Formatting",
];
export function jaccard(a: string[], b: string[]) {
  const x = new Set(a),
    y = new Set(b);
  return (
    [...x].filter((v) => y.has(v)).length / (new Set([...a, ...b]).size || 1)
  );
}
export function cosine(
  a: string[],
  b: string[],
  idf: (s: string) => number = () => 1,
) {
  const freq = (words: string[]) => {
    const f = new Map<string, number>();
    for (const w of words) f.set(w, (f.get(w) || 0) + idf(w));
    return f;
  };
  const x = freq(a),
    y = freq(b),
    norm = (m: Map<string, number>) =>
      Math.sqrt(sum([...m.values()], (v) => v * v));
  return (
    sum([...x], ([w, v]) => v * (y.get(w) || 0)) / (norm(x) * norm(y) || 1)
  );
}
export type Issue = {
  id: string;
  cid: string;
  type: string;
  category: number;
  action: string;
  evidence: string;
  confidence: number;
  saved: number;
  severity: string;
};
export function detect(rows: Msg[], prefs: Prefs, feedback: Data["feedback"]) {
  const issues: Issue[] = [],
    hashes = new Set<string>(),
    docs = new Set<string>(),
    history: Msg[] = [],
    previous = new Map<string, Msg>(),
    contexts = new Map<string, number>(),
    follow = new Set<string>();
  const dismissed = new Set(feedback.filter((f) => !f.useful).map((f) => f.id));
  const df = new Map<string, number>();
  for (const m of rows)
    for (const w of new Set(m.words)) df.set(w, (df.get(w) || 0) + 1);
  const idf = (w: string) =>
    1 + Math.log((rows.length + 1) / ((df.get(w) || 0) + 1));
  for (const m of [...rows].sort((a, b) => a.at - b.at)) {
    const prior = previous.get(m.cid),
      context = contexts.get(m.cid) || 0;
    previous.set(m.cid, m);
    contexts.set(m.cid, context + m.tokens);
    if (m.role !== "user") continue;
    let remaining = m.tokens;
    function add(
      type: string,
      category: number,
      evidence: string,
      action: string,
      confidence: number,
      estimate: number,
    ) {
      const id = m.id + "-" + type;
      if (dismissed.has(id) || dismissed.has(type)) return;
      const saved = Math.min(remaining, Math.round(estimate));
      remaining -= saved;
      issues.push({
        id,
        cid: m.cid,
        type,
        category,
        evidence,
        action,
        confidence,
        saved,
        severity: saved > 500 ? "High" : saved > 50 ? "Medium" : "Low",
      });
    }
    if (hashes.has(m.hash))
      add(
        "Duplicate prompts",
        0,
        "Same normalized prompt appeared earlier.",
        "Check whether the earlier response can be reused.",
        1,
        m.tokens,
      );
    else {
      if (m.repeatedCode)
        add(
          "Repeated code",
          3,
          "Identical fenced blocks in one prompt.",
          "Check whether a single copy would suffice.",
          1,
          m.repeatedCode,
        );
      else if (
        m.code.length &&
        history.some((h) => jaccard(h.code, m.code) >= 0.75)
      )
        add(
          "Repeated code",
          3,
          "At least 75% shared code vocabulary.",
          "Send changed lines, a Git diff or a minimal example.",
          0.8,
          m.tokens * 0.5,
        );
      if (
        m.docs.some(
          (d) => docs.has(d) || m.docs.indexOf(d) !== m.docs.lastIndexOf(d),
        )
      )
        add(
          "Repeated documents",
          1,
          "Matching passage over 400 characters.",
          "Reference the earlier passage or quote only relevant sections.",
          0.95,
          (m.tokens / m.docs.length) * 0.5,
        );
      if (m.words.length >= 5) {
        const near = history.find(
          (h) =>
            jaccard(h.words, m.words) > 0.3 &&
            cosine(m.words, h.words, idf) >= prefs.threshold,
        );
        if (near)
          add(
            "Similar prompts",
            0,
            Math.round(cosine(m.words, near.words, idf) * 100) +
              "% vocabulary similarity.",
            "Reuse shared instructions where appropriate.",
            0.7,
            m.tokens * 0.25,
          );
      }
    }
    if (m.logs)
      add(
        "Long logs",
        3,
        "At least eight log lines.",
        "Keep the failing command and first relevant stack trace.",
        0.75,
        m.logs * 0.5,
      );
    if (m.format)
      add(
        "Redundant wording & spacing",
        4,
        "Local rules found a shorter version.",
        "Review the balanced suggestion before sending.",
        0.9,
        m.format,
      );
    if (context >= 8000 && context - (prior?.tokens || 0) < 8000)
      add(
        "Large visible context",
        1,
        context + " visible tokens before this prompt.",
        "Review a handoff for a focused chat. Resent context is unknown.",
        0.6,
        0,
      );
    if (m.follow && prior) {
      if (
        prior.role === "assistant" &&
        prior.tokens > 500 &&
        /shorter|concise/.test(m.follow)
      )
        add(
          "Long answer then brevity request",
          2,
          prior.tokens + " tokens before a request for brevity.",
          "Specify the desired length earlier.",
          0.85,
          m.tokens,
        );
      else if (follow.has(m.follow))
        add(
          "Repeated follow-ups",
          2,
          "Repeated preference “" + m.follow + "”.",
          "Include this preference in the first prompt.",
          0.75,
          m.tokens,
        );
      follow.add(m.follow);
    }
    hashes.add(m.hash);
    m.docs.forEach((d) => docs.add(d));
    history.push(m);
    if (history.length > 80) history.shift();
  }
  return issues;
}
export function rank(issues: Issue[], feedback: Data["feedback"]) {
  return group(issues, (i) => i.type)
    .map(([type, list]) => {
      const saved = sum(list, (i) => i.saved),
        confidence = sum(list, (i) => i.confidence) / list.length;
      return {
        type,
        list,
        saved,
        confidence,
        priority:
          (saved + list.length * 20) *
          confidence *
          (feedback.some((f) => f.useful && f.id === type) ? 1.5 : 1),
      };
    })
    .sort((a, b) => b.priority - a.priority);
}
export function score(rows: Msg[], issues: Issue[], weights: number[]) {
  const n = rows.filter((m) => m.role === "user").length;
  if (n < 3 || !sum(weights, (v) => v)) return null;
  const parts = categories.map(
    (_, k) =>
      100 -
      Math.round(
        100 *
          Math.min(
            1,
            sum(
              issues.filter((i) => i.category === k),
              (i) => i.saved,
            ) / (total(rows, "user") || 1),
          ),
      ),
  );
  return {
    parts,
    value: Math.round(
      parts.reduce((a, v, k) => a + v * weights[k], 0) / sum(weights, (v) => v),
    ),
  };
}
export function taskStats(data: Data) {
  const tasks = data.tasks.map((t) => {
    const ms = data.messages.filter((m) => t.ids.includes(m.id)),
      prompts = ms.filter((m) => m.role === "user").length;
    return {
      ...t,
      input: total(ms, "user"),
      output: total(ms, "assistant"),
      tokens: total(ms),
      prompts,
      follows: Math.max(0, prompts - 1),
      accepted: data.optimizations.filter(
        (o) => o.accepted && t.ids.includes(o.submitted),
      ).length,
    };
  });
  const done = tasks.filter((t) => t.status === "Completed"),
    rated = tasks.filter((t) => t.rating);
  const avg = (rows: typeof tasks, f: (t: (typeof tasks)[number]) => number) =>
    rows.length ? +(sum(rows, f) / rows.length).toFixed(1) : null;
  return {
    tasks,
    rate: tasks.length ? Math.round((100 * done.length) / tasks.length) : null,
    average: avg(done, (t) => t.tokens),
    optimized: avg(
      done.filter((t) => t.accepted),
      (t) => t.tokens,
    ),
    regular: avg(
      done.filter((t) => !t.accepted),
      (t) => t.tokens,
    ),
    satisfaction: avg(rated, (t) => t.rating),
    follow: avg(tasks, (t) => t.follows),
  };
}
