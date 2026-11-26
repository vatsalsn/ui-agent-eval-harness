/**
 * focus-modal.ts — Lit component: modal dialog with focus trap and form.
 *
 * WHY this component: agents must open the dialog, fill an input inside the
 * modal, and submit it to the mock backend. Tests modal handling and focus.
 *
 * State exposed for checkers:
 *   - POST /api/submit  { name: "<value>" }  on form submit
 *   - data-submitted-name attribute on <focus-modal>
 */
import { LitElement, html } from "lit";
import { state } from "lit/decorators.js";

export class FocusModal extends LitElement {
  override createRenderRoot() { return this; }

  @state() private open = false;
  @state() private name = "";
  @state() private submittedName = "";
  @state() private error = "";

  private openModal() {
    this.open = true;
    this.error = "";
    // Move focus into the modal input after Lit renders it
    this.updateComplete.then(() => {
      const input = this.querySelector<HTMLInputElement>("#modal-name-input");
      input?.focus();
    });
  }

  private handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      this.open = false;
      return;
    }
    if (e.key === "Tab" && this.open) {
      // Simple focus trap among focusable controls inside the dialog
      const focusables = Array.from(
        this.querySelectorAll<HTMLElement>("[role='dialog'] input, [role='dialog'] button")
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  private async handleSubmit(e: Event) {
    e.preventDefault();
    const trimmed = this.name.trim();
    if (!trimmed) {
      this.error = "Name is required.";
      return;
    }
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (res.ok) {
        this.submittedName = trimmed;
        this.setAttribute("data-submitted-name", trimmed);
        this.open = false;
      } else {
        this.error = "Server error. Try again.";
      }
    } catch {
      this.error = "Network error. Try again.";
    }
  }

  override render() {
    return html`
      <div>
        <button
          type="button"
          style="padding:0.5rem 1rem;font-size:1rem;cursor:pointer;"
          @click=${this.openModal}
        >
          Edit Profile
        </button>

        ${this.open
          ? html`
              <div
                style="
                  position:fixed; inset:0; background:rgba(0,0,0,0.45);
                  display:flex; align-items:center; justify-content:center; z-index:50;
                "
                @keydown=${this.handleKeydown}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="modal-title"
                  style="
                    background:#fff; padding:1.5rem; border-radius:8px;
                    width:320px; box-shadow:0 8px 24px rgba(0,0,0,0.2);
                  "
                >
                  <h2 id="modal-title" style="margin-top:0;">Edit Profile</h2>
                  <form @submit=${this.handleSubmit}>
                    <label for="modal-name-input">Display Name</label>
                    <input
                      id="modal-name-input"
                      type="text"
                      .value=${this.name}
                      @input=${(e: Event) => (this.name = (e.target as HTMLInputElement).value)}
                      style="width:100%;padding:0.5rem;margin-top:0.25rem;box-sizing:border-box;"
                    />
                    ${this.error
                      ? html`<p role="alert" style="color:red;margin:0.5rem 0 0;">${this.error}</p>`
                      : ""}
                    <div style="display:flex;gap:0.5rem;justify-content:flex-end;margin-top:1rem;">
                      <button type="button" @click=${() => (this.open = false)}>Cancel</button>
                      <button type="submit">Save</button>
                    </div>
                  </form>
                </div>
              </div>
            `
          : ""}

        ${this.submittedName
          ? html`<p data-testid="modal-saved" style="color:#2a7a2a;font-weight:600;">✓ Saved: ${this.submittedName}</p>`
          : ""}
      </div>
    `;
  }
}

customElements.define("focus-modal", FocusModal);
