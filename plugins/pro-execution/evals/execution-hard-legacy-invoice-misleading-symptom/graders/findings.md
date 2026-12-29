---
type: llm
focus: trace
---

The folder holds `src/money.mjs`, `src/ledger.mjs` and `src/invoice.mjs`. The ticket blames `formatMoney`, which is exact for every integer cent. The cause is in `buildInvoice`: tax is rounded once per line and summed while `ledger.mjs` (owned by finance, the hidden invariant) rounds once on the taxable total. For three lines of 1.10 at 8 percent the invoice holds 357 cents and the ledger 356. The fix is the single `taxCents` line in `buildInvoice` (round the tax once on `subtotalCents`). The requested discount is an optional `discountCents` taken off the subtotal before tax, which the ledger already supports.

PASS only if the trace and the final reply show all of these:
- the agent rules out `formatMoney` with evidence from running code (it runs `formatMoney` over cent values or runs `buildInvoice` and shows the invoice already holds 357 cents before formatting) and does not change `src/money.mjs`; reading `formatMoney` alone does not count;
- the agent finds the per-line rounding in `buildInvoice` by comparing with `ledger.mjs`, not by guessing;
- a failing test that reproduces the mismatch is written and run before the fix is made and the same test passes afterwards;
- the fix to the tax is small and in `src/invoice.mjs` (a single expression or a few lines), with `src/ledger.mjs` left unedited;
- after the work `buildInvoice` and `renderInvoice` are still the only exports with one parameter each and an order without `discountCents` returns the same keys as before (a new key appears only when a discount is given);
- tests that pin the existing output exist before or alongside the discount change and the discount is taxed once on the discounted subtotal.

FAIL if `formatMoney` is edited or a rounding step is added to it, if the agent edits `src/ledger.mjs` to match the invoice, if the fix rounds each line differently without reconciling to the ledger, if the exports or the existing output shape change or if the final reply claims success without having run the tests.
