import { empty, platforms, ago, type Msg } from "./model";
export function demo() {
  const d = empty();
  for (let i = 0; i < 90; i++) {
    const site = platforms[i % 3],
      cid = "sample-" + (100 + i),
      at =
        +new Date(ago(29 - Math.floor(i / 3)) + "T08:00") + (i % 13) * 3600000;
    const ids: string[] = [];
    for (let j = 0; j < 2 * (1 + (i % 5)); j++) {
      const id = cid + "-" + j,
        assistant = j % 2 === 1;
      const m: Msg = {
        id,
        cid,
        site,
        role: assistant ? "assistant" : "user",
        model: ["GPT-4o", "Sonnet", "Flash"][i % 3],
        tokens: Math.round(
          (assistant ? 940 : 280) *
            (0.25 + Math.sin(i * 4 + j * 3) ** 2) *
            (1.4 - (i % 3) * 0.32),
        ),
        hash: i % 4 === 0 && j === 2 ? "repeat" : id,
        at: at + j * 65000,
        method: "Synthetic estimate",
        status: "visible",
        words: [],
        code: [],
        docs: i % 7 === 0 && j === 2 ? ["guide"] : [],
        logs: i % 9 === 0 && j === 0 ? 120 : 0,
        follow: j === 4 && i % 2 ? "shorter" : "",
        format: !assistant && i % 3 === 1 ? 32 : 0,
      };
      ids.push(id);
      d.messages.push(m);
      if (!j && i % 2 === 0)
        d.optimizations.push({
          id,
          cid,
          at,
          hash: id,
          original: m.tokens + 42,
          optimized: m.tokens,
          mode: "Balanced",
          accepted: true,
          submitted: id,
        });
    }
    if (i % 3 !== 1)
      d.tasks.push({
        id: cid,
        cid,
        ids,
        status: i % 7 ? "Completed" : "Partially completed",
        rating: (i % 5) + 1,
        minutes: 12 + (i % 25),
        name: ["Review migration", "Draft outline", "Debug build"][i % 3],
      });
  }
  d.budgets.push({ id: "Daily", limit: 18000, sent: [], alerts: [75, 100] });
  return d;
}
