import type { Data, Msg } from "./model";
export function download(text: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function csv(data: Data) {
  return [
    "Date,Conversation,Site,Model,Role,Estimated tokens,Method",
    ...data.messages.map((m) =>
      [
        new Date(m.at).toISOString(),
        m.cid,
        m.site,
        m.model,
        m.role,
        m.tokens,
        m.method,
      ]
        .map(
          (x) =>
            '"' +
            String(x)
              .replace(/^([=+@\s-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    ),
  ].join("\r\n");
}
export function handoff(ms: Msg[]) {
  const lines = ms.flatMap((m) => m.raw?.split("\n") || []);
  const fields: [string, RegExp][] = [
    ["Important information", /important|note|context/i],
    ["Decisions", /decided|chosen|agreed/i],
    ["Technical requirements", /require|must|need/i],
    ["Code references", /\x60|\.tsx?|\.py|function /],
    ["Errors", /error|failed|exception/i],
    ["Completed work", /fixed|completed|implemented/i],
    ["Pending tasks", /todo|pending|remaining/i],
    ["Next steps", /next|should/i],
  ];
  return [
    "Original objective\n" +
      (ms.find((m) => m.role === "user")?.raw?.slice(0, 350) || ""),
    ...fields.map(
      ([key, re]) =>
        key +
        "\n" +
        lines
          .filter((l) => re.test(l))
          .slice(0, 2)
          .map((l) => l.slice(0, 180))
          .join("\n"),
    ),
  ].join("\n\n");
}
export const fmt = (n: number) => n.toLocaleString("en-US");
export const money = (n: number | null, currency: string) =>
  n === null ? "Unavailable" : currency + " " + n.toFixed(4);
