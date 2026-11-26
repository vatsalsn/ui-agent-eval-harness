/**
 * searchable-select.ts — Lit component: searchable country dropdown.
 *
 * WHY this component: agents must open a dropdown, type to filter the list,
 * select a specific option by keyboard or click, then submit a form.
 * This is a "light DOM" component (no shadow DOM) so the accessibility tree
 * and DOM are both visible — used as the baseline for RQ1.
 *
 * State exposed for checkers:
 *   - POST /api/submit  { country: "<value>" }  on form submit
 *   - data-selected attribute on <searchable-select> reflects current value
 */
import { LitElement, html, css } from "lit";
import { property, state } from "lit/decorators.js";

// Full list of countries (abbreviated for size; enough for realistic search)
const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Argentina", "Australia",
  "Austria", "Belgium", "Brazil", "Canada", "Chile",
  "China", "Colombia", "Croatia", "Czech Republic", "Denmark",
  "Egypt", "Finland", "France", "Germany", "Greece",
  "Hungary", "India", "Indonesia", "Iran", "Iraq",
  "Ireland", "Israel", "Italy", "Japan", "Jordan",
  "Kenya", "Malaysia", "Mexico", "Morocco", "Netherlands",
  "New Zealand", "Nigeria", "Norway", "Pakistan", "Peru",
  "Philippines", "Poland", "Portugal", "Romania", "Russia",
  "Saudi Arabia", "South Africa", "South Korea", "Spain", "Sweden",
  "Switzerland", "Thailand", "Turkey", "Ukraine", "United Kingdom",
  "United States", "Vietnam",
];

export class SearchableSelect extends LitElement {
  // createRenderRoot returns `this` so the component renders in LIGHT DOM.
  // This makes it easy for agents and accessibility tools to see all elements.
  override createRenderRoot() { return this; }

  @state() private query = "";
  @state() private open = false;
  @state() private highlighted = -1;
  @property({ type: String, reflect: true, attribute: "data-selected" })
  selected = "";

  @state() private submitted = false;
  @state() private submitError = "";

  private get filtered() {
    const q = this.query.toLowerCase();
    return q ? COUNTRIES.filter((c) => c.toLowerCase().includes(q)) : COUNTRIES;
  }

  private openDropdown() {
    this.open = true;
    this.highlighted = -1;
  }

  private closeDropdown() {
    this.open = false;
  }

  private pickOption(country: string) {
    this.selected = country;
    this.query = country;
    this.open = false;
    // Reflect selection on the host element so DOM checkers can read it
    this.setAttribute("data-selected", country);
  }

  private handleInputKey(e: KeyboardEvent) {
    const list = this.filtered;
    if (e.key === "ArrowDown") {
      this.highlighted = Math.min(this.highlighted + 1, list.length - 1);
    } else if (e.key === "ArrowUp") {
      this.highlighted = Math.max(this.highlighted - 1, 0);
    } else if (e.key === "Enter") {
      if (this.highlighted >= 0 && list[this.highlighted]) {
        this.pickOption(list[this.highlighted]);
      }
    } else if (e.key === "Escape") {
      this.closeDropdown();
    }
  }

  private async handleSubmit(e: Event) {
    e.preventDefault();
    if (!this.selected) {
      this.submitError = "Please select a country.";
      return;
    }
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country: this.selected }),
      });
      if (res.ok) {
        this.submitted = true;
        this.submitError = "";
      } else {
        this.submitError = "Server error. Try again.";
      }
    } catch {
      this.submitError = "Network error. Try again.";
    }
  }

  override render() {
    if (this.submitted) {
      return html`
        <p data-testid="success-message">
          ✓ Submitted: <strong>${this.selected}</strong>
        </p>`;
    }
    return html`
      <form @submit=${this.handleSubmit} aria-label="Country selection form">
        <label for="country-input">Country</label>
        <div style="position:relative; margin-top:0.5rem;">
          <input
            id="country-input"
            type="text"
            role="combobox"
            aria-expanded=${this.open}
            aria-autocomplete="list"
            aria-controls="country-listbox"
            autocomplete="off"
            placeholder="Type to search…"
            .value=${this.query}
            @input=${(e: Event) => {
              this.query = (e.target as HTMLInputElement).value;
              this.selected = "";
              this.openDropdown();
            }}
            @focus=${this.openDropdown}
            @blur=${() => setTimeout(() => this.closeDropdown(), 150)}
            @keydown=${this.handleInputKey}
            style="width:100%;padding:0.5rem;font-size:1rem;"
          />
          ${this.open
            ? html`
                <ul
                  id="country-listbox"
                  role="listbox"
                  aria-label="Countries"
                  style="
                    position:absolute; top:100%; left:0; right:0;
                    max-height:200px; overflow-y:auto;
                    border:1px solid #ccc; background:#fff;
                    list-style:none; margin:0; padding:0; z-index:10;
                  "
                >
                  ${this.filtered.length === 0
                    ? html`<li style="padding:0.5rem;color:#888">No results</li>`
                    : this.filtered.map(
                        (c, i) => html`
                          <li
                            role="option"
                            aria-selected=${this.selected === c}
                            data-value=${c}
                            style="
                              padding:0.5rem;cursor:pointer;
                              background:${i === this.highlighted ? "#eef" : "transparent"};
                            "
                            @mousedown=${() => this.pickOption(c)}
                          >
                            ${c}
                          </li>
                        `
                      )}
                </ul>
              `
            : ""}
        </div>
        ${this.submitError
          ? html`<p role="alert" style="color:red">${this.submitError}</p>`
          : ""}
        <button
          type="submit"
          style="margin-top:1rem;padding:0.5rem 1.5rem;font-size:1rem;"
        >
          Submit
        </button>
      </form>
    `;
  }
}

customElements.define("searchable-select", SearchableSelect);
