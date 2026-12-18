import { chromium, expect, test } from "@playwright/test";
import { resolve, join } from "node:path";
import {
  existsSync,
  readFileSync,
  cpSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
const installed = join(
  process.env.USERPROFILE || "",
  "AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe",
);
const launch = (dir: string, profile = "") =>
  chromium.launchPersistentContext(profile, {
    executablePath: existsSync(installed) ? installed : undefined,
    channel: "chromium",
    headless: true,
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  });
test("production manifest, onboarding, analytics, demo and popup", async ({}, info) => {
  const ctx = await launch(resolve("dist"), info.outputPath("profile"));
  try {
    const worker =
      ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
    const base = worker.url().split("/background")[0];
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.error(e));
    await page.setViewportSize({ width: 1440, height: 1040 });
    await page.goto(base + "/dashboard.html");

    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await expect(page.getByText("Choose where to track")).toBeVisible();
    await click("Settings");
    await page.getByLabel("Theme").selectOption("Dark");
    await click("Budgets");
    await page.getByLabel("Daily limit", { exact: true }).fill("7234");
    await click("Save");
    await expect(page.getByText("0 / 7234")).toBeVisible();
    await click("Explore demo");
    await expect(page.getByText(/Demo Data/)).toBeVisible();
    await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
    await page.waitForTimeout(1400);
    mkdirSync("docs", { recursive: true });
    await page.screenshot({ path: "docs/dashboard.png" });
    for (const name of [
      "Usage Analytics",
      "Conversations",
      "Token Waste",
      "Recommendations",
      "Savings",
      "Prompt Optimizer",
    ])
      await click(name);
    await page
      .getByPlaceholder("Paste a prompt", { exact: false })
      .fill("Can you please help me write a short description");
    await click("Apply suggestion");
    await click("Undo");
    await click("Exit demo");
    await expect(page.getByText("No usage in this period")).toBeVisible();
    await page.goto(base + "/popup.html");
    await expect(page.getByText("Open dashboard")).toBeVisible();
    await page.locator(".popup").screenshot({ path: "docs/popup.png" });
  } finally {
    await ctx.close();
  }
});
test("controlled host fixture, tracking, edits, streaming, restart and privacy", async ({}, info) => {
  const dir = info.outputPath("extension"),
    profile = info.outputPath("profile");
  cpSync("dist", dir, { recursive: true });
  const file = join(dir, "manifest.json"),
    manifest = JSON.parse(readFileSync(file, "utf8"));
  manifest.host_permissions = manifest.optional_host_permissions;
  delete manifest.optional_host_permissions;
  writeFileSync(file, JSON.stringify(manifest));
  let ctx = await launch(dir, profile);
  try {
    const worker =
      ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
    const base = worker.url().split("/background")[0];
    const ui = await ctx.newPage();
    await ui.goto(base + "/dashboard.html");
    await ui.getByRole("button", { name: "Enable ChatGPT" }).click();
    await expect(ui.getByText("Choose where to track")).toHaveCount(0);
    await ctx.route("https://chatgpt.com/**", (r) =>
      r.fulfill({
        path: "tests/fixtures/chatgpt.html",
        contentType: "text/html",
      }),
    );
    const chat = await ctx.newPage();
    chat.on("console", (m) => console.log(m.text()));
    chat.on("pageerror", (e) => console.error(e));
    await chat.goto("https://chatgpt.com/c/test");
    const prompt = chat.locator("textarea");
    await prompt.fill("Can you please explain binary search");
    const panel = async () =>
      chat.screenshot({ path: info.outputPath("widget.png") });
    await expect(chat.locator("body > div")).toHaveCount(1);
    const session = await ctx.newCDPSession(chat);
    async function locate(term: string) {
      const doc = await session.send("DOM.getDocument", {
        depth: -1,
        pierce: true,
      });
      function visit(n: typeof doc.root): number {
        if (n.nodeValue.includes(term)) return n.parentId || 0;
        for (const c of [...(n.shadowRoots || []), ...(n.children || [])]) {
          const v = visit(c);
          if (v) return v;
        }
        return 0;
      }
      return visit(doc.root);
    }
    async function hit(term: string) {
      const nodeId = await locate(term);
      const { model } = await session.send("DOM.getBoxModel", { nodeId });
      await chat.mouse.click(
        (model.content[0] + model.content[4]) / 2,
        (model.content[1] + model.content[5]) / 2,
      );
    }
    await expect
      .poll(() => locate("removable"), { timeout: 15000 })
      .toBeGreaterThan(0);
    await panel();
    await hit("Optimize");
    await chat.waitForTimeout(450);
    await hit("Apply");
    await expect(prompt).toHaveValue("explain binary search");
    await hit("Undo");
    await expect(prompt).toHaveValue("Can you please explain binary search");
    await ui
      .getByRole("button", { name: "Conversations", exact: true })
      .click();
    const count = () => ui.locator("tbody tr").first().locator("td").nth(2);
    await expect(count()).toHaveText("1");
    await chat
      .locator("[data-message-author-role=assistant]")
      .evaluate((e) => (e.textContent = "A completed response"));
    await chat.locator("[data-testid=stop-button]").evaluate((e) => e.remove());
    await expect(count()).toHaveText("2");
    await chat
      .locator("[data-message-author-role=assistant]")
      .evaluate(
        (e) => (e.textContent = "Regenerated output after interruption"),
      );
    await chat.waitForTimeout(850);
    await expect(count()).toHaveText("2");
    await chat.reload();
    await chat.waitForTimeout(1100);
    await expect(count()).toHaveText("2");
    const other = await ctx.newPage();
    await other.goto(chat.url());
    await other.waitForTimeout(1100);
    await expect(count()).toHaveText("2");
    await chat.evaluate(() => {
      history.pushState({}, "", "/c/next");
      document.querySelector("main")!.innerHTML =
        '<div data-message-author-role="user">A new prompt</div><textarea id="prompt-textarea"></textarea>';
    });
    await expect(ui.locator("tbody tr")).toHaveCount(2);
    await ui.getByRole("button", { name: "Settings" }).click();
    await ui.getByText("Pause tracking").click();
    await expect(chat.locator("body > div")).toHaveCount(0);
    await ctx.close();
    ctx = await launch(dir, profile);
    const reopened = await ctx.newPage();
    await reopened.goto(base + "/dashboard.html#Conversations");
    await expect(reopened.locator("tbody tr")).toHaveCount(2);
    await expect(
      reopened.locator("tbody tr").nth(1).locator("td").nth(2),
    ).toHaveText("2");
    await reopened.getByRole("button", { name: "Settings" }).click();
    reopened.on("dialog", (d) => d.accept());
    await reopened.getByText("Delete all data").click();
    await reopened.getByRole("button", { name: "Overview" }).click();
    await expect(reopened.getByText("No usage in this period")).toBeVisible();
  } finally {
    await ctx.close();
  }
});
