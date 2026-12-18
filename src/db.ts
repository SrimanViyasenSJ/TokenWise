import Dexie, { type Table } from "dexie";
import { backup, day, empty, group, total, type Data, type Msg } from "./model";
const schema = {
  messages: "id,cid,at,hash",
  optimizations: "id,cid,at,hash",
  feedback: "id",
  budgets: "id",
  tasks: "id,cid",
  prices: "id",
  conversations: "id,site,updatedAt",
  dailyStatistics: "id",
};
const store = new Dexie("TokenWise");
store
  .version(1)
  .stores({ messages: schema.messages, optimizations: schema.optimizations });
store.version(2).stores(schema);
type Tables = {
  [K in Exclude<keyof Data, "version">]: Table<Data[K][number], string>;
};
export const db = store as Dexie & Tables;
const keys = Object.keys(empty()).filter(
  (k) => k !== "version",
) as (keyof Tables)[];
export async function snapshot(): Promise<Data> {
  return store.transaction("r", store.tables, async () =>
    Object.assign(
      empty(),
      Object.fromEntries(
        await Promise.all(keys.map(async (k) => [k, await db[k].toArray()])),
      ),
    ),
  );
}
async function refresh(cid: string, at: number) {
  const rows = await db.messages.where("cid").equals(cid).sortBy("at");
  const c = db.table("conversations");
  if (rows.length)
    await c.put({
      id: cid,
      site: rows[0].site,
      model: rows.at(-1)!.model,
      createdAt: rows[0].at,
      updatedAt: rows.at(-1)!.at,
      input: total(rows, "user"),
      output: total(rows, "assistant"),
      count: rows.length,
      method: rows[0].method,
    });
  else {
    await c.delete(cid);
    await db.tasks.where("cid").equals(cid).delete();
    await db.optimizations.where("cid").equals(cid).delete();
  }
  const start = new Date(at);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  const daily = await db.messages.where("at").between(+start, +end).toArray();
  const table = db.table("dailyStatistics");
  if (daily.length)
    await table.put({
      id: day(at),
      input: total(daily, "user"),
      output: total(daily, "assistant"),
    });
  else await table.delete(day(at));
}
export async function record(m: Msg) {
  return store.transaction("rw", store.tables, async () => {
    const previous = await db.messages.get(m.id);
    if (previous?.hash === m.hash && previous.tokens === m.tokens) return false;
    if (previous) {
      m.at = previous.at;
      await db.optimizations
        .filter((o) => o.submitted === m.id)
        .modify({ submitted: "" });
    }
    await db.messages.put(m);
    if (m.role === "user") {
      const opt = (
        await db.optimizations
          .where("hash")
          .equals(m.hash)
          .filter(
            (o) =>
              o.accepted &&
              !o.submitted &&
              o.at <= m.at &&
              m.at - o.at < 3600000 &&
              (o.cid === m.cid || o.cid === m.site),
          )
          .sortBy("at")
      ).at(-1);
      if (opt)
        await db.optimizations.update(opt.id, { submitted: m.id, cid: m.cid });
    }
    await refresh(m.cid, m.at);
    return true;
  });
}
export async function remove(ids: string[], before = 0) {
  return store.transaction("rw", store.tables, async () => {
    const rows = (await db.messages.bulkGet(ids)).filter((m): m is Msg => !!m);
    await db.messages.bulkDelete(ids);
    const removed = new Set(ids);
    await db.optimizations
      .filter((o) => removed.has(o.submitted) || o.at < before)
      .delete();
    await db.tasks
      .filter((t) => t.ids.some((id) => removed.has(id)))
      .modify((t) => {
        t.ids = t.ids.filter((id) => !removed.has(id));
      });
    await db.tasks.filter((t) => !t.ids.length).delete();
    for (const [, ms] of group(rows, (m) => m.cid + day(m.at)))
      await refresh(ms[0].cid, ms[0].at);
    if (ids.length)
      await db.feedback.filter((f) => removed.has(f.id.split("-")[0])).delete();
  });
}
export function restore(input: unknown) {
  const data = backup.parse(input);
  return store.transaction("rw", store.tables, async () => {
    for (const t of store.tables) await t.clear();
    for (const k of keys) await store.table(k).bulkAdd(data[k]);
    for (const [, ms] of group(data.messages, (m) => m.cid + day(m.at)))
      await refresh(ms[0].cid, ms[0].at);
  });
}
export async function expire(days: number, retain: boolean) {
  if (!retain)
    await db.messages
      .filter((m) => m.raw !== undefined)
      .modify((m) => {
        delete m.raw;
      });
  if (days) {
    const before = Date.now() - days * 86400000;
    await remove(
      await db.messages.where("at").below(before).primaryKeys(),
      before,
    );
  }
}
