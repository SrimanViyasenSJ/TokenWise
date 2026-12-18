import { logLine, suggest } from "./optimize";
import { count } from "./token";
import type { Request, Platform, Msg } from "./model";
export async function digest(text: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(bytes), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
export const normalized = (s: string) =>
  digest(s.normalize().trim().replace(/\s+/gu, " "));
async function signatures(text: string) {
  const tokens = text.toLowerCase().match(/[\p{L}\p{N}\p{M}_]+/gu) ?? [];
  return Promise.all(
    tokens.slice(0, 256).map(async (t) => (await digest(t)).slice(0, 16)),
  );
}
export async function extract(
  site: Platform,
  r: Extract<Request, { kind: "read" }>,
  retain: boolean,
): Promise<Msg> {
  const { text, role, model } = r,
    cid = await digest(site + "/" + r.cid);
  const user = role === "user",
    estimate = count(text, model);
  const optimized = user ? suggest(text).output : text;
  const blocks: string[] = user ? (text.match(/\x60{3}[\s\S]*?\x60{3}/g) ?? []) : [];
  const extraBlocks = blocks.filter((s, i) => blocks.indexOf(s) !== i);
  const code = user
    ? blocks.join(" ") ||
      (/(?:function |const |def |import ).{4}/.test(text) && text.length > 300
        ? text
        : "")
    : "";
  const lines = user ? text.split("\n").filter((l) => logLine.test(l)) : [];
  const follow =
    user && text.length < 180
      ? text
          .match(
            /shorter|more concise|explain simply|only (?:give )?code|give (?:an )?example|step by step/i,
          )?.[0]
          .toLowerCase() || ""
      : "";
  return {
    id: await digest(cid + r.key),
    cid,
    site,
    role,
    model,
    ...estimate,
    hash: await normalized(text),
    at: Date.now(),
    raw: retain ? text : undefined,
    status: "visible",
    words: user ? await signatures(text) : [],
    code: await signatures(code),
    docs: user
      ? await Promise.all(
          text
            .split(/\n\s*\n/)
            .filter((t) => t.length > 400)
            .slice(0, 40)
            .map(normalized),
        )
      : [],
    repeatedCode: extraBlocks.length
      ? count(extraBlocks.join("\n"), model).tokens
      : 0,
    format:
      optimized !== text
        ? Math.max(0, estimate.tokens - count(optimized, model).tokens)
        : 0,
    logs: lines.length >= 8 ? count(lines.join("\n"), model).tokens : 0,
    follow,
  };
}
