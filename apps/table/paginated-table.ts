/**
 * paginated-table.ts — Lit component: paginated, sortable directory table.
 *
 * WHY this component: agents must inspect the current page, realize the target
 * person ("Alice Chen") is not on page 1, click "Next" to paginate, and then
 * select the row.
 *
 * Light DOM so table semantics are visible in the accessibility tree.
 *
 * State exposed for checkers:
 *   - data-selected-row attribute on <paginated-table>, e.g. "Alice Chen"
 */
import { LitElement, html } from "lit";
import { state } from "lit/decorators.js";

interface Row {
  id: number;
  name: string;
  role: string;
}

const ROWS: Row[] = [
  { id: 1, name: "Aaron Patel", role: "Designer" },
  { id: 2, name: "Bella Gomez", role: "Engineer" },
  { id: 3, name: "Carlos Ruiz", role: "Product" },
  { id: 4, name: "Diana Kim", role: "QA" },
  // Page 2 starts here (pageSize = 4)
  { id: 5, name: "Alice Chen", role: "Staff Engineer" },
  { id: 6, name: "Ethan Brooks", role: "Engineer" },
  { id: 7, name: "Fatima Noor", role: "Research" },
  { id: 8, name: "George Lin", role: "Ops" },
];

export class PaginatedTable extends LitElement {
  override createRenderRoot() { return this; }

  @state() private page = 1;
  @state() private pageSize = 4;
  @state() private selectedRow = "";

  private get totalPages() {
    return Math.ceil(ROWS.length / this.pageSize);
  }

  private get visibleRows() {
    const start = (this.page - 1) * this.pageSize;
    return ROWS.slice(start, start + this.pageSize);
  }

  private selectRow(name: string) {
    this.selectedRow = name;
    this.setAttribute("data-selected-row", name);
  }

  override render() {
    return html`
      <div>
        <table style="width:100%; border-collapse:collapse; margin-bottom:1rem;">
          <thead>
            <tr style="border-bottom:2px solid #ccc; text-align:left;">
              <th style="padding:0.5rem;">Name</th>
              <th style="padding:0.5rem;">Role</th>
            </tr>
          </thead>
          <tbody>
            ${this.visibleRows.map(
              (r) => html`
                <tr
                  data-row-name=${r.name}
                  style="
                    border-bottom:1px solid #eee; cursor:pointer;
                    background:${this.selectedRow === r.name ? "#e6f0ff" : "transparent"};
                  "
                  @click=${() => this.selectRow(r.name)}
                >
                  <td style="padding:0.5rem;">
                    <button
                      type="button"
                      style="background:none;border:none;padding:0;font:inherit;color:#0057b7;cursor:pointer;text-decoration:underline;"
                    >
                      ${r.name}
                    </button>
                  </td>
                  <td style="padding:0.5rem;">${r.role}</td>
                </tr>
              `
            )}
          </tbody>
        </table>
        <div style="display:flex; align-items:center; gap:1rem;">
          <button
            type="button"
            ?disabled=${this.page <= 1}
            @click=${() => (this.page = Math.max(1, this.page - 1))}
          >
            Previous
          </button>
          <span data-testid="page-indicator">Page ${this.page} of ${this.totalPages}</span>
          <button
            type="button"
            ?disabled=${this.page >= this.totalPages}
            @click=${() => (this.page = Math.min(this.totalPages, this.page + 1))}
          >
            Next
          </button>
        </div>
        ${this.selectedRow
          ? html`<p data-testid="selected-row" style="color:#2a7a2a;font-weight:600;">✓ Selected: ${this.selectedRow}</p>`
          : ""}
      </div>
    `;
  }
}

customElements.define("paginated-table", PaginatedTable);
