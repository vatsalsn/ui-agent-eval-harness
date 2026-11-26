/**
 * dismissible-menu.ts — Lit component: a dropdown menu that closes on
 * outside-click AND on window scroll.
 *
 * WHY this component: a common failure mode for agents is clicking the
 * trigger to open the menu and then accidentally scrolling (e.g. during
 * observation) which dismisses it before they can click the item.
 *
 * Uses SHADOW DOM so agents must pierce the shadow root to see menu items.
 * This creates the "shadow-DOM miss" failure category (RQ1).
 *
 * State exposed for checkers:
 *   - data-last-action attribute on <dismissible-menu> set after a menu item
 *     is clicked, e.g. data-last-action="Export PDF"
 */
import { LitElement, html, css } from "lit";
import { state } from "lit/decorators.js";

const MENU_ITEMS = ["Export PDF", "Export CSV", "Print", "Share Link", "Delete"];

export class DismissibleMenu extends LitElement {
  // Shadow DOM: items are hidden from the light DOM accessibility tree
  // unless the agent/tool explicitly traverses shadow roots.
  static override styles = css`
    :host { display: inline-block; position: relative; }
    .trigger {
      padding: 0.5rem 1rem;
      font-size: 1rem;
      cursor: pointer;
      background: #0057b7;
      color: #fff;
      border: none;
      border-radius: 4px;
    }
    .menu {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      min-width: 160px;
      background: #fff;
      border: 1px solid #ccc;
      border-radius: 4px;
      box-shadow: 0 4px 12px rgba(0,0,0,.12);
      list-style: none;
      margin: 0;
      padding: 0.25rem 0;
      z-index: 20;
    }
    .menu li {
      padding: 0.5rem 1rem;
      cursor: pointer;
      white-space: nowrap;
    }
    .menu li:hover { background: #f0f4ff; }
    .status { margin-top: 1rem; color: #2a7a2a; font-weight: 600; }
  `;

  @state() private open = false;
  @state() private lastAction = "";

  // Bound references so we can remove the same listener later
  private _outsideClick = this._handleOutside.bind(this);
  private _scroll = this._handleScroll.bind(this);

  private openMenu() {
    this.open = true;
    // Listen globally so clicks/scrolls outside this component close the menu
    window.addEventListener("click", this._outsideClick, { capture: true });
    window.addEventListener("scroll", this._scroll, { passive: true });
  }

  private closeMenu() {
    this.open = false;
    window.removeEventListener("click", this._outsideClick, { capture: true });
    window.removeEventListener("scroll", this._scroll);
  }

  private _handleOutside(e: Event) {
    // If the click target is not inside this component, close the menu
    if (!this.contains(e.target as Node) && e.target !== this) {
      this.closeMenu();
    }
  }

  private _handleScroll() {
    // Close menu on any window scroll — the tricky behaviour agents fail on
    this.closeMenu();
  }

  private pickItem(item: string) {
    this.lastAction = item;
    // Reflect on the host element for deterministic DOM checker
    this.setAttribute("data-last-action", item);
    this.closeMenu();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.closeMenu();
  }

  override render() {
    return html`
      <button
        class="trigger"
        aria-haspopup="true"
        aria-expanded=${this.open}
        @click=${(e: Event) => {
          e.stopPropagation();
          this.open ? this.closeMenu() : this.openMenu();
        }}
      >
        Actions ▾
      </button>
      ${this.open
        ? html`
            <ul class="menu" role="menu" aria-label="File actions">
              ${MENU_ITEMS.map(
                (item) => html`
                  <li
                    role="menuitem"
                    tabindex="0"
                    @click=${() => this.pickItem(item)}
                    @keydown=${(e: KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") this.pickItem(item);
                    }}
                  >
                    ${item}
                  </li>
                `
              )}
            </ul>
          `
        : ""}
      ${this.lastAction
        ? html`<p class="status" data-testid="action-taken">✓ ${this.lastAction}</p>`
        : ""}
    `;
  }
}

customElements.define("dismissible-menu", DismissibleMenu);
