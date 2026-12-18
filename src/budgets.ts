import { db } from "./db";
import {
  ago,
  day,
  platforms,
  total,
  type Data,
  type Msg,
  type Prefs,
} from "./model";
import { preferences } from "./preferences";
export const periods = [
  "Daily",
  "Weekly",
  "Monthly",
  ...platforms,
  "Monthly cost",
];
export function cost(ms: Msg[], prices: Data["prices"], p: Prefs) {
  if (!ms.length) return null;
  let amount = 0;
  for (const m of ms) {
    const price = prices.find((r) => r.site === m.site && r.model === m.model);
    if (!price || (!p.rate && price.currency !== p.currency)) return null;
    amount +=
      ((m.tokens * (m.role === "user" ? price.input : price.output)) / 1e6) *
      (p.currency === price.currency
        ? 1
        : p.currency === "INR"
          ? p.rate
          : 1 / p.rate);
  }
  return amount;
}
export function progress(id: string, data: Data, p: Prefs) {
  const start =
    id === "Weekly"
      ? ago((new Date().getDay() + 6) % 7)
      : id.startsWith("Monthly")
        ? day().slice(0, 7) + "-01"
        : day();
  const rows = data.messages.filter(
    (m) =>
      day(m.at) >= start &&
      day(m.at) <= day() &&
      (!platforms.some((s) => s === id) || id === m.site),
  );
  return {
    start,
    used: id === "Monthly cost" ? cost(rows, data.prices, p) : total(rows),
  };
}
export function thresholds(
  b: Data["budgets"][number],
  start: string,
  used: number,
) {
  return b.alerts.filter(
    (a) =>
      b.limit > 0 &&
      used >= (b.limit * a) / 100 &&
      !b.sent.includes(start + "/" + a),
  );
}
export async function checkAlerts() {
  const p = await preferences();
  const alerts = await db.transaction(
    "rw",
    db.budgets,
    db.messages,
    db.prices,
    async () => {
      const budgets = await db.budgets.toArray();
      if (!budgets.length) return [];
      const messages = await db.messages
          .where("at")
          .above(+new Date(ago(32)))
          .toArray(),
        prices = await db.prices.toArray();
      const notices: string[] = [];
      for (const b of budgets) {
        const { start, used } = progress(
          b.id,
          {
            version: 1,
            messages,
            prices,
            budgets,
            tasks: [],
            feedback: [],
            optimizations: [],
          },
          p,
        );
        const hits = thresholds(b, start, used ?? 0);
        if (hits.length) {
          await db.budgets.update(b.id, {
            sent: [
              ...b.sent.filter((k) => k.startsWith(start)),
              ...hits.map((a) => start + "/" + a),
            ],
          });
          notices.push(b.id + " budget reached " + Math.max(...hits) + "%");
        }
      }
      return notices;
    },
  );
  if (alerts.length) {
    await chrome.action.setBadgeText({ text: "!" });
    await chrome.action.setTitle({ title: alerts.join(" · ") });
  }
}
