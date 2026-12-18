import { describe, it, expect } from "vitest";
import { count } from "../src/token";
import { extract, normalized } from "../src/features";
import {
  cosine,
  detect,
  jaccard,
  score,
  rank,
  taskStats,
} from "../src/analytics";
import { defaults, day, ago, empty, request } from "../src/model";
import { cost, progress, thresholds } from "../src/budgets";
import { suggest } from "../src/optimize";
import { handoff, csv } from "../src/util";
import { demo } from "../src/demo";
const sample = demo(),
  m = sample.messages[0];
describe("local estimates", () => {
  it("counts known tokens and special-like literals", () => {
    expect(count("hello world", "GPT-4o").tokens).toBe(2);
    expect(count("<|endoftext|>", "GPT-4o").tokens).toBeGreaterThan(0);
    expect(count("", "GPT-4o").tokens).toBe(0);
    expect(count("வணக்கம் Hello", "GPT-4o").tokens).toBeGreaterThan(2);
  }, 20000);
  it("labels fallback for a long mixed document", () => {
    const result = count('தமிழ் JSON {"a":1} '.repeat(5000), "Unknown");
    expect(result.method).toContain("low");
    expect(result.tokens).toBeGreaterThan(20000);
  });
  it("requires complete pricing and converts rates", () => {
    const price = {
      site: m.site,
      model: m.model,
      input: 2,
      output: 4,
      id: "p",
      date: day(),
      currency: "USD" as const,
    };
    expect(cost([m], [], defaults)).toBeNull();
    expect(
      cost(
        [
          { ...m, tokens: 1e6 },
          { ...m, role: "assistant", tokens: 1e6 },
        ],
        [price],
        { ...defaults, currency: "INR", rate: 80 },
      ),
    ).toBe(480);
  });
  it("uses local day and suppresses repeated alerts", () => {
    const d = empty();
    d.messages = [m, { ...m, at: Date.now(), tokens: 10 }];
    expect(progress("Daily", d, defaults).used).toBe(10);
    expect(ago(1) < day()).toBe(true);
    expect(
      thresholds(
        {
          id: "Daily",
          alerts: [50, 75, 90],
          sent: [day() + "/50"],
          limit: 100,
        },
        day(),
        80,
      ),
    ).toEqual([75]);
  });
});
it("does not store source text unless opted in", async () => {
  const r = {
    kind: "read" as const,
    cid: "private",
    role: "user" as const,
    text: "Please explain private concepts",
    model: "Unknown",
    key: "1",
  };
  expect(JSON.stringify(await extract("Claude", r, false))).not.toContain(
    "private",
  );
  expect((await extract("Claude", r, true)).raw).toBe(r.text);
  expect(request.safeParse({ ...r, role: "system" }).success).toBe(false);
});
it("normalizes duplicate whitespace and bounds overlaps", async () => {
  expect(await normalized("hello   world")).toBe(
    await normalized("hello world"),
  );
  const rows = [m, { ...m, id: "b", logs: m.tokens, format: m.tokens }];
  const issues = detect(rows, defaults, []).filter((i) =>
    i.id.startsWith("b-"),
  );
  expect(issues[0].type).toBe("Duplicate prompts");
  expect(issues.reduce((a, v) => a + v.saved, 0)).toBe(m.tokens);
  expect(score(rows, issues, defaults.weights)).toBeNull();
});
it("flags identical code within a prompt without rewriting it", async () => {
  const code = "\x60\x60\x60ts\nconst a = 42\n\x60\x60\x60";
  const text = code + "\n" + code;
  const row = await extract(
    "Claude",
    {
      kind: "read",
      role: "user",
      cid: "chat",
      key: "a",
      text,
      model: "Unknown",
    },
    false,
  );
  expect(suggest(text).output).toBe(text);
  expect(detect([row], defaults, [])[0].type).toBe("Repeated code");
});
it("computes bag and set similarity", () => {
  expect(cosine(["a", "b"], ["b", "a"])).toBeCloseTo(1);
  expect(jaccard(["a", "b"], ["a", "c"])).toBeCloseTo(1 / 3);
  expect(cosine([], [])).toBe(0);
});
it("ranks evidence and honors dismissals", () => {
  const issues = detect(sample.messages, defaults, []);
  const ranked = rank(issues, []);
  expect(ranked[0].priority).toBeGreaterThanOrEqual(ranked[1].priority);
  expect(
    detect(sample.messages, defaults, [
      { id: ranked[0].type, useful: false },
    ]).some((i) => i.type === ranked[0].type),
  ).toBe(false);
  expect(score(sample.messages, issues, defaults.weights)?.value).toBeLessThan(
    100,
  );
});
it("preserves protected lines", () => {
  for (const s of [
    "",
    "Never remove 24 items",
    '{"x": "hello   world"}',
    "a^2 + b^2 = c^2",
    "https://example.com",
    '"please help me"',
    "\x60\x60\x60js\nconst x=1\n\x60\x60\x60",
  ])
    expect(suggest(s, "Aggressive").output).toBe(s);
  expect(suggest("Can you please explain sorting").output).toBe(
    "explain sorting",
  );
  expect(
    suggest("Explain sorting\nExplain sorting", "Conservative").output,
  ).toBe("Explain sorting");
});
it("extracts only supplied details and groups completed tasks", () => {
  expect(
    handoff([{ ...m, raw: "Build a tree\nError reading root" }]),
  ).toContain("Error reading root");
  expect(taskStats(empty()).average).toBeNull();
  expect(taskStats(sample).optimized).toBeGreaterThan(0);
  expect(csv({ ...sample, messages: [{ ...m, model: "=123" }] })).toContain(
    "'=123",
  );
});
