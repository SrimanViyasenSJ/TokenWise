import type { modes } from "./model";
export type Mode = (typeof modes)[number];
const protectedLine =
  /[0-9"“”‘’'{}<>$=\\^|\x60]|https?:|\b(no|not|never|without|must|required|json|xml|csv|markdown|format|only|const|var|let|import|return|def|class|function)\b|^\s|[;()[\]]/i;
export const logLine =
  /^\s*(?:\d{4}-\d\d-|\[?\d\d:\d\d|at |Traceback|ERROR|WARN|INFO|DEBUG)/i;
export function suggest(text: string, mode: Mode = "Balanced") {
  const notes = new Set<string>(),
    seen = new Set<string>();
  let fenced = false;
  const lines = text.split("\n").map((line) => {
    if (/^\s*(?:\x60{3}|~~~)/.test(line)) {
      fenced = !fenced;
      return line;
    }
    if (fenced || protectedLine.test(line)) return line;
    if (line.length > 12 && seen.has(line)) {
      notes.add("Removed an identical instruction.");
      return "";
    }
    seen.add(line);
    let next = line.replace(/ {3,}/g, " ").trimEnd();
    if (next !== line) notes.add("Collapsed extra spaces.");
    if (mode !== "Conservative") {
      const short = next
        .replace(
          /^(?:could you please |can you please |would you kindly |please help me to |i would like you to )/i,
          "",
        )
        .replace(/\bin order to\b/gi, "to")
        .replace(/\bvery simple and easy to understand\b/gi, "simple")
        .replace(/\b(\w{3,})\s+\1\b/gi, "$1");
      if (short !== next)
        notes.add("Shortened introductory or repeated wording.");
      next = short;
    }
    if (mode === "Aggressive") {
      const short = next
        .replace(/^(?:please |help me |i need you to |i want you to )/i, "")
        .replace(/\b(?:basically|actually|really|very) +/gi, "")
        .replace(/\bdue to the fact that\b/gi, "because");
      if (short !== next)
        notes.add("Removed qualifiers. Review for changes in meaning.");
      next = short;
    }
    return next || line;
  });
  let output = lines.join("\n");
  if (!/\x60{3}|~~~|["“”{}]/.test(text)) {
    const clean = output.replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
    if (clean !== output) notes.add("Trimmed blank lines.");
    output = clean;
  }
  const logs = text.split("\n").filter((l) => logLine.test(l));
  const preview =
    logs.length >= 8
      ? logs
          .filter((l) => /error|fail|exception/i.test(l))
          .slice(0, 6)
          .join("\n") || logs.slice(-4).join("\n")
      : "";
  if (preview)
    notes.add("Review this log excerpt before removing unrelated lines.");
  const blocks = text.match(/\x60{3}[\s\S]*?\x60{3}/g) ?? [];
  if (new Set(blocks).size < blocks.length)
    notes.add(
      "Identical code blocks found. Check whether you can share one copy or a diff.",
    );
  const formats = text
    .split("\n")
    .filter((l) => /\b(format|markdown|json|csv|xml)\b/i.test(l));
  if (new Set(formats).size < formats.length)
    notes.add(
      "Repeated format instructions were preserved. Check whether both are necessary.",
    );
  return { output, notes: [...notes], preview };
}
