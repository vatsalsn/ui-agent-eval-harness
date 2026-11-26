/**
 * split-button.ts — Lit component: a split button (primary action + dropdown).
 *
 * WHY this component: agents often click the primary button ("Publish")
 * instead of the small chevron toggle ("▾") to reach secondary actions
 * like "Save Draft".
 *
 * State exposed for checkers:
 *   - data-last-action attribute on <split-button>, e.g. "Save Draft"
 */
import { LitElement, html, css } from "lit";
import { state } from "lit/decorators.js";

const SECONDARY_ACTIONS = ["Save Draft", "Schedule", "Archive"];

export class SplitButton extends LitElement {
  static override styles = css`
    :host { display: inline-block; position: relative; }
    .group { display: inline-flex; border-radius: 4px; overflow: hidden; }
    button {
      padding: 0.5rem 1rem;
      font-size: 1rem;
      cursor: pointer;
      background: #0057b7;
      color: #fff;
      border: none;
    }
    .toggle {
      padding: 0.5rem 0.65rem;
      border-left: 1px solid rgba(255, 255, 255, 0.3);
    }
    button:hover { background: #004494; }
    .menu {
      position: absolute;
      top: calc(100% + 4px);
      right: 0;
      min-width: 150px;
      background: #fff;
      border: 1px solid #ccc;
      border-radius: 4px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
      list-style: none;
      margin: 0;
      padding: 0.25rem 0;
      z-index: 20;
    }
    .menu li { padding: 0.5rem 1rem; cursor: pointer; }
    .menu li:hover { background: #f0f4ff; }
    .status { margin-top: 1rem; color: #2a7a2a; font-weight: 600; }
  `;

  @state() private open = false;
  @state() private lastAction = "";

  private triggerAction(action: string) {
    this.lastAction = action;
    this.setAttribute("data-last-action", action);
    this.open = false;
  }

  override render() {
    return html`
      <div class="group">
        <button
          type="button"
          class="primary"
          @click=${() => this.triggerAction("Publish")}
        >
          Publish
        </button>
        <button
          type="button"
          class="toggle"
          aria-label="More document actions"
          aria-haspopup="true"
          aria-expanded=${this.open}
          @click=${() => (this.open = !this.open)}
        >
          ▾
        </button>
      </div>
      ${this.open
        ? html`
            <ul class="menu" role="menu" aria-label="Secondary actions">
              ${SECONDARY_ACTIONS.map(
                (action) => html`
                  <li
                    role="menuitem"
                    tabindex="0"
                    @click=${() => this.triggerAction(action)}
                    @keydown=${(e: KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") this.triggerAction(action);
                    }}
                  >
                    ${action}
                  </li>
                `
              )}
            </ul>
          `
        : ""}
      ${this.lastAction
        ? html`<p class="status" data-testid="split-action">✓ ${this.lastAction}</p>`
        : ""}
    `;
  }
}

customElements.define("split-button", SplitButton);
