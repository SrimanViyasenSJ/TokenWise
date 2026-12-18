import { Tiktoken } from "js-tiktoken/lite";
import modern from "js-tiktoken/ranks/o200k_base";
import legacy from "js-tiktoken/ranks/cl100k_base";
let cached: { name: string; encoder: Tiktoken } | undefined;
export function count(text: string, model: string) {
  const name = /gpt[- ]?(4o|4\.1|4\.5|5)|^o[134]/i.test(model)
    ? "o200k_base"
    : /gpt[- ]?(3\.5|4)/i.test(model)
      ? "cl100k_base"
      : "";
  if (!name)
    return {
      tokens: Math.ceil(new TextEncoder().encode(text).length / 3.6),
      method: "Byte heuristic · low confidence",
    };
  if (cached?.name !== name)
    cached = {
      name,
      encoder: new Tiktoken(name === "o200k_base" ? modern : legacy),
    };
  let tokens = 0;
  for (let i = 0; i < text.length; i += 8192)
    tokens += cached.encoder.encode(text.slice(i, i + 8192), [], []).length;
  return { tokens, method: name + " tokenizer · medium confidence" };
}
