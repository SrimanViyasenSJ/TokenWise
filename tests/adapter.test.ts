import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import { adapter } from "../src/adapter";
import { platforms } from "../src/model";
for (const site of platforms)
  it(site + " extracts visible roles and handles routing", () => {
    document.body.innerHTML = readFileSync(
      "tests/fixtures/" + site.toLowerCase() + ".html",
      "utf8",
    );
    const a = adapter(site);
    expect(a.input()).toBeTruthy();
    expect(a.messages().map((m) => m.role)).toEqual(["user", "assistant"]);
    if (site === "ChatGPT") {
      expect(a.messages()[1].pending).toBe(true);
      document.querySelector("[data-testid=stop-button]")?.remove();
      expect(a.messages()[1].pending).toBe(false);
      history.pushState({}, "", "/c/new-chat");
      expect(a.cid()).toBe("new-chat");
    }
    a.messages()[0].node.hidden = true;
    expect(a.messages()).toHaveLength(1);
  });
