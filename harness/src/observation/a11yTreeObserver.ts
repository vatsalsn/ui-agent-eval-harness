/**
 * a11yTreeObserver.ts — Observes the page via Playwright's accessibility tree.
 *
 * WHY: The accessibility tree is the text representation a screen reader uses.
 * It strips visual noise (CSS, layout, images) down to a structured outline of
 * interactive elements (buttons, inputs, links, labels). For RQ2 we compare
 * this observation mode against screenshot-based and DOM-based modes to see
 * which helps agents most.
 *
 * HOW: Playwright's page.accessibility.snapshot() returns a tree of AXNodes.
 * We serialize it into an indented text format the LLM can read in its prompt.
 */
import type { Page } from "playwright";
import type { Observation, ObservationMode } from "../types.js";

interface AXNode {
  role: string;
  name: string;
  value?: string;
  description?: string;
  children?: AXNode[];
  checked?: boolean | "mixed";
  disabled?: boolean;
  expanded?: boolean;
  focused?: boolean;
  pressed?: boolean | "mixed";
  selected?: boolean;
}

function serializeNode(node: AXNode, indent = 0): string {
  const pad = "  ".repeat(indent);
  const parts: string[] = [];

  // Role and name are always shown
  let line = `${pad}[${node.role}]`;
  if (node.name) line += ` "${node.name}"`;
  if (node.value) line += ` value="${node.value}"`;

  // Boolean states that are relevant for agents
  const states: string[] = [];
  if (node.disabled) states.push("disabled");
  if (node.checked === true) states.push("checked");
  if (node.checked === "mixed") states.push("mixed");
  if (node.expanded === true) states.push("expanded");
  if (node.expanded === false) states.push("collapsed");
  if (node.selected) states.push("selected");
  if (node.focused) states.push("focused");
  if (node.pressed === true) states.push("pressed");

  if (states.length > 0) line += ` (${states.join(", ")})`;
  parts.push(line);

  // Recurse into children
  if (node.children) {
    for (const child of node.children) {
      parts.push(serializeNode(child, indent + 1));
    }
  }

  return parts.join("\n");
}

/**
 * Filters out nodes that are purely structural and have no interactive value
 * (e.g. generic "group" or "none" nodes with no name). Keeps the tree readable
 * without hiding information an agent might need.
 */
function pruneNode(node: AXNode): AXNode | null {
  const prunedChildren = node.children
    ?.map(pruneNode)
    .filter((c): c is AXNode => c !== null);

  // Keep nodes that are interactive or have a name
  const isInteractive = [
    "button", "link", "textbox", "combobox", "checkbox", "radio",
    "menuitem", "menuitemcheckbox", "menuitemradio", "option",
    "tab", "switch", "slider", "spinbutton", "searchbox",
    "listbox", "menu", "dialog", "alertdialog", "alert",
  ].includes(node.role);

  const hasName = !!node.name;
  const hasValue = !!node.value;
  const hasChildren = prunedChildren && prunedChildren.length > 0;

  if (isInteractive || hasName || hasValue || hasChildren) {
    return { ...node, children: prunedChildren };
  }
  return null;
}

export class A11yTreeObserver {
  readonly mode: ObservationMode = "a11y_tree";

  async observe(page: Page): Promise<Observation> {
    // Playwright removed page.accessibility.snapshot() in newer versions.
    // Use page.locator(':root').ariaSnapshot() or fall back to the
    // internal _accessibility API, depending on what's available.
    let text = "(empty accessibility tree)";
    try {
      // Modern Playwright (1.49+): use the accessibility snapshot via internals
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pageAny = page as any;
      let snapshot: AXNode | null = null;
      if (typeof pageAny.accessibility?.snapshot === "function") {
        snapshot = await pageAny.accessibility.snapshot({ interestingOnly: true });
      } else {
        // Fallback: build a simplified tree from aria attributes
        snapshot = await page.evaluate(() => {
          function walk(el: Element): any {
            const role = el.getAttribute("role") || el.tagName.toLowerCase();
            const name =
              el.getAttribute("aria-label") ||
              el.getAttribute("title") ||
              (el as HTMLElement).innerText?.slice(0, 80) ||
              "";
            const children = Array.from(el.children)
              .map(walk)
              .filter((c: any) => c !== null);
            if (
              ["button", "a", "input", "select", "textarea", "li", "dialog"].includes(
                el.tagName.toLowerCase()
              ) ||
              el.getAttribute("role") ||
              name.trim()
            ) {
              return { role, name: name.trim(), children: children.length ? children : undefined };
            }
            if (children.length > 0) {
              return { role: "group", name: "", children };
            }
            return null;
          }
          return walk(document.body);
        });
      }
      if (snapshot) {
        const pruned = pruneNode(snapshot as AXNode);
        if (pruned) {
          text = serializeNode(pruned);
        }
      }
    } catch {
      // If accessibility snapshot fails, return what we have
    }

    return {
      mode: this.mode,
      url: page.url(),
      title: await page.title(),
      text,
    };
  }
}

export class ScreenshotObserver {
  readonly mode: ObservationMode = "screenshot";

  async observe(page: Page): Promise<Observation> {
    const buffer = await page.screenshot({ type: "png" });
    return {
      mode: this.mode,
      url: page.url(),
      title: await page.title(),
      screenshotBase64: buffer.toString("base64"),
    };
  }
}

export class ScreenshotAndTreeObserver {
  readonly mode: ObservationMode = "screenshot_and_tree";
  private a11y = new A11yTreeObserver();
  private screenshot = new ScreenshotObserver();

  async observe(page: Page): Promise<Observation> {
    const [a11yObs, ssObs] = await Promise.all([
      this.a11y.observe(page),
      this.screenshot.observe(page),
    ]);
    return {
      mode: this.mode,
      url: page.url(),
      title: await page.title(),
      text: a11yObs.text,
      screenshotBase64: ssObs.screenshotBase64,
    };
  }
}
