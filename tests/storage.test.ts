import "fake-indexeddb/auto";
import { expect, it, beforeEach } from "vitest";
import { db, record, remove, restore, snapshot, expire } from "../src/db";
import { demo } from "../src/demo";
import { empty } from "../src/model";
const m = demo().messages[0];
beforeEach(() => restore(empty()));
it("persists one row across replay, changes and reopen", async () => {
  await Promise.all([record({ ...m }), record({ ...m })]);
  db.close();
  await db.open();
  expect(await db.messages.count()).toBe(1);
  await record({ ...m, hash: "edited", tokens: 24 });
  expect((await db.table("conversations").toArray())[0].input).toBe(24);
  expect((await db.table("dailyStatistics").toArray())[0].input).toBe(24);
  await remove([m.id]);
  expect(await db.table("conversations").count()).toBe(0);
  expect(await db.table("dailyStatistics").count()).toBe(0);
});
it("matches applied reductions once and removes the match after an edit", async () => {
  const opt = {
    ...demo().optimizations[0],
    submitted: "",
    hash: m.hash,
    at: m.at - 10,
    cid: m.site,
  };
  await db.optimizations.put(opt);
  await record({ ...m });
  await record({ ...m, id: "copy" });
  expect((await db.optimizations.get(opt.id))?.submitted).toBe(m.id);
  await record({ ...m, hash: "updated" });
  expect((await db.optimizations.get(opt.id))?.submitted).toBe("");
});
it("restores backups atomically and applies retention", async () => {
  await record({ ...m, raw: "sample" });
  const backup = await snapshot();
  await restore(JSON.parse(JSON.stringify(backup)));
  await expect(restore({ ...backup, messages: [m, m] })).rejects.toThrow();
  expect(() => restore({ version: 4 })).toThrow();
  expect(await db.messages.count()).toBe(1);
  await expire(0, false);
  expect((await db.messages.get(m.id))?.raw).toBeUndefined();
  await expire(1, false);
  expect(await db.messages.count()).toBe(0);
});
