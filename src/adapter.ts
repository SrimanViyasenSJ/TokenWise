import type { Platform } from "./model";
const selectors = {
  ChatGPT: {
    path: /\/c\/([\w-]+)/,
    input: '#prompt-textarea,textarea[placeholder*="Message"]',
    user: '[data-message-author-role="user"]',
    assistant: '[data-message-author-role="assistant"]',
    model: '[data-testid="model-switcher-dropdown-button"]',
  },
  Claude: {
    path: /\/chat\/([\w-]+)/,
    input:
      '[contenteditable="true"].ProseMirror,[contenteditable="true"][aria-label*="Claude"]',
    user: '[data-testid="user-message"]',
    assistant: '.font-claude-message,[data-testid="assistant-message"]',
    model: '[data-testid="model-selector-dropdown"]',
  },
  Gemini: {
    path: /\/app\/([\w-]+)/,
    input:
      'rich-textarea [contenteditable="true"],.ql-editor[contenteditable="true"]',
    user: "user-query .query-text,user-query-content",
    assistant: "model-response message-content,model-response .markdown",
    model: '[data-test-id="bard-mode-menu-button"],.model-selector button',
  },
};
function visible(e: HTMLElement) {
  return (
    !e.closest("[hidden],[aria-hidden=true],[inert]") &&
    (e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ??
      getComputedStyle(e).display !== "none")
  );
}
function first(css: string) {
  return Array.from(document.querySelectorAll<HTMLElement>(css)).find(visible);
}
export const readInput = (e: HTMLElement) =>
  e instanceof HTMLTextAreaElement
    ? e.value
    : (e.innerText ?? e.textContent ?? "");
export function adapter(site: Platform) {
  const config = selectors[site];
  const input = () => first(config.input);
  const streaming = () =>
    !!first(
      '[data-testid="stop-button"],button[aria-label*="stop" i],.result-streaming,[data-is-streaming=true]',
    );
  return {
    input,
    streaming,
    cid: () => location.pathname.match(config.path)?.[1] ?? "",
    model: () =>
      first(config.model)?.innerText?.trim().slice(0, 150) || "Unknown",
    messages() {
      const css = config.user + "," + config.assistant;
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(css),
      ).filter((n) => visible(n) && !n.parentElement?.closest(css));
      return nodes.map((node, i) => {
        const role = node.matches(config.user)
          ? ("user" as const)
          : ("assistant" as const);
        return {
          node,
          role,
          key:
            role +
            ":" +
            (node
              .closest("[data-message-id]")
              ?.getAttribute("data-message-id") || i),
          pending:
            i === nodes.length - 1 && role === "assistant" && streaming(),
        };
      });
    },
    replace(text: string) {
      const el = input();
      if (!el) return false;
      el.focus();
      if (el instanceof HTMLTextAreaElement) {
        Object.getOwnPropertyDescriptor(
          HTMLTextAreaElement.prototype,
          "value",
        )!.set!.call(el, text);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        const range = document.createRange();
        range.selectNodeContents(el);
        const selection = getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        document.execCommand(text ? "insertText" : "delete", false, text);
      }
      return readInput(el).trim() === text.trim();
    },
    observe(scan: () => void) {
      let timer = 0;
      function schedule() {
        clearTimeout(timer);
        timer = window.setTimeout(scan, 650);
      }
      const observer = new MutationObserver(schedule);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "data-is-streaming",
          "hidden",
          "aria-busy",
          "aria-hidden",
        ],
      });
      window.addEventListener("popstate", schedule);
      schedule();
      return () => {
        observer.disconnect();
        clearTimeout(timer);
        window.removeEventListener("popstate", schedule);
      };
    },
  };
}
