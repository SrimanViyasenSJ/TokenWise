import { z } from "zod";
export const hosts = {
  ChatGPT: "chatgpt.com",
  Claude: "claude.ai",
  Gemini: "gemini.google.com",
};
export type Platform = keyof typeof hosts;
export const platforms = Object.keys(hosts) as Platform[];
export const origin = (p: Platform) => "https://" + hosts[p] + "/*";
export const platform = (url: string) =>
  platforms.find((p) => url.startsWith("https://" + hosts[p] + "/"));
export const modes = ["Conservative", "Balanced", "Aggressive"] as const;
const site = z.enum(platforms),
  num = z.number().nonnegative(),
  str = z.string(),
  time = z.number().int().min(0).max(8640000000000000);
export const prefsSchema = z.object({
  enabled: z.array(site),
  paused: z.boolean(),
  theme: z.enum(["System", "Dark", "Light"]),
  position: z.enum(["Right", "Left", "Hidden"]),
  retain: z.boolean(),
  days: num,
  threshold: num.max(1),
  currency: z.enum(["USD", "INR"]),
  rate: num,
  weights: z.array(num).length(5),
});
export type Prefs = z.infer<typeof prefsSchema>;
export const defaults: Prefs = {
  enabled: [],
  paused: false,
  theme: "System",
  position: "Right",
  retain: false,
  days: 90,
  threshold: 0.85,
  currency: "USD",
  rate: 0,
  weights: [30, 25, 20, 15, 10],
};
export const message = z.object({
  id: str,
  cid: str,
  site,
  model: str,
  role: z.enum(["user", "assistant"]),
  tokens: num,
  hash: str,
  at: time,
  method: str,
  raw: str.optional(),
  words: z.array(str),
  code: z.array(str),
  docs: z.array(str),
  format: num,
  repeatedCode: num.optional(),
  logs: num,
  follow: str,
  status: str,
});
export type Msg = z.infer<typeof message>;
export const optimization = z.object({
  id: str,
  cid: str,
  at: time,
  hash: str,
  original: num,
  optimized: num,
  accepted: z.boolean(),
  submitted: str,
  mode: z.enum(modes),
});
export const task = z.object({
  id: str,
  cid: str,
  name: str,
  ids: z.array(str),
  status: z.enum([
    "Completed",
    "Partially completed",
    "Unsuccessful",
    "Abandoned",
  ]),
  minutes: num,
  rating: num.max(5),
});
export const budget = z.object({
  id: str,
  limit: num,
  alerts: z.array(num),
  sent: z.array(str),
});
export const price = z.object({
  id: str,
  site,
  model: str,
  input: num,
  output: num,
  date: str,
  currency: z.enum(["USD", "INR"]),
});
export const backup = z.object({
  version: z.literal(1),
  messages: z.array(message),
  optimizations: z.array(optimization),
  tasks: z.array(task),
  budgets: z.array(budget),
  prices: z.array(price),
  feedback: z.array(z.object({ id: str, useful: z.boolean() })),
});
export type Data = z.infer<typeof backup>;
export const empty = (): Data => ({
  version: 1,
  messages: [],
  optimizations: [],
  tasks: [],
  budgets: [],
  prices: [],
  feedback: [],
});
export const request = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("read"),
    cid: str.max(500),
    key: str.max(500),
    model: str.max(150),
    role: z.enum(["user", "assistant"]),
    text: str.max(4000000),
  }),
  z.object({ kind: z.literal("count"), text: str, other: str, model: str }),
  z.object({
    kind: z.literal("apply"),
    cid: str,
    text: str,
    other: str,
    model: str,
    mode: z.enum(modes),
  }),
  z.object({ kind: z.literal("undo"), id: str }),
]);
export type Request = z.infer<typeof request>;
export const day = (at = Date.now()) => {
  const d = new Date(at);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export function ago(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return day(+d);
}
export const sum = <T>(rows: T[], fn: (r: T) => number) =>
  rows.reduce((a, r) => a + fn(r), 0);
export const total = (ms: Msg[], role?: string) =>
  sum(ms, (m) => (!role || m.role === role ? m.tokens : 0));
export function group<T>(rows: T[], fn: (r: T) => string) {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const key = fn(r);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  return [...map];
}
